"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  Plus,
  RotateCcw,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import CustomSelect from "@/app/components/registration/CustomSelect";
import {
  COUNTRY_CODE_OPTIONS,
  COUNTRY_OPTIONS,
  splitStoredPhone,
} from "@/app/lib/country-codes";
import { cn } from "@/lib/utils";
import TeamAvatarBadge from "./TeamAvatarBadge";
import { FIELD_CLASS, SELECT_TRIGGER_CLASS } from "./form-styles";
import type { ActiveTeamDetails, PortalAuthSecurity, VerifiedParticipant } from "./types";

interface ParticipantProfileTabProps {
  participant: VerifiedParticipant;
  team: ActiveTeamDetails | null;
  authSecurity?: PortalAuthSecurity;
  onProfileSaved?: () => Promise<void> | void;
}

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

function safeHref(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

function GitHubMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.7 5.4-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
    </svg>
  );
}

function LinkedInMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.42v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z" />
    </svg>
  );
}

/** Two-column settings row: label rail on the left, form panel on the right. */
function SettingsSection({
  id,
  title,
  description,
  children,
}: {
  id?: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="grid gap-4 scroll-mt-24 md:grid-cols-[208px_minmax(0,1fr)] md:gap-10">
      <div className="md:pt-1">
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        <p className="mt-1 text-[13px] leading-relaxed text-[#8f7f66]">{description}</p>
      </div>
      <div className="rounded-2xl border border-border bg-card">{children}</div>
    </section>
  );
}

function Field({
  htmlFor,
  label,
  hint,
  className,
  children,
}: {
  htmlFor: string;
  label: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Label htmlFor={htmlFor} className="text-[13px] font-medium text-[#d9c7a8]">
        {label}
      </Label>
      {children}
      {hint && <p className="text-xs text-[#8f7f66]">{hint}</p>}
    </div>
  );
}

function LockedValue({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-xs text-[#8f7f66]">
        <Lock className="h-3 w-3" aria-hidden="true" />
        {label}
      </dt>
      <dd className={cn("mt-1 break-all text-sm text-foreground", mono && "font-mono")}>
        {value}
      </dd>
    </div>
  );
}

function Requirement({ met, children }: { met: boolean; children: React.ReactNode }) {
  return (
    <li className={cn("flex items-center gap-2 text-xs", met ? "text-[#d9c7a8]" : "text-[#8f7f66]")}>
      <span
        className={cn(
          "flex h-4 w-4 items-center justify-center rounded-full border",
          met ? "border-[#f8cf96] bg-[#f8cf96] text-[#1e140a]" : "border-[#4d3d28]"
        )}
        aria-hidden="true"
      >
        {met && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
      </span>
      {children}
      <span className="sr-only">{met ? "(done)" : "(not yet)"}</span>
    </li>
  );
}

export default function ParticipantProfileTab({
  participant,
  team,
  authSecurity,
  onProfileSaved,
}: ParticipantProfileTabProps) {
  const storedPhone = splitStoredPhone(participant.phone);
  const initial = {
    fullName: participant.full_name || "",
    university: participant.university || "",
    degree: participant.degree || "",
    branch: participant.branch || "",
    yearOfStudy: participant.year_of_study || "",
    countryCode: storedPhone.countryCode,
    phoneNumber: storedPhone.phoneNumber,
    city: participant.city || "",
    state: participant.state || "",
    country: participant.country || "India",
    githubUrl: participant.github_url || "",
    linkedinUrl: participant.linkedin_url || "",
  };

  const [fullName, setFullName] = useState(initial.fullName);
  const [university, setUniversity] = useState(initial.university);
  const [degree, setDegree] = useState(initial.degree);
  const [branch, setBranch] = useState(initial.branch);
  const [yearOfStudy, setYearOfStudy] = useState(initial.yearOfStudy);
  const [countryCode, setCountryCode] = useState(initial.countryCode);
  const [phoneNumber, setPhoneNumber] = useState(initial.phoneNumber);
  const [city, setCity] = useState(initial.city);
  const [stateVal, setStateVal] = useState(initial.state);
  const [country, setCountry] = useState(initial.country);
  const [githubUrl, setGithubUrl] = useState(initial.githubUrl);
  const [linkedinUrl, setLinkedinUrl] = useState(initial.linkedinUrl);
  const [saving, setSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const hasPassword = authSecurity?.hasPassword ?? true;

  const current = {
    fullName,
    university,
    degree,
    branch,
    yearOfStudy,
    countryCode,
    phoneNumber,
    city,
    state: stateVal,
    country,
    githubUrl,
    linkedinUrl,
  };
  const changedCount = (Object.keys(initial) as (keyof typeof initial)[]).filter(
    (key) => initial[key] !== current[key]
  ).length;
  const isDirty = changedCount > 0;

  const resetFields = () => {
    setFullName(initial.fullName);
    setUniversity(initial.university);
    setDegree(initial.degree);
    setBranch(initial.branch);
    setYearOfStudy(initial.yearOfStudy);
    setCountryCode(initial.countryCode);
    setPhoneNumber(initial.phoneNumber);
    setCity(initial.city);
    setStateVal(initial.state);
    setCountry(initial.country);
    setGithubUrl(initial.githubUrl);
    setLinkedinUrl(initial.linkedinUrl);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/portal/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          university,
          degree,
          branch,
          yearOfStudy,
          countryCode,
          phoneNumber,
          city,
          state: stateVal,
          country,
          githubUrl,
          linkedinUrl,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error || "Could not update profile settings.");
        return;
      }
      toast.success("Profile settings updated.");
      await onProfileSaved?.();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save profile settings.");
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);

    if (hasPassword && !currentPassword) {
      setPasswordError("Please enter your current password first.");
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch("/api/portal/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setPasswordError(json.error || "Could not update password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success(json.message || "Password updated.");
      await onProfileSaved?.();
    } catch (err: unknown) {
      setPasswordError(err instanceof Error ? err.message : "Failed to update password.");
    } finally {
      setSavingPassword(false);
    }
  };

  const copyRegistrationId = async () => {
    try {
      await navigator.clipboard.writeText(participant.registration_id);
      toast.success("Registration ID copied.");
    } catch {
      toast.error("Could not copy. Select the ID and copy it manually.");
    }
  };

  const membership = participant.is_ieee_cs_member
    ? "IEEE CS Member"
    : participant.is_ieee_member
      ? "IEEE Member"
      : "Participant";
  const academicLine = [participant.degree, participant.branch, participant.year_of_study]
    .filter(Boolean)
    .join(" · ");
  const githubHref = safeHref(participant.github_url);
  const linkedinHref = safeHref(participant.linkedin_url);
  const passwordLongEnough = newPassword.length >= 8;
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;
  const PasswordToggleIcon = showPasswords ? EyeOff : Eye;

  const passwordInput = (
    id: string,
    value: string,
    onChange: (value: string) => void,
    placeholder: string,
    autoComplete: string,
    extra?: { minLength?: number; maxLength?: number }
  ) => (
    <div className="relative">
      <Input
        id={id}
        type={showPasswords ? "text" : "password"}
        required
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(FIELD_CLASS, "pr-10")}
        {...extra}
      />
      <button
        type="button"
        onClick={() => setShowPasswords((prev) => !prev)}
        aria-label={showPasswords ? "Hide passwords" : "Show passwords"}
        aria-pressed={showPasswords}
        className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-[#8f7f66] hover:bg-[#1d150e] hover:text-[#f8cf96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <PasswordToggleIcon className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );

  return (
    <div className="space-y-12">
      {/* Identity + team overview */}
      <section className="grid gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card">
          <div className="flex items-start gap-4 p-5 sm:gap-5 sm:p-6">
            <div
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#f8cf96]/30 bg-[#f8cf96]/10 text-lg font-semibold tracking-tight text-[#f8cf96] sm:h-16 sm:w-16 sm:text-xl"
              aria-hidden="true"
            >
              {getInitials(participant.full_name)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <h2 className="truncate text-xl font-semibold tracking-tight text-foreground">
                  {participant.full_name}
                </h2>
                <span className="inline-flex items-center rounded-md border border-[#3d301f] bg-[#120d09] px-2 py-0.5 text-[11px] font-medium text-[#d9c7a8]">
                  {membership}
                </span>
              </div>
              <p className="mt-1 text-sm text-[#bfa988]">{participant.university}</p>
              {academicLine && (
                <p className="mt-0.5 text-[13px] text-[#8f7f66]">{academicLine}</p>
              )}
              <div className="mt-3 inline-flex items-center gap-1 rounded-md border border-[#3d301f] bg-[#120d09] py-0.5 pl-2 pr-0.5">
                <span className="sr-only">Registration ID:</span>
                <span className="font-mono text-xs text-[#f8cf96]">{participant.registration_id}</span>
                <button
                  type="button"
                  onClick={copyRegistrationId}
                  aria-label="Copy registration ID"
                  className="flex h-6 w-6 items-center justify-center rounded text-[#8f7f66] hover:bg-[#1d150e] hover:text-[#f8cf96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <dl className="mt-auto grid gap-4 bg-[#130d09] px-5 py-4 sm:grid-cols-2 sm:gap-8 sm:px-6">
            <LockedValue label="Personal email" value={participant.email} />
            <LockedValue label="College email" value={participant.college_email || "Not provided"} />
          </dl>
        </div>

        <div className="flex flex-col rounded-2xl border border-border bg-card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-medium text-[#8f7f66]">Your team</p>
            {team && (
              <Link
                href="/portal/team"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#f8cf96] hover:text-[#ffe2b8]"
              >
                Manage
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            )}
          </div>
          {team ? (
            <>
              <div className="mt-3 flex items-center gap-3">
                <TeamAvatarBadge avatar={team.avatar} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">{team.name}</p>
                  <p className="font-mono text-xs text-[#8f7f66]">{team.team_code}</p>
                </div>
              </div>
              <dl className="mt-auto space-y-2 pt-4 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#8f7f66]">Role</dt>
                  <dd className="capitalize text-foreground">{team.myRole}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#8f7f66]">Track</dt>
                  <dd className="truncate text-foreground">{team.track?.name || "Not selected"}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#8f7f66]">Members</dt>
                  <dd className="font-mono text-foreground">
                    {team.member_count}/{team.max_members}
                  </dd>
                </div>
              </dl>
            </>
          ) : (
            <>
              <p className="mt-3 text-sm font-semibold text-foreground">Not on a team yet</p>
              <p className="mt-1 text-[13px] leading-relaxed text-[#8f7f66]">
                Teams have 1–4 members. Start your own, or ask to join an open one.
              </p>
              <div className="mt-auto flex flex-wrap gap-2 pt-5">
                <Button asChild size="sm" className="h-8 rounded-lg">
                  <Link href="/portal/create">
                    <Plus className="h-3.5 w-3.5" />
                    Create team
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline" className="h-8 rounded-lg">
                  <Link href="/portal/join">
                    <UserPlus className="h-3.5 w-3.5" />
                    Join team
                  </Link>
                </Button>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Editable profile */}
      <form onSubmit={handleSave} className="space-y-10">
        <SettingsSection
          id="personal"
          title="Personal details"
          description="Your name as it appears on your team, and how organizers can reach you."
        >
          <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
            <Field htmlFor="profile-full-name" label="Full name">
              <Input
                id="profile-full-name"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                maxLength={100}
                className={FIELD_CLASS}
              />
            </Field>

            <Field htmlFor="profile-phone" label="Phone number">
              <div className="flex gap-2">
                <div className="w-[136px] shrink-0">
                  <CustomSelect
                    id="profile-country-code"
                    value={countryCode}
                    onChange={setCountryCode}
                    options={COUNTRY_CODE_OPTIONS}
                    placeholder="+91"
                    appearance="portal"
                    searchable
                    searchPlaceholder="Search country or code..."
                    aria-label="Phone country calling code"
                    triggerClassName={SELECT_TRIGGER_CLASS}
                    dropdownClassName="w-80 max-w-[calc(100vw-2rem)]"
                  />
                </div>
                <Input
                  id="profile-phone"
                  type="tel"
                  autoComplete="tel-national"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  required
                  maxLength={20}
                  placeholder="98765 43210"
                  className={FIELD_CLASS}
                />
              </div>
            </Field>

            <div className="grid gap-5 sm:col-span-2 sm:grid-cols-3">
              <Field htmlFor="profile-city" label="City">
                <Input
                  id="profile-city"
                  autoComplete="address-level2"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  maxLength={80}
                  className={FIELD_CLASS}
                />
              </Field>
              <Field htmlFor="profile-state" label="State / province">
                <Input
                  id="profile-state"
                  autoComplete="address-level1"
                  value={stateVal}
                  onChange={(e) => setStateVal(e.target.value)}
                  maxLength={80}
                  className={FIELD_CLASS}
                />
              </Field>
              <Field htmlFor="profile-country" label="Country of residence">
                <CustomSelect
                  id="profile-country"
                  value={country}
                  onChange={setCountry}
                  options={COUNTRY_OPTIONS}
                  placeholder="Select country"
                  appearance="portal"
                  searchable
                  searchPlaceholder="Search country..."
                  emptyMessage="No countries match that search."
                  aria-label="Country of residence"
                  triggerClassName={SELECT_TRIGGER_CLASS}
                />
              </Field>
            </div>
          </div>
        </SettingsSection>

        <SettingsSection
          id="academic"
          title="Academic details"
          description="Your college and course, as entered at registration."
        >
          <div className="grid gap-5 p-5 sm:grid-cols-3 sm:p-6">
            <Field htmlFor="profile-university" label="University / college" className="sm:col-span-2">
              <Input
                id="profile-university"
                autoComplete="organization"
                value={university}
                onChange={(e) => setUniversity(e.target.value)}
                required
                maxLength={150}
                className={FIELD_CLASS}
              />
            </Field>
            <Field htmlFor="profile-year" label="Year of study">
              <Input
                id="profile-year"
                value={yearOfStudy}
                onChange={(e) => setYearOfStudy(e.target.value)}
                required
                maxLength={40}
                className={FIELD_CLASS}
              />
            </Field>
            <Field htmlFor="profile-degree" label="Degree">
              <Input
                id="profile-degree"
                value={degree}
                onChange={(e) => setDegree(e.target.value)}
                required
                maxLength={80}
                className={FIELD_CLASS}
              />
            </Field>
            <Field htmlFor="profile-branch" label="Branch / department" className="sm:col-span-2">
              <Input
                id="profile-branch"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                required
                maxLength={100}
                className={FIELD_CLASS}
              />
            </Field>
          </div>
        </SettingsSection>

        <SettingsSection
          id="links"
          title="Developer links"
          description="Optional. Your GitHub and LinkedIn profiles."
        >
          <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
            {[
              {
                id: "profile-github",
                label: "GitHub",
                value: githubUrl,
                onChange: setGithubUrl,
                placeholder: "https://github.com/username",
                Mark: GitHubMark,
                savedHref: githubHref,
              },
              {
                id: "profile-linkedin",
                label: "LinkedIn",
                value: linkedinUrl,
                onChange: setLinkedinUrl,
                placeholder: "https://linkedin.com/in/username",
                Mark: LinkedInMark,
                savedHref: linkedinHref,
              },
            ].map(({ id, label, value, onChange, placeholder, Mark, savedHref }) => (
              <Field key={id} htmlFor={id} label={label}>
                <div className="relative">
                  <Mark className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8f7f66]" />
                  <Input
                    id={id}
                    type="url"
                    placeholder={placeholder}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    maxLength={250}
                    className={cn(FIELD_CLASS, "pl-9", savedHref && "pr-10")}
                  />
                  {savedHref && (
                    <a
                      href={savedHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open your saved ${label} profile`}
                      className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-[#8f7f66] hover:bg-[#1d150e] hover:text-[#f8cf96]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </Field>
            ))}
          </div>
        </SettingsSection>

        {/* Save bar: stays pinned to the bottom of the screen while there are unsaved edits. */}
        <div
          className={cn(
            "flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between md:ml-[248px]",
            isDirty
              ? "sticky bottom-4 z-20 border-[#f8cf96]/30 bg-[#1d150e] shadow-[0_16px_40px_-16px_rgba(6,4,2,0.9)]"
              : "border-border bg-card"
          )}
        >
          <p className="flex items-center gap-2 text-sm" role="status">
            <span
              className={cn("h-1.5 w-1.5 rounded-full", isDirty ? "bg-[#e2822f]" : "bg-[#6f604b]")}
              aria-hidden="true"
            />
            <span className={isDirty ? "text-foreground" : "text-[#8f7f66]"}>
              {isDirty
                ? `${changedCount} unsaved ${changedCount === 1 ? "change" : "changes"}`
                : "Profile is up to date"}
            </span>
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={resetFields}
              disabled={!isDirty || saving}
              className="h-9 rounded-lg text-[#bfa988]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Discard
            </Button>
            <Button type="submit" size="sm" disabled={!isDirty || saving} className="h-9 rounded-lg px-4">
              {saving ? "Saving..." : "Save changes"}
            </Button>
          </div>
        </div>
      </form>

      {/* Password */}
      <SettingsSection
        id="change-password"
        title={hasPassword ? "Password" : "Set a password"}
        description={
          hasPassword
            ? "Confirm your current password, then choose a new one."
            : "You signed in with Google. Add a password if you also want to sign in with email."
        }
      >
        <form onSubmit={handlePasswordSubmit}>
          <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
            {passwordError && (
              <Alert variant="destructive" className="sm:col-span-2">
                <AlertDescription>{passwordError}</AlertDescription>
              </Alert>
            )}

            {hasPassword && (
              <Field htmlFor="current-password" label="Current password" className="sm:col-span-2 sm:max-w-[calc(50%-10px)]">
                {passwordInput(
                  "current-password",
                  currentPassword,
                  setCurrentPassword,
                  "Your current password",
                  "current-password"
                )}
              </Field>
            )}

            <Field htmlFor="new-password" label="New password">
              {passwordInput("new-password", newPassword, setNewPassword, "Minimum 8 characters", "new-password", {
                minLength: 8,
                maxLength: 72,
              })}
            </Field>
            <Field htmlFor="confirm-new-password" label="Confirm new password">
              {passwordInput(
                "confirm-new-password",
                confirmPassword,
                setConfirmPassword,
                "Re-enter new password",
                "new-password",
                { minLength: 8, maxLength: 72 }
              )}
            </Field>

            <ul className="flex flex-wrap gap-x-6 gap-y-2 sm:col-span-2">
              <Requirement met={passwordLongEnough}>At least 8 characters</Requirement>
              <Requirement met={passwordsMatch}>Passwords match</Requirement>
            </ul>
          </div>

          <div className="flex flex-col gap-3 rounded-b-2xl bg-[#130d09] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p className="text-xs text-[#8f7f66]">
              Forgot it? You can always sign in with Google from the login page.
            </p>
            <Button type="submit" size="sm" disabled={savingPassword} className="h-9 shrink-0 rounded-lg px-4">
              {savingPassword ? "Updating..." : hasPassword ? "Update password" : "Set password"}
            </Button>
          </div>
        </form>
      </SettingsSection>
    </div>
  );
}
