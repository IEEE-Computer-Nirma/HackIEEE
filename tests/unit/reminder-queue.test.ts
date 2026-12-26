import { describe, expect, it } from "vitest";
import { findPeople, pickBatch } from "@/services/reminder-queue";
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
  new Set(["swe-id"])
);

describe("reminder emails", () => {
  it("emails leaders and people without a team, never teammates, with undecided leaders first", () => {
    expect(people.map((p) => [p.registrationId, p.group])).toEqual([
      ["R3", "leader-no-track"],
      ["R1", "leader-no-theme"],
      ["R6", "no-team"],
      ["R7", "no-team"],
      ["R4", "leader-ready"],
      ["R5", "leader-ready"],
    ]);
    expect(people[0]).toMatchObject({ teamSize: 2, openSeats: 2 });
  });

  it("splits people into batch 1 and batch 2, and never emails anyone twice", () => {
    const many = Array.from({ length: 200 }, (_, i) => ({ ...people[0], email: `n${i}@x.test` }));
    const none = new Set<string>();
    const first = pickBatch(1, many, none, none);
    const second = pickBatch(2, many, none, none);
    expect([first.length, second.length]).toEqual([100, 100]);
    expect(new Set([...first, ...second].map((p) => p.email)).size).toBe(200);

    const half = new Set(first.slice(0, 60).map((p) => p.email));
    expect(pickBatch(1, many, half, none).map((p) => p.email)).toEqual(first.slice(60).map((p) => p.email));

    const all = new Set(first.map((p) => p.email));
    expect(pickBatch(1, many, all, none)).toEqual([]);
    expect(pickBatch(2, many, all, none)).toEqual(second);
    expect(pickBatch(2, many, all, new Set([second[0].email])).length).toBe(99);
  });

  it("gives each group its own subject, asks everyone for Discord, and escapes names", () => {
    expect(new Set(REMINDER_GROUPS.map(reminderSubject)).size).toBe(REMINDER_GROUPS.length);
    for (const group of REMINDER_GROUPS) {
      const email = renderTrackThemeDeadlineEmail({ name: "P", email: "a@x.test", registrationId: "R1", group });
      for (const word of ["/verify", "/sync", "compulsory for every participant"]) expect(email.html).toContain(word);
    }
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
