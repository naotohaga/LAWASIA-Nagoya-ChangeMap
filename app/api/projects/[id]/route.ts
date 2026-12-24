import { isProjectStatus } from "@/lib/constants";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireUser, jsonError } from "@/lib/api";
import {
  canManageProject,
  displaySubmitterName,
  feedbackVisibleTo,
  isAdmin,
  projectVisibleTo,
} from "@/lib/auth";
import type { Feedback, Project } from "@/lib/types";

function projectRelations(db: ReturnType<typeof getDb>, id: string) {
  return db
    .prepare(
      `SELECT r.*, a.name AS actor_name, a.actor_type, a.department
       FROM project_actor_relations r JOIN actors a ON a.actor_id = r.actor_id
       WHERE r.project_id = ? ORDER BY r.role, a.name`
    )
    .all(id);
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;
  const { id } = await ctx.params;
  const db = getDb();

  const project = db.prepare("SELECT * FROM projects WHERE project_id = ?").get(id) as
    | Project
    | undefined;
  if (!project) return jsonError("プロジェクトが見つかりません", 404);
  if (!projectVisibleTo(user, project)) return jsonError("このプロジェクトを閲覧する権限がありません", 403);

  const actorName = db.prepare("SELECT name FROM actors WHERE actor_id = ?");
  const nameOf = (actorId: string | null) =>
    actorId ? ((actorName.get(actorId) as { name: string } | undefined)?.name ?? null) : null;

  const relations = projectRelations(db, id);

  const decisions = (
    db.prepare("SELECT * FROM decisions WHERE project_id = ? ORDER BY created_at").all(id) as (Record<
      string,
      unknown
    > & { decision_maker_id: string | null })[]
  ).map((d) => ({ ...d, decision_maker_name: nameOf(d.decision_maker_id) }));

  const impacts = (
    db.prepare("SELECT * FROM impacts WHERE project_id = ?").all(id) as (Record<string, unknown> & {
      affected_actor_id: string | null;
    })[]
  ).map((i) => ({ ...i, affected_actor_name: nameOf(i.affected_actor_id) }));

  const updates = isAdmin(user) ? (
    db
      .prepare("SELECT * FROM updates WHERE project_id = ? ORDER BY created_at DESC")
      .all(id) as (Record<string, unknown> & { author_id: string })[]
  ).map((u) => ({ ...u, author_name: nameOf(u.author_id) })) : [];

  const feedbacks = (
    db
      .prepare("SELECT * FROM feedbacks WHERE project_id = ? ORDER BY created_at DESC")
      .all(id) as Feedback[]
  )
    .filter((f) => feedbackVisibleTo(user, f, project))
    .map((f) => ({
      ...f,
      submitter_display_name: displaySubmitterName(f, nameOf(f.submitter_id) ?? "不明", user, project),
      is_mine: f.submitter_id === user.actor_id,
    }));

  return NextResponse.json({
    project: {
      ...project,
      important: project.important === 1,
      sponsor_name: nameOf(project.sponsor_id),
      project_lead_name: nameOf(project.project_lead_id),
      update_owner_name: nameOf(project.update_owner_id),
    },
    relations,
    decisions,
    impacts,
    updates,
    feedbacks,
    permissions: { can_manage: canManageProject(user, project), is_admin: isAdmin(user), public_view_only: process.env.PUBLIC_VIEW_ONLY === "1" },
  });
}

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;
  const { id } = await ctx.params;
  const db = getDb();

  const project = db.prepare("SELECT * FROM projects WHERE project_id = ?").get(id) as
    | Project
    | undefined;
  if (!project) return jsonError("プロジェクトが見つかりません", 404);
  if (!canManageProject(user, project)) return jsonError("このプロジェクトを編集する権限がありません", 403);

  const body = await req.json();
  if (body.status !== undefined && !isProjectStatus(body.status)) {
    return jsonError("プロジェクトの段階が正しくありません", 400);
  }
  if ("important" in body && typeof body.important !== "boolean") {
    return jsonError("重要の指定が正しくありません", 400);
  }
  if ("next_action_date" in body && body.next_action_date !== null && body.next_action_date !== "") {
    const date = body.next_action_date;
    const time = typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)
      ? Date.parse(date + "T00:00:00Z")
      : NaN;
    if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== date) {
      return jsonError("期限の日付が正しくありません", 400);
    }
  }
  const workerTypes = [
    { key: "department_actor_id", type: "部署" },
    { key: "responder_actor_id", type: "個人" },
  ] as const;
  const workerChanges = workerTypes.filter(({ key }) => key in body);
  const actorById = db.prepare("SELECT name, actor_type FROM actors WHERE actor_id = ? AND active_status = 1");
  for (const { key, type } of [...workerChanges, { key: "project_lead_id", type: "個人" }]) {
    if (!(key in body) || body[key] === null || body[key] === "") continue;
    const actor = typeof body[key] === "string"
      ? actorById.get(body[key]) as { name: string; actor_type: string } | undefined
      : undefined;
    if (actor?.actor_type !== type) return jsonError("部署・担当者の選択が正しくありません", 400);
  }

  const editable = [
    "project_name",
    "summary",
    "background",
    "purpose",
    "status",
    "start_date",
    "planned_release_date",
    "current_activity",
    "completed_items",
    "next_action",
    "next_action_date",
    "sponsor_id",
    "project_lead_id",
    "update_owner_id",
    "visibility",
    "feedback_status",
    "feedback_deadline",
  ] as const;

  const sets: string[] = [];
  const values: unknown[] = [];
  for (const key of editable) {
    if (key in body) {
      sets.push(`${key} = ?`);
      values.push(body[key] === "" ? null : body[key]);
    }
  }
  if (sets.length > 0 || workerChanges.length > 0) {
    sets.push("updated_at = ?");
    values.push(new Date().toISOString());
  }
  if ("important" in body) {
    sets.push("important = ?");
    values.push(Number(body.important));
    sets.push(`important_order = CASE WHEN ? THEN COALESCE(
      important_order, (SELECT COALESCE(MAX(important_order), 0) + 1 FROM projects)
    ) ELSE NULL END`);
    values.push(Number(body.important));
  }
  if (sets.length === 0) return jsonError("更新項目がありません", 400);
  values.push(id);
  db.transaction(() => {
    db.prepare(`UPDATE projects SET ${sets.join(", ")} WHERE project_id = ?`).run(...values);

    const insert = db.prepare(
      "INSERT OR IGNORE INTO project_actor_relations (project_id, actor_id, role) VALUES (?, ?, ?)"
    );
    const removeWorker = db.prepare(
      `DELETE FROM project_actor_relations
       WHERE project_id = ? AND role = '実務担当者' AND actor_id IS NOT ?
       AND actor_id IN (SELECT actor_id FROM actors WHERE actor_type = ?)`
    );
    for (const { key, type } of workerChanges) {
      const actorId = body[key] || null;
      removeWorker.run(id, actorId, type);
      if (actorId) insert.run(id, actorId, "実務担当者");
    }
    if ("project_lead_id" in body) {
      const leadId = body.project_lead_id || null;
      db.prepare(
        "DELETE FROM project_actor_relations WHERE project_id = ? AND role = 'プロジェクト責任者' AND actor_id IS NOT ?"
      ).run(id, leadId);
      if (leadId) insert.run(id, leadId, "プロジェクト責任者");
    }
  }).immediate();

  if (workerChanges.length === 0 && !("project_lead_id" in body)) {
    return NextResponse.json({ ok: true });
  }
  const leadId = "project_lead_id" in body ? body.project_lead_id || null : project.project_lead_id;
  const lead = leadId ? actorById.get(leadId) as { name: string } | undefined : undefined;
  return NextResponse.json({
    ok: true,
    relations: projectRelations(db, id),
    project_lead_id: leadId,
    project_lead_name: lead?.name ?? null,
  });
}
