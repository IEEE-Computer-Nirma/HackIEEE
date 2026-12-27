"use client";

import React from "react";
import { ExternalLink, RefreshCw, Search, ShieldCheck, AlertTriangle, Clock } from "lucide-react";
import type { AdminKaggleEntry } from "@/app/api/admin/kaggle/route";
import { getSupabaseBrowserClient } from "@/app/lib/supabase/client";

type LiveStatus = "found" | "missing" | "unavailable" | "checking";
type FilterMode = "all" | "verified" | "pending" | "missing_id" | "not_found";

export default function KaggleIdsTab() {
  const [entries, setEntries] = React.useState<AdminKaggleEntry[]>([]);
  const [linksTableReady, setLinksTableReady] = React.useState(true);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [filter, setFilter] = React.useState<FilterMode>("all");
  const [liveMap, setLiveMap] = React.useState<Record<string, LiveStatus>>({});
  const [checkingAll, setCheckingAll] = React.useState(false);

  const getAuthHeaders = React.useCallback(async () => {
    const { data: auth } = await getSupabaseBrowserClient().auth.getSession();
    return {
      Authorization: `Bearer ${auth.session?.access_token ?? ""}`,
    };
  }, []);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/kaggle", { headers, cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Failed to load ML Kaggle IDs");
      setEntries(json.entries ?? []);
      setLinksTableReady(Boolean(json.linksTableReady));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load ML Kaggle IDs");
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const checkOne = async (username: string) => {
    const key = username.toLowerCase();
    setLiveMap((prev) => ({ ...prev, [key]: "checking" }));
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/kaggle", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ username }),
      });
      const json = await res.json();
      setLiveMap((prev) => ({
        ...prev,
        [key]: res.ok && json.success ? json.status : "unavailable",
      }));
    } catch {
      setLiveMap((prev) => ({ ...prev, [key]: "unavailable" }));
    }
  };

  const getPrimaryHandle = (e: AdminKaggleEntry) =>
    e.verifiedUsername || e.rosterUsername || e.pendingUsername || "";

  const checkAll = async () => {
    setCheckingAll(true);
    const usernames = Array.from(
      new Set(entries.map(getPrimaryHandle).filter((u): u is string => Boolean(u)))
    );
    for (let i = 0; i < usernames.length; i += 4) {
      await Promise.all(usernames.slice(i, i + 4).map(checkOne));
    }
    setCheckingAll(false);
  };

  const stats = React.useMemo(() => {
    let submitted = 0;
    let verified = 0;
    let notFound = 0;
    for (const e of entries) {
      const h = getPrimaryHandle(e).toLowerCase();
      if (h) submitted++;
      if (e.verifiedUsername) verified++;
      if (h && liveMap[h] === "missing") notFound++;
    }
    return {
      total: entries.length,
      submitted,
      missingId: entries.length - submitted,
      verified,
      notFound,
    };
  }, [entries, liveMap]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      const handle = getPrimaryHandle(e).toLowerCase();
      if (filter === "verified" && !e.verifiedUsername) return false;
      if (filter === "pending" && (!e.pendingUsername || e.verifiedUsername)) return false;
      if (filter === "missing_id" && handle) return false;
      if (filter === "not_found" && liveMap[handle] !== "missing") return false;
      if (!q) return true;
      return (
        e.teamName.toLowerCase().includes(q) ||
        e.teamCode.toLowerCase().includes(q) ||
        e.fullName.toLowerCase().includes(q) ||
        e.registrationId.toLowerCase().includes(q) ||
        handle.includes(q)
      );
    });
  }, [entries, filter, search, liveMap]);

  return (
    <div className="space-y-5">
      {!linksTableReady && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          <code>public.kaggle_links</code> is not created in Supabase yet — showing ML team leaders
          and saved IDs from <code>team_members</code>.
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "ML Track Teams", value: stats.total, tone: "text-zinc-100" },
          { label: "Kaggle ID Submitted", value: stats.submitted, tone: "text-[#7dd9ff]" },
          { label: "Bio Verified", value: stats.verified, tone: "text-emerald-400" },
          { label: "Live 404 (Missing)", value: stats.notFound, tone: "text-rose-400" },
        ].map((card) => (
          <div key={card.label} className="rounded-xl border border-white/10 bg-[#120e0a] p-4">
            <p className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">{card.label}</p>
            <p className={`text-2xl font-semibold mt-1 tabular-nums ${card.tone}`}>{card.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="h-4 w-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ML team, leader, or Kaggle ID..."
            className="w-full rounded-lg border border-white/10 bg-[#120e0a] pl-9 pr-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-[#f8cf96]/50"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {([
            ["all", "All ML"],
            ["verified", "Verified"],
            ["pending", "Pending"],
            ["missing_id", "No ID"],
            ["not_found", "404"],
          ] as Array<[FilterMode, string]>).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setFilter(mode)}
              className={`rounded-md border px-2.5 py-1.5 text-[11px] font-mono transition-colors ${
                filter === mode
                  ? "border-[#f8cf96]/50 bg-[#f8cf96]/15 text-[#f8cf96]"
                  : "border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={checkAll}
            disabled={checkingAll || stats.submitted === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#20BEFF]/40 bg-[#20BEFF]/15 px-3 py-1.5 text-xs font-medium text-[#7dd9ff] hover:bg-[#20BEFF]/25 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checkingAll ? "animate-spin" : ""}`} />
            {checkingAll ? "Checking..." : "Check All Live"}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-white/10 bg-[#120e0a] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 text-[10px] font-mono uppercase tracking-wider text-zinc-400">
            <tr>
              <th className="px-4 py-3">ML Team</th>
              <th className="px-4 py-3">Kaggle Holder</th>
              <th className="px-4 py-3">Kaggle ID</th>
              <th className="px-4 py-3">Bio Status</th>
              <th className="px-4 py-3">Live Check</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-zinc-500">
                  Loading ML track teams...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-zinc-500">
                  No matching ML teams found.
                </td>
              </tr>
            ) : (
              filtered.map((e) => {
                const handle = getPrimaryHandle(e);
                const live = handle ? liveMap[handle.toLowerCase()] : undefined;
                return (
                  <tr key={e.teamId} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <p className="font-medium text-zinc-100">{e.teamName}</p>
                      <p className="font-mono text-[10px] text-zinc-500">
                        {e.teamCode} &bull; {e.memberCount} member{e.memberCount === 1 ? "" : "s"}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-zinc-200">
                        {e.fullName}{" "}
                        <span className="font-mono text-[10px] uppercase text-zinc-400">
                          ({e.holderRole})
                        </span>
                      </p>
                      <p className="font-mono text-[10px] text-zinc-500">{e.registrationId}</p>
                    </td>
                    <td className="px-4 py-3">
                      {handle ? (
                        <a
                          href={`https://www.kaggle.com/${encodeURIComponent(handle)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-[#7dd9ff] hover:underline"
                        >
                          {handle}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-zinc-500">Not submitted</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {e.verifiedUsername ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Verified
                        </span>
                      ) : e.pendingUsername ? (
                        <span className="inline-flex items-center gap-1 text-amber-400">
                          <Clock className="h-3.5 w-3.5" />
                          Pending
                        </span>
                      ) : handle ? (
                        <span className="text-zinc-400">Unverified</span>
                      ) : (
                        <span className="text-zinc-500">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {handle ? (
                        <div className="flex items-center gap-2">
                          {live === "found" && <span className="text-emerald-400">Exists (200)</span>}
                          {live === "missing" && (
                            <span className="inline-flex items-center gap-1 text-rose-400 font-medium">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              404 Missing
                            </span>
                          )}
                          {live === "unavailable" && <span className="text-amber-400">Timeout</span>}
                          {live === "checking" && <span className="text-zinc-400">Checking...</span>}
                          {live !== "checking" && (
                            <button
                              type="button"
                              onClick={() => checkOne(handle)}
                              className="text-[11px] font-mono text-zinc-400 hover:text-zinc-100 underline"
                            >
                              {live ? "Re-check" : "Check"}
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-zinc-500">—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
