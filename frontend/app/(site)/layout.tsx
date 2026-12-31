import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { LionMark } from "@/components/brand/Logo";
import { FoldedCorner } from "@/components/play/Eggs";

const LINKS = [
  { href: "/documents/demo", label: "Try the sample document" },
  { href: "/help", label: "How it works" },
  { href: "/insights", label: "What Roarly has learned" },
  { href: "/settings", label: "Bigger text, less movement" },
];

// The site chrome - header and footer - for the pages that are read like a
// website. The document workspace takes the whole window, so it lives outside
// this group.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      {/* clip, because hidden would stop the story picture on the home page from sticking. */}
      <main id="main-content" className="w-full flex-1 overflow-x-clip">
        {children}
      </main>
      <footer className="no-print relative mt-12 border-t-2 border-text-primary">
        <div className="mx-auto grid max-w-6xl gap-x-16 gap-y-6 px-5 pb-10 pt-8 sm:px-8 md:grid-cols-[1.6fr_1fr]">
          <div className="flex items-start gap-4">
            <LionMark className="-mt-1 h-14 w-14" />
            <p className="display max-w-[24ch] text-2xl leading-snug">
              For everyone who reads with their ears, and everyone who writes to them.
            </p>
          </div>
          <ul className="space-y-1">
            {LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="inline-block py-1 underline decoration-border-strong underline-offset-4 hover:decoration-2 hover:decoration-text-primary">
                  {link.label}
                </Link>
              </li>
            ))}
            <li>
              <a href="https://github.com/kannan-yuvaraj/Roarly" className="inline-block py-1 underline decoration-border-strong underline-offset-4 hover:decoration-2 hover:decoration-text-primary">
                Roarly’s source code
              </a>
            </li>
          </ul>
        </div>
        <FoldedCorner />
      </footer>
    </>
  );
}
