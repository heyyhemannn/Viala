import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { RootLayoutClient } from "@/components/layout/root-layout-client";
import { ConfigValidator } from "@/lib/config-validator";

const inter = localFont({
  src: "./fonts/inter-latin.woff2",
  variable: "--font-inter",
  weight: "400 800",
  display: "swap",
});
const plusJakarta = localFont({
  src: "./fonts/plus-jakarta-sans-latin.woff2",
  variable: "--font-jakarta",
  weight: "400 800",
  display: "swap",
});

export const metadata: Metadata = {
  title: "VIALA | Make Every Medicine Matter",
  description: "The platform that helps healthcare organizations prevent medicine waste and recover value before expiry.",
};

// Validate configuration on startup
if (typeof window === 'undefined') {
  const g = globalThis as typeof globalThis & { __vialaConfigLogged?: boolean }
  if (!g.__vialaConfigLogged) {
    g.__vialaConfigLogged = true
    ConfigValidator.logConfigurationStatus();
  }
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} ${plusJakarta.variable} antialiased`} suppressHydrationWarning>
        <RootLayoutClient>{children}</RootLayoutClient>
      </body>
    </html>
  );
}