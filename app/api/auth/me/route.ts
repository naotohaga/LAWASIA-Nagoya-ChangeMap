import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({ user, public_view_only: process.env.PUBLIC_VIEW_ONLY === "1" });
}
