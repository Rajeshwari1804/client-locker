// app/actions/auth.ts  — Server Actions for authentication
"use server";

import { redirect } from "next/navigation";
import {
  getUserByEmail,
  verifyPassword,
  setSession,
  clearSession,
  dashboardFor,
  generateOtp,
  verifyOtp,
  SessionUser,
} from "@/lib/session";
import { logActivity } from "@/lib/activity";

// ─── Login ────────────────────────────────────────────────────────────────────

export async function loginAction(
  _prevState: string | null,
  formData: FormData
): Promise<string | null> {
  const email    = (formData.get("email") as string || "").trim().toLowerCase();
  const password = (formData.get("password") as string || "");

  if (!email || !password) return "Email and password are required.";

  const user = await getUserByEmail(email);
  if (!user) return "Invalid email or password.";

  const ok = await verifyPassword(password, user.password_hash);
  if (!ok) {
    await logActivity({ userId: null, action: `failed_login:${email}`, blocked: true });
    return "Invalid email or password.";
  }

  await logActivity({ userId: user.id, action: "login", blocked: false });

  // Partners need 2FA — set a pending session and redirect to OTP screen
  if (user.role === "partner") {
    const otp = await generateOtp(user.id);
    // In production this would be emailed — log to console in dev
    console.log(`[DEV] 2FA OTP for ${email}: ${otp}`);

    const pendingSession: SessionUser = {
      id:         user.id,
      email:      user.email,
      name:       user.name,
      role:       user.role,
      pendingOtp: true,
    };
    await setSession(pendingSession);
    redirect("/login/otp");
  }

  await setSession({ id: user.id, email: user.email, name: user.name, role: user.role });
  redirect(dashboardFor(user.role));
}

// ─── OTP Verify ───────────────────────────────────────────────────────────────

export async function verifyOtpAction(
  _prevState: string | null,
  formData: FormData
): Promise<string | null> {
  const { getSession } = await import("@/lib/session");
  const session = await getSession();
  if (!session || !session.pendingOtp) {
    redirect("/login");
  }

  const code = (formData.get("code") as string || "").trim();
  const valid = await verifyOtp(session.id, code);
  if (!valid) {
    await logActivity({ userId: session.id, action: "failed_otp", blocked: true });
    return "Invalid or expired code. Try logging in again.";
  }

  await logActivity({ userId: session.id, action: "otp_verified", blocked: false });
  await setSession({ id: session.id, email: session.email, name: session.name, role: session.role });
  redirect(dashboardFor(session.role));
}

// ─── Logout ───────────────────────────────────────────────────────────────────

export async function logoutAction(): Promise<void> {
  await clearSession();
  redirect("/login");
}
