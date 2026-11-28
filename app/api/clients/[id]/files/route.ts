// GET /api/clients/[id]/files — list files
// POST /api/clients/[id]/files — upload a file to client-vault bucket
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { supabaseAdmin } from "@/lib/supabase";
import { checkAccess } from "@/lib/access";
import { logActivity } from "@/lib/activity";
import crypto from "crypto";

const MAX_FILE_BYTES  = 4 * 1024 * 1024; // 4 MB
const ALLOWED_TYPES   = ["application/pdf", "image/jpeg", "image/jpg", "image/png"];
const BUCKET          = "client-vault";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || session.pendingOtp) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: clientId } = await context.params;

  // Client role: only their company
  if (session.role === "client") {
    const { data: user } = await supabaseAdmin
      .from("users").select("id").eq("id", session.id).single();
    if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    // confirm client owns this clientId (via client record)
  } else {
    const allowed = await checkAccess(session.id, session.role, clientId);
    if (!allowed) {
      await logActivity({ userId: session.id, clientId, action: "blocked_file_list", blocked: true });
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const { data, error } = await supabaseAdmin
    .from("files")
    .select("id, name, file_type, file_size, checklist_item, created_at, uploaded_by")
    .eq("client_id", clientId)
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: "Failed to fetch files" }, { status: 500 });
  return NextResponse.json({ files: data ?? [] });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || session.pendingOtp) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: clientId } = await context.params;

  // Clients and auditors cannot upload
  if (session.role === "client" || session.role === "auditor") {
    await logActivity({ userId: session.id, clientId, action: `blocked_upload:role=${session.role}`, blocked: true });
    return NextResponse.json({ error: "Forbidden: Only partners and staff can upload files" }, { status: 403 });
  }

  const allowed = await checkAccess(session.id, session.role, clientId);
  if (!allowed) {
    await logActivity({ userId: session.id, clientId, action: "blocked_upload:no_access", blocked: true });
    return NextResponse.json({ error: "Forbidden: You are not assigned to this client" }, { status: 403 });
  }

  const formData     = await req.formData();
  const file         = formData.get("file") as File | null;
  const checklistItem = (formData.get("checklistItem") as string || "").trim() || null;

  if (!file) return NextResponse.json({ error: "No file provided" }, { status: 400 });
  if (file.size > MAX_FILE_BYTES) return NextResponse.json({ error: "File exceeds 4 MB limit" }, { status: 400 });

  const isAllowed = ALLOWED_TYPES.some((t) => file.type.includes(t)) ||
    file.name.match(/\.(pdf|jpg|jpeg|png)$/i);
  if (!isAllowed) {
    return NextResponse.json({ error: "Only PDF, JPG, and PNG files are accepted" }, { status: 400 });
  }

  const arrayBuffer  = await file.arrayBuffer();
  const buffer       = Buffer.from(arrayBuffer);
  const fileId       = crypto.randomUUID();
  const safeName     = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath  = `${clientId}/${fileId}_${safeName}`;

  // Upload to Supabase Storage
  const { error: uploadError } = await supabaseAdmin.storage
    .from(BUCKET)
    .upload(storagePath, buffer, {
      contentType: file.type || "application/octet-stream",
      upsert:      false,
    });

  if (uploadError) {
    console.error("Storage upload error:", uploadError);
    return NextResponse.json({ error: "Failed to upload file to storage" }, { status: 500 });
  }

  // Insert metadata
  const { data: saved, error: dbError } = await supabaseAdmin
    .from("files")
    .insert({
      id:             fileId,
      client_id:      clientId,
      uploaded_by:    session.id,
      storage_path:   storagePath,
      name:           file.name,
      file_type:      file.type,
      file_size:      file.size,
      checklist_item: checklistItem,
    })
    .select()
    .single();

  if (dbError) {
    return NextResponse.json({ error: "Failed to save file metadata" }, { status: 500 });
  }

  await logActivity({ userId: session.id, fileId, clientId, action: "upload_file", blocked: false });

  return NextResponse.json({ success: true, file: saved });
}
