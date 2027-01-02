import Image from "next/image";
import { ArrowRight, ArrowUpRight, Mail } from "lucide-react";
import { CONTACT_EMAIL } from "../data/contact";
import { Linkedin } from "@hugeicons/core-free-icons";

const JUDGING_MAILTO = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Judging enquiry — HackIEEE 2027")}`;

const JUDGES = [
  { name: "Anuja Srivastava", company: "Strategic Solutions Group", image: "/judges/anuja_srivastava.webp", linkedin: "anujasrivastava/" },
  { name: "Aum Hirpara", company: "Kara", image: "/judges/aum_hirpara.webp", linkedin: "aum-hirpara/" },
  { name: "Bhaskar Manchuri", company: "JPMorganChase", image: "/judges/bhaskar_manchuri.webp", linkedin: "bhaskar-m-669bb821" },
  { name: "Mahendran Vasagam", company: "Salesforce", image: "/judges/mahendran_vasagam.webp", linkedin: "mahendran-vasagam-0738704" },
  { name: "Pallavi Singh", company: "Snaccly", image: "/judges/pallavi_singh.webp", linkedin: "singh-pallavi-singh/" },
  { name: "Ravi Teja Reddy Mandala", company: "Oracle Cloud Infrastructure", image: "/judges/ravi_teja_reddy.webp", linkedin: "ravi-teja-reddy-mandala" },
  { name: "Rohit Singh", company: "Deloitte", image: "/judges/rohit_singh.webp", linkedin: "rohitsin/" },
  { name: "Saurabh Kurjekar", company: "Meta", image: "/judges/saurabh_kurjekar.webp", linkedin: "saurabh-kurjekar" },
  { name: "Yash Suthar", company: "MBIT University", image: "/judges/yash_suthar.webp", linkedin: "yash-suthar-537652229" },
  { name: "Yukti Lnu", company: "Kforce Inc", image: "/judges/yukti_lnu.webp", linkedin: "yukti-lnu-08732a5b/" },
  { name: "Bhavya Lahari Bommireddy", company:"Mircosoft", image:"/judges/bhavya_bommireddy.webp", linkedin:"bhavya-b-47b0891b6/"},
  { name: "Jyostna Seelam", company:"Indpendent Researcher", image: "/judges/jyostna_seelam.webp", linkedin: "jyostna-seelam/"},
  { name: "Nameet Dutia", company:"Amazon AWS", image: "/judges/nameet_dutia.webp", linkedin: "nameetdutia/"},
  { name: "Yashwant Yariagadda", company:"BILL", image:"/judges/yashwant_yariagadda.webp", linkedin:"yashwant-yarlagadda/"},
  { name: "Manjari Mettu", company:"Independent Researcher", image:"/judges/manjari_mettu.webp", linkedin:"manjarimettu/"},
  { name: "Gaurav Bohra", company:"Dana-Farber Cancer Institute", image:"/judges/gaurav_bohra.webp", linkedin:"gaurav-bohra-43b3241b5"}
];

export default function Judges() {
  return (
    <section id="judges" className="relative scroll-mt-4 overflow-hidden px-5 py-24 md:px-8 md:py-36">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-1/3 h-96 w-96 rounded-full bg-spice opacity-[0.06] blur-3xl"
      />

      <div className="relative z-10 mx-auto w-full max-w-6xl">
        <div className="reveal mx-auto max-w-3xl md:text-center">
          <p className="eyebrow">05 — Judges</p>
          <h2 className="section-title mt-5">Meet the Judges</h2>
          <p className="section-lead mt-6 md:mx-auto">
            Meet the judges evaluating this year&apos;s projects.
          </p>
        </div>

        {/* Flex, not grid, so a last row that is not full sits in the middle. */}
        <ul className="mt-12 flex flex-wrap justify-center gap-4 md:mt-20 md:gap-6">
          {JUDGES.map((judge, i) => (
            <li
              key={judge.name}
              className="reveal card group relative flex w-[calc(50%-0.5rem)] md:w-[calc(50%-0.75rem)] lg:w-[calc(25%-1.125rem)] flex-col items-center overflow-hidden p-4 text-center transition-all duration-300 hover:-translate-y-1 hover:border-spice/40 md:p-5"
              style={{ "--i": i } as React.CSSProperties}
            >
              <div className="hl-panel relative mb-4 aspect-[5/4] w-full shrink-0">
                <Image
                  src={judge.image}
                  alt={`Photo of ${judge.name}`}
                  fill
                  sizes="(max-width: 1023px) 50vw, 25vw"
                  className="object-cover"
                />
              </div>
              <p className="display mt-2 text-sm text-ink md:text-base">{judge.name}</p>
              <p className="mt-1.5 text-xs leading-snug text-ink-2 md:text-sm">{judge.company}</p>
              {/* The after: layer makes the whole card open the profile. */}
              <a
                href={`https://www.linkedin.com/in/${judge.linkedin}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${judge.name} on LinkedIn`}
                className="mt-auto inline-flex items-center gap-1 pt-3 text-xs font-medium text-spice after:absolute after:inset-0"
              >
                LinkedIn <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>

        <div className="reveal card relative mt-6 flex flex-col items-start gap-6 overflow-hidden p-8 md:mt-8 md:flex-row md:items-center md:justify-between md:p-10">
          <div className="flex items-start gap-5">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full border border-line-strong text-spice">
              <Mail size={22} strokeWidth={1.5} />
            </span>
            <div>
              <h3 className="text-2xl font-medium tracking-tight text-ink">Questions about judging?</h3>
              <p className="mt-2 max-w-lg text-[0.95rem] leading-relaxed text-ink-2">
                Contact the organizing team if you have questions about the judging process.
              </p>
            </div>
          </div>
          <a href={JUDGING_MAILTO} className="btn btn-sand shrink-0">
            Judging enquiries <ArrowRight size={18} strokeWidth={1.75} />
          </a>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 left-1/2 h-40 w-3/4 -translate-x-1/2 rounded-full bg-spice opacity-10 blur-3xl"
          />
        </div>
      </div>
    </section>
  );
}
