import type { Metadata } from "next";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "@fontsource-variable/inter";
import "@fontsource-variable/noto-sans-devanagari";
import "./globals.css";
import { SessionProvider } from "@/components/session";
import { Analytics } from "@vercel/analytics/next";
export const metadata: Metadata = {
  title: {
    default: "Vakalat AI | Indian law research and study",
    template: "%s | Vakalat AI",
  },
  description:
    "Explore Indian Acts, compare sections and practise legal writing with source excerpts in Vakalat AI.",
  openGraph: {
    title: "Vakalat AI — Read the law. See the source.",
    description: "Research Indian law with Act excerpts and study tools.",
    type: "website",
  },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <a href="#main" className="skip">
          Skip to content
        </a>
        <SessionProvider>{children}</SessionProvider>
        <Analytics />
      </body>
    </html>
  );
}
