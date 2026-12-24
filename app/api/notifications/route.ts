import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { jsonError, requireUser } from "@/lib/api";

// 自分宛の通知一覧
export async function GET() {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;
  const db = getDb();
  const notifications = db
    .prepare(
      `SELECT * FROM notifications WHERE recipient_actor_id = ?
       ORDER BY created_at DESC LIMIT 50`
    )
    .all(user.actor_id);
  const unread = db
    .prepare("SELECT COUNT(*) AS c FROM notifications WHERE recipient_actor_id = ? AND read_flag = 0")
    .get(user.actor_id) as { c: number };
  return NextResponse.json({ notifications, unread_count: unread.c });
}

// 既読化: { ids: [...] } または { all: true }
export async function PATCH(req: NextRequest) {
  if (process.env.PUBLIC_VIEW_ONLY === "1") return jsonError("閲覧専用です", 403);
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;
  const db = getDb();
  const body = await req.json();
  if (body.all) {
    db.prepare("UPDATE notifications SET read_flag = 1 WHERE recipient_actor_id = ?").run(user.actor_id);
  } else if (Array.isArray(body.ids) && body.ids.length > 0) {
    const stmt = db.prepare(
      "UPDATE notifications SET read_flag = 1 WHERE notification_id = ? AND recipient_actor_id = ?"
    );
    for (const nid of body.ids) stmt.run(nid, user.actor_id);
  }
  return NextResponse.json({ ok: true });
}
