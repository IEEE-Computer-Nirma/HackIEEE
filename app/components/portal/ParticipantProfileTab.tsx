"use client";

import React, { useState } from "react";
import {
  ShieldCheck,
  ExternalLink,
  KeyRound,
  Save,
  RotateCcw,
  Lock,
  Eye,
  EyeOff,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
import TeamAvatarBadge from "./TeamAvatarBadge";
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
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export default function ParticipantProfileTab({
  participant,
  team,
  authSecurity,
  onProfileSaved,
}: ParticipantProfileTabProps) {
  const [fullName, setFullName] = useState(participant.full_name || "");
  const [university, setUniversity] = useState(participant.university || "");
  const [degree, setDegree] = useState(participant.degree || "");
  const [branch, setBranch] = useState(participant.branch || "");
  const [yearOfStudy, setYearOfStudy] = useState(participant.year_of_study || "");
  const storedPhone = splitStoredPhone(participant.phone);
  const [countryCode, setCountryCode] = useState(storedPhone.countryCode);
  const [phoneNumber, setPhoneNumber] = useState(storedPhone.phoneNumber);
  const [city, setCity] = useState(participant.city || "");
  const [stateVal, setStateVal] = useState(participant.state || "");
  const [country, setCountry] = useState(participant.country || "India");
  const [githubUrl, setGithubUrl] = useState(participant.github_url || "");
  const [linkedinUrl, setLinkedinUrl] = useState(participant.linkedin_url || "");
  const [saving, setSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const hasPassword = authSecurity?.hasPassword ?? true;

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
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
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

  const resetFields = () => {
    setFullName(participant.full_name || "");
    setUniversity(participant.university || "");
    setDegree(participant.degree || "");
    setBranch(participant.branch || "");
    setYearOfStudy(participant.year_of_study || "");
    setCountryCode(storedPhone.countryCode);
    setPhoneNumber(storedPhone.phoneNumber);
    setCity(participant.city || "");
    setStateVal(participant.state || "");
    setCountry(participant.country || "India");
    setGithubUrl(participant.github_url || "");
    setLinkedinUrl(participant.linkedin_url || "");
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

  const githubHref = safeHref(participant.github_url);
  const linkedinHref = safeHref(participant.linkedin_url);
  const locationText = [participant.city, participant.state, participant.country]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="space-y-8">
      {/* Top Identity Header */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-5">
          <div className="flex items-center gap-4 min-w-0">
            <Avatar className="h-14 w-14 rounded-xl border border-[#f8cf96]/25 bg-[#1d130a] shrink-0">
              <AvatarFallback className="rounded-xl bg-[#1d130a] text-[#f8cf96] text-base font-semibold">
                {getInitials(participant.full_name)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#e2822f]">
                Verified Credentials
              </p>
              <h2 className="text-xl font-bold tracking-tight truncate mt-0.5">
                {participant.full_name}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <Badge variant="outline" className="font-mono text-xs px-2.5 py-1 gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#e2822f]" />
              {participant.registration_id}
            </Badge>
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground border border-border rounded-md px-2.5 py-1">
              {participant.is_ieee_cs_member
                ? "IEEE CS Member"
                : participant.is_ieee_member
                  ? "IEEE Member"
                  : "General Participant"}
            </span>
          </div>
        </div>

        {/* Flat Hairline Credentials Ledger */}
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-5 border-b border-border pb-6 text-sm">
          <div>
            <dt className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
              Personal Email (Locked)
            </dt>
            <dd className="font-medium mt-1 truncate">{participant.email}</dd>
          </div>

          <div>
            <dt className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
              College Email (Locked)
            </dt>
            <dd className="font-medium mt-1 truncate">{participant.college_email || "—"}</dd>
          </div>

          <div>
            <dt className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
              Phone
            </dt>
            <dd className="font-medium mt-1">{participant.phone || "—"}</dd>
          </div>

          <div>
            <dt className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
              Location
            </dt>
            <dd className="font-medium mt-1">{locationText || "—"}</dd>
          </div>

          <div className="sm:col-span-2">
            <dt className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
              Institution &amp; Academic Track
            </dt>
            <dd className="font-medium mt-1">{participant.university}</dd>
            <dd className="text-xs text-muted-foreground mt-0.5">
              {participant.degree}, {participant.branch} &bull; {participant.year_of_study}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
              Developer Links
            </dt>
            <dd className="flex flex-wrap items-center gap-2 mt-1.5">
              {githubHref ? (
                <a
                  href={githubHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs hover:bg-accent"
                >
                  GitHub <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <span className="text-xs text-muted-foreground">No GitHub</span>
              )}
              {linkedinHref ? (
                <a
                  href={linkedinHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs hover:bg-accent"
                >
                  LinkedIn <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <span className="text-xs text-muted-foreground">No LinkedIn</span>
              )}
            </dd>
          </div>
        </dl>

        {/* Inline Team Status Strip */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-5">
          {team ? (
            <>
              <div className="flex items-center gap-3 min-w-0">
                <TeamAvatarBadge avatar={team.avatar} size="sm" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm truncate">{team.name}</span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {team.team_code}
                    </span>
                    <span className="font-mono text-xs text-muted-foreground">
                      &bull; {team.member_count}/{team.max_members}
                    </span>
                  </div>
                  {team.title && (
                    <p className="text-xs text-muted-foreground truncate mt-0.5">{team.title}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <Badge variant="outline" className="capitalize font-mono text-[11px]">
                  {team.myRole}
                </Badge>
                {team.track?.name && (
                  <Badge variant="secondary" className="font-mono text-[11px]">
                    {team.track.name}
                  </Badge>
                )}
              </div>
            </>
          ) : (
            <p className="text-xs text-muted-foreground">
              <span className="font-mono uppercase text-foreground mr-2">Team Status:</span>
              No active squad yet — create a team or send a join request from the sidebar.
            </p>
          )}
        </div>
      </section>

      {/* Editable Profile Settings */}
      <section className="space-y-5 border-b border-border pb-8">
        <div>
          <h3 className="text-base font-semibold">Edit Profile Details</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Update your name, phone, location, college details, or developer links. Your phone&apos;s
            country code and your country of residence are set separately. Verified emails and
            registration ID stay locked.
          </p>
        </div>

        <form onSubmit={handleSave} className="space-y-5 max-w-4xl">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="profile-full-name">Full Name</Label>
                <Input
                  id="profile-full-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  maxLength={100}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="profile-phone">Phone Number</Label>
                <div className="flex gap-2">
                  <div className="w-28 shrink-0">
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
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 md:col-span-2">
                <div className="space-y-1.5">
                  <Label htmlFor="profile-city">City</Label>
                  <Input
                    id="profile-city"
                    autoComplete="address-level2"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    maxLength={80}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="profile-state">State / Province</Label>
                  <Input
                    id="profile-state"
                    autoComplete="address-level1"
                    value={stateVal}
                    onChange={(e) => setStateVal(e.target.value)}
                    maxLength={80}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="profile-country">Country of Residence</Label>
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
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="profile-university">University / College</Label>
                <Input
                  id="profile-university"
                  value={university}
                  onChange={(e) => setUniversity(e.target.value)}
                  required
                  maxLength={150}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="profile-degree">Degree</Label>
                <Input
                  id="profile-degree"
                  value={degree}
                  onChange={(e) => setDegree(e.target.value)}
                  required
                  maxLength={80}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="profile-branch">Branch / Department</Label>
                <Input
                  id="profile-branch"
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  required
                  maxLength={100}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="profile-year">Year of Study</Label>
                <Input
                  id="profile-year"
                  value={yearOfStudy}
                  onChange={(e) => setYearOfStudy(e.target.value)}
                  required
                  maxLength={40}
                />
              </div>


              <div className="space-y-1.5">
                <Label htmlFor="profile-github">GitHub URL</Label>
                <Input
                  id="profile-github"
                  type="url"
                  placeholder="https://github.com/username"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  maxLength={250}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="profile-linkedin">LinkedIn URL</Label>
                <Input
                  id="profile-linkedin"
                  type="url"
                  placeholder="https://linkedin.com/in/username"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  maxLength={250}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <Button type="submit" disabled={saving}>
                <Save className="h-4 w-4" />
                {saving ? "Saving Changes..." : "Save Profile Changes"}
              </Button>
              <Button type="button" variant="outline" onClick={resetFields} disabled={saving}>
                <RotateCcw className="h-4 w-4" />
                Reset
              </Button>
            </div>
          </form>
      </section>

      {/* Password Security */}
      <section id="change-password" className="space-y-5 pb-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h3 className="text-base font-semibold flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#e2822f]" />
              {hasPassword ? "Change Password" : "Set Portal Password"}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {hasPassword
                ? "Enter your current password to verify your identity, then choose a new password (at least 8 characters)."
                : "You signed in with Google and have no password yet. Set a password below if you also want email-and-password sign-in."}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowPasswords((prev) => !prev)}
          >
            {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span>{showPasswords ? "Hide" : "Show"}</span>
          </Button>
        </div>

        <form onSubmit={handlePasswordSubmit} className="space-y-4 max-w-4xl">
            {passwordError && (
              <Alert variant="destructive">
                <AlertDescription>{passwordError}</AlertDescription>
              </Alert>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {hasPassword && (
                <div className="space-y-1.5">
                  <Label htmlFor="current-password">Current Password</Label>
                  <div className="relative">
                    <Lock className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                    <Input
                      id="current-password"
                      type={showPasswords ? "text" : "password"}
                      required
                      placeholder="Old password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="new-password">New Password</Label>
                <div className="relative">
                  <Lock className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                  <Input
                    id="new-password"
                    type={showPasswords ? "text" : "password"}
                    required
                    minLength={8}
                    maxLength={72}
                    placeholder="Minimum 8 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirm-new-password">Confirm New Password</Label>
                <div className="relative">
                  <Lock className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                  <Input
                    id="confirm-new-password"
                    type={showPasswords ? "text" : "password"}
                    required
                    minLength={8}
                    maxLength={72}
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <Button type="submit" disabled={savingPassword}>
                <KeyRound className="h-4 w-4" />
                {savingPassword
                  ? "Updating Password..."
                  : hasPassword
                    ? "Update Password"
                    : "Set Portal Password"}
              </Button>
              <span className="text-xs text-muted-foreground">
                Forgot your old password? You can always sign in directly via Google on the login page.
              </span>
            </div>
          </form>
      </section>
    </div>
  );
}
