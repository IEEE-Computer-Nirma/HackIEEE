import { NextRequest, NextResponse } from "next/server";
import { getResolvedSubmissionWindow, isLoginOpen, isTrackSelectionOpen } from "@/app/flags";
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
import {
  isValidYouTubeVideoUrl,
  projectSubmissionSchema,
  type DatabaseTrack,
} from "@/app/lib/team-schema";
import { evaluateTeamChecklist } from "@/src/services/portal-rules";

export const dynamic = "force-dynamic";

function buildSubmissionAuditSnapshot(row: Record<string, unknown>): Record<string, unknown> {
  return {
    track_id: row.track_id ?? null,
    track_slug: row.track_slug ?? null,
    project_title: row.project_title ?? null,
    tagline: row.tagline ?? null,
    description: row.description ?? null,
    tech_stack: row.tech_stack ?? null,
    github_url: row.github_url ?? null,
    demo_url: row.demo_url ?? row.youtube_url ?? null,
    youtube_url: row.youtube_url ?? null,
    live_demo_url: row.live_demo_url ?? null,
    kaggle_submission_url: row.kaggle_submission_url ?? null,
    used_kiro: Boolean(row.used_kiro),
    kiro_usage_video_url: row.kiro_usage_video_url ?? null,
    kiro_usage_where: row.kiro_usage_where ?? null,
  };
}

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
      logs: [],
    });
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database unavailable." }, { status: 500 });
  }

  const [{ data, error }, logsRes] = await Promise.all([
    supabase
      .from("project_submissions")
      .select("*")
      .eq("team_id", membership.team_id)
      .maybeSingle(),
    supabase
      .from("project_submission_logs")
      .select("id, submission_id, team_id, action, actor_reg_id, actor_name, previous_values, new_values, created_at")
      .eq("team_id", membership.team_id)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  if (error) {
    const missingTable =
      error.code === "42P01" || error.message.toLowerCase().includes("project_submissions");
    if (missingTable) {
      return NextResponse.json({
        success: true,
        submission: null,
        submissionWindow,
        logs: [],
        schemaMissing: true,
      });
    }
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  const logs = logsRes.error ? [] : (logsRes.data ?? []);

  return NextResponse.json({
    success: true,
    submission: data ?? null,
    submissionWindow,
    logs,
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

  const [bundle, tracks, trackSelectionOpen] = await Promise.all([
    getCachedTeamBundle(membership.team_id),
    getCachedActiveTracks(),
    isTrackSelectionOpen(),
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
    trackSelectionOpen,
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

  if (trackSelectionOpen && !checklist.hasTrack) {
    return NextResponse.json(
      {
        success: false,
        error: "Your team must select an ML or SWE track on the Tracks page before submitting.",
      },
      { status: 400 }
    );
  }

  if (trackSelectionOpen && checklist.leaderMissingKaggle) {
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
    demoUrl: parsed.data.demoUrl,
    liveDemoUrl: parsed.data.liveDemoUrl,
    kiroUsageVideoUrl: parsed.data.usedKiro ? parsed.data.kiroUsageVideoUrl : null,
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
    pingResults.demo &&
    !pingResults.demo.ok &&
    (pingResults.demo.status === 404 || pingResults.demo.status === 400)
  ) {
    return NextResponse.json(
      {
        success: false,
        error:
          pingResults.demo.message ||
          "Demo / presentation URL appears unavailable or private. Ensure reviewers can open the link.",
        pingResults,
      },
      { status: 400 }
    );
  }

  if (
    parsed.data.usedKiro &&
    pingResults.kiroVideo &&
    !pingResults.kiroVideo.ok &&
    (pingResults.kiroVideo.status === 404 || pingResults.kiroVideo.status === 400)
  ) {
    return NextResponse.json(
      {
        success: false,
        error:
          pingResults.kiroVideo.message ||
          "Kiro usage video URL appears unavailable or private. Ensure reviewers can open the link.",
        pingResults,
      },
      { status: 400 }
    );
  }

  const { data: existingSubmission } = await supabase
    .from("project_submissions")
    .select("*")
    .eq("team_id", membership.team_id)
    .maybeSingle();

  const action = existingSubmission ? "updated" : "created";
  const previousValues = existingSubmission
    ? buildSubmissionAuditSnapshot(existingSubmission as Record<string, unknown>)
    : null;

  const nowIso = new Date().toISOString();
  const demoUrl = parsed.data.demoUrl.trim();
  const kiroUsageVideoUrl = parsed.data.usedKiro
    ? parsed.data.kiroUsageVideoUrl?.trim() || null
    : null;
  const kiroUsageWhere = parsed.data.usedKiro
    ? parsed.data.kiroUsageWhere?.trim() || null
    : null;

  const payload = {
    team_id: membership.team_id,
    track_id: resolvedTrack && !resolvedTrack.id.startsWith("fallback-") ? resolvedTrack.id : null,
    track_slug: resolvedTrack?.slug ?? teamTrackPref?.toLowerCase() ?? null,
    project_title: parsed.data.projectTitle,
    tagline: parsed.data.tagline?.trim() || null,
    description: parsed.data.description,
    tech_stack: parsed.data.techStack,
    github_url: parsed.data.githubUrl,
    demo_url: demoUrl,
    youtube_url: isValidYouTubeVideoUrl(demoUrl) ? demoUrl : null,
    live_demo_url: parsed.data.liveDemoUrl?.trim() || null,
    kaggle_submission_url: checklist.requiresKaggle
      ? parsed.data.kaggleSubmissionUrl?.trim() || null
      : null,
    used_kiro: Boolean(parsed.data.usedKiro),
    kiro_usage_video_url: kiroUsageVideoUrl,
    kiro_usage_where: kiroUsageWhere,
    ping_results: pingResults,
    last_verified_at: nowIso,
    submitted_by_reg_id: auth.registration.id,
    submitted_by_name: auth.registration.full_name,
    updated_at: nowIso,
  };

  const { data: saved, error: upsertErr } = await supabase
    .from("project_submissions")
    .upsert(payload, { onConflict: "team_id" })
    .select("*")
    .single();

  if (upsertErr) {
    const missingTable =
      upsertErr.code === "42P01" ||
      upsertErr.message.toLowerCase().includes("project_submissions");
    return NextResponse.json(
      {
        success: false,
        error: missingTable
          ? "Database setup incomplete: execute the updated supabase/teams-schema.sql script in Supabase SQL Editor first."
          : upsertErr.message || "Could not save project submission.",
      },
      { status: 500 }
    );
  }

  const newValues = buildSubmissionAuditSnapshot(saved as Record<string, unknown>);
  const { error: logErr } = await supabase.from("project_submission_logs").insert({
    submission_id: saved.id,
    team_id: membership.team_id,
    action,
    actor_reg_id: auth.registration.id,
    actor_name: auth.registration.full_name,
    previous_values: previousValues,
    new_values: newValues,
  });

  if (logErr) {
    console.warn("[Submission Log Warning]", logErr.message);
  }

  await invalidateTeamBundleCache(membership.team_id);

  return NextResponse.json({
    success: true,
    submission: saved,
    pingResults,
  });
}
