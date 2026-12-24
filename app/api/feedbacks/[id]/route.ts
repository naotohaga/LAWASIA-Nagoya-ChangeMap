import { NextRequest, NextResponse } from "next/server";
import { getDb, now } from "@/lib/db";
import { requireUser, jsonError } from "@/lib/api";
import { canManageProject, feedbackVisibleTo, isAdmin, projectVisibleTo } from "@/lib/auth";
import { activeCommitteeMember } from "@/lib/committeeRoster";
import { notifyActors } from "@/lib/notify";
import { FEEDBACK_STATUSES } from "@/lib/constants";
import type { Feedback, Project } from "@/lib/types";

// 意見の処理(要件7.3: ステータス更新・回答登録・担当者設定・意思決定との関連付け)
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  if (process.env.PUBLIC_VIEW_ONLY === "1") return jsonError("閲覧専用です", 403);
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;
  const { id } = await ctx.params;
  const db = getDb();

  const feedback = db.prepare("SELECT * FROM feedbacks WHERE feedback_id = ?").get(id) as
    | Feedback
    | undefined;
  if (!feedback) return jsonError("意見が見つかりません", 404);
  const project = db
    .prepare("SELECT * FROM projects WHERE project_id = ?")
    .get(feedback.project_id) as Project | undefined;

  const body = await req.json();
  if (!project || !projectVisibleTo(user, project)) return jsonError("この意見を閲覧する権限がありません", 403);
  const processingFields = ["status", "response", "assigned_actor_id", "related_decision_id"] as const;
  if ((processingFields.some((key) => key in body) || "response_signer_actor_id" in body) && !canManageProject(user, project)) {
    return jsonError("意見を処理する権限がありません", 403);
  }
  if ("body" in body) {
    if (!feedbackVisibleTo(user, feedback, project)) return jsonError("この意見を編集する権限がありません", 403);
    if (typeof body.body !== "string" || !body.body.trim()) return jsonError("意見本文は必須です", 400);
  }
  if (body.status && !FEEDBACK_STATUSES.includes(body.status)) {
    return jsonError("処理ステータスが不正です", 400);
  }

  if ("response" in body && body.response !== null && typeof body.response !== "string") {
    return jsonError("回答本文が正しくありません", 400);
  }
  const reply = typeof body.response === "string" ? body.response.trim() : null;
  const signer = activeCommitteeMember(db, body.response_signer_actor_id);
  if ("response_signer_actor_id" in body && (!signer || !reply)) {
    return jsonError("回答者と回答本文を確認してください", 400);
  }

  const sets: string[] = [];
  const values: unknown[] = [];
  for (const key of processingFields) {
    if (key in body) {
      sets.push(`${key} = ?`);
      values.push(key === "response" ? reply || null : body[key] === "" ? null : body[key]);
    }
  }
  if ("body" in body) {
    sets.push("body = ?");
    values.push(body.body.trim());
  }
  if ("response" in body && (signer || (reply || null) !== feedback.response)) {
    sets.push("response_signer_name = ?", "response_signer_actor_id = ?");
    values.push(signer?.name ?? null, signer?.actor_id ?? null);
  }
  if (sets.length === 0) return jsonError("更新項目がありません", 400);
  sets.push("updated_at = ?");
  values.push(now());
  values.push(id);

  const statusChanged = body.status && body.status !== feedback.status;
  const responseAdded = "response" in body && reply && reply !== feedback.response;

  const tx = db.transaction(() => {
    db.prepare(`UPDATE feedbacks SET ${sets.join(", ")} WHERE feedback_id = ?`).run(...values);

    // 投稿者への通知(要件11: 回答が付いた場合・処理ステータスが変更された場合)
    if (statusChanged || responseAdded) {
      const message = responseAdded
        ? `あなたの意見(${feedback.receipt_number})に回答が登録されました。`
        : `あなたの意見(${feedback.receipt_number})の処理状況が「${body.status}」に変わりました。`;
      notifyActors(db, [feedback.submitter_id], {
        type: responseAdded ? "回答" : "処理状況変更",
        message,
        projectId: feedback.project_id,
        feedbackId: id,
        excludeActorId: user.actor_id,
      });
    }
  });
  tx();

  return NextResponse.json(signer
    ? { ok: true, response: reply, response_signer_name: signer.name, response_signer_actor_id: signer.actor_id }
    : { ok: true });
}

// 不適切な投稿の削除(管理者のみ、要件9.3)
export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;
  if (!isAdmin(user)) return jsonError("投稿を削除する権限がありません", 403);
  const { id } = await ctx.params;
  const db = getDb();
  const result = db.prepare("DELETE FROM feedbacks WHERE feedback_id = ?").run(id);
  if (result.changes === 0) return jsonError("意見が見つかりません", 404);
  return NextResponse.json({ ok: true });
}
