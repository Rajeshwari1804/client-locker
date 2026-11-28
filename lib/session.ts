import crypto from "crypto";
import { supabaseAdmin } from "./supabase";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";

const SESSION_COOKIE = "cl_session";
const AUTH_SECRET =
  process.env.AUTH_SECRET || "clientlocker-auth-secret-dev-only-replace-in-prod";
const SESSION_HOURS = 24;

// ─── Types ───────────────────────────────────────────────────────────────────

export type UserRole = "partner" | "staff" | "auditor" | "client";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  pendingOtp?: boolean; // set to true during 2FA challenge for partners
}

// ─── HMAC session signing ─────────────────────────────────────────────────────

function sign(data: string): string {
  return crypto.createHmac("sha256", AUTH_SECRET).update(data).digest("hex");
}

export function createSessionToken(user: SessionUser): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_HOURS * 3600;
  const payload = Buffer.from(JSON.stringify({ ...user, exp })).toString("base64url");
  const sig = sign(payload);
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): SessionUser | null {
  try {
    const [payload, sig] = token.split(".");
    if (!payload || !sig) return null;
    const expected = sign(payload);
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (data.exp < Math.floor(Date.now() / 1000)) return null;
    return data as SessionUser;
  } catch {
    return null;
  }
}

// ─── Cookie helpers ───────────────────────────────────────────────────────────

export async function setSession(user: SessionUser): Promise<void> {
  const token = createSessionToken(user);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
}

export async function clearSession(): Promise<void> {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

export async function getSession(): Promise<SessionUser | null> {
  try {
    const jar = await cookies();
    const token = jar.get(SESSION_COOKIE)?.value;
    if (!token) return null;
    return verifySessionToken(token);
  } catch {
    return null;
  }
}

// ─── Redirect target by role ──────────────────────────────────────────────────

export function dashboardFor(role: UserRole): string {
  switch (role) {
    case "partner":  return "/partner/dashboard";
    case "staff":    return "/staff/dashboard";
    case "auditor":  return "/auditor/dashboard";
    case "client":   return "/client/dashboard";
  }
}

// ─── Password helpers ─────────────────────────────────────────────────────────

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

// ─── Lookup user by email ─────────────────────────────────────────────────────

export async function getUserByEmail(email: string) {
  const { data, error } = await supabaseAdmin
    .from("users")
    .select("id, email, password_hash, role, name")
    .eq("email", email.toLowerCase().trim())
    .single();
  if (error || !data) return null;
  return data as { id: string; email: string; password_hash: string; role: UserRole; name: string };
}

// ─── 2FA OTP for partners ─────────────────────────────────────────────────────

export async function generateOtp(userId: string): Promise<string> {
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
  await supabaseAdmin.from("partner_2fa_codes").insert({
    user_id: userId,
    code,
    expires_at: expiresAt,
    used: false,
  });
  return code;
}

export async function verifyOtp(userId: string, code: string): Promise<boolean> {
  const { data } = await supabaseAdmin
    .from("partner_2fa_codes")
    .select("id, code, expires_at, used")
    .eq("user_id", userId)
    .eq("used", false)
    .order("created_at", { ascending: false })
    .limit(1)
    .single();

  if (!data) return false;
  if (data.used) return false;
  if (new Date(data.expires_at) < new Date()) return false;
  if (data.code !== code) return false;

  await supabaseAdmin
    .from("partner_2fa_codes")
    .update({ used: true })
    .eq("id", data.id);
  return true;
}
