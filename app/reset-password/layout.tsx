import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLoginOpen } from "@/app/flags";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Reset Password | HackIEEE 2027",
  description: "Set a new password for your HackIEEE 2027 Participant Portal account.",
};

export default async function ResetPasswordLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!(await isLoginOpen())) {
    notFound();
  }
  return <>{children}</>;
}
