"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { logoutAction } from "@/app/actions/auth";
import ClientAccessManager from "@/app/components/ClientAccessManager";
import LiveAccessWatcher from "@/app/components/LiveAccessWatcher";

type Client = {
  id: string; name: string; industry: string;
};

type File = {
  id: string; name: string; file_type: string; file_size?: number;
  checklist_item?: string; created_at: string;
};

type LogEntry = {
  id: string; action: string; blocked: boolean; created_at: string;
  users?: { name: string; email: string };
  files?: { name: string } | null;
  clients?: { name: string } | null;
};

type Staff = {
  id: string;
  user_id: string;
  expires_at?: string;
  users?: { name: string; email: string; role: string };
};

export default function PartnerDashboard() {
  const router = useRouter();
  const [clients, setClients]           = useState<Client[]>([]);
  const [selectedId, setSelectedId]     = useState<string | null>(null);
  const [files, setFiles]               = useState<File[]>([]);
  const [staff, setStaff]               = useState<Staff[]>([]);
  const [log, setLog]                   = useState<LogEntry[]>([]);
  const [tab, setTab]                   = useState<"clients" | "log">("clients");
  const [uploadFile, setUploadFile]     = useState<globalThis.File | null>(null);
  const [checklistItem, setChecklistItem] = useState("");
  const [uploading, setUploading]       = useState(false);
  const [uploadMsg, setUploadMsg]       = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [suggestion, setSuggestion]     = useState<string | null>(null);

  // Live Access Watcher: poll /api/clients every 30s
  const fetchClients = useCallback(async () => {
    const r = await fetch("/api/clients");
    if (r.status === 401) { router.push("/login"); return; }
    if (r.ok) {
      const d = await r.json();
      setClients(d.clients ?? []);
    }
  }, [router]);

  useEffect(() => {
    fetchClients();
    const interval = setInterval(fetchClients, 30_000);
    return () => clearInterval(interval);
  }, [fetchClients]);

  async function selectClient(id: string) {
    setSelectedId(id);
    setUploadMsg(null);
    setSuggestion(null);
    const r = await fetch(`/api/clients/${id}`);
    if (r.ok) {
      const d = await r.json();
      setFiles(d.files ?? []);
      setStaff(d.assigned_staff ?? []);
    }
  }

  async function fetchLog() {
    const r = await fetch("/api/activity");
    if (r.ok) setLog((await r.json()).activity_log ?? []);
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!uploadFile || !selectedId) return;
    setUploading(true); setUploadMsg(null);
    const fd = new FormData();
    fd.append("file", uploadFile);
    if (checklistItem) fd.append("checklistItem", checklistItem);
    const r = await fetch(`/api/clients/${selectedId}/files`, { method: "POST", body: fd });
    const d = await r.json();
    if (!r.ok) {
      setUploadMsg({ type: "err", msg: d.error });
    } else {
      setUploadMsg({ type: "ok", msg: `Uploaded "${uploadFile.name}" successfully!` });
      setUploadFile(null);
      setChecklistItem("");
      // AI suggestion
      const sr = await fetch(`/api/files/${d.file.id}/suggest`, { method: "POST" });
      if (sr.ok) setSuggestion((await sr.json()).suggestion);
      selectClient(selectedId);
    }
    setUploading(false);
  }

  async function generateLink(fileId: string) {
    const r = await fetch(`/api/files/${fileId}/link`, { method: "POST" });
    const d = await r.json();
    if (r.ok) {
      alert(`Download token (10 min): ${d.token}\n\nUse: GET /api/links/${d.token}`);
    } else {
      alert("Error: " + d.error);
    }
  }

  const selectedClient = clients.find((c) => c.id === selectedId);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-lg bg-blue-600 text-white font-bold flex items-center justify-center">CL</div>
            <div>
              <p className="font-bold text-slate-900 leading-tight">ClientLocker</p>
              <p className="text-xs text-slate-500">Partner Dashboard · Vaigai Vel & Associates</p>
            </div>
          </div>
          <form action={logoutAction}>
            <button type="submit" className="text-xs font-medium bg-slate-100 hover:bg-slate-200 border border-slate-300 px-3 py-1.5 rounded-lg">
              Sign out
            </button>
          </form>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6">
        {/* Tabs */}
        <div className="flex space-x-2 mb-6 border-b border-slate-200 pb-3">
          {(["clients", "log"] as const).map((t) => (
            <button
              key={t}
              onClick={() => { setTab(t); if (t === "log") fetchLog(); }}
              className={`px-4 py-2 text-sm font-semibold rounded-lg ${
                tab === t ? "bg-blue-600 text-white" : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {t === "clients" ? `All Clients (${clients.length})` : "Activity Audit Log"}
            </button>
          ))}
        </div>

        {tab === "log" && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="font-bold text-slate-900">Firm Activity Audit Log</h2>
              <p className="text-xs text-slate-500">Immutable record of all uploads, opens, downloads, blocks.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-xs divide-y divide-slate-200">
                <thead className="bg-slate-50 text-slate-600 uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="px-4 py-3 text-left">Time</th>
                    <th className="px-4 py-3 text-left">Person</th>
                    <th className="px-4 py-3 text-left">Action</th>
                    <th className="px-4 py-3 text-left">File</th>
                    <th className="px-4 py-3 text-left">Client</th>
                    <th className="px-4 py-3 text-left">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {log.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2 font-mono text-slate-500 whitespace-nowrap">{new Date(l.created_at).toLocaleString()}</td>
                      <td className="px-4 py-2 font-sans font-medium">{l.users?.name ?? "—"}</td>
                      <td className="px-4 py-2 text-slate-700">{l.action}</td>
                      <td className="px-4 py-2 text-slate-600">{l.files?.name ?? "—"}</td>
                      <td className="px-4 py-2 text-slate-600">{l.clients?.name ?? "—"}</td>
                      <td className="px-4 py-2">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${l.blocked ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700"}`}>
                          {l.blocked ? "BLOCKED" : "OK"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {log.length === 0 && <p className="p-8 text-center text-sm text-slate-500">No activity yet.</p>}
            </div>
          </div>
        )}

        {tab === "clients" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Client List */}
            <div className="lg:col-span-4 space-y-2">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  All Firm Clients
                </p>
                <LiveAccessWatcher onClientsChange={setClients} />
              </div>
              {clients.map((c) => (
                <button
                  key={c.id} onClick={() => selectClient(c.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-all ${
                    selectedId === c.id ? "border-blue-500 bg-blue-50" : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <p className="font-bold text-sm text-slate-900">{c.name}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{c.industry}</p>
                </button>
              ))}
            </div>

            {/* Right Panel */}
            <div className="lg:col-span-8 space-y-5">
              {selectedClient ? (
                <>
                  <div className="bg-white p-5 rounded-xl border border-slate-200">
                    <h2 className="text-xl font-black text-slate-900">{selectedClient.name}</h2>
                    <p className="text-xs text-slate-500">{selectedClient.industry}</p>
                  </div>

                  {/* Client Access Manager Component */}
                  <ClientAccessManager
                    clientId={selectedClient.id}
                    clientName={selectedClient.name}
                    assignedStaff={staff}
                    onAccessChanged={() => selectClient(selectedClient.id)}
                  />

                  {/* Upload */}
                  <div className="bg-blue-50/60 p-5 rounded-xl border border-blue-200">
                    <h3 className="font-bold text-sm text-blue-950 mb-3">Upload Client File (PDF/JPG/PNG ≤ 4MB)</h3>
                    {suggestion && (
                      <div className="mb-3 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                        🤖 AI Suggestion: <strong>{suggestion}</strong>
                        <button
                          onClick={() => setChecklistItem(suggestion!)}
                          className="ml-2 text-blue-600 underline"
                        >Use this</button>
                      </div>
                    )}
                    <form onSubmit={handleUpload} className="space-y-3">
                      {uploadMsg && (
                        <div className={`p-3 rounded-lg text-xs border ${uploadMsg.type === "ok" ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-red-50 border-red-200 text-red-800"}`}>
                          {uploadMsg.msg}
                        </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="file" accept=".pdf,.jpg,.jpeg,.png" required
                          onChange={(e) => { setUploadFile(e.target.files?.[0] ?? null); setSuggestion(null); }}
                          className="text-xs border border-slate-300 rounded-lg bg-white p-1 file:mr-2 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-blue-600 file:text-white hover:file:bg-blue-700"
                        />
                        <input
                          type="text" value={checklistItem}
                          onChange={(e) => setChecklistItem(e.target.value)}
                          placeholder="Checklist item (optional)"
                          className="text-xs border border-slate-300 rounded-lg px-3 py-2 bg-white"
                        />
                      </div>
                      <div className="flex justify-end">
                        <button type="submit" disabled={uploading || !uploadFile}
                          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold rounded-lg"
                        >
                          {uploading ? "Uploading…" : "Upload to Vault"}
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
                              <p className="font-semibold text-sm text-slate-900">{f.name}</p>
                              <p className="text-xs text-slate-500">
                                {f.checklist_item && <span className="mr-2 text-blue-700">📋 {f.checklist_item}</span>}
                                {new Date(f.created_at).toLocaleString()}
                                {f.file_size && ` · ${(f.file_size / 1024).toFixed(1)} KB`}
                              </p>
                            </div>
                            <button
                              onClick={() => generateLink(f.id)}
                              className="text-xs border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 rounded-lg font-semibold"
                            >
                              Get Link
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="bg-white p-12 rounded-xl border border-slate-200 text-center text-slate-500 text-sm">
                  Select a client from the left to view their files.
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
