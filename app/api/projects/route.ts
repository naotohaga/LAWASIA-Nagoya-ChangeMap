import { NextRequest, NextResponse } from "next/server";
import { getDb, newId, now } from "@/lib/db";
import { requireUser, jsonError } from "@/lib/api";
import { canCreateProject, isProjectMember, projectVisibleTo } from "@/lib/auth";
import { resolveRecipients, notifyActors } from "@/lib/notify";
import { isProjectStatus } from "@/lib/constants";
import type { Project } from "@/lib/types";

// 初期の見本は一覧から外し、過去の詳細や投稿へのリンクは維持する。
const SAMPLE_PROJECT_IDS = new Set([
  "prj_groupware",
  "prj_keihi",
  "prj_telework",
  "prj_meeting",
  "prj_hyoka",
  "prj_pc",
  "prj_e8486e889981",
]);

// 一覧用に付加情報(責任者名・影響対象・意見募集中か)をまとめる
function toCard(project: Project, userRelated: boolean) {
  const db = getDb();
  const lead = project.project_lead_id
    ? (db
        .prepare("SELECT name, department FROM actors WHERE actor_id = ?")
        .get(project.project_lead_id) as { name: string; department: string | null } | undefined)
    : undefined;
  const affected = db
    .prepare(
      `SELECT a.name FROM project_actor_relations r JOIN actors a ON a.actor_id = r.actor_id
       WHERE r.project_id = ? AND r.role = '影響対象者' ORDER BY a.name`
    )
    .all(project.project_id) as { name: string }[];
  const responders = db.prepare(
    "SELECT DISTINCT a.name FROM project_actor_relations r JOIN actors a ON a.actor_id = r.actor_id " +
    "WHERE r.project_id = ? AND r.role = '実務担当者' AND a.actor_type = '個人' ORDER BY a.name"
  ).all(project.project_id) as { name: string }[];
  const team = db.prepare(
    "SELECT a.name FROM project_actor_relations r JOIN actors a ON a.actor_id = r.actor_id " +
    "WHERE r.project_id = ? AND r.role = '実務担当者' AND a.actor_type = '部署' " +
    "AND a.actor_id GLOB 'dep_lawasia_*' ORDER BY a.actor_id LIMIT 1"
  ).get(project.project_id) as { name: string } | undefined;
  const today = new Date().toISOString().slice(0, 10);
  const feedbackOpen =
    !!project.feedback_status &&
    (!project.feedback_deadline || project.feedback_deadline >= today);
  return {
    project_id: project.project_id,
    project_name: project.project_name,
    team: team?.name ?? null,
    important: project.important === 1,
    important_order: project.important_order,
    summary: project.summary,
    status: project.status,
    affected_targets: affected.map((a) => a.name),
    next_action: project.next_action,
    next_action_date: project.next_action_date,
    planned_release_date: project.planned_release_date,
    feedback_open: feedbackOpen,
    feedback_deadline: project.feedback_deadline,
    updated_at: project.updated_at,
    created_at: project.created_at,
    lead_name: lead?.name ?? null,
    responder_names: responders.map((responder) => responder.name),
    lead_department: lead?.department ?? null,
    related_to_me: userRelated,
  };
}

export async function GET(req: NextRequest) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;
  const db = getDb();
  const params = req.nextUrl.searchParams;

  const all = db.prepare("SELECT * FROM projects").all() as Project[];
  let cards = all
    .filter((p) => !SAMPLE_PROJECT_IDS.has(p.project_id) && projectVisibleTo(user, p))
    .map((p) => toCard(p, isProjectMember(user, p)));

  const visibleProjectIds = new Set(cards.map((card) => card.project_id));

  // フィルター(要件6.1.4)
  const filter = params.get("filter");
  const today = new Date();
  if (filter === "mine") cards = cards.filter((c) => c.related_to_me);
  if (filter === "feedback") cards = cards.filter((c) => c.feedback_open);
  if (filter === "important") cards = cards.filter((c) => c.important);
  if (filter === "upcoming") {
    const limit = new Date(today.getTime() + 60 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const t = today.toISOString().slice(0, 10);
    cards = cards.filter(
      (c) => c.planned_release_date && c.planned_release_date >= t && c.planned_release_date <= limit
    );
  }
  const status = params.get("status");
  if (status) cards = cards.filter((c) => c.status === status);
  const department = params.get("department");
  if (department) {
    const ids = new Set(
      (
        db
          .prepare(
            `SELECT DISTINCT r.project_id FROM project_actor_relations r
             JOIN actors a ON a.actor_id = r.actor_id
             WHERE (a.actor_type = '部署' AND a.name = ?) OR (a.actor_type = '個人' AND a.department = ?)`
          )
          .all(department, department) as { project_id: string }[]
      ).map((r) => r.project_id)
    );
    cards = cards.filter((c) => ids.has(c.project_id));
  }

  // キーワード検索(要件6.1.6: 名称/概要/関係部署/責任者/影響対象)
  const q = params.get("q")?.trim();
  if (q) {
    cards = cards.filter((c) =>
      [c.project_name, c.summary, c.lead_name ?? "", ...c.affected_targets]
        .join("\n")
        .includes(q)
    );
  }

  // 並べ替え(要件6.1.5)
  const sort = params.get("sort") ?? "updated";
  cards.sort((a, b) => {
    if (a.important !== b.important) return a.important ? -1 : 1;
    if (a.important && b.important) {
      const order = (a.important_order ?? Number.MAX_SAFE_INTEGER) - (b.important_order ?? Number.MAX_SAFE_INTEGER);
      if (order !== 0) return order;
    }
    switch (sort) {
      case "release": {
        const av = a.planned_release_date ?? "9999-12-31";
        const bv = b.planned_release_date ?? "9999-12-31";
        return av.localeCompare(bv);
      }
      case "name":
        return a.project_name.localeCompare(b.project_name, "ja");
      case "created":
        return b.created_at.localeCompare(a.created_at);
      default:
        return b.updated_at.localeCompare(a.updated_at);
    }
  });

  // 閲覧可能なプロジェクトに関係するチーム・部署だけを表示する。
  const relatedDepartments = db.prepare(
    `SELECT DISTINCT r.project_id, CASE WHEN a.actor_type = '部署' THEN a.name ELSE a.department END AS name
     FROM project_actor_relations r JOIN actors a ON a.actor_id = r.actor_id
     WHERE a.actor_type = '部署' OR (a.actor_type = '個人' AND a.department IS NOT NULL)`
  ).all() as { project_id: string; name: string }[];
  const departments = [...new Set(relatedDepartments
    .filter((entry) => visibleProjectIds.has(entry.project_id))
    .map((entry) => entry.name))]
    .sort((a, b) => a.localeCompare(b, "ja"));

  return NextResponse.json({ projects: cards, departments });
}

export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;
  if (!canCreateProject(user)) return jsonError("プロジェクトを登録する権限がありません", 403);

  const body = await req.json();
  if (body.status !== undefined && !isProjectStatus(body.status)) {
    return jsonError("プロジェクトの段階が正しくありません", 400);
  }
  if (!body.project_name?.trim() || !body.summary?.trim()) {
    return jsonError("プロジェクト名と概要は必須です", 400);
  }

  const db = getDb();
  const projectId = newId("prj");
  const ts = now();

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO projects (project_id, project_name, summary, background, purpose, status,
         start_date, planned_release_date, current_activity, completed_items, next_action, next_action_date,
         sponsor_id, project_lead_id, update_owner_id, visibility, feedback_status, feedback_deadline,
         created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      projectId,
      body.project_name.trim(),
      body.summary.trim(),
      body.background || null,
      body.purpose || null,
      body.status ?? "提案",
      body.start_date || null,
      body.planned_release_date || null,
      body.current_activity || null,
      body.completed_items || null,
      body.next_action || null,
      body.next_action_date || null,
      body.sponsor_id || null,
      body.project_lead_id || user.actor_id,
      body.update_owner_id || user.actor_id,
      body.visibility || "全職員",
      body.feedback_status || null,
      body.feedback_deadline || null,
      ts,
      ts
    );

    const insRel = db.prepare(
      `INSERT OR IGNORE INTO project_actor_relations (project_id, actor_id, role, responsibility, authority_type)
       VALUES (?, ?, ?, NULL, NULL)`
    );
    if (body.sponsor_id) insRel.run(projectId, body.sponsor_id, "スポンサー");
    if (body.final_decider_id) insRel.run(projectId, body.final_decider_id, "最終決定者");
    insRel.run(projectId, body.project_lead_id || user.actor_id, "プロジェクト責任者");
    insRel.run(projectId, body.update_owner_id || user.actor_id, "更新担当者");
    for (const deptId of body.affected_actor_ids ?? []) {
      insRel.run(projectId, deptId, "影響対象者");
    }

    const insDec = db.prepare(
      `INSERT INTO decisions (decision_id, project_id, subject, status, decision_content, decision_maker_id,
         planned_decision_date, decided_at, rationale, alternatives, review_condition, feedback_allowed,
         visibility, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, '全職員', ?, ?)`
    );
    for (const d of body.decisions ?? []) {
      if (!d.subject?.trim()) continue;
      insDec.run(
        newId("dec"),
        projectId,
        d.subject.trim(),
        d.status || "未決定",
        d.decision_content || null,
        d.decision_maker_id || body.final_decider_id || null,
        d.planned_decision_date || null,
        d.status === "決定済み" ? ts.slice(0, 10) : null,
        d.rationale || null,
        d.feedback_allowed ? 1 : 0,
        ts,
        ts
      );
    }

    const insImp = db.prepare(
      `INSERT INTO impacts (impact_id, project_id, affected_actor_id, affected_business, impact_type,
         impact_level, impact_start_date, required_action, required_training)
       VALUES (?, ?, ?, ?, NULL, ?, ?, NULL, ?)`
    );
    for (const i of body.impacts ?? []) {
      if (!i.affected_actor_id && !i.affected_business) continue;
      insImp.run(
        newId("imp"),
        projectId,
        i.affected_actor_id || null,
        i.affected_business || null,
        i.impact_level || null,
        i.impact_start_date || null,
        i.required_training || null
      );
    }

    // 新規プロジェクト公開の通知(要件11)
    const project = db.prepare("SELECT * FROM projects WHERE project_id = ?").get(projectId) as Project;
    if (project.visibility === "全職員") {
      const recipients = resolveRecipients(db, project, "全職員");
      notifyActors(db, recipients, {
        type: "新規公開",
        message: `新しいプロジェクト「${project.project_name}」が公開されました。`,
        projectId,
        excludeActorId: user.actor_id,
      });
    }
  });
  tx();

  return NextResponse.json({ project_id: projectId }, { status: 201 });
}
