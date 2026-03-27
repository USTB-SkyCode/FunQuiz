import type { Metadata } from "next";
import { Noto_Sans_SC, Orbitron } from "next/font/google";

import AppSplash from "@/components/app-splash";
import { appConfig } from "@/lib/config";
import "./globals.css";

const bodyFont = Noto_Sans_SC({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

const titleFont = Orbitron({
  variable: "--font-title",
  subsets: ["latin"],
  weight: ["500", "700", "800"],
});

export const metadata: Metadata = {
  title: appConfig.custom.title,
  description: "一个高颜值、轻量部署的互动问答网站。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="zh-CN"
      className={`${bodyFont.variable} ${titleFont.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <AppSplash
          iconUrl={appConfig.custom.iconUrl}
          asciiBrand={appConfig.custom.asciiBrand}
        >
          <div className="flex min-h-full flex-1 flex-col">
            <div className="flex-1">{children}</div>
            <footer className="pb-4 text-center text-xs text-cyan-100/70">
              {appConfig.custom.copyright}
            </footer>
          </div>
        </AppSplash>
      </body>
    </html>
  );
}
