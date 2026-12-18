import type { Metadata, Viewport } from "next";
import type { CSSProperties } from "react";
import { Familjen_Grotesk, Inter_Tight, JetBrains_Mono } from "next/font/google";
import { brand } from "@/config/brand";
import { Providers } from "@/components/Providers";
import "./globals.css";

const heading = Familjen_Grotesk({ variable: "--font-heading", subsets: ["latin"], weight: ["500", "600", "700"] });
const body = Inter_Tight({ variable: "--font-body", subsets: ["latin"], weight: ["400", "500", "600"] });
const code = JetBrains_Mono({ variable: "--font-code", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: brand.name,
  description: "A savings app on a DeFindex vault: balance, earnings and everything the API returns.",
};

export const viewport: Viewport = {
  themeColor: "#F2F4F6",
  width: "device-width",
  initialScale: 1,
};

const tokens = {
  "--brand-background": "#F2F4F6",
  "--brand-surface": "#FFFFFF",
  "--brand-sunken": "#EEF1F4",
  "--brand-ink": "#13202F",
  "--brand-muted": "#5B6675",
  "--brand-line": "#E1E5EA",
  "--brand-primary": brand.accent,
  "--brand-primary-ink": brand.accentInk,
  "--brand-positive": "#0B7A43",
  "--brand-danger": "#C2410C",
} as CSSProperties;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      style={tokens}
      className={`${heading.variable} ${body.variable} ${code.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
