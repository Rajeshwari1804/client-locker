// GET /api/links/[token] — Validate token and return a signed Supabase storage URL
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { supabaseAdmin } from "@/lib/supabase";
import { checkAccess } from "@/lib/access";
import { logActivity } from "@/lib/activity";

const BUCKET = "client-vault";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const session = await getSession();
  if (!session || session.pendingOtp) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { token } = await context.params;
  const now = new Date().toISOString();

  const { data: tokenRow } = await supabaseAdmin
    .from("download_tokens")
    .select("id, file_id, user_id, expires_at, used")
    .eq("token", token)
    .single();

  if (!tokenRow) {
    await logActivity({ userId: session.id, action: "invalid_download_token", blocked: true });
    return NextResponse.json({ error: "Invalid token" }, { status: 403 });
  }

  if (tokenRow.used) {
    await logActivity({ userId: session.id, fileId: tokenRow.file_id, action: "used_download_token", blocked: true });
    return NextResponse.json({ error: "This link has already been used" }, { status: 403 });
  }

  if (tokenRow.expires_at < now) {
    await logActivity({ userId: session.id, fileId: tokenRow.file_id, action: "expired_download_token", blocked: true });
    return NextResponse.json({ error: "Link has expired. Please generate a new one." }, { status: 403 });
  }

  // Confirm requesting user still has access to the client
  const { data: file } = await supabaseAdmin
    .from("files").select("id, client_id, storage_path").eq("id", tokenRow.file_id).single();

  if (!file) return NextResponse.json({ error: "File not found" }, { status: 404 });

  const hasAccess = session.role === "client"
    ? true // client access verified via magic link; could add client_id check here
    : await checkAccess(session.id, session.role, file.client_id);

  if (!hasAccess) {
    await logActivity({ userId: session.id, fileId: file.id, clientId: file.client_id, action: "blocked_download:access_revoked", blocked: true });
    return NextResponse.json({ error: "Forbidden: Access has been revoked" }, { status: 403 });
  }

  // Mark token used
  await supabaseAdmin.from("download_tokens").update({ used: true }).eq("id", tokenRow.id);

  // Generate signed URL (1 minute — the user is already authenticated)
  const { data: signedData, error: signError } = await supabaseAdmin.storage
    .from(BUCKET)
    .createSignedUrl(file.storage_path, 60);

  if (signError || !signedData) {
    return NextResponse.json({ error: "Could not generate download URL" }, { status: 500 });
  }

  await logActivity({ userId: session.id, fileId: file.id, clientId: file.client_id, action: "download_file", blocked: false });

  return NextResponse.json({ url: signedData.signedUrl });
}
