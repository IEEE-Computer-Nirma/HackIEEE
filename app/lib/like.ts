/**
 * Makes ilike match a value letter for letter. Without this, `_` and `%` (and `*`, which
 * the Supabase API turns into `%`) stand for other characters, so one email can match another.
 */
export function likeLiteral(value: string): string {
  return value.replace(/[\\_%*]/g, "\\$&");
}
