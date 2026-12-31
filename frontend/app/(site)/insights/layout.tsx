import type { Metadata } from "next";

// The page itself is a client component, which cannot export metadata.
export const metadata: Metadata = { title: "What Roarly has learned" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
