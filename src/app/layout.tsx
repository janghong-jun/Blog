import type { Metadata } from "next";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import { RouteFocusManager } from "@/components/layout/RouteFocusManager";
import { siteConfig } from "@/lib/env";
import { absoluteUrl } from "@/lib/paths";
import "@/styles/globals.scss";

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: siteConfig.name,
    template: `%s · ${siteConfig.name}`,
  },
  description: siteConfig.description,
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: siteConfig.name,
    url: absoluteUrl("/"),
  },
  twitter: {
    card: "summary_large_image",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Gothic+A1:wght@900&display=swap"
        />
      </head>
      <body>
        <RouteFocusManager />
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}