// POST /api/access — Grant client access to a user
// DELETE /api/access/[id] — Revoke access immediately
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { grantAccess } from "@/lib/access";
import { logActivity } from "@/lib/activity";

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || session.pendingOtp) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.role !== "partner") return NextResponse.json({ error: "Forbidden: Partners only" }, { status: 403 });

  const { user_id, client_id, expires_at } = await req.json();
  if (!user_id || !client_id) return NextResponse.json({ error: "user_id and client_id are required" }, { status: 400 });

  await grantAccess(user_id, client_id, session.id, expires_at);
  await logActivity({ userId: session.id, clientId: client_id, action: `grant_access:user=${user_id}`, blocked: false });

  return NextResponse.json({ success: true });
}
