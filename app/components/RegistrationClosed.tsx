import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { INSTAGRAM_URL } from "@/app/data/links";
import WormSand from "./WormSand";

const TITLE = ["Registrations", "closed"];

/** Shown at /register while registration is closed. */
export default function RegistrationClosed({ loginOpen }: { loginOpen: boolean }) {
  return (
    <WormSand before="Register" lines={TITLE}>
      <p className="max-w-[38rem] text-pretty text-lg font-medium leading-snug sm:text-[1.35rem]">
        We are not accepting registrations anymore.{" "}
        <span className="mt-1.5 block text-[#ffc57f]">
          You missed this one, but we&rsquo;re expecting you next time!
        </span>
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-5">
        <Link href="/" data-key className="btn key px-7!">
          Back to home
        </Link>
        <a href={INSTAGRAM_URL} data-key target="_blank" rel="noopener noreferrer" className="btn key gap-2! pl-7! pr-6!">
          Follow for next time
          <ArrowUpRight size={20} strokeWidth={2.75} aria-hidden="true" />
        </a>
      </div>

      {loginOpen && (
        <p className="mt-6 text-base">
          Already registered?{" "}
          <Link href="/login" className="font-semibold text-[#ffc57f]! underline underline-offset-4 hover:text-[#ffecd2]!">
            Log in
          </Link>
        </p>
      )}
    </WormSand>
  );
}
