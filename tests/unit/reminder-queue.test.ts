import { describe, expect, it } from "vitest";
import { buildQueue, findPeople, type SentLog } from "@/services/reminder-queue";
import {
  REMINDER_GROUPS,
  reminderSubject,
  renderTrackThemeDeadlineEmail,
} from "@/services/templates/track-theme-deadline-reminder";

const reg = (id: number) => ({
  id,
  registration_id: `R${id}`,
  full_name: `P${id}`,
  email: `P${id}@x.test`,
  created_at: `2026-12-0${id}`,
});
const people = findPeople(
  [1, 2, 3, 4, 5, 6, 7].map(reg),
  [
    { id: "none", name: "A", track_id: null, dev_theme: null, max_members: 4 },
    { id: "swe", name: "B", track_id: "swe-id", dev_theme: null, max_members: 4 },
    { id: "swe-done", name: "C", track_id: "swe-id", dev_theme: "fintech", max_members: 4 },
    { id: "ml", name: "D", track_id: "ml-id", dev_theme: null, max_members: 4 },
  ],
  [
    { team_id: "swe", registration_row_id: 1, role: "leader" },
    { team_id: "none", registration_row_id: 2, role: "member" },
    { team_id: "none", registration_row_id: 3, role: "leader" },
    { team_id: "swe-done", registration_row_id: 4, role: "leader" },
    { team_id: "ml", registration_row_id: 5, role: "leader" },
  ],
  new Set(["swe-id"]),
  new Set([3])
);

describe("reminder emails", () => {
  it("puts leaders first and leaves out teams that have finished choosing", () => {
    expect(people.map((p) => [p.registrationId, p.group])).toEqual([
      ["R3", "leader-no-track"],
      ["R1", "leader-no-theme"],
      ["R6", "no-team"],
      ["R7", "no-team"],
      ["R2", "member-no-track"],
    ]);
    expect(people[0]).toMatchObject({ discordVerified: true, teamSize: 2, openSeats: 2 });
  });

  it("never repeats an email, skips bounced addresses, and reminds once more only on a later day", () => {
    const sent: SentLog = new Map([
      ["p3@x.test", { firstDay: "2026-12-27" }],
      ["p1@x.test", { firstDay: "2026-12-27", last: true }],
      ["p6@x.test", { firstDay: "2026-12-30" }],
      ["p2@x.test", { firstDay: "2026-12-27" }],
    ]);
    const ids = (last: boolean, blocked = new Set<string>()) =>
      buildQueue(people, sent, blocked, "2026-12-30", last).map((p) => `${p.registrationId}${p.lastReminder ? " last" : ""}`);
    expect(ids(false)).toEqual(["R7"]);
    expect(ids(true)).toEqual(["R7", "R3 last"]);
    expect(ids(true, new Set(["p3@x.test"]))).toEqual(["R7"]);
  });

  it("gives every version its own subject and escapes names people typed", () => {
    const subjects = REMINDER_GROUPS.flatMap((g) => [reminderSubject(g), reminderSubject(g, true)]);
    expect(new Set(subjects).size).toBe(subjects.length);
    const { html, subject } = renderTrackThemeDeadlineEmail({
      name: "<b>x</b>",
      email: "a@x.test",
      registrationId: "R1",
      group: "leader-no-track",
      teamName: "<img src=x>",
    });
    expect(subject).toBe(reminderSubject("leader-no-track"));
    expect(html).not.toContain("<b>x</b>");
    expect(html).not.toMatch(/<img|<svg|<picture|url\(|cid:|data:image/i); // images break in the delivered email
    expect(html).toContain("youtube.com/@ieeecsnirma");
    expect(html).toContain("discord.gg/");
  });
});
