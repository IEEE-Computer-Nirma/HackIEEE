"use client";

import Link from "next/link";
import { Lock, LockOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Step } from "./next-steps";
import { useTeamVisibility } from "./useTeamVisibility";

/** The buttons of one step: links, and locking or opening the team in place. */
export default function StepActions({ step, onNavigate }: { step: Step; onNavigate?: () => void }) {
  const { saving, setTeamOpen } = useTeamVisibility();
  if (!step.visibility && !step.actions?.length) return null;

  const locking = step.visibility === "lock";
  return (
    <div className="flex shrink-0 flex-wrap gap-2">
      {step.actions?.map((action) => (
        <Button key={action.href} asChild size="sm" variant="outline" className="h-8 rounded-lg">
          <Link href={action.href} onClick={onNavigate}>
            {action.label}
          </Link>
        </Button>
      ))}
      {step.visibility && (
        <Button
          type="button"
          size="sm"
          variant={locking ? "default" : "outline"}
          className="h-8 rounded-lg"
          disabled={saving}
          onClick={() => void setTeamOpen(!locking)}
        >
          {locking ? <Lock className="h-3.5 w-3.5" /> : <LockOpen className="h-3.5 w-3.5" />}
          {locking ? "Lock my team" : "Open my team"}
        </Button>
      )}
    </div>
  );
}
