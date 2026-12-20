"use client";

import React from "react";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePortal } from "@/app/components/portal/PortalProvider";
import ParticipantProfileTab from "@/app/components/portal/ParticipantProfileTab";

export default function PortalProfilePage() {
  const { portalData, refreshProfile } = usePortal();

  if (!portalData) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Profile Settings</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Review your verified credentials, edit your phone, location, academic or developer
            links, and manage your password.
          </p>
        </div>

        <Button asChild variant="outline" size="sm">
          <a href="#change-password">
            <KeyRound className="h-4 w-4" />
            Change Password
          </a>
        </Button>
      </div>

      <ParticipantProfileTab
        key={[
          portalData.participant.full_name,
          portalData.participant.university,
          portalData.participant.degree,
          portalData.participant.branch,
          portalData.participant.year_of_study,
          portalData.participant.phone || "",
          portalData.participant.city || "",
          portalData.participant.state || "",
          portalData.participant.country || "",
          portalData.participant.github_url || "",
          portalData.participant.linkedin_url || "",
        ].join("|")}
        participant={portalData.participant}
        team={portalData.team}
        authSecurity={portalData.authSecurity}
        onProfileSaved={refreshProfile}
      />
    </div>
  );
}
