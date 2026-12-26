/**
 * BATCH 2: the other people without a team, then team leaders who have already chosen. 100 emails.
 * Run it after batch 1, once Resend's limit resets at 5:30 AM IST.
 *
 *   node --env-file=.env.local scripts/send-batch-2.mjs --dry-run
 *   node --env-file=.env.local scripts/send-batch-2.mjs --send
 */
import { runBatch } from "./reminder-batch.mjs";

await runBatch(2);
