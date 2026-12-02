import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLoginOpen } from "@/app/flags";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Forgot Password | HackIEEE 2027",
  description: "Set or reset your HackIEEE 2027 Participant Portal password.",
};

export default async function ForgotPasswordLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!(await isLoginOpen())) {
    notFound();
  }
  return <>{children}</>;
}
