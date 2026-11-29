import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Property Workflows",
  description: "Repeatable property-management processes: templates, runs and progress",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-theme ставить скрипт у <head> до гідратації — React не має на нього скаржитися.
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      {/* Розширення браузера (Grammarly тощо) дописують у <body> свої атрибути ще до гідратації. Прапорець діє лише на
          атрибути самого <body>, не на вміст. */}
      <body className="flex min-h-full flex-col" suppressHydrationWarning>
        <TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  );
}
