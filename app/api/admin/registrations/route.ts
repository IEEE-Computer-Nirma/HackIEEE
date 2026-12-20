import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient, getSupabaseServerClient } from "@/app/lib/supabase/server";
import {
  CACHE_KEYS,
  CACHE_TTLS,
  getCachedActiveTracks,
  getCachedAdminRegistrations,
  getCachedAdminUser,
  shouldRunThrottledTask,
} from "@/app/lib/db-cache";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    const supabaseAdmin = getSupabaseAdminClient();

    if (!supabaseAdmin) {
      return NextResponse.json(
        {
          success: false,
          error: "Supabase client is not configured on the server. Check environment variables.",
        },
        { status: 500 }
      );
    }

    // 1. Strict Authentication Verification
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json(
        {
          success: false,
          error: "Unauthorized: Missing authentication token. Please sign in with Google.",
        },
        { status: 401 }
      );
    }

    const token = authHeader.replace("Bearer ", "").trim();
    const supabaseUser = getSupabaseServerClient();
    const { data: userData, error: userError } = await supabaseUser.auth.getUser(token);

    if (userError || !userData?.user?.email) {
      return NextResponse.json(
        {
          success: false,
          error: "Unauthorized: Invalid or expired session. Please sign in again.",
        },
        { status: 401 }
      );
    }

    const userEmail = userData.user.email.toLowerCase().trim();

    // 2. Cached Whitelist Verification against admin_users table
    const adminRecord = await getCachedAdminUser(userEmail);

    if (!adminRecord) {
      return NextResponse.json(
        {
          success: false,
          error: `Access Denied: The account "${userEmail}" is not authorized. You must be in the organizer whitelist.`,
          userEmail,
        },
        { status: 403 }
      );
    }

    // Throttled last_login timestamp update (at most once per 15 min per admin)
    void shouldRunThrottledTask(
      CACHE_KEYS.adminLoginMarker(adminRecord.id),
      CACHE_TTLS.adminLoginSyncSeconds
    ).then((shouldUpdate) => {
      if (!shouldUpdate) return;
      supabaseAdmin
        .from("admin_users")
        .update({ last_login: new Date().toISOString() })
        .eq("id", adminRecord.id)
        .then();
    });

    // 3. Query Parameters
    const url = new URL(req.url);
    const search = url.searchParams.get("search")?.trim().toLowerCase();
    const college = url.searchParams.get("college")?.trim();
    const membership = url.searchParams.get("membership")?.trim().toLowerCase();
    const rawLimit = Number.parseInt(url.searchParams.get("limit") || "2000", 10);
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : 2000;
    const bypassCache = url.searchParams.get("refresh") === "1";

    // 4. Cached Registrations Roster Read (filters applied in memory)
    const { registrations: cachedRows, cacheSource, error } =
      await getCachedAdminRegistrations(bypassCache);

    if (error) {
      console.error("[Admin API] Failed to fetch registrations:", error);
      return NextResponse.json(
        { success: false, error },
        { status: 500 }
      );
    }

    let results = cachedRows;

    if (college) {
      results = results.filter((r) => r.university === college);
    }

    if (membership === "ieee") {
      results = results.filter((r) => Boolean(r.is_ieee_member));
    } else if (membership === "non-ieee") {
      results = results.filter((r) => !r.is_ieee_member);
    } else if (membership === "ieee-cs") {
      results = results.filter((r) => Boolean(r.is_ieee_cs_member));
    }

    // Optional server-side text search across multiple fields
    if (search && results.length > 0) {
      results = results.filter((r) => {
        const text = [
          r.registration_id,
          r.full_name,
          r.email,
          r.college_email || "",
          r.phone,
          r.university,
          r.branch,
        ]
          .join(" ")
          .toLowerCase();
        return text.includes(search);
      });
    }

    results = results.slice(0, limit);

    const portalSummaries = new Map<number, {
      team: Record<string, unknown>;
      role: string;
      submission: Record<string, unknown> | null;
    }>();
    let portalDataAvailable = true;
    const registrationIds = results.map((row) => row.id).filter(Number.isFinite);
    const idChunks: number[][] = [];
    for (let index = 0; index < registrationIds.length; index += 250) {
      idChunks.push(registrationIds.slice(index, index + 250));
    }

    const membershipResults = await Promise.all(
      idChunks.map((ids) =>
        supabaseAdmin
          .from("team_members")
          .select(
            // `*` keeps this query working before supabase/dev-themes-schema.sql adds `dev_theme`.
            "registration_row_id, role, team:team_id(*)"
          )
          .in("registration_row_id", ids)
      )
    );

    // Resolve each team's track (track_id first, legacy preference second) and SWE theme.
    // Preferences are stored as "ML", "SWE" or "SWE/<theme>".
    const tracks = await getCachedActiveTracks();
    const resolveTrack = (team: Record<string, unknown>) => {
      const trackId = team.track_id ? String(team.track_id) : null;
      const rawPreference = String(team.track_preference || "").trim();
      const preference = rawPreference.toLowerCase();
      const preferenceSlug = preference.split("/")[0];
      const track =
        (trackId ? tracks.find((t) => t.id === trackId) : undefined) ??
        (preferenceSlug ? tracks.find((t) => t.slug.toLowerCase() === preferenceSlug) : undefined);
      const trackSlug = track?.slug.toLowerCase() ?? (preferenceSlug || null);

      const storedTheme = String(team.dev_theme || "");
      const devTheme =
        trackSlug !== "swe"
          ? null
          : storedTheme === "healthcare" || storedTheme === "sustainability" || storedTheme === "fintech"
            ? storedTheme
            : preference.includes("health")
              ? "healthcare"
              : preference.includes("sustain")
                ? "sustainability"
                : preference.includes("fintech")
                  ? "fintech"
                  : null;

      return {
        track_name: track?.name ?? (rawPreference || null),
        track_slug: trackSlug,
        dev_theme: devTheme,
      };
    };

    const teamIds = new Set<string>();
    for (const membershipResult of membershipResults) {
      if (membershipResult.error) {
        portalDataAvailable = false;
        console.error("[Admin API] Failed loading participant team summaries:", membershipResult.error);
        continue;
      }
      for (const membership of membershipResult.data || []) {
        const relatedTeam = membership.team as
          | Record<string, unknown>
          | Record<string, unknown>[]
          | null;
        const team = Array.isArray(relatedTeam) ? relatedTeam[0] : relatedTeam;
        const registrationId = Number(membership.registration_row_id);
        if (!team || !Number.isFinite(registrationId)) continue;
        const teamId = String(team.id);
        teamIds.add(teamId);
        portalSummaries.set(registrationId, {
          team: {
            id: team.id,
            name: team.name,
            team_code: team.team_code,
            track_preference: team.track_preference ?? null,
            track_id: team.track_id ?? null,
            member_count: team.member_count,
            max_members: team.max_members,
            is_locked: team.is_locked ?? false,
            created_at: team.created_at ?? null,
            ...resolveTrack(team),
          },
          role: String(membership.role || "member"),
          submission: null,
        });
      }
    }

    const teamIdList = Array.from(teamIds);
    let invitationSummaryAvailable = true;
    const submissionResults = await Promise.all(
      Array.from({ length: Math.ceil(teamIdList.length / 250) }, (_, chunkIndex) =>
        supabaseAdmin
          .from("project_submissions")
          .select(
            "team_id, project_title, tagline, description, tech_stack, github_url, youtube_url, live_demo_url, ping_results, last_verified_at, submitted_at, updated_at, submitted_by_name"
          )
          .in("team_id", teamIdList.slice(chunkIndex * 250, (chunkIndex + 1) * 250))
      )
    );
    const submissionsByTeam = new Map<string, Record<string, unknown>>();
    for (const submissionResult of submissionResults) {
      if (submissionResult.error) {
        portalDataAvailable = false;
        console.error("[Admin API] Failed loading participant submission summaries:", submissionResult.error);
        continue;
      }
      for (const submission of submissionResult.data || []) {
        submissionsByTeam.set(String(submission.team_id), submission as Record<string, unknown>);
      }
    }

    const pendingInviteResults = await Promise.all(
      Array.from({ length: Math.ceil(teamIdList.length / 250) }, (_, chunkIndex) =>
        supabaseAdmin
          .from("team_invites")
          .select("team_id")
          .in("team_id", teamIdList.slice(chunkIndex * 250, (chunkIndex + 1) * 250))
          .eq("direction", "invite")
          .eq("status", "pending")
      )
    );
    const pendingInvitesByTeam = new Map<string, number>();
    for (const inviteResult of pendingInviteResults) {
      if (inviteResult.error) {
        portalDataAvailable = false;
        invitationSummaryAvailable = false;
        console.error("[Admin API] Failed loading pending invitation summaries:", inviteResult.error);
        continue;
      }
      for (const invite of inviteResult.data || []) {
        const teamId = String(invite.team_id);
        pendingInvitesByTeam.set(teamId, (pendingInvitesByTeam.get(teamId) || 0) + 1);
      }
    }

    const enrichedResults = results.map((row) => {
      const portal = portalSummaries.get(row.id);
      return {
        ...row,
        portalDataAvailable,
        portalTeam: portal
          ? {
              ...portal,
              submission: submissionsByTeam.get(String(portal.team.id)) ?? null,
              pendingInvites: invitationSummaryAvailable
                ? pendingInvitesByTeam.get(String(portal.team.id)) ?? 0
                : null,
            }
          : null,
      };
    });

    return NextResponse.json(
      {
        success: true,
        cacheSource,
        admin: {
          email: adminRecord.email,
          fullName: adminRecord.full_name || userData.user.user_metadata?.full_name || "Organizer",
          role: adminRecord.role || "organizer",
        },
        count: results.length,
        registrations: enrichedResults,
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    console.error("[Admin API] Error in registrations handler:", err);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
