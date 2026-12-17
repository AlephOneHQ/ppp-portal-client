import Link from "next/link";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/shared/site-footer";

export const CONTACT = {
  email: "enquiries@oyntcda.oy.gov.ng",
  phone: "09114444144",
  address: "Aba Akinjide Rd, Agodi GRA, Ibadan, Oyo State, Nigeria",
};

/** Shared layout for the Privacy Policy, Terms of Use and Accessibility pages. */
export function LegalPage({
  title,
  lastUpdated,
  intro,
  children,
}: {
  title: string;
  lastUpdated: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-[#FFFDF8]">
      <header className="border-b border-[#FFE0AF] bg-white/80 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <img src="/icons/oyntcda-logo.svg" className="h-10 w-10" alt="OYNTCDA logo" />
            <span className="font-semibold text-[#040404]">OYNTCDA</span>
          </Link>
          <Link href="/" className="text-sm text-[#C13C3D] hover:underline">
            Back to home
          </Link>
        </div>
      </header>

      <main className="flex-1 container mx-auto px-4 py-10 md:py-14 max-w-3xl">
        <h1 className="text-3xl md:text-4xl font-bold text-[#040404] mb-2">{title}</h1>
        <p className="text-sm text-[#383F1E] mb-8">Last updated: {lastUpdated}</p>
        {intro && <div className="text-[#383F1E] leading-relaxed mb-8">{intro}</div>}
        <div className="space-y-8 text-[#383F1E] leading-relaxed [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-[#040404] [&_h2]:mb-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1 [&_p]:mb-3 [&_a]:text-[#C13C3D] [&_a]:underline">
          {children}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}

export function ContactBlock() {
  return (
    <ul>
      <li>
        Email: <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
      </li>
      <li>Phone: {CONTACT.phone}</li>
      <li>Address: {CONTACT.address}</li>
    </ul>
  );
}
