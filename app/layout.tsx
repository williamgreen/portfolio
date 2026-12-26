import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { Analytics } from "@vercel/analytics/react";
import ClickSpark from "@/components/click-spark";

// Inter, served from this site with the page rather than from Google's: no
// stylesheet to wait for before the first paint, the files preloaded, and a
// fallback sized to match so nothing shifts when it swaps in
const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: {
    template: "Will Green · %s",
    default: "Will Green · Design Engineer",
  },
  description:
    "Design Engineer",
  generator: "Next.js",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "32x32" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <body className="font-inter antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          {children}
          {/* A short fade at the top of the window: what scrolls up goes out
              softly rather than cut off at the edge. Shorter than the space
              above everything at the top of the page, so it's only seen
              over what's scrolled up there */}
          <div aria-hidden="true" className="top-fade pointer-events-none fixed inset-x-0 top-0 z-30 h-6" />
          <ClickSpark />
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}
