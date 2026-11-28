// GET /api/clients/[id] — single client detail with files and checklist
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { supabaseAdmin } from "@/lib/supabase";
import { checkAccess } from "@/lib/access";
import { logActivity } from "@/lib/activity";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || session.pendingOtp) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: clientId } = await context.params;

  // Client role: only their own company
  if (session.role === "client") {
    await logActivity({ userId: session.id, clientId, action: "client_tried_generic_route", blocked: true });
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const allowed = await checkAccess(session.id, session.role, clientId);
  if (!allowed) {
    await logActivity({ userId: session.id, clientId, action: `blocked_client_access`, blocked: true });
    return NextResponse.json({ error: "Forbidden: You are not assigned to this client" }, { status: 403 });
  }

  const { data: client } = await supabaseAdmin.from("clients").select("*").eq("id", clientId).single();
  if (!client) return NextResponse.json({ error: "Client not found" }, { status: 404 });

  const { data: files } = await supabaseAdmin
    .from("files")
    .select("id, name, file_type, file_size, checklist_item, created_at, uploaded_by")
    .eq("client_id", clientId)
    .order("created_at", { ascending: false });

  const { data: assignedStaff } = await supabaseAdmin
    .from("client_access")
    .select("id, user_id, expires_at, users(name, email, role)")
    .eq("client_id", clientId);

  return NextResponse.json({ client, files: files ?? [], assigned_staff: assignedStaff ?? [] });
}
