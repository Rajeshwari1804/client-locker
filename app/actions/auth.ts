// app/actions/auth.ts  — Server Actions for authentication
"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import {
  createSessionToken,
  verifySessionToken,
} from "@/lib/auth";

const SESSION_COOKIE_NAME = "clientlocker_session";
const SESSION_DURATION_HOURS = 24;

function dashboardFor(role: string) {
  if (role === "partner") return "/partner/dashboard";
  if (role === "staff") return "/staff/dashboard";
  if (role === "client") return "/client/dashboard";
  if (role === "auditor") return "/auditor/dashboard";
  return "/dashboard";
}

// ─── Login ────────────────────────────────────────────────────────────────────

export async function loginAction(
  _prevState: string | null,
  formData: FormData
): Promise<string | null> {
  const email    = (formData.get("email") as string || "").trim().toLowerCase();
  const password = (formData.get("password") as string || "");

  if (!email || !password) return "Email and password are required.";

  // Look up user in the in-memory / file-based DB (no Supabase needed)
  const db = getDb();
  const user = db.people.find(
    (p) => p.email.toLowerCase() === email
  );

  if (!user || user.password !== password) {
    return "Invalid email or password.";
  }

  // Partners get a 2FA OTP screen
  if (user.role === "partner") {
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    // Store OTP in a temporary cookie (dev only — in prod this goes to email)
    const cookieStore = await cookies();
    cookieStore.set("cl_pending_otp", JSON.stringify({ userId: user.id, otp }), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 300, // 5 minutes
    });
    console.log(`[DEV] 2FA OTP for ${email}: ${otp}`);
    redirect("/login/otp");
  }

  // Set session cookie directly
  const token = createSessionToken(user.id);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DURATION_HOURS * 3600,
  });

  redirect(dashboardFor(user.role));
}

// ─── OTP Verify ───────────────────────────────────────────────────────────────

export async function verifyOtpAction(
  _prevState: string | null,
  formData: FormData
): Promise<string | null> {
  const cookieStore = await cookies();
  const pendingRaw = cookieStore.get("cl_pending_otp")?.value;
  if (!pendingRaw) redirect("/login");

  let pending: { userId: string; otp: string };
  try {
    pending = JSON.parse(pendingRaw);
  } catch {
    redirect("/login");
  }

  const code = (formData.get("code") as string || "").trim();
  if (code !== pending!.otp) {
    return "Invalid or expired code. Try logging in again.";
  }

  // Clear OTP cookie and set real session
  cookieStore.delete("cl_pending_otp");

  const db = getDb();
  const user = db.people.find((p) => p.id === pending!.userId);
  if (!user) redirect("/login");

  const token = createSessionToken(user!.id);
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DURATION_HOURS * 3600,
  });

  redirect(dashboardFor(user!.role));
}

// ─── Logout ───────────────────────────────────────────────────────────────────

export async function logoutAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
  redirect("/login");
}

// ─── Re-export verifySessionToken for middleware / getCurrentUser ──────────────

export { verifySessionToken };
