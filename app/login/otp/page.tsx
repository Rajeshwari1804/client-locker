"use client";

import { useActionState } from "react";
import { verifyOtpAction } from "@/app/actions/auth";

export default function OtpPage() {
  const [error, formAction, isPending] = useActionState(verifyOtpAction, null);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-purple-600 text-white font-bold text-2xl shadow-md">🔐</div>
          <h2 className="mt-4 text-2xl font-extrabold text-slate-900">Partner Two-Step Login</h2>
          <p className="mt-1 text-sm text-slate-500">
            A 6-digit code was sent to your registered email. Check the server console in development.
          </p>
        </div>

        <div className="mt-8 bg-white py-8 px-4 shadow sm:rounded-xl sm:px-10 border border-slate-200">
          <form action={formAction} className="space-y-5">
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>
            )}
            <div>
              <label className="block text-sm font-medium text-slate-700">6-Digit Code</label>
              <input
                name="code" type="text" required maxLength={6} pattern="[0-9]{6}"
                className="mt-1 block w-full px-3 py-3 border border-slate-300 rounded-lg text-center text-2xl font-mono tracking-widest focus:outline-none focus:ring-purple-500 focus:border-purple-500"
                placeholder="000000"
              />
            </div>
            <button
              type="submit" disabled={isPending}
              className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 transition-colors"
            >
              {isPending ? "Verifying…" : "Verify & Sign In"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
