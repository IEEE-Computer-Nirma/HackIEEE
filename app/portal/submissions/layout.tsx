import { notFound } from "next/navigation";
import { getResolvedSubmissionWindow } from "@/app/flags";

export const dynamic = "force-dynamic";

export default async function SubmissionsLayout({ children }: { children: React.ReactNode }) {
  const state = await getResolvedSubmissionWindow();
  if (!state.open && !state.locked) {
    notFound();
  }
  return <>{children}</>;
}
