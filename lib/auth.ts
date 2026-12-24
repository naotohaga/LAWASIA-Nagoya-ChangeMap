import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getDb } from "./db";
import type { Actor, Feedback, Project } from "./types";

export const AUTH_COOKIE = "cm_mode_actor";
export const GENERAL_ACTOR_ID = "act_takahashi";
export const ADMIN_ACTOR_ID = "act_yamada";

export function adminSessionToken() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  return secret
    ? createHmac("sha256", secret).update("changemap-admin").digest("hex")
    : null;
}

export function equalSecret(input: unknown, expected: string): boolean {
  if (typeof input !== "string") return false;
  const actualBytes = Buffer.from(input);
  const expectedBytes = Buffer.from(expected);
  return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
}

// 管理者セッションではサーバーが発行したトークンを照合する。
export async function getCurrentUser(): Promise<Actor | null> {
  const store = await cookies();
  const session = store.get(AUTH_COOKIE)?.value;
  const token = adminSessionToken();
  const admin = process.env.PUBLIC_VIEW_ONLY !== "1" && token !== null && equalSecret(session, token);
  if (process.env.PUBLIC_VIEW_ONLY !== "1" && !admin && process.env.SITE_PASSCODE && session !== GENERAL_ACTOR_ID) return null;

  const actorId = admin ? ADMIN_ACTOR_ID : GENERAL_ACTOR_ID;
  const role = admin ? "admin" : "general";
  const db = getDb();
  const actor = db
    .prepare("SELECT * FROM actors WHERE actor_id = ? AND role = ? AND actor_type = '個人' AND active_status = 1")
    .get(actorId, role) as Actor | undefined;
  return actor ?? null;
}

export function isAdmin(user: Actor): boolean {
  return user.role === "admin";
}

// 「管理職」公開範囲の判定: 役職が「〜長」の個人を管理職とみなす
export function isManager(user: Actor): boolean {
  return !!user.position && user.position.endsWith("長");
}

// ユーザーがプロジェクトの関係者かどうか(責任者・担当者・関係登録・所属部署の影響対象を含む)
export function isProjectMember(user: Actor, project: Project): boolean {
  if (
    project.sponsor_id === user.actor_id ||
    project.project_lead_id === user.actor_id ||
    project.update_owner_id === user.actor_id
  ) {
    return true;
  }
  const db = getDb();
  const direct = db
    .prepare("SELECT 1 FROM project_actor_relations WHERE project_id = ? AND actor_id = ?")
    .get(project.project_id, user.actor_id);
  if (direct) return true;
  if (user.department) {
    const viaDept = db
      .prepare(
        `SELECT 1 FROM project_actor_relations r
         JOIN actors a ON a.actor_id = r.actor_id
         WHERE r.project_id = ? AND a.actor_type = '部署' AND a.name = ?`
      )
      .get(project.project_id, user.department);
    if (viaDept) return true;
  }
  return false;
}

// プロジェクト担当者としての編集権限(要件9.2)
export function canManageProject(user: Actor, project: Project): boolean {
  if (isAdmin(user)) return true;
  if (user.role !== "staff") return false;
  if (
    project.project_lead_id === user.actor_id ||
    project.update_owner_id === user.actor_id ||
    project.sponsor_id === user.actor_id
  ) {
    return true;
  }
  const db = getDb();
  const rel = db
    .prepare(
      `SELECT 1 FROM project_actor_relations
       WHERE project_id = ? AND actor_id = ?
         AND role IN ('プロジェクト責任者', '実務担当者', '更新担当者', 'システム担当者', 'スポンサー', '最終決定者')`
    )
    .get(project.project_id, user.actor_id);
  return !!rel;
}

export function canCreateProject(user: Actor): boolean {
  return user.role === "staff" || user.role === "admin";
}

// プロジェクト公開範囲の判定(要件9.4)
export function projectVisibleTo(user: Actor, project: Project): boolean {
  if (isAdmin(user)) return true;
  if (canManageProject(user, project)) return true;
  switch (project.visibility) {
    case "全職員":
      return true;
    case "関係部署":
    case "プロジェクト関係者":
      return isProjectMember(user, project);
    case "管理職":
      return isManager(user);
    case "管理者のみ":
      return false;
    default:
      return false;
  }
}

// 意見の公開範囲の判定(要件6.3.4 / 9.4)
export function feedbackVisibleTo(user: Actor, feedback: Feedback, project: Project): boolean {
  if (feedback.submitter_id === user.actor_id) return true;
  if (isAdmin(user) || canManageProject(user, project)) return true;
  switch (feedback.visibility) {
    case "全職員に公開":
      return true;
    case "関係者のみに公開":
      return isProjectMember(user, project);
    case "プロジェクト担当者のみに公開":
      return false;
    default:
      return false;
  }
}

// 投稿者名の表示(記名/表示上匿名)
export function displaySubmitterName(
  feedback: Feedback,
  submitterName: string,
  viewer: Actor,
  project: Project
): string {
  if (feedback.anonymity_type === "記名") return feedback.signer_name ?? submitterName;
  // 表示上匿名: 一般には匿名表示、担当者・管理者には氏名を表示
  if (isAdmin(viewer) || canManageProject(viewer, project)) {
    return `${submitterName}(表示上匿名)`;
  }
  if (feedback.submitter_id === viewer.actor_id) return "匿名(自分の投稿)";
  return "匿名";
}
