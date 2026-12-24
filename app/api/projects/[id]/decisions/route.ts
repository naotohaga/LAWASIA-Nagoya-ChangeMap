import { NextRequest, NextResponse } from "next/server";
import { jsonError, requireUser } from "@/lib/api";
import { canManageProject } from "@/lib/auth";
import { DECISION_STATUSES } from "@/lib/constants";
import { getDb, newId, now } from "@/lib/db";
import type { Decision, Project } from "@/lib/types";

async function saveDecision(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { id } = await ctx.params;
  const db = getDb();
  const project = db.prepare("SELECT * FROM projects WHERE project_id = ?").get(id) as Project | undefined;
  if (!project) return jsonError("プロジェクトが見つかりません", 404);
  if (!canManageProject(auth.user, project)) return jsonError("意思決定を編集する権限がありません", 403);

  const body = await req.json().catch(() => null);
  if (!body || typeof body.subject !== "string" || !body.subject.trim() ||
      !DECISION_STATUSES.some((status) => status === body.status)) {
    return jsonError("題名と状態を確認してください", 400);
  }
  const subject = body.subject.trim();
  const deadline = body.planned_decision_date;
  if (deadline !== null) {
    const time = typeof deadline === "string" && /^\d{4}-\d{2}-\d{2}$/.test(deadline)
      ? Date.parse(deadline + "T00:00:00Z")
      : NaN;
    if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== deadline) {
      return jsonError("期限の日付が正しくありません", 400);
    }
  }

  const editing = req.method === "PATCH";
  if (editing && typeof body.decision_id !== "string") return jsonError("意思決定を選択してください", 400);
  const decisionId = editing ? body.decision_id : newId("dec");

  return db.transaction(() => {
    const current = editing
      ? db.prepare("SELECT * FROM decisions WHERE project_id = ? AND decision_id = ?").get(id, decisionId) as Decision | undefined
      : undefined;
    if (editing && !current) return jsonError("意思決定が見つかりません", 404);

    const makerId = body.decision_maker_id;
    const maker = typeof makerId === "string"
      ? db.prepare("SELECT name FROM actors WHERE actor_id = ? AND actor_type = '個人' AND (active_status = 1 OR actor_id = ?)")
        .get(makerId, current?.decision_maker_id ?? null) as { name: string } | undefined
      : undefined;
    if (makerId !== null && !maker) return jsonError("決定者の選択が正しくありません", 400);

    const timestamp = now();
    const decidedAt = body.status === "決定済み" ? current?.decided_at ?? timestamp : null;
    if (current) {
      db.prepare(
        `UPDATE decisions SET subject = ?, status = ?, planned_decision_date = ?, decision_maker_id = ?,
         decided_at = ?, updated_at = ? WHERE project_id = ? AND decision_id = ?`
      ).run(subject, body.status, deadline, makerId, decidedAt, timestamp, id, decisionId);
    } else {
      db.prepare(
        `INSERT INTO decisions (decision_id, project_id, subject, status, planned_decision_date,
         decision_maker_id, decided_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(decisionId, id, subject, body.status, deadline, makerId, decidedAt, timestamp, timestamp);
    }
    db.prepare("UPDATE projects SET updated_at = ? WHERE project_id = ?").run(timestamp, id);

    const saved = db.prepare("SELECT * FROM decisions WHERE decision_id = ?").get(decisionId) as Decision;
    return NextResponse.json({ ...saved, decision_maker_name: maker?.name ?? null }, { status: editing ? 200 : 201 });
  }).immediate();
}

export const POST = saveDecision;
export const PATCH = saveDecision;
