/**
 * Submission change history: any team member may save the project submission,
 * and every save is recorded with who saved it and which fields changed.
 */

export const SUBMISSION_TRACKED_FIELDS = [
  "project_title",
  "tagline",
  "tech_stack",
  "description",
  "github_url",
  "youtube_url",
  "live_demo_url",
] as const;

export type SubmissionTrackedField = (typeof SUBMISSION_TRACKED_FIELDS)[number];

export const SUBMISSION_FIELD_LABELS: Record<SubmissionTrackedField, string> = {
  project_title: "project title",
  tagline: "tagline",
  tech_stack: "tech stack",
  description: "description",
  github_url: "GitHub link",
  youtube_url: "YouTube link",
  live_demo_url: "live demo link",
};

export interface SubmissionRevisionSummary {
  id: string;
  saved_by_name: string | null;
  changed_fields: string[];
  is_initial: boolean;
  saved_at: string;
}

type SubmissionValues = Partial<Record<SubmissionTrackedField, string | null | undefined>>;

function normalize(value: string | null | undefined): string {
  return (value ?? "").trim();
}

/** Fields whose value differs between the previous save and this one. */
export function computeChangedSubmissionFields(
  previous: SubmissionValues | null,
  next: SubmissionValues
): SubmissionTrackedField[] {
  if (!previous) return [...SUBMISSION_TRACKED_FIELDS].filter((f) => normalize(next[f]) !== "");
  return SUBMISSION_TRACKED_FIELDS.filter((f) => normalize(previous[f]) !== normalize(next[f]));
}

/** Plain-language line for one history entry, e.g. "updated tech stack and GitHub link". */
export function describeSubmissionRevision(revision: Pick<SubmissionRevisionSummary, "changed_fields" | "is_initial">): string {
  if (revision.is_initial) return "first submission";
  const labels = revision.changed_fields
    .filter((f): f is SubmissionTrackedField => f in SUBMISSION_FIELD_LABELS)
    .map((f) => SUBMISSION_FIELD_LABELS[f]);
  if (labels.length === 0) return "saved again with no changes";
  if (labels.length === 1) return `updated ${labels[0]}`;
  return `updated ${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}`;
}
