// GET /api/clients — returns only clients the current user can access
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { supabaseAdmin } from "@/lib/supabase";
import { getAccessibleClientIds } from "@/lib/access";
import { logActivity } from "@/lib/activity";

export async function GET() {
  const session = await getSession();
  if (!session || session.pendingOtp) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Clients use their own dashboard route
  if (session.role === "client") {
    await logActivity({ userId: session.id, action: "list_clients_as_client", blocked: true });
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const accessible = await getAccessibleClientIds(session.id, session.role);

  let query = supabaseAdmin.from("clients").select("id, name, industry, created_at");
  if (accessible !== "all") {
    if (accessible.length === 0) return NextResponse.json({ clients: [] });
    query = query.in("id", accessible);
  }

  const { data, error } = await query.order("name");
  if (error) return NextResponse.json({ error: "Failed to fetch clients" }, { status: 500 });

  return NextResponse.json({ clients: data });
}
