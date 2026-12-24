import { NextRequest, NextResponse } from "next/server";
import { getDb, newId, now } from "@/lib/db";
import { requireUser, jsonError } from "@/lib/api";
import { canManageProject } from "@/lib/auth";
import { notifyActors, resolveRecipients } from "@/lib/notify";
import { isProjectStatus } from "@/lib/constants";
import type { Project } from "@/lib/types";

// プロジェクト更新の確定(要件6.4.5)
// 3項目の更新履歴を保存し、追加項目をプロジェクトに反映し、通知を生成する。
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;
  const { id } = await ctx.params;
  const db = getDb();

  const project = db.prepare("SELECT * FROM projects WHERE project_id = ?").get(id) as
    | Project
    | undefined;
  if (!project) return jsonError("プロジェクトが見つかりません", 404);
  if (!canManageProject(user, project)) return jsonError("このプロジェクトを更新する権限がありません", 403);

  const body = await req.json();
  if (body.status !== undefined && !isProjectStatus(body.status)) {
    return jsonError("プロジェクトの段階が正しくありません", 400);
  }
  const { changed_content, change_reason, next_action } = body;
  if (!changed_content?.trim() || !change_reason?.trim() || !next_action?.trim()) {
    return jsonError("「何が変わったか」「なぜ変わったか」「次に何を行うか」は必須です", 400);
  }
  const notificationTarget: string = body.notification_target || "通知しない";
  const ts = now();

  const statusChanged = body.status && body.status !== project.status;

  const tx = db.transaction(() => {
    // 更新履歴の保存
    db.prepare(
      `INSERT INTO updates (update_id, project_id, changed_content, change_reason, next_action,
         author_id, visibility, notification_target, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      newId("upd"),
      id,
      changed_content.trim(),
      change_reason.trim(),
      next_action.trim(),
      user.actor_id,
      body.visibility || project.visibility,
      notificationTarget,
      ts
    );

    // 追加項目のプロジェクトへの反映(要件6.4.3)
    const sets: string[] = ["next_action = ?", "updated_at = ?"];
    const values: unknown[] = [next_action.trim(), ts];
    const optional: Record<string, string> = {
      status: "status",
      planned_release_date: "planned_release_date",
      next_action_date: "next_action_date",
      current_activity: "current_activity",
      completed_items: "completed_items",
      update_owner_id: "update_owner_id",
      project_lead_id: "project_lead_id",
      visibility: "visibility",
      feedback_status: "feedback_status",
      feedback_deadline: "feedback_deadline",
    };
    for (const [key, col] of Object.entries(optional)) {
      if (key in body && body[key] !== undefined) {
        sets.push(`${col} = ?`);
        values.push(body[key] === "" ? null : body[key]);
      }
    }
    values.push(id);
    db.prepare(`UPDATE projects SET ${sets.join(", ")} WHERE project_id = ?`).run(...values);

    // 新たな決定事項・未決定事項の登録(要件6.4.3)
    const insDec = db.prepare(
      `INSERT INTO decisions (decision_id, project_id, subject, status, decision_content, decision_maker_id,
         planned_decision_date, decided_at, rationale, alternatives, review_condition, feedback_allowed,
         visibility, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, '全職員', ?, ?)`
    );
    for (const d of body.new_decisions ?? []) {
      if (!d.subject?.trim()) continue;
      insDec.run(
        newId("dec"),
        id,
        d.subject.trim(),
        d.status || "未決定",
        d.decision_content || null,
        d.decision_maker_id || null,
        d.planned_decision_date || null,
        d.status === "決定済み" ? ts.slice(0, 10) : null,
        d.rationale || null,
        d.feedback_allowed ? 1 : 0,
        ts,
        ts
      );
    }

    // 通知の生成(要件6.4.6 / 11)
    const updated = db.prepare("SELECT * FROM projects WHERE project_id = ?").get(id) as Project;
    const recipients = resolveRecipients(db, updated, notificationTarget);
    if (recipients.length > 0) {
      const message = statusChanged
        ? `「${updated.project_name}」のステータスが「${project.status}」から「${updated.status}」に変わりました。`
        : `「${updated.project_name}」が更新されました: ${changed_content.trim().slice(0, 40)}`;
      notifyActors(db, recipients, {
        type: statusChanged ? "ステータス変更" : "更新",
        message,
        projectId: id,
        excludeActorId: user.actor_id,
      });
    }
  });
  tx();

  return NextResponse.json({ ok: true }, { status: 201 });
}
