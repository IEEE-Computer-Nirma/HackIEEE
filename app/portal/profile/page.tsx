"use client";

import React from "react";
import { usePortal } from "@/app/components/portal/PortalProvider";
import ParticipantProfileTab from "@/app/components/portal/ParticipantProfileTab";

export default function PortalProfilePage() {
  const { portalData, refreshProfile } = usePortal();

  if (!portalData) return null;

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your registration details, contact info and sign-in settings.
        </p>
      </header>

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
