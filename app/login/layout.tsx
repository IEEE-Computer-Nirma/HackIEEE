import { notFound } from "next/navigation";
import { isLoginOpen, isRegistrationOpen } from "@/app/flags";
import { AuthNavProvider } from "@/app/components/AuthProvider";
import { pageMetadata } from "@/app/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Login",
  description: "Sign in to the HackIEEE 2027 participants portal to manage your team, track and submission.",
  path: "/login",
});

export default async function LoginLayout({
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
      {children}
    </AuthNavProvider>
  );
}
