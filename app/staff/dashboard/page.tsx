"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { logoutAction } from "@/app/actions/auth";
import LiveAccessWatcher from "@/app/components/LiveAccessWatcher";

type Client = { id: string; name: string; industry: string };
type File   = { id: string; name: string; file_type: string; file_size?: number; checklist_item?: string; created_at: string };

export default function StaffDashboard() {
  const router = useRouter();
  const [clients, setClients]       = useState<Client[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [files, setFiles]           = useState<File[]>([]);
  const [uploadFile, setUploadFile] = useState<globalThis.File | null>(null);
  const [checklistItem, setChecklistItem] = useState("");
  const [uploading, setUploading]   = useState(false);
  const [msg, setMsg]               = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [suggestion, setSuggestion] = useState<string | null>(null);

  const fetchClients = useCallback(async () => {
    const r = await fetch("/api/clients");
    if (r.status === 401) { router.push("/login"); return; }
    if (r.ok) setClients((await r.json()).clients ?? []);
  }, [router]);

  useEffect(() => {
    fetchClients();
    const interval = setInterval(fetchClients, 30_000); // Live Access Watcher
    return () => clearInterval(interval);
  }, [fetchClients]);

  async function selectClient(id: string) {
    setSelectedId(id); setMsg(null); setSuggestion(null);
    const r = await fetch(`/api/clients/${id}/files`);
    if (r.ok) setFiles((await r.json()).files ?? []);
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!uploadFile || !selectedId) return;
    setUploading(true); setMsg(null);
    const fd = new FormData();
    fd.append("file", uploadFile);
    if (checklistItem) fd.append("checklistItem", checklistItem);
    const r = await fetch(`/api/clients/${selectedId}/files`, { method: "POST", body: fd });
    const d = await r.json();
    if (!r.ok) {
      setMsg({ type: "err", text: d.error });
    } else {
      setMsg({ type: "ok", text: `Uploaded "${uploadFile.name}"!` });
      setUploadFile(null); setChecklistItem("");
      const sr = await fetch(`/api/files/${d.file.id}/suggest`, { method: "POST" });
      if (sr.ok) setSuggestion((await sr.json()).suggestion);
      selectClient(selectedId);
    }
    setUploading(false);
  }

  async function generateLink(fileId: string) {
    const r = await fetch(`/api/files/${fileId}/link`, { method: "POST" });
    const d = await r.json();
    if (r.ok) alert(`Token (10 min):\n${d.token}\n\nGET /api/links/${d.token}`);
    else alert("Error: " + d.error);
  }

  const selectedName = clients.find((c) => c.id === selectedId)?.name;

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col text-slate-900">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-lg bg-blue-600 text-white font-bold flex items-center justify-center">CL</div>
            <div>
              <p className="font-bold">ClientLocker</p>
              <p className="text-xs text-slate-500">Staff Dashboard</p>
            </div>
          </div>
          <form action={logoutAction}>
            <button type="submit" className="text-xs bg-slate-100 hover:bg-slate-200 border border-slate-300 px-3 py-1.5 rounded-lg">Sign out</button>
          </form>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Client List */}
        <div className="lg:col-span-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">My Assigned Clients</p>
            <LiveAccessWatcher onClientsChange={setClients} />
          </div>
          <div className="space-y-2">
            {clients.map((c) => (
              <button key={c.id} onClick={() => selectClient(c.id)}
                className={`w-full text-left p-3 rounded-xl border transition-all ${
                  selectedId === c.id ? "border-blue-500 bg-blue-50" : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <p className="font-bold text-sm">{c.name}</p>
                <p className="text-xs text-slate-500">{c.industry}</p>
              </button>
            ))}
            {clients.length === 0 && <p className="text-sm text-slate-500">No clients assigned.</p>}
          </div>
        </div>

        {/* Right Panel */}
        <div className="lg:col-span-8 space-y-5">
          {selectedId && selectedName ? (
            <>
              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <h2 className="text-xl font-black">{selectedName}</h2>
              </div>

              {/* Upload Form */}
              <div className="bg-blue-50/60 p-5 rounded-xl border border-blue-200">
                <h3 className="font-bold text-sm text-blue-950 mb-2">Upload File (PDF/JPG/PNG ≤ 4MB)</h3>
                {suggestion && (
                  <div className="mb-3 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                    🤖 AI Suggestion: <strong>{suggestion}</strong>
                    <button onClick={() => setChecklistItem(suggestion!)} className="ml-2 text-blue-600 underline">Use</button>
                  </div>
                )}
                <form onSubmit={handleUpload} className="space-y-3">
                  {msg && (
                    <div className={`p-2.5 text-xs rounded-lg border ${msg.type === "ok" ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-red-50 border-red-200 text-red-800"}`}>
                      {msg.text}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input type="file" accept=".pdf,.jpg,.jpeg,.png" required
                      onChange={(e) => { setUploadFile(e.target.files?.[0] ?? null); setSuggestion(null); }}
                      className="text-xs border border-slate-300 rounded-lg p-1 bg-white file:mr-2 file:py-1.5 file:px-3 file:border-0 file:text-xs file:font-semibold file:bg-blue-600 file:text-white file:rounded-md"
                    />
                    <input type="text" value={checklistItem} onChange={(e) => setChecklistItem(e.target.value)}
                      placeholder="Checklist item (optional)"
                      className="text-xs border border-slate-300 rounded-lg px-3 py-2 bg-white"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button type="submit" disabled={uploading || !uploadFile}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold rounded-lg"
                    >
                      {uploading ? "Uploading…" : "Upload"}
                    </button>
                  </div>
                </form>
              </div>

              {/* Files */}
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200">
                  <h3 className="font-bold text-slate-900">Files ({files.length})</h3>
                </div>
                {files.length === 0 ? (
                  <p className="p-6 text-sm text-center text-slate-500">No files yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {files.map((f) => (
                      <div key={f.id} className="p-4 flex items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-sm">{f.name}</p>
                          <p className="text-xs text-slate-500">
                            {f.checklist_item && <span className="mr-2 text-blue-700">📋 {f.checklist_item}</span>}
                            {new Date(f.created_at).toLocaleString()}
                          </p>
                        </div>
                        <button onClick={() => generateLink(f.id)}
                          className="text-xs border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 rounded-lg font-semibold"
                        >Get Link</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="bg-white p-12 rounded-xl border border-slate-200 text-center text-slate-500 text-sm">
              Select a client to view their files.
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
