/**
 * Idempotent bulk notification script for existing HackIEEE 2027 registrants.
 * Uses the same HTML template (services/templates/portal-launch-announcement.html)
 * and Resend HTTPS transport as the main application.
 *
 * Usage:
 *   node --env-file=.env.local scripts/send-portal-announcement.mjs --dry-run
 *   node --env-file=.env.local scripts/send-portal-announcement.mjs --test-to you@example.com
 *   node --env-file=.env.local scripts/send-portal-announcement.mjs --send
 *   node --env-file=.env.local scripts/send-portal-announcement.mjs --sync-audience
 */

import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";

const args = process.argv.slice(2);
const hasFlag = (flag) => args.includes(flag);
const getArgValue = (flag) => {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1].trim() : null;
};

const isSend = hasFlag("--send");
const isSyncAudience = hasFlag("--sync-audience");
const testTo = getArgValue("--test-to");
const isDryRun = hasFlag("--dry-run") || (!isSend && !testTo && !isSyncAudience);

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/rest\/v1\/?$/, "").replace(/\/+$/, "");
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
const resendKey = process.env.RESEND_API_KEY?.trim();
const fromAddress = process.env.RESEND_FROM_EMAIL?.trim() || "HackIEEE <noreply@ieeenirma.org>";
const replyTo = process.env.RESEND_REPLY_TO?.trim() || "deep@computer.org";
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://hack.ieeenirma.org").replace(/\/+$/, "");
const portalUrl = `${siteUrl}/portal`;
const discordUrl = "https://discord.gg/gg6NkB7Kk";

if (!supabaseUrl || !serviceKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}

import { renderPortalLaunchEmail } from "../services/templates/portal-launch-announcement.ts";
const logPath = path.resolve("scripts/.sent-portal-announcement.json");

function renderForParticipant({ full_name, email, registration_id }) {
  return renderPortalLaunchEmail({
    name: full_name,
    email,
    registrationId: registration_id,
    portalUrl,
    discordUrl,
  });
}

function loadSentSet() {
  if (!fs.existsSync(logPath)) return new Set();
  try {
    const parsed = JSON.parse(fs.readFileSync(logPath, "utf8"));
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function saveSentSet(sentSet) {
  fs.writeFileSync(logPath, JSON.stringify([...sentSet], null, 2));
}

const supabase = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false },
});

const { data: rows, error } = await supabase
  .from("registrations")
  .select("id, registration_id, full_name, email")
  .order("id", { ascending: true });

if (error) {
  console.error("Failed to fetch registrations:", error.message);
  process.exit(1);
}

const uniqueByEmail = [];
const seenEmails = new Set();
for (const row of rows || []) {
  const email = row.email?.trim().toLowerCase();
  if (!email || seenEmails.has(email)) continue;
  seenEmails.add(email);
  uniqueByEmail.push({
    ...row,
    email,
    full_name: row.full_name?.trim() || "Participant",
  });
}

const sentSet = loadSentSet();
const pending = uniqueByEmail.filter((r) => !sentSet.has(r.registration_id));

console.log(`Total unique registrants: ${uniqueByEmail.length}`);
console.log(`Already notified (logged): ${sentSet.size}`);
console.log(`Pending to notify: ${pending.length}`);

if (isDryRun) {
  console.log("[DRY RUN] No emails sent. Sample recipient:", pending[0] || uniqueByEmail[0] || "none");
  process.exit(0);
}

if (!resendKey || resendKey.includes("your_api_key")) {
  console.error("RESEND_API_KEY is missing or placeholder.");
  process.exit(1);
}

const resend = new Resend(resendKey);

if (isSyncAudience) {
  const audienceName = "HackIEEE 2027 Registrants";
  const { data: listData } = await resend.audiences.list();
  let audience = listData?.data?.find((a) => a.name === audienceName);
  if (!audience) {
    const created = await resend.audiences.create({ name: audienceName });
    if (created.error) {
      console.error("Failed to create Resend audience:", created.error.message);
      process.exit(1);
    }
    audience = created.data;
  }
  console.log(`Syncing ${uniqueByEmail.length} contacts to Resend Audience "${audience.name}" (${audience.id})...`);
  let synced = 0;
  for (const person of uniqueByEmail) {
    const [firstName, ...rest] = person.full_name.split(" ");
    const res = await resend.contacts.create({
      audienceId: audience.id,
      email: person.email,
      firstName,
      lastName: rest.join(" ") || undefined,
      unsubscribed: false,
    });
    if (!res.error) synced++;
    await new Promise((r) => setTimeout(r, 200));
  }
  console.log(`Audience sync complete: ${synced}/${uniqueByEmail.length} contacts.`);
}

if (testTo) {
  const sample = uniqueByEmail[0] || {
    full_name: "Test Participant",
    email: testTo,
    registration_id: "HACK-2027-TEST",
  };
  const { subject, html, text } = renderForParticipant({ ...sample, email: testTo });
  const result = await resend.emails.send({
    from: fromAddress,
    to: [testTo],
    subject: `[TEST] ${subject}`,
    html,
    text,
    replyTo,
  });
  if (result.error) {
    console.error("Test send failed:", result.error.message);
    process.exit(1);
  }
  console.log(`Test email sent to ${testTo} (id: ${result.data?.id})`);
  process.exit(0);
}

if (isSend) {
  let sentCount = 0;
  let failCount = 0;
  for (const person of pending) {
    const { subject, html, text } = renderForParticipant(person);
    const result = await resend.emails.send({
      from: fromAddress,
      to: [person.email],
      subject,
      html,
      text,
      replyTo,
    });
    if (result.error) {
      failCount++;
      console.error(`Failed ${person.registration_id} (${person.email}):`, result.error.message);
    } else {
      sentCount++;
      sentSet.add(person.registration_id);
      saveSentSet(sentSet);
      console.log(`Sent ${sentCount}/${pending.length}: ${person.registration_id} -> ${person.email}`);
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  console.log(`Done. Sent: ${sentCount}, Failed: ${failCount}`);
}
