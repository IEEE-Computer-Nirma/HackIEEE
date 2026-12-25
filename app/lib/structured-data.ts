import { CONTACT_EMAIL, CONTACT_PHONE } from "@/app/data/contact";
import { EVENT } from "@/app/data/event";
import { CHAPTER_URL, INSTAGRAM_URL, LINKEDIN_URL } from "@/app/data/links";
import { REGISTRATION_CLOSES_AT } from "@/app/data/registration-deadline";
import type { WikiSection } from "@/app/data/wiki-types";
import { OG_IMAGE, SITE_NAME, SITE_URL, absoluteUrl } from "./seo";

const CONTEXT = "https://schema.org";
const WEBSITE_ID = `${SITE_URL}/#website`;
const ORGANISER_ID = `${SITE_URL}/#organization`;

/** On every page: the site and the chapter behind it. */
export const SITE_STRUCTURED_DATA = {
  "@context": CONTEXT,
  "@graph": [
    {
      "@type": "WebSite",
      "@id": WEBSITE_ID,
      url: SITE_URL,
      name: SITE_NAME,
      alternateName: ["HackIEEE", "hackieee"],
      description: EVENT.summary,
      inLanguage: "en",
      publisher: { "@id": ORGANISER_ID },
    },
    {
      "@type": "Organization",
      "@id": ORGANISER_ID,
      name: EVENT.organiser,
      alternateName: ["IEEE CS Nirma", "IEEE CS SBNU"],
      url: CHAPTER_URL,
      logo: `${SITE_URL}/organisers/ieee-cs-nirma.svg`,
      email: CONTACT_EMAIL,
      telephone: CONTACT_PHONE,
      address: {
        "@type": "PostalAddress",
        streetAddress: "Nirma University, Sarkhej - Gandhinagar Highway, Gota",
        addressLocality: "Ahmedabad",
        addressRegion: "Gujarat",
        postalCode: "382481",
        addressCountry: "IN",
      },
      sameAs: [CHAPTER_URL, LINKEDIN_URL, INSTAGRAM_URL, "https://github.com/IEEE-Computer-Nirma"],
      parentOrganization: {
        "@type": "Organization",
        name: "IEEE Computer Society",
        url: "https://www.computer.org",
      },
    },
  ],
};

/** On the home page. Says places are gone as soon as registration closes. */
export const eventStructuredData = (registrationOpen: boolean) => ({
  "@context": CONTEXT,
  "@type": "Hackathon",
  "@id": `${SITE_URL}/#event`,
  name: SITE_NAME,
  description: EVENT.summary,
  url: SITE_URL,
  image: [absoluteUrl(OG_IMAGE.url)],
  startDate: EVENT.startDate,
  endDate: EVENT.endDate,
  eventStatus: `${CONTEXT}/EventScheduled`,
  eventAttendanceMode: `${CONTEXT}/OnlineEventAttendanceMode`,
  location: { "@type": "VirtualLocation", url: SITE_URL },
  isAccessibleForFree: true,
  inLanguage: "en",
  organizer: [
    { "@type": "Organization", "@id": ORGANISER_ID, name: EVENT.organiser, url: CHAPTER_URL },
    { "@type": "Organization", name: EVENT.coHost },
  ],
  sponsor: { "@type": "Organization", name: "KIRO", url: "https://kiro.dev" },
  offers: {
    "@type": "Offer",
    url: `${SITE_URL}/register`,
    price: "0",
    priceCurrency: "INR",
    availability: `${CONTEXT}/${registrationOpen ? "InStock" : "SoldOut"}`,
    validFrom: "2026-11-15",
    validThrough: REGISTRATION_CLOSES_AT,
  },
});

/** The answers exactly as the page shows them. */
export const faqStructuredData = (sections: WikiSection[]) => ({
  "@context": CONTEXT,
  "@type": "FAQPage",
  mainEntity: sections.map(({ title, paragraphs = [], bullets = [] }) => ({
    "@type": "Question",
    name: title,
    acceptedAnswer: {
      "@type": "Answer",
      text: [...paragraphs, ...bullets.map(({ lead, text }) => (lead ? `${lead} ${text}` : text))].join(" "),
    },
  })),
});

/** Where a page sits on the site, from the home page down. */
export const breadcrumbStructuredData = (...trail: { name: string; path: string }[]) => ({
  "@context": CONTEXT,
  "@type": "BreadcrumbList",
  itemListElement: [{ name: SITE_NAME, path: "/" }, ...trail].map(({ name, path }, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name,
    item: absoluteUrl(path),
  })),
});
