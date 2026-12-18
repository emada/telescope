import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AppShell } from "@/components/shell";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "TeleScope",
  description: "Film experience beyond the obvious.",
};

export const viewport: Viewport = {
  themeColor: "#0a0a0e",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`dark ${geistSans.variable} ${geistMono.variable} h-full bg-[#0a0a0e] antialiased [color-scheme:dark]`}
    >
      <body className="flex min-h-full flex-col bg-[#0a0a0e] text-[15px] leading-[1.55] text-[#ecebf2]">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
