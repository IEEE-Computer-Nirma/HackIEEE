import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { isLoginOpen } from "@/app/flags";
import { getCachedParticipantMembership, invalidateTeamBundleCache } from "@/app/lib/db-cache";
import { fetchKaggleProfile, kaggleAccountError } from "@/app/lib/kaggle";
import { invalidateMlRosterCache } from "@/app/lib/kaggle-standings";
import { requireVerifiedParticipant, type VerifiedRegistration } from "@/app/lib/portal-auth";
import { checkRateLimit } from "@/app/lib/redis";
import { getSupabaseAdminClient } from "@/app/lib/supabase/server";
import { kaggleUsernameSchema } from "@/app/lib/team-schema";
import { checkPortalDeadlineGuard } from "@/src/middleware/portal-guards";
import {
  PG_UNIQUE_VIOLATION,
  findKaggleLink,
  isMissingTable,
  type KaggleLinkRow,
} from "@/src/dao/kaggle-dao";
import { callPortalRpc } from "@/src/dao/portal-dao";

export const dynamic = "force-dynamic";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_TTL_MS = 60 * 60 * 1000;
const TAKEN_ERROR = "Another participant has already verified this Kaggle ID.";

function generateCode(): string {
  const bytes = crypto.randomBytes(8);
  return `HACKIEEE-${Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("")}`;
}

function fail(error: string, status: number) {
  return NextResponse.json({ success: false, error }, { status });
}

function describe(link: KaggleLinkRow | null, available = true) {
  const pending =
    link?.pending_username &&
    link.verification_code &&
    link.code_expires_at &&
    new Date(link.code_expires_at).getTime() > Date.now()
      ? link
      : null;
  return NextResponse.json({
    success: true,
    available,
    verifiedUsername: link?.kaggle_username ?? null,
    verifiedAt: link?.verified_at ?? null,
    pendingUsername: pending?.pending_username ?? null,
    code: pending?.verification_code ?? null,
    codeExpiresAt: pending?.code_expires_at ?? null,
  });
}

function databaseFailure(error: { code?: string; message: string }) {
  if (isMissingTable(error)) {
    return fail("Kaggle verification is not switched on yet. Please try again later.", 503);
  }
  console.error("[Kaggle Verify] Database error:", error.message);
  return fail("Could not reach the database. Please try again.", 500);
}

type Access = { ok: true; registration: VerifiedRegistration } | { ok: false; response: NextResponse };

async function authorize(req: NextRequest, limit?: number): Promise<Access> {
  if (!(await isLoginOpen())) return { ok: false, response: fail("Portal is closed.", 404) };
  const auth = await requireVerifiedParticipant(req);
  if (!auth.ok) return { ok: false, response: fail(auth.error, auth.status) };
  if (limit) {
    const rate = await checkRateLimit({
      bucket: "kaggle-verify",
      identifier: String(auth.registration.id),
      limit,
      windowSeconds: 600,
    });
    if (!rate.allowed) {
      return { ok: false, response: fail("Too many tries. Please wait a few minutes.", 429) };
    }
  }
  return { ok: true, registration: auth.registration };
}

/** The signed-in participant's own verification state. */
export async function GET(req: NextRequest) {
  const access = await authorize(req);
  if (!access.ok) return access.response;

  const { link, error } = await findKaggleLink(access.registration.id);
  if (error) return isMissingTable(error) ? describe(null, false) : databaseFailure(error);
  return describe(link);
}

/** Step 1: confirm the account exists and hand out a one-time code for its bio. */
export async function POST(req: NextRequest) {
  const access = await authorize(req, 30);
  if (!access.ok) return access.response;
  const regId = access.registration.id;

  const parsed = kaggleUsernameSchema.safeParse(await req.json().catch(() => ({})));
  const username = parsed.success ? parsed.data.kaggleUsername.trim() : "";
  if (!parsed.success || !username) {
    return fail(
      parsed.success ? "Enter your Kaggle ID." : parsed.error.issues[0]?.message || "Invalid Kaggle ID.",
      400
    );
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) return fail("Database unavailable.", 500);

  // Rosters are frozen once locked, so only the ID already saved can still be verified.
  const lockedResponse = await checkPortalDeadlineGuard();
  if (lockedResponse) {
    const { data: member } = await supabase
      .from("team_members")
      .select("kaggle_username")
      .eq("registration_row_id", regId)
      .maybeSingle();
    if (member?.kaggle_username?.toLowerCase() !== username.toLowerCase()) return lockedResponse;
  }

  const existing = await findKaggleLink(regId);
  if (existing.error) return databaseFailure(existing.error);
  if (existing.link?.kaggle_username?.toLowerCase() === username.toLowerCase()) {
    return describe(existing.link);
  }

  const accountError = await kaggleAccountError(username);
  if (accountError) return fail(accountError, 400);

  const { data: owner } = await supabase
    .from("kaggle_links")
    .select("registration_row_id")
    .eq("kaggle_username_key", username.toLowerCase())
    .maybeSingle();
  if (owner) return fail(TAKEN_ERROR, 409);

  const pending = {
    pending_username: username,
    verification_code: generateCode(),
    code_expires_at: new Date(Date.now() + CODE_TTL_MS).toISOString(),
  };
  const { error } = await supabase
    .from("kaggle_links")
    .upsert(
      { registration_row_id: regId, ...pending, updated_at: new Date().toISOString() },
      { onConflict: "registration_row_id" }
    );
  if (error) return databaseFailure(error);

  return describe({
    registration_row_id: regId,
    kaggle_username: existing.link?.kaggle_username ?? null,
    verified_at: existing.link?.verified_at ?? null,
    ...pending,
  });
}

/** Step 2: read the public bio and, when the code is there, mark the ID as verified. */
export async function PATCH(req: NextRequest) {
  const access = await authorize(req, 30);
  if (!access.ok) return access.response;
  const regId = access.registration.id;

  const { link, error: loadError } = await findKaggleLink(regId);
  if (loadError) return databaseFailure(loadError);
  const username = link?.pending_username;
  const code = link?.verification_code;
  if (!link || !username || !code) return fail("Get a code first, then verify.", 400);
  if (!link.code_expires_at || new Date(link.code_expires_at).getTime() <= Date.now()) {
    return fail("That code has expired. Get a new one and try again.", 400);
  }

  const profile = await fetchKaggleProfile(username);
  if (profile.status === "missing") {
    return fail(`There is no Kaggle account called "${username}" any more.`, 400);
  }
  if (profile.status === "unavailable") {
    return fail("Kaggle did not answer. Your code is still valid, so try again in a minute.", 502);
  }
  if (!profile.bio.toUpperCase().includes(code)) {
    return fail(
      `The code is not in the bio of ${username} yet. Paste it at the very start of your bio, save, then verify again.`,
      422
    );
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) return fail("Database unavailable.", 500);
  const verified = { kaggle_username: username, verified_at: new Date().toISOString() };
  const cleared = { pending_username: null, verification_code: null, code_expires_at: null };
  const { data: saved, error } = await supabase
    .from("kaggle_links")
    .update({ ...verified, ...cleared, updated_at: verified.verified_at })
    .eq("registration_row_id", regId)
    .eq("verification_code", code)
    .select("registration_row_id");
  if (error) return error.code === PG_UNIQUE_VIOLATION ? fail(TAKEN_ERROR, 409) : databaseFailure(error);
  if (!saved?.length) return fail("A newer code was made. Refresh the page and use that one.", 409);

  const membership = await getCachedParticipantMembership(regId);
  if (membership?.team_id) {
    // Mirrors the ID on the roster, which also refreshes teammates' screens live.
    const { data, error: mirrorError } = await callPortalRpc("set_member_kaggle_username", {
      p_team_id: membership.team_id,
      p_actor_reg_id: regId,
      p_kaggle_username: username,
    });
    if (mirrorError || !data?.success) {
      console.warn("[Kaggle Verify] Roster copy not updated:", mirrorError?.message ?? data?.error);
    }
    await invalidateTeamBundleCache(membership.team_id);
  }
  await invalidateMlRosterCache();

  return describe({ registration_row_id: regId, ...verified, ...cleared });
}
