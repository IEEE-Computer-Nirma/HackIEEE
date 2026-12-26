/**
 * BATCH 1: team leaders who still have to choose a track or theme, then people without a team. 100 emails.
 *
 *   node --env-file=.env.local scripts/send-batch-1.mjs --dry-run
 *   node --env-file=.env.local scripts/send-batch-1.mjs --test-to you@example.com
 *   node --env-file=.env.local scripts/send-batch-1.mjs --send
 */
import { runBatch } from "./reminder-batch.mjs";

await runBatch(1);
