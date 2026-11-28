// POST /api/files/[id]/confirm — Save confirmed checklist item to files.checklist_item
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { supabaseAdmin } from "@/lib/supabase";
import { checkAccess } from "@/lib/access";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || session.pendingOtp) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: fileId } = await context.params;
  const { checklist_item } = await req.json();

  if (!checklist_item) return NextResponse.json({ error: "checklist_item is required" }, { status: 400 });

  const { data: file } = await supabaseAdmin.from("files").select("id, client_id").eq("id", fileId).single();
  if (!file) return NextResponse.json({ error: "File not found" }, { status: 404 });

  if (session.role !== "partner") {
    const allowed = await checkAccess(session.id, session.role, file.client_id);
    if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await supabaseAdmin.from("files").update({ checklist_item }).eq("id", fileId);
  return NextResponse.json({ success: true, checklist_item });
}
