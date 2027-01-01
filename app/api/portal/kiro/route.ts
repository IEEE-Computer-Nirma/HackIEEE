import { NextRequest, NextResponse } from "next/server";
import { KIRO_DEADLINE } from "@/app/data/event";
import { isLoginOpen } from "@/app/flags";
import { requireVerifiedParticipant, type VerifiedRegistration } from "@/app/lib/portal-auth";
import { checkRateLimit } from "@/app/lib/redis";
import { kiroHasClosed, kiroIsSoldOutFor, loadKiroStatus } from "@/src/dao/kiro-dao";
import { callPortalRpc } from "@/src/dao/portal-dao";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };

function fail(error: string, status: number) {
  return NextResponse.json({ success: false, error }, { status, headers: NO_STORE });
}

async function authorize(
  req: NextRequest
): Promise<{ ok: true; registration: VerifiedRegistration } | { ok: false; response: NextResponse }> {
  if (!(await isLoginOpen())) return { ok: false, response: fail("Portal is closed.", 404) };
  const auth = await requireVerifiedParticipant(req);
  if (!auth.ok) return { ok: false, response: fail(auth.error, auth.status) };
  return auth;
}

/** The signed-in participant's own link, and whether they can still claim one. */
export async function GET(req: NextRequest) {
  const access = await authorize(req);
  if (!access.ok) return access.response;
  try {
    return NextResponse.json(await loadKiroStatus(access.registration.id), { headers: NO_STORE });
  } catch (error) {
    console.error("[Kiro] Could not load status:", error instanceof Error ? error.message : error);
    return fail("Could not load Kiro credits. Please refresh the page.", 500);
  }
}

/**
 * Claims one link. The database hands them out one at a time, so nobody can get two or share one.
 * Safe to repeat: a second click, or a retry after a lost answer, returns the same link.
 */
export async function POST(req: NextRequest) {
  const access = await authorize(req);
  if (!access.ok) return access.response;
  if (kiroHasClosed()) return fail(`Claiming closed on ${KIRO_DEADLINE}.`, 409);

  const rate = await checkRateLimit({
    bucket: "kiro-claim",
    identifier: String(access.registration.id),
    limit: 10,
    windowSeconds: 60,
  });
  if (!rate.allowed) return fail("Too many tries. Please wait a minute.", 429);

  if (await kiroIsSoldOutFor(access.registration.id)) return fail("All links have been claimed.", 409);

  const { data, error } = await callPortalRpc("claim_kiro_link", { p_reg_id: access.registration.id });
  if (error || !data) {
    console.error("[Kiro] Claim failed:", error?.message ?? "empty result");
    return fail("Could not claim a link. Please try again.", 500);
  }
  if (!data.success) return fail(data.error ?? "Could not claim a link.", 409);
  return NextResponse.json(
    { success: true, link: data.link, claimedAt: data.claimed_at },
    { headers: NO_STORE }
  );
}
