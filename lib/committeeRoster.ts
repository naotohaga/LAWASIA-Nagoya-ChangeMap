import type { Database } from "better-sqlite3";

const INITIAL_MEMBERS = [
  ["ishihara", "石原", "真二"],
  ["ono", "大野", "修平"],
  ["otake", "大嶽", "達哉"],
  ["masaki", "正木", "健司"],
  ["iguchi", "井口", "浩治"],
  ["takeuchi", "竹内", "裕美"],
  ["aoki", "青木", "有加"],
  ["aoyama", "青山", "嗣地"],
  ["ikoma", "生駒", "大典"],
  ["uchiyama", "内山", "智映子"],
  ["okubo", "大久保", "裕史"],
  ["onoda", "小野田", "知栄子"],
  ["kikuta", "菊田", "絵美"],
  ["kimoto", "木本", "真理子"],
  ["kumamoto", "熊本", "拓矢"],
  ["shamoto", "社本", "洋典"],
  ["shirai", "白井", "紀充"],
  ["suzuki-m", "鈴木", "基浩"],
  ["suzuki-y", "鈴木", "庸介"],
  ["takai", "高井", "洋輔"],
  ["takada", "高田", "浩史"],
  ["takishima", "瀧島", "達哉"],
  ["tanabe", "田邊", "正紀"],
  ["terashima", "寺島", "美貴子"],
  ["nakagawa", "中川", "真吾"],
  ["nishimura", "西村", "安杜夢"],
  ["nomura", "野村", "朋加"],
  ["haga", "羽賀", "直人"],
  ["hasegawa", "長谷川", "龍伸"],
  ["hara", "原", "さやか"],
  ["miyake", "三宅", "大輝"],
  ["mukai", "向", "洋輝"],
  ["yazaki", "矢崎", "信也"],
  ["yamashita", "山下", "陽子"],
] as const;

export interface CommitteeMember {
  actor_id: string;
  surname: string;
  given_name: string;
}

export function initializeCommitteeRoster(db: Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS committee_members (
      actor_id TEXT PRIMARY KEY,
      surname TEXT NOT NULL,
      given_name TEXT NOT NULL DEFAULT '',
      UNIQUE (surname, given_name)
    );
  `);

  db.transaction(() => {
    const addActor = db.prepare(
      "INSERT OR IGNORE INTO actors (actor_id, actor_type, name, position) VALUES (?, '個人', ?, '実行委員')"
    );
    const addMember = db.prepare(
      "INSERT OR IGNORE INTO committee_members (actor_id, surname, given_name) VALUES (?, ?, ?)"
    );
    for (const [key, surname, givenName] of INITIAL_MEMBERS) {
      const id = "act_lawasia_" + key;
      addActor.run(id, surname + "先生");
      addMember.run(id, surname, givenName);
    }
  }).immediate();
}

export function listCommitteeMembers(db: Database): CommitteeMember[] {
  return db.prepare(`
    SELECT m.actor_id, m.surname, m.given_name
    FROM committee_members m JOIN actors a USING (actor_id)
    WHERE a.active_status = 1
    ORDER BY m.rowid
  `).all() as CommitteeMember[];
}

export function activeCommitteeMember(db: Database, actorId: unknown) {
  if (typeof actorId !== "string") return undefined;
  return db.prepare(
    `SELECT a.actor_id, a.name FROM committee_members m JOIN actors a USING (actor_id)
     WHERE a.actor_id = ? AND a.active_status = 1`
  ).get(actorId) as { actor_id: string; name: string } | undefined;
}
