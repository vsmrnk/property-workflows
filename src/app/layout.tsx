import type { Metadata } from "next";
import { Archivo, JetBrains_Mono } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

// «Креслення» (DESIGN.md, розділ 3): Archivo — точний гротеск з віссю ширини (заголовки трохи звужені, як написи
// на кресленні); JetBrains Mono — лише для цифр і дат (утиліта figures).
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
  display: "swap",
});

const mono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Property Workflows",
  description: "Repeatable property-management processes: templates, runs and progress",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-theme ставить скрипт у <head> до гідратації — React не має на нього скаржитися.
    <html lang="en" className={`${archivo.variable} ${mono.variable} h-full antialiased`} suppressHydrationWarning>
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
