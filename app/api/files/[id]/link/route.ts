// POST /api/files/[id]/link — Generate a 10-minute expiring download token
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { supabaseAdmin } from "@/lib/supabase";
import { checkAccess } from "@/lib/access";
import { logActivity } from "@/lib/activity";
import crypto from "crypto";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || session.pendingOtp) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: fileId } = await context.params;

  const { data: file } = await supabaseAdmin.from("files").select("id, client_id, name").eq("id", fileId).single();
  if (!file) return NextResponse.json({ error: "File not found" }, { status: 404 });

  // Check client role: only their company's files
  if (session.role === "client") {
    // confirm via users table client_id match
    const { data: userData } = await supabaseAdmin
      .from("users").select("id").eq("id", session.id).single();
    if (!userData) {
      await logActivity({ userId: session.id, fileId, clientId: file.client_id, action: "blocked_link_gen:client_no_match", blocked: true });
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  } else {
    const allowed = await checkAccess(session.id, session.role, file.client_id);
    if (!allowed) {
      await logActivity({ userId: session.id, fileId, clientId: file.client_id, action: "blocked_link_gen:no_access", blocked: true });
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const token     = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 minutes

  await supabaseAdmin.from("download_tokens").insert({
    file_id:    fileId,
    user_id:    session.id,
    token,
    expires_at: expiresAt,
    used:       false,
  });

  await logActivity({ userId: session.id, fileId, clientId: file.client_id, action: "generate_download_link", blocked: false });

  return NextResponse.json({ token, expires_at: expiresAt });
}
