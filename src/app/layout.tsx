import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";

// Manrope — primary dashboard font (Figma spec)
const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "LMT Dashboard",
  description: "LMT SaaS Dashboard",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${manrope.variable} font-[family-name:var(--font-manrope)] antialiased`}>
        {children}
      </body>
    </html>
  );
}
