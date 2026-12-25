import type { Metadata } from "next";
import { NO_INDEX } from "@/app/lib/seo";

export const metadata: Metadata = {
  title: "Organiser Dashboard",
  robots: NO_INDEX,
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
