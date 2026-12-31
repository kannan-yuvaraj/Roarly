import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Mono, Atkinson_Hyperlegible_Next, Young_Serif } from "next/font/google";
import { ThemeProvider, NO_FLASH_THEME_SCRIPT } from "@/lib/theme/ThemeProvider";
import { Eggs } from "@/components/play/Eggs";
import { BackendStatusNotice } from "@/components/BackendStatusNotice";
import "./globals.css";

// Atkinson Hyperlegible: drawn by the Braille Institute so letters stay
// distinguishable for low-vision readers. Downloaded at build, self-hosted.
const atkinson = Atkinson_Hyperlegible_Next({ variable: "--font-atkinson", subsets: ["latin", "latin-ext"] });
const atkinsonMono = Atkinson_Hyperlegible_Mono({ variable: "--font-atkinson-mono", subsets: ["latin"] });

// A heavy old-style poster face for headlines, against the plain-spoken body.
const youngSerif = Young_Serif({ variable: "--font-young-serif", subsets: ["latin", "latin-ext"], weight: "400" });

const TITLE = "Roarly: turn a PDF into something everyone can read";
const DESCRIPTION =
  "Many people listen to documents instead of looking at them, and most PDFs come out as nonsense. Give Roarly your PDF, answer a few plain questions, and get back a Word file that reads properly.";

export const metadata: Metadata = {
  // Absolute URLs in link previews. Vercel supplies its own production host.
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ??
      (process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
        : "http://localhost:3000")
  ),
  applicationName: "Roarly",
  title: { default: TITLE, template: "%s · Roarly" },
  description: DESCRIPTION,
  openGraph: { type: "website", siteName: "Roarly", title: TITLE, description: DESCRIPTION },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#bdd2d8" },
    { media: "(prefers-color-scheme: dark)", color: "#27444d" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${atkinson.variable} ${atkinsonMono.variable} ${youngSerif.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: NO_FLASH_THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col bg-surface-canvas text-text-primary">
        <ThemeProvider>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:font-bold focus:text-accent-contrast"
          >
            Skip to main content
          </a>
          {/* Shown on every page only while the processing server is unreachable. */}
          <BackendStatusNotice />
          {/* Site pages add their header/footer in app/(site)/layout.tsx; the
              document workspace fills the window with its own chrome. */}
          {children}
          <Eggs />
        </ThemeProvider>
      </body>
    </html>
  );
}
