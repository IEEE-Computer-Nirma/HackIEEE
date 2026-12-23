import Link from "next/link";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Shown inside the portal shell when a page is closed, either by the PORTAL_STAGE
 * flag or because it is not for the viewer's track. Replaces the site-wide animated 404 so participants stay oriented.
 */
export default function PortalClosedNotice({
  title,
  description,
  action = { href: "/portal", label: "Back to Overview" },
}: {
  title: string;
  description: string;
  action?: { href: string; label: string };
}) {
  return (
    <section
      aria-labelledby="portal-closed-title"
      className="max-w-xl rounded-xl border border-border bg-card p-6 space-y-4"
    >
      <div className="flex items-start gap-3">
        <Lock className="h-4 w-4 text-[#e2822f] mt-1 shrink-0" aria-hidden="true" />
        <div className="space-y-1">
          <h1 id="portal-closed-title" className="text-lg font-semibold tracking-tight">
            {title}
          </h1>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
      <Button asChild size="sm" variant="outline">
        <Link href={action.href}>{action.label}</Link>
      </Button>
    </section>
  );
}
