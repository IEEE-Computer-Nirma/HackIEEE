import { notFound } from "next/navigation";
import { isTeamCreationOpen } from "@/app/flags";

export const dynamic = "force-dynamic";

export default async function CreateTeamLayout({ children }: { children: React.ReactNode }) {
  if (!(await isTeamCreationOpen())) {
    notFound();
  }
  return <>{children}</>;
}
