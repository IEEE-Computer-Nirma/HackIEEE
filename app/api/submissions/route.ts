import { NextRequest, NextResponse } from "next/server";
import { getResolvedSubmissionWindow, isLoginOpen } from "@/app/flags";
import {
  getCachedActiveTracks,
  getCachedParticipantMembership,
  getCachedTeamBundle,
  invalidateTeamBundleCache,
} from "@/app/lib/db-cache";
import { checkSubmissionWindowGuard } from "@/app/lib/portal-api-helpers";
import { requireVerifiedParticipant } from "@/app/lib/portal-auth";
import { checkRateLimit } from "@/app/lib/redis";
import { pingSubmissionLinks } from "@/app/lib/submission-ping";
import { getSupabaseAdminClient } from "@/app/lib/supabase/server";
import { getSubmissionSaveVersion } from "@/app/lib/submission-version";
import { projectSubmissionSchema, type DatabaseTrack } from "@/app/lib/team-schema";
import { evaluateTeamChecklist } from "@/src/services/portal-rules";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!(await isLoginOpen())) {
    return NextResponse.json({ success: false, error: "Portal is closed." }, { status: 404 });
  }

  const auth = await requireVerifiedParticipant(req);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  const [membership, submissionWindow] = await Promise.all([
    getCachedParticipantMembership(auth.registration.id),
    getResolvedSubmissionWindow(),
  ]);

  if (!membership?.team_id) {
    return NextResponse.json({
      success: true,
      submission: null,
      submissionWindow,
    });
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database unavailable." }, { status: 500 });
  }

  const { data, error } = await supabase
    .from("project_submissions")
    .select("*")
    .eq("team_id", membership.team_id)
    .maybeSingle();

  if (error) {
    const missingTable =
      error.code === "42P01" || error.message.toLowerCase().includes("project_submissions");
    if (missingTable) {
      return NextResponse.json({
        success: true,
        submission: null,
        submissionWindow,
        schemaMissing: true,
      });
    }
    console.error("[Submissions API] Failed to load submission:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load the project submission right now. Please try again." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    success: true,
    submission: data ?? null,
    submissionWindow,
  });
}

export async function PUT(req: NextRequest) {
  if (!(await isLoginOpen())) {
    return NextResponse.json({ success: false, error: "Portal is closed." }, { status: 404 });
  }

  const windowResp = await checkSubmissionWindowGuard();
  if (windowResp) return windowResp;

  const auth = await requireVerifiedParticipant(req);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  const membership = await getCachedParticipantMembership(auth.registration.id);
  if (!membership?.team_id) {
    return NextResponse.json(
      { success: false, error: "Create or join a team before submitting a project." },
      { status: 409 }
    );
  }

  const rl = await checkRateLimit({
    bucket: "submission-save",
    identifier: membership.team_id,
    limit: 15,
    windowSeconds: 600,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: "Too many submission updates. Please wait a few minutes." },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const expectedUpdatedAt =
    typeof body.expectedUpdatedAt === "string" ? body.expectedUpdatedAt : null;
  const parsed = projectSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid project submission fields.",
      },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database unavailable." }, { status: 500 });
  }

  const [bundle, tracks] = await Promise.all([
    getCachedTeamBundle(membership.team_id),
    getCachedActiveTracks(),
  ]);

  if (!bundle?.team) {
    return NextResponse.json({ success: false, error: "Team record not found." }, { status: 404 });
  }

  const teamTrackId = bundle.team.track_id as string | null | undefined;
  const teamTrackPref = bundle.team.track_preference as string | null | undefined;
  let resolvedTrack: DatabaseTrack | null = null;
  if (teamTrackId) {
    resolvedTrack = tracks.find((t) => t.id === teamTrackId) ?? null;
  }
  if (!resolvedTrack && teamTrackPref) {
    const slugMatch = teamTrackPref.split(":")[0]?.toLowerCase().trim();
    resolvedTrack = tracks.find((t) => t.slug.toLowerCase() === slugMatch) ?? null;
  }

  const checklist = evaluateTeamChecklist({
    track: resolvedTrack,
    trackPreference: teamTrackPref,
    trackSelectionOpen: true,
    members: bundle.members.map((m) => {
      const regRow = m.registrations as Record<string, unknown> | null;
      return {
        registrationRowId: Number(m.registration_row_id),
        fullName: String(regRow?.full_name || "Participant"),
        role: m.role === "leader" ? "leader" : "member",
        kaggleUsername: (m.kaggle_username as string | null | undefined) ?? null,
      };
    }),
  });

  if (!checklist.hasTrack) {
    return NextResponse.json(
      {
        success: false,
        error: "Your team must select an ML or SWE track on the Tracks page before submitting.",
      },
      { status: 400 }
    );
  }

  if (checklist.leaderMissingKaggle) {
    return NextResponse.json(
      {
        success: false,
        error:
          "Your Team Leader must enter a Kaggle ID on the Tracks page before submitting on the ML track.",
      },
      { status: 400 }
    );
  }

  const pingResults = await pingSubmissionLinks({
    githubUrl: parsed.data.githubUrl,
    youtubeUrl: parsed.data.youtubeUrl,
    liveDemoUrl: parsed.data.liveDemoUrl,
  });

  if (pingResults.github && !pingResults.github.ok && pingResults.github.status === 404) {
    return NextResponse.json(
      {
        success: false,
        error:
          pingResults.github.message ||
          "GitHub link returned 404. Ensure the repository and folder are Public before submitting.",
        pingResults,
      },
      { status: 400 }
    );
  }

  if (
    pingResults.youtube &&
    !pingResults.youtube.ok &&
    (pingResults.youtube.status === 404 || pingResults.youtube.status === 400)
  ) {
    return NextResponse.json(
      {
        success: false,
        error:
          pingResults.youtube.message ||
          "YouTube demo URL appears unavailable or private. Use a Public or Unlisted video.",
        pingResults,
      },
      { status: 400 }
    );
  }

  const nowIso = new Date().toISOString();
  const payload = {
    team_id: membership.team_id,
    track_id: resolvedTrack && !resolvedTrack.id.startsWith("fallback-") ? resolvedTrack.id : null,
    track_slug: resolvedTrack?.slug ?? teamTrackPref?.toLowerCase() ?? null,
    project_title: parsed.data.projectTitle,
    tagline: parsed.data.tagline?.trim() || null,
    description: parsed.data.description,
    tech_stack: parsed.data.techStack,
    github_url: parsed.data.githubUrl,
    youtube_url: parsed.data.youtubeUrl,
    live_demo_url: parsed.data.liveDemoUrl?.trim() || null,
    kaggle_submission_url: checklist.requiresKaggle
      ? parsed.data.kaggleSubmissionUrl?.trim() || null
      : null,
    ping_results: pingResults,
    last_verified_at: nowIso,
    submitted_by_reg_id: auth.registration.id,
    submitted_by_name: auth.registration.full_name,
    updated_at: nowIso,
  };

  const { data: existing, error: existingErr } = await supabase
    .from("project_submissions")
    .select("id, updated_at")
    .eq("team_id", membership.team_id)
    .maybeSingle();

  if (existingErr) {
    console.error("[Submissions API] Failed to check current submission version:", existingErr);
    const missingTable =
      existingErr.code === "42P01" ||
      existingErr.message.toLowerCase().includes("project_submissions");
    return NextResponse.json(
      {
        success: false,
        error: missingTable
          ? "Database setup incomplete: execute supabase/teams-schema.sql in Supabase SQL Editor first."
          : "Could not verify the current submission. Please try again.",
      },
      { status: 500 }
    );
  }

  const saveVersion = getSubmissionSaveVersion(
    existing?.updated_at ?? null,
    expectedUpdatedAt
  );
  if (saveVersion.conflict) {
    return NextResponse.json(
      {
        success: false,
        error: "This submission changed in another session. Refresh the page and review the latest version before saving.",
      },
      { status: 409 }
    );
  }

  payload.updated_at = saveVersion.updatedAt;

  const saveQuery = existing
    ? supabase
        .from("project_submissions")
        .update(payload)
        .eq("id", existing.id)
        .eq("updated_at", expectedUpdatedAt!)
        .select("*")
        .maybeSingle()
    : supabase.from("project_submissions").insert(payload).select("*").single();

  const { data: saved, error: upsertErr } = await saveQuery;
  if (!upsertErr && !saved) {
    return NextResponse.json(
      {
        success: false,
        error: "This submission changed in another session. Refresh the page and review the latest version before saving.",
      },
      { status: 409 }
    );
  }

  if (upsertErr) {
    console.error("[Submissions API] Failed to save submission:", upsertErr);
    if (upsertErr.code === "23505") {
      return NextResponse.json(
        {
          success: false,
          error: "A submission was saved in another session. Refresh the page and review the latest version before saving.",
        },
        { status: 409 }
      );
    }
    const missingTable =
      upsertErr.code === "42P01" ||
      upsertErr.message.toLowerCase().includes("project_submissions");
    return NextResponse.json(
      {
        success: false,
        error: missingTable
          ? "Database setup incomplete: execute the updated supabase/teams-schema.sql script in Supabase SQL Editor first."
          : "Could not save the project submission right now. Please try again.",
      },
      { status: 500 }
    );
  }

  await invalidateTeamBundleCache(membership.team_id);

  return NextResponse.json({
    success: true,
    submission: saved,
    pingResults,
  });
}
