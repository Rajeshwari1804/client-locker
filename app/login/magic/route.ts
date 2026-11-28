// Magic link validate route: GET /app/login/magic/route.ts
// Validates token and creates session
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { setSession } from "@/lib/session";
import { logActivity } from "@/lib/activity";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  if (!token) {
    return NextResponse.redirect(new URL("/login?error=invalid_token", req.url));
  }

  const now = new Date().toISOString();

  const { data, error } = await supabaseAdmin
    .from("magic_link_tokens")
    .select("id, user_id, expires_at, used")
    .eq("token", token)
    .single();

  if (error || !data || data.used || data.expires_at < now) {
    await logActivity({ userId: null, action: `magic_link_failed:${token}`, blocked: true });
    return NextResponse.redirect(new URL("/login?error=expired_or_used", req.url));
  }

  // Mark used
  await supabaseAdmin.from("magic_link_tokens").update({ used: true }).eq("id", data.id);

  // Fetch user
  const { data: user, error: ue } = await supabaseAdmin
    .from("users")
    .select("id, email, name, role")
    .eq("id", data.user_id)
    .single();

  if (ue || !user || user.role !== "client") {
    return NextResponse.redirect(new URL("/login?error=invalid_user", req.url));
  }

  await setSession({ id: user.id, email: user.email, name: user.name, role: user.role });
  await logActivity({ userId: user.id, action: "magic_link_login", blocked: false });

  return NextResponse.redirect(new URL("/client/dashboard", req.url));
}
