import { createFlagsDiscoveryEndpoint, getProviderData } from "flags/next";
import {
  authNavMode,
  showKiroCollaboration,
  showKiroInAbout,
  showKiroInHero,
  showKiroInNav,
  submissionLockActiveFlag,
  submissionScheduleEnabledFlag,
  submissionWindowOpenFlag,
  teamCreationOpenFlag,
  teamJoiningOpenFlag,
  teamLockActiveFlag,
  trackSelectionOpenFlag,
} from "@/app/flags";

export const dynamic = "force-dynamic";

export const GET = createFlagsDiscoveryEndpoint(() =>
  getProviderData({
    authNavMode,
    showKiroCollaboration,
    showKiroInHero,
    showKiroInAbout,
    showKiroInNav,
    teamCreationOpenFlag,
    teamJoiningOpenFlag,
    teamLockActiveFlag,
    trackSelectionOpenFlag,
    submissionWindowOpenFlag,
    submissionLockActiveFlag,
    submissionScheduleEnabledFlag,
  })
);
