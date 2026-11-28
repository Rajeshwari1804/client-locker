// POST /api/auth/magic — Generate a 15-minute magic link for a client email
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import crypto from "crypto";

export async function POST(req: NextRequest) {
  try {
    const { email } = await req.json();
    if (!email) return NextResponse.json({ error: "Email is required" }, { status: 400 });

    const { data: user } = await supabaseAdmin
      .from("users")
      .select("id, role")
      .eq("email", email.toLowerCase().trim())
      .eq("role", "client")
      .single();

    // Always return 200 to prevent email enumeration
    if (!user) {
      return NextResponse.json({ success: true, message: "If that email is registered, a magic link has been sent." });
    }

    const token     = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    await supabaseAdmin.from("magic_link_tokens").insert({
      user_id:    user.id,
      token,
      expires_at: expiresAt,
      used:       false,
    });

    const link = `${process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"}/login/magic?token=${token}`;
    console.log(`[DEV] Magic link for ${email}: ${link}`);

    return NextResponse.json({ success: true, message: "Magic link sent." });
  } catch {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
