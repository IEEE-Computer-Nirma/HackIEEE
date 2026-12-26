import Footer from "@/app/components/Footer";
import StructuredData from "@/app/components/StructuredData";
import WikiDocument from "@/app/components/WikiDocument";
import { TERMS_META, TERMS_SECTIONS, TERMS_TITLE } from "@/app/data/terms";
import { pageMetadata } from "@/app/lib/seo";
import { breadcrumbStructuredData } from "@/app/lib/structured-data";

export const metadata = pageMetadata({
  title: "Terms & Conditions",
  description:
    "Official rules, governance, competition tracks, disqualification authority, verification requirements, and prize disbursement terms for HackIEEE 2027.",
  path: "/terms",
});

export default function TermsPage() {
  return (
    <main className="relative flex min-h-screen flex-col bg-black text-zinc-100">
      <StructuredData data={breadcrumbStructuredData({ name: "Terms & Conditions", path: "/terms" })} />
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
