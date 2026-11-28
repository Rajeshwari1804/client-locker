"use client";

import { useEffect, useState } from "react";
import { logoutAction } from "@/app/actions/auth";

type File = { id: string; name: string; file_type: string; file_size?: number; checklist_item?: string; created_at: string };
type Client = { id: string; name: string; industry: string };

export default function AuditorDashboard() {
  const [clients, setClients]       = useState<Client[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [files, setFiles]           = useState<File[]>([]);

  useEffect(() => {
    fetch("/api/clients").then((r) => r.json()).then((d) => setClients(d.clients ?? []));
  }, []);

  async function selectClient(id: string) {
    setSelectedId(id);
    const r = await fetch(`/api/clients/${id}/files`);
    if (r.ok) setFiles((await r.json()).files ?? []);
  }

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col text-slate-900">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-lg bg-slate-700 text-white font-bold flex items-center justify-center">CL</div>
            <div>
              <p className="font-bold">ClientLocker</p>
              <p className="text-xs text-slate-500">Auditor Dashboard (Read-Only)</p>
            </div>
          </div>
          <form action={logoutAction}>
            <button type="submit" className="text-xs bg-slate-100 border border-slate-300 px-3 py-1.5 rounded-lg hover:bg-slate-200">Sign out</button>
          </form>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Assigned Audit Clients</p>
          {clients.map((c) => (
            <button key={c.id} onClick={() => selectClient(c.id)}
              className={`w-full text-left p-3 rounded-xl border transition-all ${
                selectedId === c.id ? "border-slate-700 bg-slate-50" : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <p className="font-bold text-sm">{c.name}</p>
              <p className="text-xs text-slate-500">{c.industry}</p>
            </button>
          ))}
        </div>

        <div className="lg:col-span-8">
          {selectedId ? (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex justify-between">
                <h2 className="font-bold">{clients.find((c) => c.id === selectedId)?.name} — Files</h2>
                <span className="text-xs bg-slate-100 text-slate-600 px-2 py-1 rounded">View Only</span>
              </div>
              <div className="divide-y divide-slate-100">
                {files.map((f) => (
                  <div key={f.id} className="p-4">
                    <p className="font-semibold text-sm">{f.name}</p>
                    <p className="text-xs text-slate-500">
                      {f.checklist_item && <span className="mr-2 text-blue-700">📋 {f.checklist_item}</span>}
                      {new Date(f.created_at).toLocaleString()}
                    </p>
                  </div>
                ))}
                {files.length === 0 && <p className="p-6 text-sm text-center text-slate-500">No files.</p>}
              </div>
            </div>
          ) : (
            <div className="bg-white p-12 rounded-xl border border-slate-200 text-center text-slate-500 text-sm">Select a client.</div>
          )}
        </div>
      </main>
    </div>
  );
}
