import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import { randomUUID } from "crypto";
import { seed } from "./seed";
import { initializeCommitteeRoster } from "./committeeRoster";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS actors (
  actor_id TEXT PRIMARY KEY,
  actor_type TEXT NOT NULL,
  name TEXT NOT NULL,
  department TEXT,
  position TEXT,
  contact_information TEXT,
  active_status INTEGER NOT NULL DEFAULT 1,
  role TEXT NOT NULL DEFAULT 'general'
);

CREATE TABLE IF NOT EXISTS projects (
  project_id TEXT PRIMARY KEY,
  project_name TEXT NOT NULL,
  summary TEXT NOT NULL,
  background TEXT,
  purpose TEXT,
  status TEXT NOT NULL,
  start_date TEXT,
  planned_release_date TEXT,
  current_activity TEXT,
  completed_items TEXT,
  next_action TEXT,
  next_action_date TEXT,
  sponsor_id TEXT,
  project_lead_id TEXT,
  update_owner_id TEXT,
  visibility TEXT NOT NULL DEFAULT '全職員',
  feedback_status TEXT,
  feedback_deadline TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS project_actor_relations (
  project_id TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  role TEXT NOT NULL,
  responsibility TEXT,
  authority_type TEXT,
  PRIMARY KEY (project_id, actor_id, role)
);

CREATE TABLE IF NOT EXISTS decisions (
  decision_id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  subject TEXT NOT NULL,
  status TEXT NOT NULL,
  decision_content TEXT,
  decision_maker_id TEXT,
  planned_decision_date TEXT,
  decided_at TEXT,
  rationale TEXT,
  alternatives TEXT,
  review_condition TEXT,
  feedback_allowed INTEGER NOT NULL DEFAULT 0,
  visibility TEXT NOT NULL DEFAULT '全職員',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS impacts (
  impact_id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  affected_actor_id TEXT,
  affected_business TEXT,
  impact_type TEXT,
  impact_level TEXT,
  impact_start_date TEXT,
  required_action TEXT,
  required_training TEXT
);

CREATE TABLE IF NOT EXISTS feedbacks (
  feedback_id TEXT PRIMARY KEY,
  receipt_number TEXT NOT NULL,
  project_id TEXT NOT NULL,
  feedback_type TEXT NOT NULL,
  body TEXT NOT NULL,
  submitter_id TEXT NOT NULL,
  anonymity_type TEXT NOT NULL DEFAULT '記名',
  related_department TEXT,
  related_business TEXT,
  importance TEXT,
  visibility TEXT NOT NULL,
  response_required INTEGER NOT NULL DEFAULT 0,
  attachment_name TEXT,
  status TEXT NOT NULL DEFAULT '受付済み',
  assigned_actor_id TEXT,
  response TEXT,
  related_decision_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS updates (
  update_id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  changed_content TEXT NOT NULL,
  change_reason TEXT NOT NULL,
  next_action TEXT NOT NULL,
  author_id TEXT NOT NULL,
  visibility TEXT NOT NULL DEFAULT '全職員',
  notification_target TEXT NOT NULL DEFAULT '通知しない',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  notification_id TEXT PRIMARY KEY,
  recipient_actor_id TEXT NOT NULL,
  type TEXT NOT NULL,
  project_id TEXT,
  feedback_id TEXT,
  message TEXT NOT NULL,
  read_flag INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
`;

const MIGRATE_PROJECT_STATUSES = `
UPDATE projects
SET status = CASE
  WHEN status = '構想中' THEN '提案'
  WHEN status IN ('調査中', '保留') THEN '検討'
  WHEN status IN ('試験導入中', '導入準備中') THEN '準備'
  WHEN status IN ('全社展開中', '運用中') THEN '実行中'
  WHEN status = '終了' THEN '完了'
END
WHERE status IN ('構想中', '調査中', '保留', '試験導入中', '導入準備中', '全社展開中', '運用中', '終了');
`;

declare global {
  // eslint-disable-next-line no-var
  var __changemapDb: Database.Database | undefined;
}

export function getDb(): Database.Database {
  if (globalThis.__changemapDb) return globalThis.__changemapDb;

  const dataDir = path.join(process.cwd(), "data");
  fs.mkdirSync(dataDir, { recursive: true });
  const db = new Database(path.join(dataDir, "changemap.db"));
  db.pragma("journal_mode = WAL");
  db.exec(SCHEMA);

  const count = db.prepare("SELECT COUNT(*) AS c FROM actors").get() as { c: number };
  if (count.c === 0) seed(db);
  db.exec(MIGRATE_PROJECT_STATUSES);
  db.transaction(() => {
    const columns = db.pragma("table_info(projects)") as { name: string }[];
    if (!columns.some((column) => column.name === "important_order")) {
      db.exec("ALTER TABLE projects ADD COLUMN important_order INTEGER");
    }
    if (!columns.some((column) => column.name === "important")) {
      db.exec("ALTER TABLE projects ADD COLUMN important INTEGER NOT NULL DEFAULT 0");
      db.prepare("UPDATE projects SET important = 1 WHERE project_id = ?")
        .run("prj_lawasia_speaker-budget");
    }
    if (!columns.some((column) => column.name === "important_order")) {
      db.exec(`
        WITH ordered AS (
          SELECT project_id, ROW_NUMBER() OVER (ORDER BY updated_at, project_id) AS position
          FROM projects WHERE important = 1
        )
        UPDATE projects
        SET important_order = (SELECT position FROM ordered WHERE ordered.project_id = projects.project_id)
        WHERE important = 1;
      `);
    }
  }).immediate();

  db.transaction(() => {
    const columns = db.pragma("table_info(feedbacks)") as { name: string }[];
    if (!columns.some((column) => column.name === "signer_name")) {
      db.exec("ALTER TABLE feedbacks ADD COLUMN signer_name TEXT");
    }
    if (!columns.some((column) => column.name === "signer_actor_id")) {
      db.exec("ALTER TABLE feedbacks ADD COLUMN signer_actor_id TEXT");
    }
    if (!columns.some((column) => column.name === "response_signer_name")) {
      db.exec("ALTER TABLE feedbacks ADD COLUMN response_signer_name TEXT");
    }
    if (!columns.some((column) => column.name === "response_signer_actor_id")) {
      db.exec("ALTER TABLE feedbacks ADD COLUMN response_signer_actor_id TEXT");
    }
  }).immediate();

  initializeCommitteeRoster(db);

  globalThis.__changemapDb = db;
  return db;
}

export function newId(prefix: string): string {
  return `${prefix}_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
}

export function now(): string {
  return new Date().toISOString();
}

// 受付番号: FB-<年>-<連番4桁>
export function newReceiptNumber(db: Database.Database): string {
  const year = new Date().getFullYear();
  const row = db
    .prepare("SELECT COALESCE(MAX(CAST(SUBSTR(receipt_number, 9) AS INTEGER)), 0) AS c FROM feedbacks WHERE receipt_number LIKE ?")
    .get(`FB-${year}-%`) as { c: number };
  return `FB-${year}-${String(row.c + 1).padStart(4, "0")}`;
}
