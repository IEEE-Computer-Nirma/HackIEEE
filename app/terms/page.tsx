import type { Metadata } from "next";
import Footer from "@/app/components/Footer";
import WikiDocument from "@/app/components/WikiDocument";
import { TERMS_META, TERMS_SECTIONS, TERMS_TITLE } from "@/app/data/terms";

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
      <WikiDocument
        title={TERMS_TITLE}
        meta={TERMS_META}
        sections={TERMS_SECTIONS}
        back={{ href: "/", label: "Back to site" }}
      />
      <Footer blackSurface />
    </main>
  );
}
