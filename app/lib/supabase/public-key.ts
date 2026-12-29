/**
 * The key browsers use: `sb_publishable_...`. Row security decides what it can reach.
 * Both names are written out in full because Next.js copies NEXT_PUBLIC_ values in at build time.
 */
export function supabasePublicKey(): string {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    // ponytail: the old anon key, so sign-in keeps working until the new one is in Vercel. Delete this line after that.
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    "placeholder-key"
  );
}
