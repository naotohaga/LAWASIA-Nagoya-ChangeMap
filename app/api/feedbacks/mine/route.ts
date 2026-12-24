import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/api";
import type { Feedback } from "@/lib/types";

// 自分が提出した意見の一覧(要件6.3.8)
export async function GET() {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;
  const db = getDb();

  const nameStmt = db.prepare("SELECT project_name FROM projects WHERE project_id = ?");
  const decStmt = db.prepare("SELECT subject, status FROM decisions WHERE decision_id = ?");
  const feedbacks = (
    db
      .prepare("SELECT * FROM feedbacks WHERE submitter_id = ? ORDER BY created_at DESC")
      .all(user.actor_id) as Feedback[]
  ).map((f) => ({
    ...f,
    project_name:
      (nameStmt.get(f.project_id) as { project_name: string } | undefined)?.project_name ?? "不明",
    related_decision: f.related_decision_id ? (decStmt.get(f.related_decision_id) ?? null) : null,
  }));

  return NextResponse.json({ feedbacks });
}
