/**
 * The key browsers use: `sb_publishable_...`. Row security decides what it can reach.
 * Both names are written out in full because Next.js copies NEXT_PUBLIC_ values in at build time.
 */
export function supabasePublicKey(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || "placeholder-key";
}
