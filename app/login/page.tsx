"use client";

import { useActionState, useState } from "react";
import { loginAction } from "@/app/actions/auth";

export default function LoginPage() {
  const [error, formAction, isPending] = useActionState(loginAction, null);
  const [mode, setMode] = useState<"password" | "magic">("password");

  // Magic link state
  const [magicEmail, setMagicEmail] = useState("");
  const [magicLoading, setMagicLoading] = useState(false);
  const [magicMsg, setMagicMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const fill = (email: string, password: string) => {
    setMode("password");
    const f = document.getElementById("login-form") as HTMLFormElement;
    if (f) {
      (f.elements.namedItem("email") as HTMLInputElement).value = email;
      (f.elements.namedItem("password") as HTMLInputElement).value = password;
    }
  };

  async function handleMagicSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMagicLoading(true);
    setMagicMsg(null);
    try {
      const res = await fetch("/api/auth/magic", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: magicEmail }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send link");
      setMagicMsg({
        type: "ok",
        text: "Magic link generated! Check your email or check the server terminal console in development.",
      });
    } catch (err: unknown) {
      setMagicMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Something went wrong",
      });
    } finally {
      setMagicLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8 text-slate-900">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-blue-600 text-white font-bold text-2xl shadow-md">
          CL
        </div>
        <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900">ClientLocker</h2>
        <p className="mt-1 text-sm text-slate-500">Vaigai Vel &amp; Associates · Secure Accounting File Locker</p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow sm:rounded-xl sm:px-10 border border-slate-200">
          {/* Mode Switcher */}
          <div className="flex border-b border-slate-200 mb-6">
            <button
              type="button"
              onClick={() => setMode("password")}
              className={`flex-1 py-2 text-xs font-bold text-center border-b-2 transition-colors ${
                mode === "password"
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-slate-500 hover:text-slate-700"
              }`}
            >
              Password Login
            </button>
            <button
              type="button"
              onClick={() => setMode("magic")}
              className={`flex-1 py-2 text-xs font-bold text-center border-b-2 transition-colors ${
                mode === "magic"
                  ? "border-emerald-600 text-emerald-600"
                  : "border-transparent text-slate-500 hover:text-slate-700"
              }`}
            >
              Client Magic Link
            </button>
          </div>

          {mode === "password" ? (
            <form id="login-form" action={formAction} className="space-y-5">
              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                  {error}
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-slate-700">Email</label>
                <input
                  name="email"
                  type="email"
                  required
                  className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-lg shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  placeholder="name@vaigaivel.com"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Password</label>
                <input
                  name="password"
                  type="password"
                  required
                  className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-lg shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  placeholder="••••••••"
                />
              </div>
              <button
                type="submit"
                disabled={isPending}
                className="w-full flex justify-center py-2.5 px-4 border border-transparent rounded-lg shadow-sm text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {isPending ? "Signing in…" : "Sign in"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleMagicSubmit} className="space-y-4">
              {magicMsg && (
                <div
                  className={`p-3 rounded-lg text-xs border ${
                    magicMsg.type === "ok"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-red-50 border-red-200 text-red-700"
                  }`}
                >
                  {magicMsg.text}
                </div>
              )}
              <p className="text-xs text-slate-500">
                Passwordless login for client accounts. Enter your registered client email to receive a 15-minute one-time link.
              </p>
              <div>
                <label className="block text-sm font-medium text-slate-700">Client Email</label>
                <input
                  type="email"
                  required
                  value={magicEmail}
                  onChange={(e) => setMagicEmail(e.target.value)}
                  className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-lg shadow-sm focus:outline-none focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                  placeholder="client1@maduraispices.com"
                />
              </div>
              <button
                type="submit"
                disabled={magicLoading || !magicEmail}
                className="w-full flex justify-center py-2.5 px-4 rounded-lg shadow-sm text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 transition-colors"
              >
                {magicLoading ? "Sending Link…" : "Send 15-Minute Magic Link"}
              </button>
            </form>
          )}

          {/* Quick test logins */}
          <div className="mt-6 pt-5 border-t border-slate-200">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider text-center mb-3">One-Click Demo Logins</p>
            <div className="grid grid-cols-1 gap-2">
              {[
                { label: "Partner: Kavitha Vel", badge: "All + Log + 2FA", badgeColor: "purple", email: "kavitha@vaigaivel.com", pw: "Partner123!" },
                { label: "Staff: Priya Raman",   badge: "Assigned Clients", badgeColor: "blue", email: "priya@vaigaivel.com", pw: "Staff123!" },
                { label: "Trainee: Dinesh Kumar", badge: "2 Clients Only", badgeColor: "amber", email: "dinesh@vaigaivel.com", pw: "Staff123!" },
                { label: "Client: Madurai Spices", badge: "Own Files Only", badgeColor: "emerald", email: "client1@maduraispices.com", pw: "Client123!" },
                { label: "Auditor: Raghavan CA", badge: "View Assigned", badgeColor: "slate", email: "auditor@raghavanca.com", pw: "Auditor123!" },
              ].map((d) => (
                <button
                  key={d.email}
                  type="button"
                  onClick={() => fill(d.email, d.pw)}
                  className={`w-full text-left px-3 py-2 text-xs rounded-lg border flex justify-between items-center transition-colors
                    ${d.badgeColor === "purple"  ? "border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-900" :
                      d.badgeColor === "blue"    ? "border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-900" :
                      d.badgeColor === "amber"   ? "border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900" :
                      d.badgeColor === "emerald" ? "border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-900" :
                                                   "border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-900"}`}
                >
                  <span className="font-semibold">{d.label}</span>
                  <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded
                    ${d.badgeColor === "purple"  ? "bg-purple-200 text-purple-800" :
                      d.badgeColor === "blue"    ? "bg-blue-200 text-blue-800" :
                      d.badgeColor === "amber"   ? "bg-amber-200 text-amber-800" :
                      d.badgeColor === "emerald" ? "bg-emerald-200 text-emerald-800" :
                                                   "bg-slate-200 text-slate-800"}`}
                  >
                    {d.badge}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
