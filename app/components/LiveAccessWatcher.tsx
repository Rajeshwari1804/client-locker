"use client";

import { useEffect, useState, useCallback, useRef } from "react";

export interface WatcherClient {
  id: string;
  name: string;
  industry: string;
}

interface LiveAccessWatcherProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onClientsChange: (clients: any[]) => void;
  intervalMs?: number;
}

export default function LiveAccessWatcher({
  onClientsChange,
  intervalMs = 30000,
}: LiveAccessWatcherProps) {
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [isPolling, setIsPolling] = useState(false);
  const [activeCount, setActiveCount] = useState<number | null>(null);
  const onClientsChangeRef = useRef(onClientsChange);

  useEffect(() => {
    onClientsChangeRef.current = onClientsChange;
  }, [onClientsChange]);

  const pollClients = useCallback(async () => {
    setIsPolling(true);
    try {
      const res = await fetch("/api/clients");
      if (res.ok) {
        const data = await res.json();
        const clientList = data.clients || [];
        setActiveCount(clientList.length);
        onClientsChangeRef.current(clientList);
        setLastSync(new Date());
      }
    } catch (err) {
      console.warn("LiveAccessWatcher sync failed:", err);
    } finally {
      setIsPolling(false);
    }
  }, []);

  useEffect(() => {
    setLastSync(new Date());
    const timer = setTimeout(() => {
      pollClients();
    }, 100);

    const interval = setInterval(() => {
      pollClients();
    }, intervalMs);

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, [pollClients, intervalMs]);

  return (
    <div className="inline-flex items-center space-x-2 px-2.5 py-1 bg-slate-100 border border-slate-200 rounded-full text-[11px] text-slate-600">
      <span
        className={`w-2 h-2 rounded-full ${
          isPolling ? "bg-amber-400 animate-ping" : "bg-emerald-500"
        }`}
      />
      <span>
        Live Sync: {activeCount !== null ? `${activeCount} clients` : "connecting..."}
        {lastSync
          ? ` · Synced ${lastSync.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`
          : ""}
      </span>
    </div>
  );
}
