import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/Providers";

const inter = Inter({ subsets: ["latin", "vietnamese"], variable: "--font-inter" });
const spaceGrotesk = Space_Grotesk({ subsets: ["latin", "vietnamese"], variable: "--font-space-grotesk" });

export const metadata: Metadata = {
  title: "ConstructTwinAI-5G — Intelligent Construction Digital Twin over 5G",
  description:
    "AI, IoT & 5G-enabled Digital Twin prototype for real-time construction progress monitoring, occupational safety, and adaptive wireless transmission. Target: REV WIC 2026.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={`${inter.variable} ${spaceGrotesk.variable} dark`}>
      <body className="font-sans antialiased bg-navy-950 text-slate-100">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
