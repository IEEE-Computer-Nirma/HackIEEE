import type { Metadata } from "next";
import { isRegistrationOpen, isLoginOpen } from "@/app/flags";
import { AuthNavProvider } from "@/app/components/AuthProvider";
import RegistrationClosed from "@/app/components/RegistrationClosed";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  if (await isRegistrationOpen()) {
    return { title: "Register", description: "Complete your HackIEEE 2027 registration." };
  }
  return { title: "Registrations Closed", description: "HackIEEE 2027 is not accepting registrations anymore." };
}

export default async function RegisterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [registrationOpen, loginOpen] = await Promise.all([
    isRegistrationOpen(),
    isLoginOpen(),
  ]);

  if (!registrationOpen) {
    return <RegistrationClosed loginOpen={loginOpen} />;
  }

  return (
    <AuthNavProvider registrationOpen={registrationOpen} loginOpen={loginOpen}>
      {children}
    </AuthNavProvider>
  );
}
