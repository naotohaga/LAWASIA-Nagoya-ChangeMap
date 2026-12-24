import { NextResponse } from "next/server";
import { getCurrentUser } from "./auth";
import type { Actor } from "./types";

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

// ログイン必須APIの共通処理。未ログインなら401レスポンスを返す。
export async function requireUser(): Promise<{ user: Actor } | { error: NextResponse }> {
  const user = await getCurrentUser();
  if (!user) return { error: jsonError("ログインが必要です", 401) };
  return { user };
}
