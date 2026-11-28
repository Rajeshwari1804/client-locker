"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { logoutAction } from "@/app/actions/auth";

type File = { id: string; name: string; file_type: string; file_size?: number; checklist_item?: string; created_at: string };

export default function ClientDashboard() {
  const router = useRouter();
  const [files, setFiles]       = useState<File[]>([]);
  const [clientName, setName]   = useState("My Files");
  const [loading, setLoading]   = useState(true);

  const fetchFiles = useCallback(async () => {
    const me = await fetch("/api/auth/me");
    if (me.status === 401) { router.push("/login"); return; }
    if (me.ok) {
      const { user } = await me.json();
      setName(user.name);
    }
    // Clients have a dedicated route — reuse the shared /api/clients/[id]/files using their client_id
    // This is handled by the backend me route returning client_id
    const meData = await (await fetch("/api/auth/me")).json();
    if (!meData?.user?.client_id) return;

    const r = await fetch(`/api/clients/${meData.user.client_id}/files`);
    if (r.ok) setFiles((await r.json()).files ?? []);
    setLoading(false);
  }, [router]);

  useEffect(() => { fetchFiles(); }, [fetchFiles]);

  async function getLink(fileId: string) {
    const r = await fetch(`/api/files/${fileId}/link`, { method: "POST" });
    const d = await r.json();
    if (r.ok) {
      const lr = await fetch(`/api/links/${d.token}`);
      const ld = await lr.json();
      if (lr.ok) window.open(ld.url, "_blank");
      else alert("Error: " + ld.error);
    } else alert("Error: " + d.error);
  }

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col text-slate-900">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white font-bold flex items-center justify-center">CL</div>
            <div>
              <p className="font-bold">ClientLocker</p>
              <p className="text-xs text-slate-500">Your Private File Vault</p>
            </div>
          </div>
          <form action={logoutAction}>
            <button type="submit" className="text-xs bg-slate-100 border border-slate-300 px-3 py-1.5 rounded-lg hover:bg-slate-200">Sign out</button>
          </form>
        </div>
      </header>

      <main className="flex-1 max-w-4xl mx-auto px-4 py-6 space-y-5">
        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">Client Vault</span>
          <h1 className="text-2xl font-black mt-1">{clientName}</h1>
          <p className="text-xs text-slate-500">Your documents are stored securely. Only you can open them.</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="font-bold">Your Documents ({files.length})</h2>
          </div>
          {loading ? (
            <p className="p-8 text-center text-sm text-slate-500">Loading…</p>
          ) : files.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">No documents have been shared with you yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {files.map((f) => (
                <div key={f.id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-sm">{f.name}</p>
                    <p className="text-xs text-slate-500">
                      {f.checklist_item && <span className="mr-2 text-blue-700">📋 {f.checklist_item}</span>}
                      {new Date(f.created_at).toLocaleString()}
                      {f.file_size && ` · ${(f.file_size / 1024).toFixed(1)} KB`}
                    </p>
                  </div>
                  <button onClick={() => getLink(f.id)}
                    className="text-xs border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 px-3 py-1.5 rounded-lg font-semibold"
                  >
                    Open File
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
