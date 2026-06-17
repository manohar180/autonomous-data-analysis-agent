import type { Metadata } from "next";
import { Inter, Space_Grotesk, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import AuroraBackground from "@/components/AuroraBackground";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-display",
});
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "DataGrade AI · Autonomous Data Analysis",
  description:
    "A premium, client-side AI data analysis agent with self-healing Python code execution in a WebAssembly sandbox.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${inter.className} ${spaceGrotesk.variable} ${jetbrainsMono.variable} text-slate-900 dark:text-slate-100 min-h-screen antialiased`}
      >
        <AuroraBackground />
        {children}
      </body>
    </html>
  );
}
