"use client";

import { SHOW_ML_LEADERBOARD } from "@/app/lib/leaderboard-view";
import { resolveSubmissionEligibility } from "@/app/lib/submission-eligibility";
import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  PlusCircle,
  Search,
  Compass,
  Trophy,
  FolderGit2,
  Crown,
  IdCard,
  HelpCircle,
  LogOut,
  KeyRound,
  ChevronsUpDown,
  AlertTriangle,
  Menu,
  ArrowUpRight,
  Bell,
  FileText,
} from "lucide-react";
import { useAuthNav } from "@/app/components/AuthProvider";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { usePortal } from "./PortalProvider";
import DeadlineCountdown from "./DeadlineCountdown";
import TutorialModal from "./TutorialModal";
import StatusPopup from "./StatusPopup";
import { buildNextSteps } from "./next-steps";
import InviteNotifications from "./InviteNotifications";

const ROUTE_TITLES: Record<string, string> = {
  "/portal": "Overview",
  "/portal/team": "My Team",
  "/portal/tracks": "Tracks",
  "/portal/submissions": "Submissions",
  "/portal/leaderboard": SHOW_ML_LEADERBOARD ? "Leaderboard" : "Closed page",
  "/portal/join": "Join a Team",
  "/portal/create": "Create Team",
  "/portal/leader": "Leader Console",
  "/portal/profile": "Profile Settings",
};

/** The pop-up does not open by itself on the pages where its steps get done. */
const NO_POPUP_ROUTES = ["/portal/create", "/portal/join", "/portal/team", "/portal/tracks", "/portal/leader"];

function getInitials(name?: string | null) {
  if (!name) return "HI";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

export default function PortalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { registrationOpen } = useAuthNav();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  // "auto" on every visit, so the reminder comes back until everything is done.
  const [popup, setPopup] = useState<"auto" | "open" | "closed">("auto");
  const [dismissedInvites, setDismissedInvites] = useState<ReadonlySet<string>>(new Set());

  const {
    loading,
    authError,
    portalData,
    discord,
    availableTeams,
    tutorialOpen,
    dismissTutorial,
    openTutorial,
    refreshAll,
    respondToInvite,
    signOut,
  } = usePortal();

  if (loading) {
    return (
      <div className="portal-dune portal-shell min-h-[100dvh] bg-background text-foreground flex">
        <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-border bg-[#0e0a07] p-4 space-y-6">
          <Skeleton className="h-10 w-full bg-[#1a140e]" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-full bg-[#1a140e]" />
            <Skeleton className="h-8 w-full bg-[#1a140e]" />
            <Skeleton className="h-8 w-full bg-[#1a140e]" />
          </div>
        </aside>
        <div className="flex-1 p-6 space-y-6">
          <div className="flex items-center justify-between">
            <Skeleton className="h-9 w-56 bg-[#1a140e]" />
            <Skeleton className="h-9 w-36 bg-[#1a140e]" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Skeleton className="h-32 bg-[#1a140e]" />
            <Skeleton className="h-32 bg-[#1a140e]" />
            <Skeleton className="h-32 bg-[#1a140e]" />
          </div>
          <Skeleton className="h-72 w-full bg-[#1a140e]" />
        </div>
      </div>
    );
  }

  if (authError?.code === "NOT_REGISTERED") {
    return (
      <main className="portal-dune portal-shell min-h-[100dvh] bg-background text-foreground py-16 px-4 flex items-center justify-center">
        <div className="max-w-lg w-full rounded-2xl border border-[#f8cf96]/20 bg-[#1a140e] p-1.5">
          <Card className="w-full rounded-[calc(1rem-0.375rem)] border-[#f8cf96]/10 bg-[#120d09]">
            <CardHeader>
              <div className="flex items-center gap-2 text-destructive mb-1">
                <AlertTriangle className="h-5 w-5" />
                <span className="text-xs font-mono uppercase tracking-wider">
                  Registration Required
                </span>
              </div>
              <CardTitle>Email Not Registered for HackIEEE 2027</CardTitle>
              <CardDescription>
                You signed in as <strong className="text-foreground">{authError.userEmail}</strong>,
                which does not match any verified participant record (personal or college email).
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              {registrationOpen && (
                <Button asChild>
                  <Link href="/register">Register for HackIEEE 2027</Link>
                </Button>
              )}
              <Button variant="outline" onClick={signOut}>
                <LogOut className="h-4 w-4" />
                Sign Out &amp; Try Another Email
              </Button>
            </CardContent>
          </Card>
        </div>
      </main>
    );
  }

  if (authError || !portalData) {
    return (
      <main className="portal-dune portal-shell min-h-[100dvh] bg-background text-foreground py-16 px-4 flex items-center justify-center">
        <div className="max-w-md w-full rounded-2xl border border-[#f8cf96]/20 bg-[#1a140e] p-1.5">
          <Card className="w-full rounded-[calc(1rem-0.375rem)] border-[#f8cf96]/10 bg-[#120d09]">
            <CardHeader>
              <CardTitle className="text-destructive">Portal Error</CardTitle>
              <CardDescription>
                {authError?.message || "Something went wrong loading your portal."}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex gap-3">
              <Button onClick={refreshAll}>Retry</Button>
              <Button variant="outline" onClick={signOut}>
                Sign Out
              </Button>
            </CardContent>
          </Card>
        </div>
      </main>
    );
  }

  const { participant, team, incomingInvites, timeline, flags, submissionWindow } = portalData;
  const isLeader = team?.myRole === "leader";
  const isLocked = timeline.teamFormationLocked;
  const teamCreationOpen = flags?.teamCreationOpen ?? true;
  const teamJoiningOpen = flags?.teamJoiningOpen ?? true;
  const trackSelectionOpen = flags?.trackSelectionOpen ?? true;
  const showTracksNav = trackSelectionOpen || isLocked || Boolean(team?.track || team?.track_preference);
  const pageTitle = ROUTE_TITLES[pathname] || "Portal";
  const isTrackActionNeeded = Boolean(
    team &&
      trackSelectionOpen &&
      !isLocked &&
      (!team.checklist?.hasTrack ||
        team.checklist?.leaderMissingKaggle ||
        team.checklist?.leaderKaggleUnverified)
  );
  const trackBadge = isLocked ? "Locked" : isTrackActionNeeded ? "!" : undefined;
  const eligibility = resolveSubmissionEligibility({
    trackSlug: team?.track?.slug,
    requiresKaggle: team?.track?.requires_kaggle,
    trackPreference: team?.track_preference,
    devTheme: team?.dev_theme,
  });
  const isMlTeam = eligibility.kind === "ml";
  const showLeaderboard = SHOW_ML_LEADERBOARD && isMlTeam;
  const steps = buildNextSteps(portalData, discord);
  const reminders = steps.filter((step) => step.remind).length;
  const inviteOpen = incomingInvites.some((invite) => invite.team && !dismissedInvites.has(invite.id));
  const popupOpen =
    popup === "open" ||
    (popup === "auto" &&
      reminders > 0 &&
      !discord.loading &&
      !tutorialOpen &&
      !inviteOpen &&
      !NO_POPUP_ROUTES.includes(pathname));
  const submissionBadge = isMlTeam
    ? "Kaggle"
    : submissionWindow?.locked
      ? "Locked"
      : team?.submission
        ? "Saved"
        : submissionWindow?.open
          ? "Open"
          : "Soon";
  const leaderPendingCount = team?.incomingJoinRequests?.length ?? 0;

  const navGroups: Array<{
    label: string;
    items: Array<{
      href: string;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      badge?: string | number;
      show?: boolean;
      /** Runs instead of opening a page. */
      onSelect?: () => void;
    }>;
  }> = [
    {
      label: "Workspace",
      items: [
        {
          href: "/portal",
          label: "Overview",
          icon: LayoutDashboard,
          badge: incomingInvites.length > 0 ? incomingInvites.length : undefined,
        },
        {
          href: "#notifications",
          label: "Notifications",
          icon: Bell,
          badge: reminders > 0 ? reminders : undefined,
          onSelect: () => setPopup("open"),
        },
        {
          href: "/portal/team",
          label: "My Team",
          icon: Users,
          badge: team
            ? isLocked
              ? "Locked"
              : `${team.member_count}/${team.max_members}`
            : undefined,
          show: Boolean(team),
        },
        {
          href: "/portal/create",
          label: "Create a Team",
          icon: PlusCircle,
          show: !team && teamCreationOpen && !isLocked,
        },
        {
          href: "/portal/join",
          label: "Join a Team",
          icon: Search,
          badge: !team && availableTeams.length > 0 ? availableTeams.length : undefined,
          show: !team && teamJoiningOpen && !isLocked,
        },
        {
          href: "/portal/tracks",
          label: "Tracks",
          icon: Compass,
          badge: trackBadge,
          show: showTracksNav,
        },
        {
          href: "/portal/submissions",
          label: "Submissions",
          icon: FolderGit2,
          badge: submissionBadge,
          // The leaderboard takes this slot for ML teams when it is shown. Otherwise it is
          // always visible: while closed, the page lists what teams will need to submit.
          show: !showLeaderboard,
        },
        {
          href: "/portal/leaderboard",
          label: "Leaderboard",
          icon: Trophy,
          show: showLeaderboard,
        },
        {
          href: "/portal/leader",
          label: "Leader Console",
          icon: Crown,
          badge: leaderPendingCount > 0 ? leaderPendingCount : undefined,
          show: isLeader,
        },
      ],
    },
    {
      label: "Account",
      items: [
        {
          href: "/portal/profile",
          label: "Profile Settings",
          icon: IdCard,
        },
      ],
    },
  ];

  const renderSidebarNavigation = (onNavigate?: () => void) => (
    <div className="flex flex-1 flex-col justify-between overflow-y-auto px-3 py-4">
      <div className="space-y-6">
        {navGroups.map((group) => {
          const visibleItems = group.items.filter((item) => item.show !== false);
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.label} className="space-y-1.5">
              <p className="px-2.5 text-[11px] font-mono uppercase tracking-[0.14em] text-[#f3e6cf]/45">
                {group.label}
              </p>
              <nav aria-label={group.label} className="space-y-1">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  const className = cn(
                    "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm border",
                    active
                      ? "bg-[#1f160e] text-[#f8cf96] border-[#f8cf96]/30 font-medium"
                      : "border-transparent text-[#f3e6cf]/75 hover:bg-[#16100a] hover:text-[#f3e6cf]"
                  );
                  const content = (
                    <>
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={cn(
                            "h-4 w-4 shrink-0",
                            active ? "text-[#e2822f]" : "text-[#f3e6cf]/55"
                          )}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge !== undefined && (
                        <Badge
                          variant="outline"
                          className={cn(
                            "h-5 min-w-5 justify-center px-1.5 font-mono text-[11px]",
                            item.onSelect
                              ? "border-[#e2822f] bg-[#e2822f] font-semibold text-[#1e140a]"
                              : active
                                ? "border-[#f8cf96]/35 bg-[#f8cf96]/15 text-[#f8cf96]"
                                : "border-[#f8cf96]/15 bg-[#140e0a] text-[#f3e6cf]/70"
                          )}
                        >
                          {item.badge}
                        </Badge>
                      )}
                    </>
                  );
                  return item.onSelect ? (
                    <button
                      key={item.href}
                      type="button"
                      className={cn(className, "cursor-pointer")}
                      onClick={() => {
                        onNavigate?.();
                        item.onSelect?.();
                      }}
                    >
                      {content}
                    </button>
                  ) : (
                    <Link key={item.href} href={item.href} onClick={onNavigate} className={className}>
                      {content}
                    </Link>
                  );
                })}
              </nav>
            </div>
          );
        })}

        <div className="pt-4 border-t border-[#f8cf96]/10 space-y-1">
          <button
            type="button"
            onClick={() => {
              onNavigate?.();
              openTutorial();
            }}
            className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-[#f3e6cf]/65 hover:bg-[#16100a] hover:text-[#f3e6cf] text-left cursor-pointer"
          >
            <HelpCircle className="h-4 w-4 shrink-0 text-[#f3e6cf]/50" />
            <span>Portal Guide</span>
          </button>
          <Link
            href="/terms"
            target="_blank"
            rel="noopener noreferrer"
            onClick={onNavigate}
            className="flex items-center justify-between rounded-lg px-2.5 py-2 text-sm text-[#f3e6cf]/65 hover:bg-[#16100a] hover:text-[#f3e6cf]"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <FileText className="h-4 w-4 shrink-0 text-[#f3e6cf]/50" />
              <span className="truncate">Terms &amp; Conditions</span>
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#f3e6cf]/45" />
          </Link>
          <Link
            href="/"
            onClick={onNavigate}
            className="flex items-center justify-between rounded-lg px-2.5 py-2 text-sm text-[#f3e6cf]/65 hover:bg-[#16100a] hover:text-[#f3e6cf]"
          >
            <span>Main Event Site</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[#f3e6cf]/45" />
          </Link>
        </div>
      </div>

      <div className="pt-4 mt-6 border-t border-[#f8cf96]/12">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="w-full flex items-center gap-2.5 rounded-xl border border-[#f8cf96]/15 bg-[#140e0a] p-2.5 text-left hover:border-[#f8cf96]/30 cursor-pointer"
            >
              <Avatar className="h-8 w-8 rounded-lg border border-[#f8cf96]/25 bg-[#1d130a]">
                <AvatarFallback className="rounded-lg bg-[#1d130a] text-[#f8cf96] text-xs font-semibold">
                  {getInitials(participant.full_name)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-sm font-medium text-[#f3e6cf]">
                  {participant.full_name}
                </p>
                <p className="truncate text-[11px] font-mono text-[#f3e6cf]/55">
                  {participant.registration_id}
                </p>
              </div>
              <ChevronsUpDown className="h-4 w-4 shrink-0 text-[#f3e6cf]/45" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="portal-dune w-56 rounded-xl border-[#f8cf96]/20 bg-[#16100b] text-[#f3e6cf]"
            side="top"
            align="end"
            sideOffset={6}
          >
            <DropdownMenuLabel className="p-2 font-normal">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-[#f3e6cf]">
                  {participant.full_name}
                </p>
                <p className="truncate text-xs text-muted-foreground">{participant.email}</p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/portal/profile" className="cursor-pointer">
                <IdCard className="h-4 w-4 mr-2 text-[#e2822f]" />
                Profile Settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/portal/profile#change-password" className="cursor-pointer">
                <KeyRound className="h-4 w-4 mr-2 text-[#e2822f]" />
                Change Password
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={signOut} className="text-destructive cursor-pointer">
              <LogOut className="h-4 w-4 mr-2" />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );

  return (
    <div className="portal-dune portal-shell min-h-[100dvh] w-full bg-background text-foreground flex">
      {/* Desktop Portal Sidebar — Normal flex flow guarantees zero overlap */}
      <aside className="hidden lg:flex w-64 shrink-0 sticky top-0 h-[100dvh] flex-col border-r border-[#f8cf96]/14 bg-[#0e0a07]">
        <div className="h-14 shrink-0 border-b border-[#f8cf96]/14 px-4 flex items-center gap-3">
          <Link href="/portal" className="flex items-center gap-2.5 min-w-0">
            <Image src="/branding/planet-mark.webp" alt="" width={32} height={32} className="size-8 shrink-0" />
            <div className="min-w-0 leading-tight">
              <span className="block truncate text-sm font-semibold tracking-tight text-[#f3e6cf]">
                HackIEEE 2027
              </span>
              <span className="block truncate font-mono text-[10px] uppercase tracking-[0.14em] text-[#e2822f]">
                Participants Portal
              </span>
            </div>
          </Link>
        </div>

        {renderSidebarNavigation()}
      </aside>

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col bg-background">
        <header className="sticky top-0 z-20 h-14 shrink-0 border-b border-[#f8cf96]/14 bg-[#0e0a07] px-4 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Mobile Drawer Trigger */}
            <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
              <SheetTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="lg:hidden h-8 w-8 shrink-0 border-[#f8cf96]/20 bg-[#140e0a] text-[#f3e6cf]"
                  aria-label="Open navigation menu"
                >
                  <Menu className="h-4 w-4" />
                </Button>
              </SheetTrigger>
              <SheetContent
                side="left"
                className="portal-dune w-72 p-0 border-r border-[#f8cf96]/16 bg-[#0e0a07] text-[#f3e6cf] flex flex-col"
              >
                <SheetHeader className="h-14 px-4 border-b border-[#f8cf96]/14 flex flex-row items-center justify-start gap-2.5 space-y-0">
                  <Image src="/branding/planet-mark.webp" alt="" width={32} height={32} className="size-8 shrink-0" />
                  <div className="text-left">
                    <SheetTitle className="text-sm font-semibold text-[#f3e6cf]">
                      HackIEEE 2027
                    </SheetTitle>
                    <SheetDescription className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#e2822f]">
                      Participants Portal
                    </SheetDescription>
                  </div>
                </SheetHeader>
                {renderSidebarNavigation(() => setMobileNavOpen(false))}
              </SheetContent>
            </Sheet>

            <Separator orientation="vertical" className="lg:hidden h-4 bg-[#f8cf96]/20" />

            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem className="hidden sm:block">
                  <BreadcrumbLink asChild>
                    <Link href="/portal" className="text-muted-foreground hover:text-[#f8cf96]">
                      Portal
                    </Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                {pathname !== "/portal" && (
                  <>
                    <BreadcrumbSeparator className="hidden sm:block text-[#f3e6cf]/40" />
                    <BreadcrumbItem>
                      <BreadcrumbPage className="font-medium text-[#f3e6cf]">
                        {pageTitle}
                      </BreadcrumbPage>
                    </BreadcrumbItem>
                  </>
                )}
                {pathname === "/portal" && (
                  <BreadcrumbItem className="sm:hidden">
                    <BreadcrumbPage className="font-medium text-[#f3e6cf]">
                      {pageTitle}
                    </BreadcrumbPage>
                  </BreadcrumbItem>
                )}
              </BreadcrumbList>
            </Breadcrumb>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden md:block">
              <DeadlineCountdown lockAt={timeline.teamLockDate} isLocked={isLocked} compact />
            </div>

            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 border-[#f8cf96]/20 bg-[#140e0a] text-[#f3e6cf] hover:bg-[#1f160e] hover:text-[#f8cf96]"
            >
              <Link href="/terms" target="_blank" rel="noopener noreferrer" aria-label="Official Rules and Terms & Conditions">
                <FileText className="h-3.5 w-3.5 text-[#e2822f]" />
                <span className="hidden sm:inline text-xs">Rules &amp; Terms</span>
              </Link>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={openTutorial}
              className="h-8 gap-1.5 border-[#f8cf96]/20 bg-[#140e0a] text-[#f3e6cf] hover:bg-[#1f160e] hover:text-[#f8cf96]"
            >
              <HelpCircle className="h-3.5 w-3.5 text-[#e2822f]" />
              <span className="hidden sm:inline text-xs">Guide</span>
            </Button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-5 sm:px-6 lg:px-8 lg:py-7 pb-24 sm:pb-10 space-y-6">
          {/* Global Popup Dialog for incoming invitations */}
          <InviteNotifications
            invites={incomingInvites}
            hasTeam={Boolean(team)}
            isLocked={isLocked}
            onRespond={respondToInvite}
            showInlineCard={false}
            dismissedIds={dismissedInvites}
            onDismiss={(id) => setDismissedInvites((prev) => new Set(prev).add(id))}
          />

          {children}
        </main>
      </div>

      <TutorialModal open={tutorialOpen} onDismiss={dismissTutorial} />
      <StatusPopup
        steps={steps}
        team={team}
        open={popupOpen}
        onOpenChange={(open) => setPopup(open ? "open" : "closed")}
      />
    </div>
  );
}
