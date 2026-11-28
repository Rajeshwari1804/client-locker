// GET /api/activity — partner-only activity log
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { supabaseAdmin } from "@/lib/supabase";

export async function GET() {
  const session = await getSession();
  if (!session || session.pendingOtp) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (session.role !== "partner") {
    return NextResponse.json({ error: "Forbidden: Only partners can view the activity log" }, { status: 403 });
  }

  const { data, error } = await supabaseAdmin
    .from("activity_log")
    .select(`
      id,
      action,
      blocked,
      created_at,
      user_id,
      file_id,
      client_id,
      users:user_id ( name, email ),
      files:file_id ( name ),
      clients:client_id ( name )
    `)
    .order("created_at", { ascending: false })
    .limit(500);

  if (error) return NextResponse.json({ error: "Failed to fetch log" }, { status: 500 });
  return NextResponse.json({ activity_log: data });
}
