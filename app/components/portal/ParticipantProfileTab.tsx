"use client";

import React, { useState } from "react";
import {
  ShieldCheck,
  GraduationCap,
  MapPin,
  ExternalLink,
  Mail,
  Award,
  Users,
  KeyRound,
  Save,
  RotateCcw,
  Lock,
  Eye,
  EyeOff,
} from "lucide-react";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
  const [city, setCity] = useState(participant.city || "");
  const [stateVal, setStateVal] = useState(participant.state || "");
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
    setCity(participant.city || "");
    setStateVal(participant.state || "");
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
          city,
          state: stateVal,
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
  const locationText = [participant.city, participant.state].filter(Boolean).join(", ");

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Avatar className="h-14 w-14 rounded-xl border border-[#f8cf96]/25 bg-[#1d130a]">
                <AvatarFallback className="rounded-xl bg-[#1d130a] text-[#f8cf96] text-base font-semibold">
                  {getInitials(participant.full_name)}
                </AvatarFallback>
              </Avatar>
              <div>
                <CardTitle className="text-xl">{participant.full_name}</CardTitle>
                <CardDescription className="mt-0.5">
                  Verified HackIEEE 2027 Participant Credentials
                </CardDescription>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="outline" className="font-mono text-xs px-3 py-1 gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#e2822f]" />
                {participant.registration_id}
              </Badge>
              <Badge variant="secondary" className="font-mono text-xs gap-1">
                <Award className="h-3 w-3 text-[#f8cf96]" />
                {participant.is_ieee_cs_member
                  ? "IEEE CS Member"
                  : participant.is_ieee_member
                    ? "IEEE Member"
                    : "General Participant"}
              </Badge>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <div className="rounded-lg border bg-muted/40 p-4">
              <p className="text-[11px] font-mono uppercase text-muted-foreground flex items-center gap-1.5">
                <Mail className="h-3 w-3 text-[#e2822f]" />
                Personal Email (Locked)
              </p>
              <p className="font-medium mt-1 truncate">{participant.email}</p>
            </div>

            <div className="rounded-lg border bg-muted/40 p-4">
              <p className="text-[11px] font-mono uppercase text-muted-foreground flex items-center gap-1.5">
                <Mail className="h-3 w-3 text-[#e2822f]" />
                College Email (Locked)
              </p>
              <p className="font-medium mt-1 truncate">{participant.college_email || "—"}</p>
            </div>

            <div className="rounded-lg border bg-muted/40 p-4">
              <p className="text-[11px] font-mono uppercase text-muted-foreground flex items-center gap-1.5">
                <MapPin className="h-3 w-3 text-[#e2822f]" />
                Location
              </p>
              <p className="font-medium mt-1">{locationText || "—"}</p>
            </div>

            <div className="rounded-lg border bg-muted/40 p-4 sm:col-span-2">
              <p className="text-[11px] font-mono uppercase text-muted-foreground flex items-center gap-1.5">
                <GraduationCap className="h-3 w-3 text-[#e2822f]" />
                Institution &amp; Academic Track
              </p>
              <p className="font-medium mt-1">{participant.university}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {participant.degree}, {participant.branch} &bull; {participant.year_of_study}
              </p>
            </div>

            <div className="rounded-lg border bg-muted/40 p-4 flex flex-col justify-between">
              <p className="text-[11px] font-mono uppercase text-muted-foreground">
                Developer &amp; Social Links
              </p>
              <div className="flex flex-wrap gap-2 mt-2">
                {githubHref ? (
                  <a
                    href={githubHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border bg-background px-2.5 py-1 text-xs hover:bg-accent"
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
                    className="inline-flex items-center gap-1 rounded-md border bg-background px-2.5 py-1 text-xs hover:bg-accent"
                  >
                    LinkedIn <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <span className="text-xs text-muted-foreground">No LinkedIn</span>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-lg border bg-muted/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {team ? (
              <>
                <div className="flex items-center gap-3 min-w-0">
                  <TeamAvatarBadge avatar={team.avatar} size="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold truncate">{team.name}</span>
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {team.team_code}
                      </Badge>
                      <Badge variant="secondary" className="font-mono text-[10px] gap-1">
                        <Users className="h-3 w-3" />
                        {team.member_count}/{team.max_members}
                      </Badge>
                    </div>
                    {team.title && (
                      <p className="text-xs text-muted-foreground truncate mt-0.5">{team.title}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <Badge variant="outline" className="capitalize">
                    Role: {team.myRole}
                  </Badge>
                  {team.track?.name && <Badge>{team.track.name}</Badge>}
                </div>
              </>
            ) : (
              <div className="text-xs text-muted-foreground">
                <span className="font-mono uppercase font-semibold text-foreground">
                  Team Status:
                </span>{" "}
                No active team yet — create a team or request to join one from the sidebar.
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Editable Profile Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Edit Profile Settings</CardTitle>
          <CardDescription>
            Update your name, college details, location, or developer links. Verified emails and
            registration ID remain locked for portal security.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-5">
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

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="profile-city">City</Label>
                  <Input
                    id="profile-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    maxLength={80}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="profile-state">State</Label>
                  <Input
                    id="profile-state"
                    value={stateVal}
                    onChange={(e) => setStateVal(e.target.value)}
                    maxLength={80}
                  />
                </div>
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

            <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-border">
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
        </CardContent>
      </Card>

      {/* Password Security */}
      <Card id="change-password">
        <CardHeader>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[#e2822f]" />
                {hasPassword ? "Change Password" : "Set Portal Password"}
              </CardTitle>
              <CardDescription className="mt-1">
                {hasPassword
                  ? "Enter your current password to verify your identity, then choose a new password (at least 8 characters)."
                  : "You signed in with Google and have no password yet. Set a password below if you also want email-and-password sign-in."}
              </CardDescription>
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
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePasswordSubmit} className="space-y-4 max-w-2xl">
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

            <div className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-3">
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
        </CardContent>
      </Card>
    </div>
  );
}
