"use client";

import { useEffect, useState } from "react";
import {
  describeSubmissionRevision,
  type SubmissionRevisionSummary,
} from "@/app/lib/submission-history";

function formatIst(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return `${parsed.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  })} IST`;
}

/** Who saved the team's submission and what changed, newest first. */
export default function SubmissionHistory({ version }: { version: string | null | undefined }) {
  const [history, setHistory] = useState<SubmissionRevisionSummary[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/submissions", { cache: "no-store" })
      .then((res) => res.json())
      .then((json) => {
        if (cancelled) return;
        if (!json.success) throw new Error("load failed");
        setHistory(Array.isArray(json.history) ? json.history : []);
        setFailed(false);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  return (
    <section aria-labelledby="submission-history-title" className="space-y-2">
      <h3 id="submission-history-title" className="text-sm font-semibold">
        Change history
      </h3>
      {failed ? (
        <p className="text-xs text-muted-foreground">Could not load the change history right now.</p>
      ) : history === null ? (
        <p className="text-xs text-muted-foreground">Loading change history...</p>
      ) : history.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          Saves from now on are listed here with who made them.
        </p>
      ) : (
        <ol className="border-y border-border divide-y divide-border text-xs">
          {history.map((rev, index) => (
            <li key={rev.id} className="py-2.5 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium text-foreground">
                  {rev.saved_by_name || "Teammate"}
                  {index === 0 && (
                    <span className="ml-2 font-mono text-[10px] uppercase tracking-wider text-emerald-300">
                      Latest
                    </span>
                  )}
                </p>
                <p className="text-muted-foreground">{describeSubmissionRevision(rev)}</p>
              </div>
              <time dateTime={rev.saved_at} className="font-mono text-muted-foreground shrink-0 text-right">
                {formatIst(rev.saved_at)}
              </time>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
