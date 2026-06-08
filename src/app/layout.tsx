import type { Metadata } from "next";
import { Manrope, Roboto } from "next/font/google";
import "./globals.css";

// Manrope — primary dashboard font (Figma spec)
const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  weight: ["400", "500", "600", "700"],
});

// Roboto — used for pagination count selector (Figma spec)
const roboto = Roboto({
  subsets: ["latin"],
  variable: "--font-roboto",
  weight: ["400"],
});

export const metadata: Metadata = {
  title: "LMT Dashboard",
  description: "LMT SaaS Dashboard",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${manrope.variable} ${roboto.variable} font-[family-name:var(--font-manrope)] antialiased`}>
        {children}
      </body>
    </html>
  );
}
