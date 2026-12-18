import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/app/lib/supabase/server";
import {
  getParticipantTeamState,
  syncParticipantDiscordRoles,
  verifyDiscordSignature,
} from "@/app/lib/discord";

export const dynamic = "force-dynamic";

const EPHEMERAL_FLAG = 64;

interface DiscordOption {
  name: string;
  value?: string;
}

interface DiscordUser {
  id: string;
  username?: string;
  global_name?: string;
}

interface DiscordInteractionPayload {
  type: number;
  member?: { user?: DiscordUser };
  user?: DiscordUser;
  data?: {
    name?: string;
    options?: DiscordOption[];
  };
}

function ephemeralReply(content: string) {
  return NextResponse.json({
    type: 4,
    data: {
      content,
      flags: EPHEMERAL_FLAG,
    },
  });
}

function getOptionString(options: DiscordOption[] | undefined, name: string): string {
  const opt = options?.find((o) => o.name === name);
  return typeof opt?.value === "string" ? opt.value.trim() : "";
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-signature-ed25519");
  const timestamp = req.headers.get("x-signature-timestamp");

  if (
    !verifyDiscordSignature(
      rawBody,
      signature,
      timestamp,
      process.env.DISCORD_PUBLIC_KEY
    )
  ) {
    return NextResponse.json({ error: "Invalid request signature" }, { status: 401 });
  }

  let payload: DiscordInteractionPayload;
  try {
    payload = JSON.parse(rawBody) as DiscordInteractionPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  // 1. Discord PING handshake
  if (payload.type === 1) {
    return NextResponse.json({ type: 1 });
  }

  // 2. Slash Commands
  if (payload.type === 2) {
    const commandName = payload.data?.name;
    const discordUser = payload.member?.user ?? payload.user;

    if (!discordUser?.id) {
      return ephemeralReply("Could not identify your Discord user.");
    }

    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      return ephemeralReply("Portal database is not configured.");
    }

    const displayUsername =
      discordUser.username || discordUser.global_name || discordUser.id;

    if (commandName === "verify") {
      const code = getOptionString(payload.data?.options, "code").toUpperCase();
      if (!code) {
        return ephemeralReply(
          "Please provide your verification code from `/portal` (e.g. `/verify ABCD1234`)."
        );
      }

      const { data: linkRow, error: lookupError } = await supabase
        .from("discord_links")
        .select("id, registration_row_id, code_expires_at, discord_user_id")
        .eq("verification_code", code)
        .maybeSingle();

      if (lookupError || !linkRow) {
        return ephemeralReply(
          "Invalid verification code. Generate a fresh code in the HackIEEE `/portal` and try again."
        );
      }

      if (
        !linkRow.code_expires_at ||
        new Date(linkRow.code_expires_at).getTime() <= Date.now()
      ) {
        return ephemeralReply(
          "This verification code has expired. Generate a new one in `/portal`."
        );
      }

      // Ensure this Discord user isn't already linked to another participant
      const { data: existingDiscord } = await supabase
        .from("discord_links")
        .select("id, registration_row_id")
        .eq("discord_user_id", discordUser.id)
        .maybeSingle();

      if (
        existingDiscord &&
        existingDiscord.registration_row_id !== linkRow.registration_row_id
      ) {
        return ephemeralReply(
          "This Discord account is already linked to another HackIEEE registration. Unlink it from that portal first."
        );
      }

      const nowIso = new Date().toISOString();
      const { error: updateError } = await supabase
        .from("discord_links")
        .update({
          discord_user_id: discordUser.id,
          discord_username: displayUsername,
          verification_code: null,
          code_expires_at: null,
          verified_at: nowIso,
          updated_at: nowIso,
        })
        .eq("id", linkRow.id);

      if (updateError) {
        return ephemeralReply("Failed to save your Discord verification. Please try again.");
      }

      const teamState = await getParticipantTeamState(linkRow.registration_row_id);
      const roleResult = await syncParticipantDiscordRoles(discordUser.id, teamState);

      const teamSummary = teamState.teamName
        ? `Team: **${teamState.teamName}** (${teamState.teamCode})`
        : "Team: Not in a squad yet — run `/sync` after joining or selecting a track.";

      const roleSummary =
        roleResult.active.length > 0
          ? `Active roles: **${roleResult.active.join(", ")}**`
          : roleResult.configured
            ? "Could not assign roles automatically — contact `@Organizer`."
            : "Account verified (role IDs not configured yet).";
      const removedLine =
        roleResult.removed.length > 0
          ? `\nRemoved stale roles: ~~${roleResult.removed.join(", ")}~~`
          : "";

      return ephemeralReply(
        `✅ **Verified!** Your Discord account is now linked to HackIEEE 2027.\n${teamSummary}\n${roleSummary}${removedLine}`
      );
    }

    if (commandName === "sync") {
      const { data: linkRow } = await supabase
        .from("discord_links")
        .select("registration_row_id, verified_at")
        .eq("discord_user_id", discordUser.id)
        .maybeSingle();

      if (!linkRow || !linkRow.verified_at) {
        return ephemeralReply(
          "Your Discord account is not verified yet. Get a code from `/portal` and run `/verify <code>` first."
        );
      }

      const teamState = await getParticipantTeamState(linkRow.registration_row_id);
      const roleResult = await syncParticipantDiscordRoles(discordUser.id, teamState);

      const teamSummary = teamState.teamName
        ? `Team: **${teamState.teamName}** (${teamState.teamCode})`
        : "Team: None yet.";
      const roleSummary =
        roleResult.active.length > 0
          ? `Active roles: **${roleResult.active.join(", ")}**`
          : "No active roles found.";
      const changes: string[] = [];
      if (roleResult.assigned.length > 0) changes.push(`Added: **${roleResult.assigned.join(", ")}**`);
      if (roleResult.removed.length > 0) changes.push(`Removed: ~~${roleResult.removed.join(", ")}~~`);
      const changeLine = changes.length > 0 ? `\n${changes.join(" | ")}` : "";

      return ephemeralReply(`🔄 **Sync complete.**\n${teamSummary}\n${roleSummary}${changeLine}`);
    }

    return ephemeralReply("Unknown command.");
  }

  return NextResponse.json({ error: "Unsupported interaction type" }, { status: 400 });
}
