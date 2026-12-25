import Footer from "@/app/components/Footer";
import StructuredData from "@/app/components/StructuredData";
import WikiDocument from "@/app/components/WikiDocument";
import { FAQ_META, FAQ_SECTIONS, FAQ_TITLE } from "@/app/data/faq";
import { pageMetadata } from "@/app/lib/seo";
import { breadcrumbStructuredData, faqStructuredData } from "@/app/lib/structured-data";

export const metadata = pageMetadata({
  title: "FAQ",
  description:
    "Answers about hackieee 2027: dates, who can join, team size, cost, tracks, what to submit, judging, prizes and the rules on AI tools.",
  path: "/faq",
});

export default function FaqPage() {
  return (
    <main className="relative flex min-h-screen flex-col bg-black text-zinc-100">
      <StructuredData data={faqStructuredData(FAQ_SECTIONS)} />
      <StructuredData data={breadcrumbStructuredData({ name: "FAQ", path: "/faq" })} />
      <WikiDocument
        title={FAQ_TITLE}
        meta={FAQ_META}
        sections={FAQ_SECTIONS}
        back={{ href: "/", label: "Back to site" }}
      />
      <Footer blackSurface />
    </main>
  );
}
