import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireVerifiedParticipant } from "@/app/lib/portal-auth";
import { getSupabaseAdminClient } from "@/app/lib/supabase/server";
import { removeAllParticipantDiscordRoles } from "@/app/lib/discord";

export const dynamic = "force-dynamic";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 8;
const CODE_TTL_MS = 10 * 60 * 1000;

function generateVerificationCode(): string {
  const bytes = crypto.randomBytes(CODE_LENGTH);
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return code;
}

export async function GET(req: NextRequest) {
  const auth = await requireVerifiedParticipant(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ error: "Database not configured." }, { status: 500 });
  }

  const { data, error } = await supabase
    .from("discord_links")
    .select("discord_user_id, discord_username, verification_code, code_expires_at, verified_at")
    .eq("registration_row_id", auth.registration.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: "Failed to load Discord link status." }, { status: 500 });
  }

  const isCodeValid =
    Boolean(data?.verification_code) &&
    Boolean(data?.code_expires_at) &&
    new Date(data!.code_expires_at!).getTime() > Date.now();

  return NextResponse.json({
    linked: Boolean(data?.discord_user_id && data?.verified_at),
    discordUsername: data?.discord_username ?? null,
    verifiedAt: data?.verified_at ?? null,
    code: isCodeValid ? data!.verification_code : null,
    codeExpiresAt: isCodeValid ? data!.code_expires_at : null,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireVerifiedParticipant(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ error: "Database not configured." }, { status: 500 });
  }

  const { data: existing } = await supabase
    .from("discord_links")
    .select("discord_user_id, discord_username, verified_at")
    .eq("registration_row_id", auth.registration.id)
    .maybeSingle();

  if (existing?.discord_user_id && existing?.verified_at) {
    return NextResponse.json({
      linked: true,
      discordUsername: existing.discord_username,
      verifiedAt: existing.verified_at,
      code: null,
      codeExpiresAt: null,
    });
  }

  const code = generateVerificationCode();
  const expiresAt = new Date(Date.now() + CODE_TTL_MS).toISOString();

  const { error } = await supabase.from("discord_links").upsert(
    {
      registration_row_id: auth.registration.id,
      verification_code: code,
      code_expires_at: expiresAt,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "registration_row_id" }
  );

  if (error) {
    return NextResponse.json(
      { error: "Could not generate verification code. Ensure discord-schema.sql is applied." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    linked: false,
    discordUsername: null,
    verifiedAt: null,
    code,
    codeExpiresAt: expiresAt,
  });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireVerifiedParticipant(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ error: "Database not configured." }, { status: 500 });
  }

  const { data: existing } = await supabase
    .from("discord_links")
    .select("discord_user_id")
    .eq("registration_row_id", auth.registration.id)
    .maybeSingle();

  if (existing?.discord_user_id) {
    await removeAllParticipantDiscordRoles(existing.discord_user_id);
  }

  const { error } = await supabase
    .from("discord_links")
    .delete()
    .eq("registration_row_id", auth.registration.id);

  if (error) {
    return NextResponse.json({ error: "Failed to unlink Discord account." }, { status: 500 });
  }

  return NextResponse.json({ linked: false });
}
