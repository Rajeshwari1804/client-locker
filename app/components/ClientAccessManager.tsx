"use client";

import { useState, useEffect } from "react";

interface StaffAccess {
  id: string;
  user_id: string;
  expires_at?: string | null;
  users?: {
    name: string;
    email: string;
    role: string;
  };
}

interface ClientAccessManagerProps {
  clientId: string;
  clientName: string;
  assignedStaff: StaffAccess[];
  onAccessChanged: () => void;
}

export default function ClientAccessManager({
  clientId,
  clientName,
  assignedStaff,
  onAccessChanged,
}: ClientAccessManagerProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Form state for adding staff
  const [allStaff, setAllStaff] = useState<Array<{ id: string; name: string; email: string; role: string }>>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [expiresAt, setExpiresAt] = useState<string>("");

  useEffect(() => {
    // Populate possible staff users for convenience
    // Default list from known team
    setAllStaff([
      { id: "priya@vaigaivel.com", name: "Priya Raman (Senior Staff)", email: "priya@vaigaivel.com", role: "staff" },
      { id: "karthik@vaigaivel.com", name: "Karthik Subramanian (Staff)", email: "karthik@vaigaivel.com", role: "staff" },
      { id: "meera@vaigaivel.com", name: "Meera Natarajan (Staff)", email: "meera@vaigaivel.com", role: "staff" },
      { id: "suresh@vaigaivel.com", name: "Suresh Kannan (Staff)", email: "suresh@vaigaivel.com", role: "staff" },
      { id: "ananya@vaigaivel.com", name: "Ananya Iyer (Staff)", email: "ananya@vaigaivel.com", role: "staff" },
      { id: "dinesh@vaigaivel.com", name: "Dinesh Kumar (Trainee)", email: "dinesh@vaigaivel.com", role: "staff" },
      { id: "auditor@raghavanca.com", name: "Raghavan CA (Auditor)", email: "auditor@raghavanca.com", role: "auditor" },
    ]);
  }, []);

  async function handleGrant(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedUserId) return;

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch("/api/access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: selectedUserId,
          client_id: clientId,
          expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to grant access");
      }

      setSuccess("Access granted successfully. Takes effect immediately.");
      setSelectedUserId("");
      setExpiresAt("");
      onAccessChanged();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error granting access");
    } finally {
      setLoading(false);
    }
  }

  async function handleRevoke(accessId: string, staffName: string) {
    if (!confirm(`Revoke access for ${staffName} immediately?`)) return;

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch(`/api/access/${accessId}`, {
        method: "DELETE",
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to revoke access");
      }

      setSuccess(`Access revoked for ${staffName}. Their next request will receive 403 Forbidden without logging out.`);
      onAccessChanged();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error revoking access");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
      <div className="flex justify-between items-center border-b border-slate-100 pb-3">
        <div>
          <h3 className="font-bold text-sm text-slate-800">
            Access Control · {clientName}
          </h3>
          <p className="text-xs text-slate-500">
            Add or remove staff &amp; auditor access. Changes apply immediately in real time.
          </p>
        </div>
        <span className="text-xs font-mono bg-purple-50 text-purple-700 px-2.5 py-1 rounded-md border border-purple-200 font-semibold">
          Partner Control
        </span>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs">
          {error}
        </div>
      )}
      {success && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs">
          {success}
        </div>
      )}

      {/* Currently assigned staff list */}
      <div className="space-y-2">
        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
          Authorized Team Members ({assignedStaff.length})
        </label>
        {assignedStaff.length === 0 ? (
          <p className="text-xs text-slate-500 italic py-2">No staff or auditor currently assigned to this client.</p>
        ) : (
          <div className="space-y-2">
            {assignedStaff.map((staff) => {
              const staffName = staff.users?.name || "Staff Member";
              const isExpired = staff.expires_at && new Date(staff.expires_at) < new Date();
              return (
                <div
                  key={staff.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200"
                >
                  <div>
                    <div className="flex items-center space-x-2">
                      <p className="text-sm font-semibold text-slate-900">{staffName}</p>
                      <span className="text-[10px] font-mono uppercase bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded">
                        {staff.users?.role || "staff"}
                      </span>
                      {isExpired && (
                        <span className="text-[10px] font-bold uppercase bg-red-100 text-red-700 px-1.5 py-0.5 rounded border border-red-200">
                          Expired
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{staff.users?.email || staff.user_id}</p>
                    {staff.expires_at && (
                      <p className="text-[11px] text-amber-700 mt-0.5">
                        Access Expiry: {new Date(staff.expires_at).toLocaleString()}
                      </p>
                    )}
                  </div>

                  <button
                    onClick={() => handleRevoke(staff.id, staffName)}
                    disabled={loading}
                    className="text-xs font-semibold text-red-600 hover:text-red-800 bg-red-50 hover:bg-red-100 border border-red-200 px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50"
                  >
                    Revoke Access
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Grant Access Form */}
      <form onSubmit={handleGrant} className="pt-4 border-t border-slate-100 space-y-3">
        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
          Grant New Access
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <select
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              required
              className="w-full text-xs border border-slate-300 rounded-lg p-2.5 bg-white text-slate-800 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">-- Select Team Member --</option>
              {allStaff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.email})
                </option>
              ))}
            </select>
          </div>

          <div>
            <input
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              placeholder="Expiry (Optional)"
              className="w-full text-xs border border-slate-300 rounded-lg p-2.5 bg-white text-slate-800 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading || !selectedUserId}
            className="px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold shadow-sm transition-colors"
          >
            {loading ? "Granting..." : "Assign Access"}
          </button>
        </div>
      </form>
    </div>
  );
}
