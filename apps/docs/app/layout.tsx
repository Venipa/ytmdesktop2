import { Provider } from "@/components/provider";
import { Banner } from "fumadocs-ui/components/banner";
import { assetPath } from "@/lib/paths";
import { appDescription, appName, appTagline, siteUrl } from "@/lib/shared";
import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import Script from "next/script";
import "./global.css";

const inter = Inter({
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(`${siteUrl}/`),
  title: {
    default: `${appName} — ${appTagline}`,
    template: `%s | ${appName}`,
  },
  description: appDescription,
  applicationName: appName,
  icons: {
    icon: assetPath("/favicon.ico"),
  },
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: appName,
    title: `${appName} — ${appTagline}`,
    description: appDescription,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: `${appName} — ${appTagline}`,
    description: appDescription,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: "#0b0a0c",
};

export default function Layout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`dark ${inter.className}`}
      style={{ colorScheme: "dark" }}
      suppressHydrationWarning
    >
      <head>
        <Script
          src="https://rybbit.venipa.net/api/script.js"
          data-site-id="2"
          strategy="afterInteractive"
          defer
        />
      </head>
      <body className="flex flex-col min-h-screen">
        <Provider>
          <Banner id="maple-v2" className="gap-2 border-b border-fd-border px-10">
            <span aria-hidden className="size-2 shrink-0 rounded-full bg-[#e2483f]" />
            <span>
              <span className="text-fd-muted-foreground max-sm:hidden">v2 is here: </span>
              Maple, a standalone music player without the bloat.{" "}
              <a
                href="https://maple.youtube-music.app/?utm_source=ytmdesktop2&utm_medium=banner&utm_campaign=maple-v2"
                className="underline underline-offset-4 hover:text-fd-primary"
              >
                maple.youtube-music.app
              </a>
            </span>
          </Banner>
          {children}
        </Provider>
      </body>
    </html>
  );
}
