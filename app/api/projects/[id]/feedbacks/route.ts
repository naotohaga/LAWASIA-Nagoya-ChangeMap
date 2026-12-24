import { NextRequest, NextResponse } from "next/server";
import { getDb, newId, newReceiptNumber, now } from "@/lib/db";
import { requireUser, jsonError } from "@/lib/api";
import { canManageProject, projectVisibleTo } from "@/lib/auth";
import { activeCommitteeMember } from "@/lib/committeeRoster";
import { notifyActors } from "@/lib/notify";
import type { Feedback, Project } from "@/lib/types";
import { FEEDBACK_TYPES, FEEDBACK_VISIBILITIES } from "@/lib/constants";

// 意見の投稿(要件6.3 / 12.3)
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  if (process.env.PUBLIC_VIEW_ONLY === "1") return jsonError("閲覧専用です", 403);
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

  const body = await req.json();
  if (typeof body.body !== "string" || !body.body.trim()) return jsonError("意見本文は必須です", 400);
  if (!FEEDBACK_TYPES.includes(body.feedback_type)) return jsonError("意見の種類が不正です", 400);
  if (!FEEDBACK_VISIBILITIES.includes(body.visibility)) return jsonError("公開範囲が不正です", 400);

  const signer = activeCommitteeMember(db, body.signer_actor_id);
  if (body.signer_actor_id !== undefined && !signer) {
    return jsonError("投稿者を選択してください", 400);
  }
  if (body.signer_name !== undefined && !db.prepare(`
    SELECT 1 FROM committee_members m JOIN actors a USING (actor_id)
    WHERE a.name = ? AND a.active_status = 1
  `).get(body.signer_name)) {
    return jsonError("投稿者を選択してください", 400);
  }

  const feedbackId = newId("fb");

  const ts = now();

  const tx = db.transaction(() => {
    const receiptNumber = newReceiptNumber(db);
    db.prepare(
      `INSERT INTO feedbacks (feedback_id, receipt_number, project_id, feedback_type, body, submitter_id, signer_name, signer_actor_id,
         anonymity_type, related_department, related_business, importance, visibility, response_required,
         attachment_name, status, assigned_actor_id, response, related_decision_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '受付済み', NULL, NULL, ?, ?, ?)`
    ).run(
      feedbackId,
      receiptNumber,
      id,
      body.feedback_type,
      body.body.trim(),
      user.actor_id,
      body.anonymity_type === "表示上匿名" ? null : signer?.name ?? body.signer_name ?? null,
      body.anonymity_type === "表示上匿名" ? null : signer?.actor_id ?? null,
      body.anonymity_type === "表示上匿名" ? "表示上匿名" : "記名",
      body.related_department || null,
      body.related_business || null,
      body.importance || null,
      body.visibility,
      body.response_required ? 1 : 0,
      body.attachment_name || null,
      body.related_decision_id || null,
      ts,
      ts
    );

    // プロジェクト担当者への通知(要件12.3)
    const managers = new Set<string>();
    for (const mid of [project.project_lead_id, project.update_owner_id]) {
      if (mid) managers.add(mid);
    }
    const rels = db
      .prepare(
        `SELECT actor_id FROM project_actor_relations
         WHERE project_id = ? AND role IN ('プロジェクト責任者', '実務担当者', '更新担当者')`
      )
      .all(id) as { actor_id: string }[];
    rels.forEach((r) => managers.add(r.actor_id));
    notifyActors(db, [...managers], {
      type: "意見受付",
      message: `「${project.project_name}」に新しい意見(${receiptNumber})が投稿されました。`,
      projectId: id,
      feedbackId,
      excludeActorId: user.actor_id,
    });
    return receiptNumber;
  });
  const receiptNumber = tx.immediate();

  return NextResponse.json(
    {
      feedback_id: feedbackId,
      receipt_number: receiptNumber,
      status: "受付済み",
      created_at: ts,
      signer_name: body.anonymity_type === "表示上匿名" ? null : signer?.name ?? body.signer_name ?? null,
      // 回答の目安(要件6.3.6)
      response_estimate: "担当者が内容を確認し、原則として2週間以内に処理状況を更新します。",
    },
    { status: 201 }
  );
}

// 意見処理画面用の一覧(担当者・管理者のみ)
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
  if (!canManageProject(user, project)) return jsonError("意見を処理する権限がありません", 403);

  const nameStmt = db.prepare("SELECT name FROM actors WHERE actor_id = ?");
  const feedbacks = (
    db
      .prepare("SELECT * FROM feedbacks WHERE project_id = ? ORDER BY created_at DESC")
      .all(id) as Feedback[]
  ).map((f) => ({
    ...f,
    submitter_name: f.signer_name ?? (nameStmt.get(f.submitter_id) as { name: string } | undefined)?.name ?? "不明",
    assigned_name: f.assigned_actor_id
      ? ((nameStmt.get(f.assigned_actor_id) as { name: string } | undefined)?.name ?? null)
      : null,
  }));

  const decisions = db
    .prepare("SELECT decision_id, subject, status FROM decisions WHERE project_id = ?")
    .all(id);

  return NextResponse.json({ project, feedbacks, decisions });
}
