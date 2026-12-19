import { createFlagsDiscoveryEndpoint, getProviderData } from "flags/next";
import { authNavMode, portalStageFlag } from "@/app/flags";

export const dynamic = "force-dynamic";

export const GET = createFlagsDiscoveryEndpoint(() =>
  getProviderData({
    authNavMode,
    portalStageFlag,
  })
);
