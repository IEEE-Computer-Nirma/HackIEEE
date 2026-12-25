import type { Metadata } from "next";
import { isRegistrationOpen, isLoginOpen } from "@/app/flags";
import { AuthNavProvider } from "@/app/components/AuthProvider";
import RegistrationClosed from "@/app/components/RegistrationClosed";
import { pageMetadata } from "@/app/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  if (await isRegistrationOpen()) {
    return pageMetadata({
      title: "Register",
      description:
        "Register free for hackieee 2027, the 48-hour online hackathon on January 2–4, 2027. Open to students and developers from any country, in teams of up to 4.",
      path: "/register",
    });
  }
  return pageMetadata({
    title: "Registrations Closed",
    description: "HackIEEE 2027 is not accepting registrations anymore.",
    path: "/register",
  });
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
