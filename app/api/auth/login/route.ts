import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { ADMIN_ACTOR_ID, adminSessionToken, AUTH_COOKIE, equalSecret, GENERAL_ACTOR_ID, getCurrentUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";

export async function POST(req: NextRequest) {
  if (process.env.PUBLIC_VIEW_ONLY === "1") return jsonError("閲覧専用です", 403);
  const body = await req.json().catch(() => null);
  const mode = body?.mode;
  if (mode !== "general" && mode !== "admin") {
    return jsonError("利用モードを選択してください", 400);
  }

  // SITE_PASSCODE が設定されている場合は合言葉を要求する(外部公開時の入口ガード)
  const sitePasscode = process.env.SITE_PASSCODE;
  if (sitePasscode && !equalSecret(body.passcode, sitePasscode) && !(await getCurrentUser())) {
    return jsonError("合言葉が正しくありません", 401);
  }

  let session = GENERAL_ACTOR_ID;
  if (mode === "admin") {
    const password = process.env.ADMIN_PASSWORD;
    const token = adminSessionToken();
    if (!password || !token) return jsonError("管理者用の設定がありません", 503);
    if (!equalSecret(body.password, password)) return jsonError("パスワードが正しくありません", 401);
    session = token;
  }

  const db = getDb();
  const actor = db
    .prepare(
      "SELECT actor_id, name, role FROM actors WHERE actor_id = ? AND role = ? AND actor_type = '個人' AND active_status = 1"
    )
    .get(mode === "admin" ? ADMIN_ACTOR_ID : GENERAL_ACTOR_ID, mode) as { actor_id: string } | undefined;
  if (!actor) return jsonError("ユーザーが見つかりません", 404);

  const res = NextResponse.json({ user: actor });
  res.cookies.set(AUTH_COOKIE, session, { httpOnly: true, sameSite: "lax", path: "/" });
  return res;
}
