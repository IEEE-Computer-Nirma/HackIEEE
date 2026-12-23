import { inflateRawSync } from "node:zlib";
import { parseLeaderboardCsv, type KaggleRow } from "./kaggle-leaderboard";
import { KAGGLE_COMPETITION_SLUG } from "./submission-eligibility";
import { KAGGLE_USERNAME_REGEX } from "./team-schema";

/**
 * Server-only Kaggle client. The leaderboard needs KAGGLE_API_TOKEN; public
 * profile pages do not.
 */
const KAGGLE_ORIGIN = "https://www.kaggle.com";
const REQUEST_TIMEOUT_MS = 8000;

/** Site sections that answer 200 at kaggle.com/<name> but are not people. */
const RESERVED_PATHS = new Set([
  "account",
  "benchmarks",
  "code",
  "competitions",
  "datasets",
  "discussion",
  "discussions",
  "docs",
  "kernels",
  "learn",
  "me",
  "models",
  "organizations",
  "progression",
  "rankings",
  "search",
  "settings",
  "work",
]);

export type KaggleProfile =
  | { status: "found"; bio: string }
  | { status: "missing" }
  /** Kaggle did not answer properly, so nothing can be concluded. */
  | { status: "unavailable" };

/** The bio Kaggle publishes in the profile page's description tags. */
export function extractProfileBio(html: string): string {
  const parts: string[] = [];
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    if (!/\b(?:name|property)="(?:og:)?description"/i.test(tag)) continue;
    const content = /\bcontent="([^"]*)"/i.exec(tag)?.[1];
    if (content) parts.push(content);
  }
  return parts.join("\n");
}

export async function fetchKaggleProfile(username: string): Promise<KaggleProfile> {
  if (!KAGGLE_USERNAME_REGEX.test(username) || RESERVED_PATHS.has(username.toLowerCase())) {
    return { status: "missing" };
  }
  try {
    const res = await fetch(`${KAGGLE_ORIGIN}/${encodeURIComponent(username)}`, {
      cache: "no-store",
      headers: { Accept: "text/html" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (res.status === 404) return { status: "missing" };
    if (!res.ok) return { status: "unavailable" };
    return { status: "found", bio: extractProfileBio(await res.text()) };
  } catch (err) {
    console.warn("[Kaggle] Profile lookup failed:", err instanceof Error ? err.name : err);
    return { status: "unavailable" };
  }
}

/**
 * Error text when an account definitely does not exist. When Kaggle is
 * unreachable the ID is let through: ownership is still checked afterwards.
 */
export async function kaggleAccountError(username: string): Promise<string | null> {
  const profile = await fetchKaggleProfile(username);
  return profile.status === "missing"
    ? `There is no Kaggle account called "${username}". Check the name after kaggle.com/ in your profile link.`
    : null;
}

/** Reads the only file in a zip archive (Kaggle wraps its leaderboard CSV in one). */
export function unzipSingleFile(zip: Buffer): Buffer {
  const directoryEnd = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (directoryEnd < 0) throw new Error("Not a zip archive");
  const entry = zip.readUInt32LE(directoryEnd + 16);
  const method = zip.readUInt16LE(entry + 10);
  const compressedSize = zip.readUInt32LE(entry + 20);
  const header = zip.readUInt32LE(entry + 42);
  const start = header + 30 + zip.readUInt16LE(header + 26) + zip.readUInt16LE(header + 28);
  const body = zip.subarray(start, start + compressedSize);
  if (method === 0) return body;
  if (method === 8) return inflateRawSync(body);
  throw new Error(`Unsupported zip method ${method}`);
}

/** Every team on the competition's public leaderboard, best first. Throws when Kaggle cannot be read. */
export async function downloadKaggleLeaderboard(): Promise<KaggleRow[]> {
  const token = process.env.KAGGLE_API_TOKEN?.trim();
  if (!token) throw new Error("KAGGLE_API_TOKEN is not set");

  const res = await fetch(
    `${KAGGLE_ORIGIN}/api/v1/competitions/${KAGGLE_COMPETITION_SLUG}/leaderboard/download`,
    {
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }
  );
  if (!res.ok) throw new Error(`Kaggle answered ${res.status}`);

  return parseLeaderboardCsv(unzipSingleFile(Buffer.from(await res.arrayBuffer())).toString("utf8"));
}
