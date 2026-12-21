import { isTeamCreationOpen } from "@/app/flags";
import PortalClosedNotice from "@/app/components/portal/PortalClosedNotice";

export const dynamic = "force-dynamic";

export default async function CreateTeamLayout({ children }: { children: React.ReactNode }) {
  if (!(await isTeamCreationOpen())) {
    return (
      <PortalClosedNotice
        title="Team creation is currently closed."
        description="Organizers have closed team creation for this stage. Your team, track and submission details stay available from Overview."
      />
    );
  }
  return <>{children}</>;
}
