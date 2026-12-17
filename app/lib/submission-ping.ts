import {
  isValidGitHubRepoOrFolderUrl,
  isValidPublicWebUrl,
  isValidYouTubeVideoUrl,
  type SubmissionLinkPingStatus,
  type SubmissionPingResults,
} from "@/app/lib/team-schema";

const PING_TIMEOUT_MS = 4500;
const USER_AGENT = "HackIEEE-2027-Portal-LinkVerifier/1.0";

function parseGitHubParts(rawUrl: string): {
  owner: string;
  repo: string;
  hasSubpath: boolean;
} | null {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase();
    if (parsed.protocol !== "https:" || (host !== "github.com" && host !== "www.github.com")) {
      return null;
    }
    const parts = parsed.pathname.split("/").filter(Boolean);
    if (parts.length < 2) return null;
    const owner = parts[0];
    const repo = parts[1].replace(/\.git$/i, "");
    if (!owner || !repo) return null;
    return {
      owner,
      repo,
      hasSubpath: parts.length > 2,
    };
  } catch {
    return null;
  }
}

export async function pingGitHubRepo(githubUrl: string): Promise<SubmissionLinkPingStatus> {
  const startedAt = Date.now();
  const checkedAt = new Date().toISOString();

  if (!isValidGitHubRepoOrFolderUrl(githubUrl)) {
    return {
      ok: false,
      status: null,
      message: "Invalid GitHub repository URL format.",
      latencyMs: Date.now() - startedAt,
      checkedAt,
    };
  }

  const parts = parseGitHubParts(githubUrl);
  if (!parts) {
    return {
      ok: false,
      status: null,
      message: "Could not parse GitHub owner and repository name.",
      latencyMs: Date.now() - startedAt,
      checkedAt,
    };
  }

  try {
    const apiUrl = `https://api.github.com/repos/${encodeURIComponent(parts.owner)}/${encodeURIComponent(parts.repo)}`;
    const apiRes = await fetch(apiUrl, {
      method: "GET",
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": USER_AGENT,
      },
      signal: AbortSignal.timeout(PING_TIMEOUT_MS),
      cache: "no-store",
    });

    if (apiRes.status === 200) {
      const repoJson = (await apiRes.json().catch(() => null)) as
        | { private?: boolean; full_name?: string }
        | null;

      if (repoJson?.private) {
        return {
          ok: false,
          status: 403,
          message: "Repository is marked private. Switch visibility to Public.",
          latencyMs: Date.now() - startedAt,
          checkedAt,
        };
      }

      if (parts.hasSubpath) {
        const subRes = await fetch(githubUrl.trim(), {
          method: "HEAD",
          headers: { "User-Agent": USER_AGENT },
          redirect: "manual",
          signal: AbortSignal.timeout(PING_TIMEOUT_MS),
          cache: "no-store",
        });

        if (subRes.status === 404) {
          return {
            ok: false,
            status: 404,
            message: "Public repo found, but the folder/branch URL path returned 404.",
            latencyMs: Date.now() - startedAt,
            checkedAt,
          };
        }
      }

      return {
        ok: true,
        status: 200,
        message: `Public repository verified (${repoJson?.full_name || `${parts.owner}/${parts.repo}`}).`,
        latencyMs: Date.now() - startedAt,
        checkedAt,
      };
    }

    if (apiRes.status === 404) {
      return {
        ok: false,
        status: 404,
        message: "Repository returned 404 (not found or private). Make sure it is Public.",
        latencyMs: Date.now() - startedAt,
        checkedAt,
      };
    }

    // Fallback when unauthenticated GitHub API rate-limits shared serverless IPs
    const headRes = await fetch(githubUrl.trim(), {
      method: "HEAD",
      headers: { "User-Agent": USER_AGENT },
      redirect: "manual",
      signal: AbortSignal.timeout(PING_TIMEOUT_MS),
      cache: "no-store",
    });

    const reachable = headRes.status >= 200 && headRes.status < 400;
    return {
      ok: reachable,
      status: headRes.status,
      message: reachable
        ? "Public GitHub link reachable."
        : headRes.status === 404
          ? "GitHub link returned 404 (missing or private)."
          : `GitHub returned HTTP ${headRes.status}.`,
      latencyMs: Date.now() - startedAt,
      checkedAt,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      status: null,
      message: err instanceof Error ? `Ping error: ${err.message}` : "GitHub ping timed out.",
      latencyMs: Date.now() - startedAt,
      checkedAt,
    };
  }
}

export async function pingYouTubeUrl(youtubeUrl: string): Promise<SubmissionLinkPingStatus> {
  const startedAt = Date.now();
  const checkedAt = new Date().toISOString();

  if (!isValidYouTubeVideoUrl(youtubeUrl)) {
    return {
      ok: false,
      status: null,
      message: "Invalid YouTube video URL format.",
      latencyMs: Date.now() - startedAt,
      checkedAt,
    };
  }

  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(youtubeUrl.trim())}&format=json`;
    const res = await fetch(oembedUrl, {
      method: "GET",
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(PING_TIMEOUT_MS),
      cache: "no-store",
    });

    if (res.status === 200) {
      const data = (await res.json().catch(() => null)) as { title?: string } | null;
      return {
        ok: true,
        status: 200,
        message: data?.title
          ? `YouTube demo reachable (${data.title.slice(0, 60)}).`
          : "YouTube demo link reachable.",
        latencyMs: Date.now() - startedAt,
        checkedAt,
      };
    }

    if (res.status === 404 || res.status === 400) {
      return {
        ok: false,
        status: res.status,
        message: "YouTube video not found or private. Set video visibility to Public or Unlisted.",
        latencyMs: Date.now() - startedAt,
        checkedAt,
      };
    }

    return {
      ok: res.status === 401 || res.status === 403 ? false : true,
      status: res.status,
      message:
        res.status === 401 || res.status === 403
          ? "Video embedding restricted/private — confirm reviewers can open the URL."
          : `YouTube responded HTTP ${res.status}.`,
      latencyMs: Date.now() - startedAt,
      checkedAt,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      status: null,
      message: err instanceof Error ? `Ping error: ${err.message}` : "YouTube ping timed out.",
      latencyMs: Date.now() - startedAt,
      checkedAt,
    };
  }
}

async function pingPublicWebEndpoint(
  rawUrl: string,
  options: {
    invalidMessage: string;
    reachablePrefix: string;
    timeoutMessage: string;
  }
): Promise<SubmissionLinkPingStatus> {
  const startedAt = Date.now();
  const checkedAt = new Date().toISOString();

  if (!isValidPublicWebUrl(rawUrl)) {
    return {
      ok: false,
      status: null,
      message: options.invalidMessage,
      latencyMs: Date.now() - startedAt,
      checkedAt,
    };
  }

  try {
    let res = await fetch(rawUrl.trim(), {
      method: "HEAD",
      headers: { "User-Agent": USER_AGENT },
      redirect: "manual",
      signal: AbortSignal.timeout(PING_TIMEOUT_MS),
      cache: "no-store",
    });

    if (res.status === 405) {
      res = await fetch(rawUrl.trim(), {
        method: "GET",
        headers: { "User-Agent": USER_AGENT },
        redirect: "manual",
        signal: AbortSignal.timeout(PING_TIMEOUT_MS),
        cache: "no-store",
      });
    }

    const ok = res.status >= 200 && res.status < 400;
    return {
      ok,
      status: res.status,
      message: ok
        ? `${options.reachablePrefix} (HTTP ${res.status}).`
        : `Endpoint returned HTTP ${res.status}.`,
      latencyMs: Date.now() - startedAt,
      checkedAt,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      status: null,
      message: err instanceof Error ? `Ping error: ${err.message}` : options.timeoutMessage,
      latencyMs: Date.now() - startedAt,
      checkedAt,
    };
  }
}

export async function pingDemoUrl(demoUrl: string): Promise<SubmissionLinkPingStatus> {
  const startedAt = Date.now();
  const checkedAt = new Date().toISOString();

  if (!isValidPublicWebUrl(demoUrl)) {
    return {
      ok: false,
      status: null,
      message: "Demo / presentation URL must be a public web domain.",
      latencyMs: Date.now() - startedAt,
      checkedAt,
    };
  }

  if (isValidYouTubeVideoUrl(demoUrl)) {
    return pingYouTubeUrl(demoUrl);
  }

  return pingPublicWebEndpoint(demoUrl, {
    invalidMessage: "Demo / presentation URL must be a public web domain.",
    reachablePrefix: "Demo / presentation link reachable",
    timeoutMessage: "Demo / presentation ping timed out.",
  });
}

export async function pingKiroUsageVideoUrl(url: string): Promise<SubmissionLinkPingStatus> {
  const startedAt = Date.now();
  const checkedAt = new Date().toISOString();

  if (!isValidPublicWebUrl(url)) {
    return {
      ok: false,
      status: null,
      message: "Kiro usage video URL must be a public web domain.",
      latencyMs: Date.now() - startedAt,
      checkedAt,
    };
  }

  if (isValidYouTubeVideoUrl(url)) {
    return pingYouTubeUrl(url);
  }

  return pingPublicWebEndpoint(url, {
    invalidMessage: "Kiro usage video URL must be a public web domain.",
    reachablePrefix: "Kiro usage video reachable",
    timeoutMessage: "Kiro usage video ping timed out.",
  });
}

export async function pingLiveDemoUrl(liveDemoUrl: string): Promise<SubmissionLinkPingStatus> {
  return pingPublicWebEndpoint(liveDemoUrl, {
    invalidMessage: "Live URL must be a public web domain.",
    reachablePrefix: "Endpoint reachable",
    timeoutMessage: "Live demo ping timed out.",
  });
}

export async function pingSubmissionLinks(input: {
  githubUrl: string;
  demoUrl: string;
  liveDemoUrl?: string | null;
  kiroUsageVideoUrl?: string | null;
}): Promise<SubmissionPingResults> {
  const cleanLive = input.liveDemoUrl?.trim();
  const cleanKiroVideo = input.kiroUsageVideoUrl?.trim();
  const [github, demo, liveDemo, kiroVideo] = await Promise.all([
    pingGitHubRepo(input.githubUrl),
    pingDemoUrl(input.demoUrl),
    cleanLive ? pingLiveDemoUrl(cleanLive) : Promise.resolve(undefined),
    cleanKiroVideo ? pingKiroUsageVideoUrl(cleanKiroVideo) : Promise.resolve(undefined),
  ]);

  return {
    github,
    demo,
    ...(liveDemo ? { liveDemo } : {}),
    ...(kiroVideo ? { kiroVideo } : {}),
  };
}
