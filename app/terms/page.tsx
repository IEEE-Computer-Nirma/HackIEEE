import type { Metadata } from "next";
import Footer from "@/app/components/Footer";
import TermsDocument from "./TermsDocument";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description:
    "Official rules, governance, competition tracks, disqualification authority, verification requirements, and prize disbursement terms for HackIEEE 2027.",
  alternates: {
    canonical: "/terms",
  },
};

export default function TermsPage() {
  return (
    <main className="relative flex min-h-screen flex-col bg-black text-zinc-100">
      <TermsDocument />
      <Footer blackSurface />
    </main>
  );
}
