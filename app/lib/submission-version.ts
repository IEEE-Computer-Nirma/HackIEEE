export function getSubmissionSaveVersion(
  currentUpdatedAt: string | null,
  expectedUpdatedAt: string | null,
  nowMs = Date.now()
): { conflict: boolean; updatedAt: string } {
  if (currentUpdatedAt !== expectedUpdatedAt) {
    return { conflict: true, updatedAt: currentUpdatedAt ?? new Date(nowMs).toISOString() };
  }

  const nextTimestamp = currentUpdatedAt
    ? Math.max(nowMs, new Date(currentUpdatedAt).getTime() + 1)
    : nowMs;

  return { conflict: false, updatedAt: new Date(nextTimestamp).toISOString() };
}
