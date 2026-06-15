import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";
import AuroraBackground from "@/components/AuroraBackground";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
});

export const metadata: Metadata = {
  title: "Antigravity · Autonomous Data Analysis Agent",
  description:
    "A premium, client-side execution sandbox for AI data science, featuring a self-healing python code loop.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${inter.className} ${spaceGrotesk.variable} text-slate-100 min-h-screen antialiased`}
      >
        <AuroraBackground />
        {children}
      </body>
    </html>
  );
}
