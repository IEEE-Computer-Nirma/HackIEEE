import Image from "next/image";
import { ArrowRight, Mail } from "lucide-react";
import { CONTACT_EMAIL } from "../data/contact";

const JUDGING_MAILTO = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Judging enquiry — HackIEEE 2027")}`;

const JUDGES = [
  { name: "Anuja Srivastava", image: "/judges/anuja_srivastava.jpg" },
  { name: "Aum Hirpara", image: "/judges/aum_hirpara.PNG" },
  { name: "Bhaskar Manchuri", image: "/judges/bhaskar_manchuri.png" },
  { name: "Mahendran Vasagam", image: "/judges/mahendran_vasagam.jpg" },
  { name: "Pallavi Singh", image: "/judges/pallavi_singh.png" },
  { name: "Ravi Teja Reddy", image: "/judges/ravi_teja_reddy.png" },
  { name: "Rohit Singh", image: "/judges/rohit_singh.jpg" },
  { name: "Saurarbh Kurjekar", image: "/judges/saurarbh_kurjekar.jpg" },
  { name: "Yash Suthar", image: "/judges/yash_suthar.jpeg" },
  { name: "Yukti Lnu", image: "/judges/yukti_lnu.jpg" },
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

        <ul className="mt-12 grid grid-cols-2 gap-4 md:mt-20 md:gap-6 lg:grid-cols-4">
          {JUDGES.map((judge, i) => (
            <li
              key={judge.name}
              className="reveal card group relative flex flex-col items-center overflow-hidden p-4 text-center transition-all duration-300 hover:-translate-y-1 hover:border-spice/40 md:p-5"
              style={{ "--i": i } as React.CSSProperties}
            >
              <div className="hl-panel relative mb-4 aspect-[5/4] w-full shrink-0">
                <Image
                  src={judge.image}
                  alt={`Photo of ${judge.name}`}
                  fill
                  sizes="(max-width: 1023px) 50vw, 25vw"
                  className="object-contain"
                />
              </div>
              <p className="display mt-2 text-sm text-ink md:text-base">{judge.name}</p>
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
