import type { Metadata, Viewport } from "next";
import { ServiceWorker } from "@/components/service-worker";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { ACCENT_KEY, DEFAULT_ACCENT } from "@/lib/accent";
import "./globals.css";

/**
 * Absolute URLs for the social card.
 *
 * `metadataBase` is what turns the generated /opengraph-image into an absolute
 * URL — crawlers reject relative ones, so without this the card silently does
 * not render. Vercel exposes the deploy host as VERCEL_PROJECT_PRODUCTION_URL
 * without a scheme; the explicit env var wins so previews can point elsewhere.
 */
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    // Pages set a bare title ("Library"); the template appends the suffix, so
    // nothing below should spell out the product name itself.
    template: "%s · Webtoon Source Tracker",
    default: "Webtoon Source Tracker",
  },
  description: "Track which app or site you read each manga and webtoon on.",
  // The image itself comes from app/opengraph-image.tsx, which Next appends
  // to both the OG and Twitter tag sets automatically.
  openGraph: {
    type: "website",
    siteName: "Webtoon Source Tracker",
    title: "Webtoon Source Tracker",
    description: "Track which app or site you read each manga and webtoon on.",
    url: "/",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Webtoon Source Tracker",
    description: "Track which app or site you read each manga and webtoon on.",
  },
  icons: {
    icon: "/icon-1024x1024.png",
    shortcut: [
      { url: "/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      {
        url: "/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
};

/**
 * Tints the browser/status-bar chrome around the app.
 *
 * Unlike the manifest's single `theme_color`, this one can follow the active
 * theme, so the chrome matches the page surface instead of floating above it.
 * `viewportFit: "cover"` lets the layout reach into the safe areas on notched
 * phones, which matters once the app is installed and running fullscreen.
 */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f2f7" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
  colorScheme: "light dark",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  // suppressHydrationWarning is required: next-themes sets the theme class on
  // <html> before React hydrates, which React would otherwise flag as a
  // mismatch.
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className="h-full antialiased"
    >
      <head>
        {/* The accent this device last showed, set before the first paint so
            a page never flashes blue first; ThemeDefault then brings it in
            line with the account. suppressHydrationWarning above covers the
            attribute this adds. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var a=localStorage.getItem(${JSON.stringify(ACCENT_KEY)});if(a&&a!==${JSON.stringify(DEFAULT_ACCENT)})document.documentElement.dataset.accent=a}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
          <Toaster />
          <ServiceWorker />
        </ThemeProvider>
      </body>
    </html>
  );
}
