import { NextRequest, NextResponse } from "next/server";
import { isLoginOpen } from "@/app/flags";
import {
  getCachedParticipantMembership,
  invalidateAdminRegistrationsCache,
  invalidateRegistrationEmailCache,
  invalidateTeamsDirectoryCache,
} from "@/app/lib/db-cache";
import { requireVerifiedParticipant } from "@/app/lib/portal-auth";
import { getSupabaseAdminClient } from "@/app/lib/supabase/server";
import { updateParticipantProfileSchema } from "@/app/lib/team-schema";

export const dynamic = "force-dynamic";

const PROFILE_SELECT_COLUMNS =
  "id, registration_id, email, college_email, full_name, phone, city, state, country, university, degree, branch, year_of_study, is_ieee_member, is_ieee_cs_member, linkedin_url, github_url";

export async function PATCH(req: NextRequest) {
  if (!(await isLoginOpen())) {
    return NextResponse.json({ success: false, error: "Portal is closed." }, { status: 404 });
  }

  const auth = await requireVerifiedParticipant(req);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database unavailable." }, { status: 500 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = updateParticipantProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid profile details.",
      },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const updatePayload = {
    full_name: data.fullName.trim(),
    phone: `${data.countryCode} ${data.phoneNumber.trim()}`,
    city: data.city?.trim() || null,
    state: data.state?.trim() || null,
    country: data.country.trim(),
    university: data.university.trim(),
    degree: data.degree.trim(),
    branch: data.branch.trim(),
    year_of_study: data.yearOfStudy.trim(),
    linkedin_url: data.linkedinUrl?.trim() || null,
    github_url: data.githubUrl?.trim() || null,
  };

  const { data: updatedReg, error: updateErr } = await supabase
    .from("registrations")
    .update(updatePayload)
    .eq("id", auth.registration.id)
    .select(PROFILE_SELECT_COLUMNS)
    .single();

  if (updateErr || !updatedReg) {
    console.error("[Portal Profile API] Failed to update profile:", updateErr);
    return NextResponse.json(
      { success: false, error: "Could not save profile changes right now. Please try again." },
      { status: 500 }
    );
  }

  await supabase
    .from("participant_accounts")
    .update({ full_name: updatePayload.full_name })
    .eq("registration_row_id", auth.registration.id);

  const membership = await getCachedParticipantMembership(auth.registration.id);
  if (membership?.team_id && membership.role === "leader") {
    await supabase
      .from("teams")
      .update({
        leader_name: updatePayload.full_name,
        leader_university: updatePayload.university,
      })
      .eq("id", membership.team_id);
  }

  await Promise.all([
    invalidateRegistrationEmailCache([auth.registration.email, auth.registration.college_email]),
    invalidateAdminRegistrationsCache(),
    invalidateTeamsDirectoryCache(membership?.team_id),
  ]);

  return NextResponse.json({
    success: true,
    registration: updatedReg,
  });
}
