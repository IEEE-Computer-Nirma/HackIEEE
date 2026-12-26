/**
 * Track and theme reminders, one email version per group. See docs/email-sending-plan.md.
 *
 *   node --env-file=.env.local scripts/send-group-reminders.mjs                  show today's plan, send nothing
 *   node --env-file=.env.local scripts/send-group-reminders.mjs --test-to a@b.c  send one sample of each version
 *   node --env-file=.env.local scripts/send-group-reminders.mjs --send           send today's share
 *   ... --segment leaders | no-team | teammates                                  only that part
 *   ... --limit 20                                                               at most 20
 *
 * Resend's own history says who already got what and how much of today's quota is
 * used, so it is safe to run again, on any teammate's laptop.
 */
import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import { buildQueue, findPeople } from "../services/reminder-queue.ts";
import {
  REMINDER_GROUPS,
  reminderSubject,
  renderTrackThemeDeadlineEmail,
} from "../services/templates/track-theme-deadline-reminder.ts";

const DAILY_QUOTA = 100; // Resend free plan, back to zero at 00:00 UTC = 5:30 AM IST
const KEPT_FREE = 8; // for password resets and team invites
const LAST_REMINDERS_FROM = "2026-12-30"; // UTC day, so from 5:30 AM IST
const DEADLINE = new Date("2026-12-31T23:59:59+05:30");

const args = process.argv.slice(2);
const valueOf = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined);
const send = args.includes("--send");
const testTo = valueOf("--test-to");
const SEGMENTS = { leaders: /^leader/, "no-team": /^no-team/, teammates: /^member/ };
const segment = args.includes("--segment") ? SEGMENTS[valueOf("--segment")] : /./;
const limit = args.includes("--limit") ? Number(valueOf("--limit")) : Infinity;

const stop = (message) => {
  console.error(message);
  process.exit(1);
};
if (!segment) stop("--segment must be leaders, no-team or teammates.");
if (args.includes("--limit") && !(limit > 0)) stop("--limit needs a number above 0.");
if (args.includes("--test-to") && !testTo?.includes("@")) stop("--test-to needs an email address.");

const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY } = process.env;
if (!NEXT_PUBLIC_SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !RESEND_API_KEY) {
  stop("Missing Supabase or Resend keys. Run with --env-file=.env.local.");
}
const resend = new Resend(RESEND_API_KEY.trim());
const from = process.env.RESEND_FROM_EMAIL?.trim() || "HackIEEE <noreply@ieeenirma.org>";
const replyTo = process.env.RESEND_REPLY_TO?.trim() || "deep@computer.org";
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

if (testTo) {
  for (const group of REMINDER_GROUPS) {
    const { subject, html, text } = renderTrackThemeDeadlineEmail({
      name: "Test Participant",
      email: testTo,
      registrationId: "HACK-2027-TEST",
      group,
      teamName: "Test Team",
      teamSize: 2,
      openSeats: 2,
    });
    const { error } = await resend.emails.send({ from, to: [testTo], replyTo, subject: `[TEST] ${subject}`, html, text });
    if (error) stop(`${group}: ${error.message}`);
    console.log(`Test sent: ${group}`);
    await pause(300);
  }
  process.exit(0);
}

if (send && new Date() > DEADLINE) stop("The deadline has passed. Nothing sent.");

// ---- Live data ----
const db = createClient(NEXT_PUBLIC_SUPABASE_URL.replace(/\/rest\/v1\/?$/, "").replace(/\/+$/, ""), SUPABASE_SERVICE_ROLE_KEY.trim(), {
  auth: { persistSession: false },
});
async function load(table, columns) {
  const { data, error } = await db.from(table).select(columns);
  if (error) stop(`Could not read ${table}: ${error.message}`);
  // ponytail: one page is enough for about 300 people; page through if this ever stops.
  if (data.length >= 1000) stop(`${table} has 1,000 rows or more, so some would be missed.`);
  return data;
}
const [registrations, teams, members, tracks, discord] = await Promise.all([
  load("registrations", "id, registration_id, full_name, email, created_at"),
  load("teams", "id, name, track_id, dev_theme, max_members"),
  load("team_members", "team_id, registration_row_id, role"),
  load("tracks", "id, slug"),
  load("discord_links", "registration_row_id, verified_at"),
]);

// ---- What Resend already sent ----
const kindBySubject = new Map(
  REMINDER_GROUPS.flatMap((group) => [
    [reminderSubject(group), "first"],
    [reminderSubject(group, true), "last"],
  ])
);
const today = new Date().toISOString().slice(0, 10);
const sent = new Map();
const blocked = new Set();
let usedToday = 0;
for (let after; ; ) {
  const { data, error } = await resend.emails.list({ limit: 100, ...(after ? { after } : {}) });
  if (error) stop(`Could not read Resend's history: ${error.message}`);
  for (const email of data.data) {
    const day = email.created_at.slice(0, 10);
    const kind = kindBySubject.get(email.subject);
    if (day === today) usedToday += email.to.length;
    for (const to of email.to.map((address) => address.toLowerCase())) {
      if (["bounced", "suppressed", "complained"].includes(email.last_event)) blocked.add(to);
      if (kind === "first") sent.set(to, { ...sent.get(to), firstDay: day });
      if (kind === "last") sent.set(to, { ...sent.get(to), last: true });
    }
  }
  if (!data.has_more) break;
  after = data.data.at(-1).id;
  await pause(150);
}

const people = findPeople(
  registrations,
  teams,
  members,
  new Set(tracks.filter((track) => track.slug === "swe").map((track) => track.id)),
  new Set(discord.filter((link) => link.verified_at).map((link) => Number(link.registration_row_id)))
);
const queue = buildQueue(people, sent, blocked, today, today >= LAST_REMINDERS_FROM).filter((person) => segment.test(person.group));
const room = Math.max(0, DAILY_QUOTA - KEPT_FREE - usedToday);
const batch = queue.slice(0, Math.min(room, limit));

const countIn = (list, group) => list.filter((person) => person.group === group).length;
console.table(
  Object.fromEntries(
    REMINDER_GROUPS.map((group) => [
      group,
      { "still to choose": countIn(people, group), waiting: countIn(queue, group), "this run": countIn(batch, group) },
    ])
  )
);
console.log(`Resend today: ${usedToday} of ${DAILY_QUOTA} used, ${KEPT_FREE} kept free for the portal.`);
console.log(`Skipped because mail to them bounced before: ${people.filter((person) => blocked.has(person.email)).length}`);
console.log(`This run: ${batch.length}. Left for later: ${queue.length - batch.length}.`);

if (!send) {
  console.log("Nothing was sent. Add --send to send this run.");
  process.exit(0);
}

let done = 0;
let failed = 0;
for (const person of batch) {
  const { subject, html, text } = renderTrackThemeDeadlineEmail(person);
  const { error } = await resend.emails.send(
    { from, to: [person.email], replyTo, subject, html, text },
    // Resend refuses a second copy for 24 hours, even if two people run this at once.
    { idempotencyKey: `track-deadline/${person.lastReminder ? "last" : "first"}/${person.registrationId}` }
  );
  if (error) {
    failed++;
    console.error(`Failed ${person.registrationId}: ${error.message}`);
    if (/quota/.test(error.name) || failed >= 5) {
      console.error("Stopped. Run the same command again later; nobody gets it twice.");
      break;
    }
  } else {
    done++;
    console.log(`${done}/${batch.length} ${person.registrationId} (${person.group})`);
  }
  await pause(300);
}
console.log(`Done. Sent ${done}, failed ${failed}.`);
