import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({ passcode_required: !!process.env.SITE_PASSCODE });
}
