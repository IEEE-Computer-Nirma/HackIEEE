/** Shared by send-batch-1.mjs and send-batch-2.mjs. Run those, not this file. See docs/email-sending-plan.md. */
import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import { BATCH_SIZE, findPeople, pickBatch } from "../services/reminder-queue.ts";
import {
  REMINDER_GROUPS,
  reminderSubject,
  renderTrackThemeDeadlineEmail,
} from "../services/templates/track-theme-deadline-reminder.ts";

const DAILY_QUOTA = 100; // Resend free plan, back to zero at 00:00 UTC = 5:30 AM IST
const SKIP = new Set(["HI27-NS02-NPW5"]); // registered, but part of the organising team
const DEADLINE = new Date("2026-12-31T23:59:59+05:30");

const stop = (message) => {
  console.error(message);
  process.exit(1);
};
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const inIndia = (iso) =>
  new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });

export async function runBatch(batchNumber) {
  const args = process.argv.slice(2);
  const send = args.includes("--send") && !args.includes("--dry-run");
  const testTo = args.includes("--test-to") ? args[args.indexOf("--test-to") + 1] : null;
  if (args.includes("--test-to") && !testTo?.includes("@")) stop("--test-to needs an email address.");

  const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY } = process.env;
  if (!NEXT_PUBLIC_SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !RESEND_API_KEY) {
    stop("Missing Supabase or Resend keys. Run with --env-file=.env.local.");
  }
  const resend = new Resend(RESEND_API_KEY.trim());
  const from = process.env.RESEND_FROM_EMAIL?.trim() || "HackIEEE <noreply@ieeenirma.org>";
  const replyTo = process.env.RESEND_REPLY_TO?.trim() || "deep@computer.org";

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
    return;
  }

  // ---- Live data ----
  const db = createClient(
    NEXT_PUBLIC_SUPABASE_URL.replace(/\/rest\/v1\/?$/, "").replace(/\/+$/, ""),
    SUPABASE_SERVICE_ROLE_KEY.trim(),
    { auth: { persistSession: false } }
  );
  const load = async (table, columns) => {
    const { data, error } = await db.from(table).select(columns);
    if (error) stop(`Could not read ${table}: ${error.message}`);
    // ponytail: one page is enough for about 300 people; page through if this ever stops.
    if (data.length >= 1000) stop(`${table} has 1,000 rows or more, so some would be missed.`);
    return data;
  };
  const [registrations, teams, members, tracks] = await Promise.all([
    load("registrations", "id, registration_id, full_name, email, created_at"),
    load("teams", "id, name, track_id, dev_theme, max_members"),
    load("team_members", "team_id, registration_row_id, role"),
    load("tracks", "id, slug"),
  ]);

  // ---- What Resend already sent. This is how we know which batch has run, on any laptop. ----
  const subjects = new Set(REMINDER_GROUPS.map(reminderSubject));
  const today = new Date().toISOString().slice(0, 10);
  const sent = new Map(); // address -> when
  const blocked = new Set();
  let usedToday = 0;
  for (let after; ; ) {
    const { data, error } = await resend.emails.list({ limit: 100, ...(after ? { after } : {}) });
    if (error) stop(`Could not read Resend's history: ${error.message}`);
    for (const email of data.data) {
      if (email.created_at.slice(0, 10) === today) usedToday += email.to.length;
      for (const to of email.to.map((address) => address.toLowerCase())) {
        if (subjects.has(email.subject)) sent.set(to, email.created_at);
        else if (["bounced", "suppressed", "complained"].includes(email.last_event)) blocked.add(to);
      }
    }
    if (!data.has_more) break;
    after = data.data.at(-1).id;
    await pause(150);
  }

  const people = findPeople(
    registrations.filter((person) => !SKIP.has(person.registration_id)),
    teams,
    members,
    new Set(tracks.filter((track) => track.slug === "swe").map((track) => track.id))
  );
  const waiting = [1, 2].map((number) => pickBatch(number, people, new Set(sent.keys()), blocked));
  const sentTimes = [...sent.values()].sort();
  const status = (number) => {
    const done = number === 1 ? Math.min(sent.size, BATCH_SIZE) : Math.max(0, sent.size - BATCH_SIZE);
    const left = waiting[number - 1].length;
    if (!done) return `NOT SENT yet, ${left} emails waiting`;
    const last = inIndia(sentTimes[(number === 1 ? done : sent.size) - 1]);
    return left ? `PARTLY SENT, ${done} sent, ${left} waiting (last on ${last})` : `SENT, ${done} emails (finished ${last})`;
  };
  console.log(`Batch 1: ${status(1)}`);
  console.log(`Batch 2: ${status(2)}`);
  console.log(`Resend today: ${usedToday} of ${DAILY_QUOTA} used. Resets at 5:30 AM IST.\n`);

  const batch = waiting[batchNumber - 1];
  if (!batch.length) return console.log(`Batch ${batchNumber} is already sent. Nothing to do.`);
  console.log(`This is batch ${batchNumber}:`);
  console.table(
    Object.fromEntries(REMINDER_GROUPS.map((group) => [group, { emails: batch.filter((p) => p.group === group).length }]))
  );

  if (!send) return console.log(`[DRY RUN] No emails sent. Add --send to send batch ${batchNumber}.`);
  if (new Date() > DEADLINE) stop("The deadline has passed. Nothing sent.");
  if (batchNumber === 2 && waiting[0].length) stop("Batch 1 is not finished. Run send-batch-1.mjs first.");
  const room = DAILY_QUOTA - usedToday;
  if (room <= 0) stop("Today's 100 emails are used. Run this again after 5:30 AM IST.");

  const now = batch.slice(0, room);
  let done = 0;
  let failed = 0;
  for (const person of now) {
    const { subject, html, text } = renderTrackThemeDeadlineEmail(person);
    const { error } = await resend.emails.send(
      { from, to: [person.email], replyTo, subject, html, text },
      // Resend refuses a second copy for 24 hours, even if two people run this at once.
      { idempotencyKey: `track-deadline/${person.registrationId}` }
    );
    if (error) {
      failed++;
      console.error(`Failed ${person.registrationId}: ${error.message}`);
      if (/quota/.test(error.name) || failed >= 5) {
        console.error("Stopped. Run the same script again later; nobody gets it twice.");
        break;
      }
    } else {
      done++;
      console.log(`Batch ${batchNumber}: ${done}/${batch.length} ${person.registrationId} (${person.group})`);
    }
    await pause(300);
  }
  console.log(
    done === batch.length
      ? `\nBATCH ${batchNumber} COMPLETE. ${done} emails sent.`
      : `\nBATCH ${batchNumber} NOT COMPLETE. Sent ${done} of ${batch.length}, failed ${failed}. Run the same script again after 5:30 AM IST.`
  );
}
