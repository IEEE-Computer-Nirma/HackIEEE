import crypto from "crypto";
import { getSupabaseAdminClient } from "@/app/lib/supabase/server";

const DISCORD_API_BASE = "https://discord.com/api/v10";
const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

/**
 * Verifies Discord's Ed25519 interaction signature using Node's built-in crypto.
 */
export function verifyDiscordSignature(
  rawBody: string,
  signatureHex: string | null,
  timestamp: string | null,
  publicKeyHex: string | undefined
): boolean {
  if (!signatureHex || !timestamp || !publicKeyHex) return false;
  try {
    const publicKeyDer = Buffer.concat([
      ED25519_SPKI_PREFIX,
      Buffer.from(publicKeyHex.trim(), "hex"),
    ]);
    const keyObj = crypto.createPublicKey({
      key: publicKeyDer,
      format: "der",
      type: "spki",
    });
    const message = Buffer.from(timestamp + rawBody, "utf8");
    const signature = Buffer.from(signatureHex.trim(), "hex");
    return crypto.verify(null, message, keyObj, signature);
  } catch {
    return false;
  }
}

export interface ParticipantDiscordState {
  teamName: string | null;
  teamCode: string | null;
  isLeader: boolean;
  trackSlug: "ml" | "swe" | null;
  devTheme: "healthcare" | "sustainability" | "fintech" | null;
}

/**
 * Fetches non-PII team & track metadata for a verified registration row.
 */
export async function getParticipantTeamState(
  registrationRowId: number
): Promise<ParticipantDiscordState> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return { teamName: null, teamCode: null, isLeader: false, trackSlug: null, devTheme: null };
  }

  const { data: membership } = await supabase
    .from("team_members")
    .select(
      `
      role,
      teams:team_id (
        name,
        team_code,
        track_preference,
        dev_theme,
        tracks:track_id (
          slug
        )
      )
    `
    )
    .eq("registration_row_id", registrationRowId)
    .maybeSingle();

  if (!membership || !membership.teams) {
    return { teamName: null, teamCode: null, isLeader: false, trackSlug: null, devTheme: null };
  }

  const teamObj = Array.isArray(membership.teams)
    ? membership.teams[0]
    : membership.teams;
  const trackObj = teamObj?.tracks
    ? Array.isArray(teamObj.tracks)
      ? teamObj.tracks[0]
      : teamObj.tracks
    : null;

  const prefLower = ((teamObj as { track_preference?: string | null } | null)?.track_preference || "").toLowerCase();
  const rawSlug = trackObj?.slug;
  const trackSlug =
    rawSlug === "ml" || rawSlug === "swe"
      ? rawSlug
      : prefLower.startsWith("ml")
        ? "ml"
        : prefLower.startsWith("swe")
          ? "swe"
          : null;
  const rawTheme = (teamObj as { dev_theme?: string | null } | null)?.dev_theme;
  const devTheme =
    rawTheme === "healthcare" || rawTheme === "sustainability" || rawTheme === "fintech"
      ? rawTheme
      : prefLower.includes("health")
        ? "healthcare"
        : prefLower.includes("sustain")
          ? "sustainability"
          : prefLower.includes("fintech")
            ? "fintech"
            : null;

  return {
    teamName: teamObj?.name ?? null,
    teamCode: teamObj?.team_code ?? null,
    isLeader: membership.role === "leader",
    trackSlug,
    devTheme,
  };
}

interface ManagedRole {
  key:
  | "participant"
  | "leader"
  | "ml"
  | "swe_health"
  | "swe_sustainability"
  | "swe_fintech";
  label: string;
  id: string;
}

function getConfiguredManagedRoles(): ManagedRole[] {
  const candidates: Array<{ key: ManagedRole["key"]; label: string; id: string | undefined }> = [
    { key: "participant", label: "Participant", id: process.env.DISCORD_ROLE_PARTICIPANT_ID?.trim() },
    { key: "leader", label: "Team Leader", id: process.env.DISCORD_ROLE_LEADER_ID?.trim() },
    { key: "ml", label: "Track: ML", id: process.env.DISCORD_ROLE_ML_ID?.trim() },
    { key: "swe_health", label: "Track: SWE/healthcare", id: process.env.DISCORD_ROLE_SWE_HEALTH_ID?.trim() },
    {
      key: "swe_sustainability",
      label: "Track: SWE/sustainability",
      id: process.env.DISCORD_ROLE_SWE_SUSTAINABILITY_ID?.trim(),
    },
    { key: "swe_fintech", label: "Track: SWE/fintech", id: process.env.DISCORD_ROLE_SWE_FINTECH_ID?.trim() },
  ];
  return candidates.filter((c): c is ManagedRole => Boolean(c.id));
}

async function getGuildMemberRoleIds(
  guildId: string,
  userId: string,
  botToken: string
): Promise<Set<string> | null> {
  try {
    const res = await fetch(
      `${DISCORD_API_BASE}/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(userId)}`,
      {
        headers: { Authorization: `Bot ${botToken}` },
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { roles?: string[] };
    return new Set(Array.isArray(data.roles) ? data.roles : []);
  } catch {
    return null;
  }
}

async function modifyGuildMemberRole(
  method: "PUT" | "DELETE",
  guildId: string,
  userId: string,
  roleId: string,
  botToken: string,
  reason: string
): Promise<boolean> {
  const res = await fetch(
    `${DISCORD_API_BASE}/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(userId)}/roles/${encodeURIComponent(roleId)}`,
    {
      method,
      headers: {
        Authorization: `Bot ${botToken}`,
        "X-Audit-Log-Reason": reason,
      },
    }
  );
  return res.ok;
}

/**
 * Syncs Discord roles for a verified participant: adds missing desired roles
 * and removes stale managed roles (e.g. old track or former Team Leader).
 */
export async function syncParticipantDiscordRoles(
  discordUserId: string,
  state: ParticipantDiscordState
): Promise<{
  assigned: string[];
  removed: string[];
  active: string[];
  failed: string[];
  configured: boolean;
}> {
  const botToken = process.env.DISCORD_BOT_TOKEN?.trim();
  const guildId = process.env.DISCORD_GUILD_ID?.trim();

  if (!botToken || !guildId) {
    return { assigned: [], removed: [], active: [], failed: [], configured: false };
  }

  const managed = getConfiguredManagedRoles();
  const desiredKeys = new Set<ManagedRole["key"]>(["participant"]);
  if (state.isLeader) desiredKeys.add("leader");
  if (state.trackSlug === "ml") desiredKeys.add("ml");
  if (state.trackSlug === "swe") {
    if (state.devTheme === "healthcare") desiredKeys.add("swe_health");
    if (state.devTheme === "sustainability") desiredKeys.add("swe_sustainability");
    if (state.devTheme === "fintech") desiredKeys.add("swe_fintech");
  }

  const currentRoles = await getGuildMemberRoleIds(guildId, discordUserId, botToken);

  const toAdd = managed.filter(
    (r) => desiredKeys.has(r.key) && (!currentRoles || !currentRoles.has(r.id))
  );
  const toRemove = managed.filter(
    (r) => !desiredKeys.has(r.key) && (!currentRoles || currentRoles.has(r.id))
  );

  const [addResults, removeResults] = await Promise.all([
    Promise.all(
      toAdd.map(async (role) => ({
        label: role.label,
        ok: await modifyGuildMemberRole(
          "PUT",
          guildId,
          discordUserId,
          role.id,
          botToken,
          "HackIEEE Portal Verification Sync"
        ),
      }))
    ),
    Promise.all(
      toRemove.map(async (role) => ({
        label: role.label,
        ok: await modifyGuildMemberRole(
          "DELETE",
          guildId,
          discordUserId,
          role.id,
          botToken,
          "HackIEEE Portal Role Cleanup"
        ),
      }))
    ),
  ]);

  const assigned = addResults.filter((r) => r.ok).map((r) => r.label);
  const removed = removeResults.filter((r) => r.ok).map((r) => r.label);
  const failed = [
    ...addResults.filter((r) => !r.ok).map((r) => r.label),
    ...removeResults.filter((r) => !r.ok).map((r) => r.label),
  ];

  const active = managed
    .filter((r) => desiredKeys.has(r.key) && !failed.includes(r.label))
    .map((r) => r.label);

  return { assigned, removed, active, failed, configured: true };
}

/**
 * Removes all HackIEEE-managed roles when a participant unlinks their Discord account.
 */
export async function removeAllParticipantDiscordRoles(
  discordUserId: string
): Promise<{ removed: string[]; failed: string[] }> {
  const botToken = process.env.DISCORD_BOT_TOKEN?.trim();
  const guildId = process.env.DISCORD_GUILD_ID?.trim();
  if (!botToken || !guildId) {
    return { removed: [], failed: [] };
  }

  const managed = getConfiguredManagedRoles();
  const currentRoles = await getGuildMemberRoleIds(guildId, discordUserId, botToken);
  const toRemove = managed.filter((r) => !currentRoles || currentRoles.has(r.id));

  const results = await Promise.all(
    toRemove.map(async (role) => ({
      label: role.label,
      ok: await modifyGuildMemberRole(
        "DELETE",
        guildId,
        discordUserId,
        role.id,
        botToken,
        "HackIEEE Portal Unlink"
      ),
    }))
  );

  return {
    removed: results.filter((r) => r.ok).map((r) => r.label),
    failed: results.filter((r) => !r.ok).map((r) => r.label),
  };
}
