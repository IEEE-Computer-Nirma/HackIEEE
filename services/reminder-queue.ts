import type { ReminderGroup } from "./templates/track-theme-deadline-reminder";

export interface Registration {
  id: number;
  registration_id: string;
  full_name: string;
  email: string;
  created_at: string;
}
export interface Team {
  id: string;
  name: string;
  track_id: string | null;
  dev_theme: string | null;
  max_members: number;
}
export interface Membership {
  team_id: string;
  registration_row_id: number;
  role: string;
}
export interface Person {
  email: string;
  name: string;
  registrationId: string;
  group: ReminderGroup;
  teamName?: string;
  teamSize?: number;
  openSeats?: number;
}
/** What Resend says this address already got: the UTC day of the first email, and whether the last one went out. */
export type SentLog = Map<string, { firstDay?: string; last?: boolean }>;

/** Most useful for the judge count first: leaders are the only ones who can choose. */
const PRIORITY: ReminderGroup[] = [
  "leader-no-track",
  "leader-no-theme",
  "no-team",
  "leader-ready",
];
/** Only people who can still act on a choice are reminded twice. */
const REMINDED_TWICE: ReminderGroup[] = ["leader-no-track", "leader-no-theme", "no-team"];

/** Every team leader and everyone without a team, most important first. Teammates are left out. */
export function findPeople(
  registrations: Registration[],
  teams: Team[],
  members: Membership[],
  sweTrackIds: Set<string>
): Person[] {
  const teamById = new Map(teams.map((team) => [team.id, team]));
  const membership = new Map(members.map((m) => [Number(m.registration_row_id), m]));
  const size = new Map<string, number>();
  for (const m of members) size.set(m.team_id, (size.get(m.team_id) ?? 0) + 1);

  const found = registrations.flatMap((reg) => {
    const member = membership.get(Number(reg.id));
    const team = member && teamById.get(member.team_id);
    let group: ReminderGroup = "no-team";
    if (member && team) {
      if (member.role !== "leader") return [];
      const state = !team.track_id ? "no-track" : sweTrackIds.has(team.track_id) && !team.dev_theme ? "no-theme" : "ready";
      group = `leader-${state}`;
    }
    const teamSize = team ? (size.get(team.id) ?? 0) : 0;
    return {
      size: teamSize,
      joined: reg.created_at,
      person: {
        email: reg.email.trim().toLowerCase(),
        name: reg.full_name.trim() || "Participant",
        registrationId: reg.registration_id,
        group,
        teamName: team?.name,
        teamSize,
        openSeats: team ? team.max_members - teamSize : 0,
      },
    };
  });

  return found
    .sort(
      (a, b) =>
        PRIORITY.indexOf(a.person.group) - PRIORITY.indexOf(b.person.group) ||
        b.size - a.size || // full teams first
        a.joined.localeCompare(b.joined)
    )
    .map((entry) => entry.person);
}

/** Who gets an email now: first emails, then (once `lastReminders` is on) second ones, never two on one day. */
export function buildQueue(
  people: Person[],
  sent: SentLog,
  blocked: Set<string>,
  today: string,
  lastReminders: boolean
): (Person & { lastReminder: boolean })[] {
  const reachable = people.filter((p) => !blocked.has(p.email));
  const first = reachable.filter((p) => !sent.has(p.email)).map((p) => ({ ...p, lastReminder: false }));
  if (!lastReminders) return first;
  const second = reachable
    .filter((p) => {
      const log = sent.get(p.email);
      return REMINDED_TWICE.includes(p.group) && log && !log.last && log.firstDay !== today;
    })
    .map((p) => ({ ...p, lastReminder: true }));
  return [...first, ...second];
}
