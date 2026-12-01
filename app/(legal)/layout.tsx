import Link from "next/link";

import { ThemeToggle } from "@/components/theme-toggle";

/**
 * Chrome for the public legal pages.
 *
 * A route group, so the URLs stay at `/privacy-policy` and
 * `/terms-of-service` — the paths MAL's API registration and any app store
 * listing point at — while still sharing one layout.
 *
 * These are deliberately outside AppShell: they must render for signed-out
 * visitors (OAuth consent screens and store reviewers fetch them
 * unauthenticated), and AppShell calls getProfile(), which redirects when
 * there is no session.
 *
 * The header mirrors app/auth/layout.tsx rather than the signed-in header —
 * same wordmark, no nav — since a visitor reading the privacy policy may have
 * no account to navigate to.
 */
export default function LegalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center justify-between px-6 py-4">
        <Link href="/" className="text-[17px] font-bold">
          Source<span className="text-brand">Tracker</span>
        </Link>
        <ThemeToggle />
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-6">
        {/* One white card on the grouped ground: long prose reads best on a
            single surface rather than split into rows. */}
        <div className="rounded-2xl bg-card px-5 py-6 sm:px-8 sm:py-8">
          {children}
        </div>
      </main>

      <footer className="px-4 pb-8">
        <nav className="mx-auto flex max-w-2xl gap-5 px-1 text-[15px]">
          <Link href="/privacy-policy" className="text-primary hover:underline">
            Privacy
          </Link>
          <Link href="/terms-of-service" className="text-primary hover:underline">
            Terms
          </Link>
        </nav>
      </footer>
    </div>
  );
}
