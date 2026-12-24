import Link from "next/link";
import { ArrowLeft } from "lucide-react";

/* Minimal monochrome bar on top of the terms and wiki pages. */
export default function WikiTopBar({
  title,
  back,
}: {
  title: string;
  back: { href: string; label: string };
}) {
  return (
    <header className="sticky top-0 z-20 flex h-12 w-full items-center justify-between gap-4 border-b border-white/[0.08] bg-black/95 px-4 backdrop-blur-sm sm:px-6">
      <span className="truncate text-sm font-normal text-neutral-300">{title}</span>

      {/* Moving around inside the wiki is instant; leaving for the site keeps the page transition. */}
      <Link
        href={back.href}
        data-no-transition={back.href === "/" ? undefined : true}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-white px-3 py-1 text-xs font-medium text-black transition-colors hover:bg-neutral-200"
      >
        <ArrowLeft size={13} strokeWidth={1.75} />
        <span>{back.label}</span>
      </Link>
    </header>
  );
}
