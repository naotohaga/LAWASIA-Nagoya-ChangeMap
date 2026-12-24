import { NextRequest, NextResponse } from "next/server";
import { getDb, newId } from "@/lib/db";
import { jsonError, requireUser } from "@/lib/api";
import { listCommitteeMembers, type CommitteeMember } from "@/lib/committeeRoster";

// フォーム用の関係者一覧
export async function GET() {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const db = getDb();
  const actors = db.prepare(
    `SELECT actor_id, actor_type, name, department, position FROM actors
     WHERE active_status = 1 ORDER BY actor_type, name`
  ).all();
  return NextResponse.json({ actors, members: listCommitteeMembers(db) });
}

export async function POST(req: NextRequest) {
  if (process.env.PUBLIC_VIEW_ONLY === "1") return jsonError("閲覧専用です", 403);
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const payload = await req.json().catch(() => null);
  const surname = typeof payload?.surname === "string" ? payload.surname.trim().replace(/先生$/, "").trim() : "";
  const givenName = typeof payload?.given_name === "string" ? payload.given_name.trim() : "";
  if (!surname || surname.length > 50 || givenName.length > 50 || /[\r\n\t]/.test(surname + givenName)) {
    return jsonError("名字と名前を確認してください", 400);
  }

  const db = getDb();
  const result = db.transaction(() => {
    const existing = db.prepare(
      "SELECT actor_id, surname, given_name FROM committee_members WHERE surname = ? AND given_name = ?"
    ).get(surname, givenName) as CommitteeMember | undefined;
    if (existing) return { member: existing, created: false };

    const actorId = newId("act_lawasia");
    db.prepare("INSERT INTO actors (actor_id, actor_type, name, position) VALUES (?, '個人', ?, '実行委員')")
      .run(actorId, surname + "先生");
    db.prepare("INSERT INTO committee_members (actor_id, surname, given_name) VALUES (?, ?, ?)")
      .run(actorId, surname, givenName);
    return { member: { actor_id: actorId, surname, given_name: givenName }, created: true };
  }).immediate();

  return NextResponse.json({ member: result.member }, { status: result.created ? 201 : 200 });
}
