import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLoginOpen, isRegistrationOpen } from "@/app/flags";
import { AuthNavProvider } from "@/app/components/AuthProvider";
import PortalProvider from "@/app/components/portal/PortalProvider";
import PortalShell from "@/app/components/portal/PortalShell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Participant Portal | HackIEEE 2027",
  description: "Manage your HackIEEE 2027 team, invitations, and track selection.",
};

export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [loginOpen, registrationOpen] = await Promise.all([
    isLoginOpen(),
    isRegistrationOpen(),
  ]);

  if (!loginOpen) {
    notFound();
  }

  return (
    <AuthNavProvider registrationOpen={registrationOpen} loginOpen={loginOpen}>
      <PortalProvider>
        <PortalShell>{children}</PortalShell>
      </PortalProvider>
    </AuthNavProvider>
  );
}
