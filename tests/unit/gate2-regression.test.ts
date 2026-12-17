import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { formatPostgrestIlikeValue } from "@/app/lib/db-cache";
import {
  isValidPublicWebUrl,
  projectSubmissionSchema,
  submissionPingSchema,
} from "@/app/lib/team-schema";
import { pingDemoUrl, pingKiroUsageVideoUrl } from "@/app/lib/submission-ping";

const BASE_SUBMISSION = {
  projectTitle: "Dune Router",
  tagline: "Edge telemetry mesh",
  techStack: "Next.js, PyTorch, Supabase",
  description: "Built a distributed mesh router for offline telemetry syncing during blackouts.",
  githubUrl: "https://github.com/ieee-nirma/hackieee/tree/main/app",
  demoUrl: "https://docs.google.com/presentation/d/abc123/edit",
  liveDemoUrl: "https://demo.hackieee.org",
};

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = fs.readFileSync(filePath);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  return { width, height };
}

describe("Gate 2 Boundary & Branding Regression Suite", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("escapes commas and parentheses safely inside PostgREST ilike filters", () => {
    expect(formatPostgrestIlikeValue("a,b(c)+test_1%@Example.COM")).toBe(
      '"a,b(c)+test\\_1\\%@example.com"'
    );
  });

  it("rejects IPv6 loopback, IPv4-mapped IPv6 loopback, and shorthand loopback IPs", () => {
    expect(isValidPublicWebUrl("http://[::1]:3000/slides")).toBe(false);
    expect(isValidPublicWebUrl("http://[0:0:0:0:0:0:0:1]/slides")).toBe(false);
    expect(isValidPublicWebUrl("http://[::ffff:127.0.0.1]/slides")).toBe(false);
    expect(isValidPublicWebUrl("http://127.1/slides")).toBe(false);
    expect(isValidPublicWebUrl("http://2130706433/slides")).toBe(false);
  });

  it("rejects RFC 1918 172.16.0.0/12 private IPs and .localhost subdomains before pinging", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    expect(isValidPublicWebUrl("http://172.16.0.1/slides")).toBe(false);
    expect(isValidPublicWebUrl("http://172.31.255.254/demo")).toBe(false);
    expect(isValidPublicWebUrl("http://internal.localhost:3000/kiro.mp4")).toBe(false);

    expect(
      projectSubmissionSchema.safeParse({
        ...BASE_SUBMISSION,
        demoUrl: "http://172.17.0.1:8080/internal-deck",
      }).success
    ).toBe(false);

    expect(
      submissionPingSchema.safeParse({
        githubUrl: BASE_SUBMISSION.githubUrl,
        demoUrl: BASE_SUBMISSION.demoUrl,
        usedKiro: true,
        kiroUsageVideoUrl: "http://app.localhost:3000/kiro.mp4",
      }).success
    ).toBe(false);

    const demoPrivate172 = await pingDemoUrl("http://172.16.0.1/slides");
    const kiroSubLocalhost = await pingKiroUsageVideoUrl("http://app.localhost:3000/kiro.mp4");

    expect(demoPrivate172.ok).toBe(false);
    expect(kiroSubLocalhost.ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("handles SSRF CIDR boundaries, .internal, CGNAT 100.64.0.0/10, and trailing dots accurately", () => {
    // Blocked private/reserved/trailing-dot hosts
    expect(isValidPublicWebUrl("http://metadata.internal/latest")).toBe(false);
    expect(isValidPublicWebUrl("http://100.64.0.1/slides")).toBe(false);
    expect(isValidPublicWebUrl("http://100.127.255.254/slides")).toBe(false);
    expect(isValidPublicWebUrl("http://localhost./slides")).toBe(false);
    expect(isValidPublicWebUrl("http://sub.localhost./slides")).toBe(false);
    expect(isValidPublicWebUrl("http://172.16.0.1./slides")).toBe(false);
    expect(isValidPublicWebUrl("http://service.local./slides")).toBe(false);

    // Adjacent public IPs outside private/CGNAT ranges remain valid
    expect(isValidPublicWebUrl("http://172.15.0.1/slides")).toBe(true);
    expect(isValidPublicWebUrl("http://172.32.0.1/slides")).toBe(true);
    expect(isValidPublicWebUrl("http://100.63.255.254/slides")).toBe(true);
    expect(isValidPublicWebUrl("http://100.128.0.1/slides")).toBe(true);
  });

  it("verifies TechX 2564 and IEEE CS SYP logos in public/ with exact dimensions and CSSYP exclusion zone rules", () => {
    const root = process.cwd();
    const techxPub = path.join(root, "public/collab/techx-2564.png");
    const techxSrc = path.join(root, "temp/Tech X Host Onboarding Kit/Tech X Logo files/IMG_2564.PNG");
    const sypPub = path.join(root, "public/organisers/ieee-syp-white.png");
    const sypSrc = path.join(root, "temp/Tech X Host Onboarding Kit/CSSYP guidelines/ieee_syp_white.png");

    expect(fs.existsSync(techxPub)).toBe(true);
    expect(fs.existsSync(sypPub)).toBe(true);
    if (fs.existsSync(techxSrc)) {
      expect(fs.readFileSync(techxPub).equals(fs.readFileSync(techxSrc))).toBe(true);
    }
    if (fs.existsSync(sypSrc)) {
      expect(fs.readFileSync(sypPub).equals(fs.readFileSync(sypSrc))).toBe(true);
    }

    expect(readPngDimensions(techxPub)).toEqual({ width: 1362, height: 589 });
    expect(readPngDimensions(sypPub)).toEqual({ width: 531, height: 101 });

    const css = fs.readFileSync(path.join(root, "app/globals.css"), "utf8");
    expect(css).toContain("padding: calc(var(--syp-logo-h) / 3);");
    expect(css).toContain(':root[data-theme="day"] .org-syp-wrap');
    expect(css).toContain("background-color: #120d09;");
  });
});
