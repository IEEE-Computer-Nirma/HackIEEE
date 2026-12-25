"use client";

import * as React from "react";
import { RefreshCw, Search } from "lucide-react";
import type { KiroLinkSummary } from "@/app/api/admin/kiro/route";
import { getSupabaseBrowserClient } from "@/app/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { FilterPill } from "./TeamsOverview";
import type { Registration } from "./ParticipantTable";

type View = "all" | "claimed" | "free" | "people";

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

/** Who claimed which Kiro link, what is left, and who has not claimed yet. */
export default function KiroLinksTab({ registrations }: { registrations: Registration[] }) {
  const [data, setData] = React.useState<{
    open: boolean;
    opensAt: string | null;
    links: KiroLinkSummary[];
  } | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [refreshing, setRefreshing] = React.useState(false);
  const [view, setView] = React.useState<View>("all");
  const [search, setSearch] = React.useState("");

  const load = React.useCallback(async () => {
    try {
      const { data: auth } = await getSupabaseBrowserClient().auth.getSession();
      const res = await fetch("/api/admin/kiro", {
        headers: { Authorization: `Bearer ${auth.session?.access_token ?? ""}` },
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setData(json);
      setError(null);
    } catch (err) {
      setError((err instanceof Error && err.message) || "Could not load the Kiro links.");
    }
  }, []);

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set only after the request answers
    void load();
  }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (!data) {
    return <p className="py-14 text-center text-sm text-zinc-400">{error ?? "Loading Kiro links..."}</p>;
  }
  if (data.links.length === 0) {
    return (
      <p className="py-14 text-center text-sm text-zinc-400">
        No links loaded yet. Run <code className="font-mono text-zinc-200">supabase/kiro-schema.sql</code>, then load the
        links with query 9 in <code className="font-mono text-zinc-200">supabase/queries.sql</code>.
      </p>
    );
  }

  const claimed = data.links.filter((l) => l.claimedAt);
  const free = data.links.filter((l) => !l.claimedAt);
  const owners = new Set(claimed.map((l) => l.person?.id));
  const waiting = registrations.filter((r) => !owners.has(r.id));

  const query = search.trim().toLowerCase();
  const matches = (...fields: Array<string | number | undefined>) =>
    !query || fields.join(" ").toLowerCase().includes(query);
  const links = (view === "claimed" ? claimed : view === "free" ? free : data.links).filter((l) =>
    matches(l.id, l.ending, l.person?.name, l.person?.registrationId)
  );
  const people = waiting.filter((r) => matches(r.full_name, r.registration_id, r.email));
  const shown = view === "people" ? people.length : links.length;

  const figures = [
    {
      label: "Links",
      value: data.links.length,
      detail: data.open ? "claiming is open" : data.opensAt ? `opens ${formatWhen(data.opensAt)}` : "claiming is closed",
    },
    { label: "Claimed", value: claimed.length, detail: "one per person" },
    { label: "Left", value: free.length, detail: "still free" },
    { label: "Not claimed yet", value: waiting.length, detail: "registered people" },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-5 rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-5 sm:grid-cols-4">
        {figures.map((f) => (
          <div key={f.label} className="min-w-0">
            <dt className="text-xs text-zinc-400">{f.label}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums text-zinc-50">{f.value}</dd>
            <dd className="text-xs text-zinc-400">{f.detail}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="relative w-full lg:max-w-xs">
          <Search className="absolute left-3 top-2 h-4 w-4 text-zinc-500" aria-hidden="true" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, ID, link number"
            aria-label="Search Kiro links"
            className="h-8 pl-9 text-xs"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <FilterPill active={view === "all"} onClick={() => setView("all")}>
            All links {data.links.length}
          </FilterPill>
          <FilterPill active={view === "claimed"} onClick={() => setView("claimed")}>
            Claimed {claimed.length}
          </FilterPill>
          <FilterPill active={view === "free"} onClick={() => setView("free")}>
            Left {free.length}
          </FilterPill>
          <FilterPill active={view === "people"} onClick={() => setView("people")}>
            People without a link {waiting.length}
          </FilterPill>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={refresh}
          disabled={refreshing}
          className="h-8 border-zinc-800 text-xs lg:ml-auto"
        >
          <RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", refreshing && "animate-spin")} />
          Refresh claims
        </Button>
      </div>
      {error && <p className="text-xs text-red-300">{error}</p>}

      <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950/60">
        {shown === 0 ? (
          <p className="py-14 text-center text-sm text-zinc-400">Nothing to show here.</p>
        ) : view === "people" ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Registration ID</TableHead>
                <TableHead>Email</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {people.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="text-zinc-100">{r.full_name}</TableCell>
                  <TableCell className="font-mono text-xs text-zinc-400">{r.registration_id}</TableCell>
                  <TableCell className="text-zinc-400">{r.email}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">Link</TableHead>
                <TableHead>Ends with</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Claimed by</TableHead>
                <TableHead>When</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {links.map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="tabular-nums text-zinc-400">{l.id}</TableCell>
                  <TableCell className="font-mono text-xs text-zinc-300">{l.ending}</TableCell>
                  <TableCell className={l.claimedAt ? "text-emerald-300" : "text-zinc-400"}>
                    {l.claimedAt ? "Claimed" : "Not claimed"}
                  </TableCell>
                  <TableCell>
                    {l.person ? (
                      <>
                        <span className="text-zinc-100">{l.person.name}</span>{" "}
                        <span className="font-mono text-xs text-zinc-400">{l.person.registrationId}</span>
                      </>
                    ) : (
                      l.claimedAt && <span className="text-zinc-400">Replaced, or registration removed</span>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-zinc-400">
                    {l.claimedAt && formatWhen(l.claimedAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
