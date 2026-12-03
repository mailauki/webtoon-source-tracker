import { LogOut } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { OfflineBanner } from "@/components/offline-banner";
import { PullToRefresh } from "@/components/pull-to-refresh";
import { HeaderTabs, TabNav } from "@/components/tab-nav";
import { ThemeDefault } from "@/components/theme-default";
import { ThemeToggle } from "@/components/theme-toggle";
import { getProfile, type Profile } from "@/lib/auth/dal";
import { Page } from "konsta/react";

/**
 * Chrome for the signed-in pages (library, settings, entry).
 *
 * This was `app/(app)/layout.tsx`. Now that those pages sit directly under
 * `app/`, a layout would also wrap the auth pages at `/auth/*`, so the shell
 * is a component each protected page renders instead.
 *
 * It deliberately does NOT call verifySession(): every page that renders it
 * already does so in its own body, and the DAL caches the call per request, so
 * gating here would be a second redundant check rather than the real one.
 *
 * `secondaryRow` is a slot for a sticky row under the header. The library
 * fills it with the status chips and the controls beside them — those need
 * per-status counts, which only the library page queries, so the shell
 * provides the row and the page fills it rather than fetching data that its
 * other pages would throw away. The entry page fills it with the back link,
 * which stays reachable the same way while the page scrolls.
 *
 * `tertiaryRow` is a second tier under it, inside the same sticky container so
 * the two move together rather than stacking two independent sticky offsets.
 * The library uses it for the source chips, under its status row.
 *
 * Neither row paints anything: content scrolls under them, so whatever a page
 * puts here carries its own translucent background (see StatusPill). A ghost
 * button is transparent at rest, so a back link in these rows reads against
 * whatever passes beneath it — give it a ground of its own if that ever needs
 * to stop being true.
 *
 * There is no search control here any more. Search is its own page now, so it
 * is a nav destination like any other — which also means it no longer has to
 * be gated to the one page whose shelf it used to filter.
 */
type ShellProps = {
  children: React.ReactNode;
  secondaryRow?: React.ReactNode;
  tertiaryRow?: React.ReactNode;
};

export async function AppShell(props: ShellProps) {
  return <ShellFrame {...props} profile={await getProfile()} />;
}

/**
 * The shell without its data, for loading.tsx files.
 *
 * The shell is rendered by each page rather than a layout, so a loading
 * boundary would otherwise show its skeleton with no header, no nav and no
 * page gutter — and the whole frame would jump in when the page arrived. This
 * draws the same frame synchronously; only the saved-theme default, which
 * needs the profile, waits for the real page.
 */
export function ShellSkeleton(props: ShellProps) {
  return <ShellFrame {...props} />;
}

function ShellFrame({
  children,
  secondaryRow,
  tertiaryRow,
  profile,
}: ShellProps & { profile?: Profile | null }) {
  return (
    <div className="flex min-h-screen flex-col">
      {profile !== undefined ? (
        <ThemeDefault
          userId={profile?.id ?? null}
          theme={profile?.theme ?? null}
          accent={profile?.accent ?? null}
        />
      ) : null}
      {/* A material bar, as a SwiftUI toolbar draws one: translucent and
          blurred over whatever scrolls beneath, with a hairline under it.
          Three columns so the tabs stay centred whatever the two sides hold.

          The logo is one icon for both themes — an amber tile with its own
          rounded corners baked into the artwork — so it needs no per-theme
          variant. It skips the image optimizer: at 32px even a 3x screen
          wants only 96px, and CoverImage explains why nothing here depends on
          the optimizer. The image stays `alt=""`; the wordmark beside it is
          the link's accessible name. */}
      <header className="fixed inset-x-0 top-0 z-40 border-b border-border/60 bg-background/75 px-4 backdrop-blur-xl backdrop-saturate-150">
        <div className="mx-auto grid h-15 max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-4">
          <Link
            href="/"
            className="flex w-fit items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Image
              src="/android-chrome-192x192.png"
              alt=""
              width={192}
              height={192}
              preload
              unoptimized
              className="size-8 rounded-[8px]"
            />
            <span className="text-[17px] font-semibold">
              Source<span className="text-brand">Tracker</span>
            </span>
          </Link>

          <HeaderTabs />

          <div className="flex items-center justify-self-end">
            <ThemeToggle saveToAccount />
            <form action="/auth/logout" method="post">
              <button
                type="submit"
                aria-label="Sign out"
                className="inline-flex size-11 items-center justify-center rounded-full text-primary transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <LogOut aria-hidden className="size-5" />
              </button>
            </form>
          </div>
        </div>
      </header>
			<div data-app-chrome className="sticky top-15 z-40">
        <OfflineBanner />
        {/* Secondary row, only on pages that supply one. */}
        {secondaryRow && (
          <div className="mx-auto max-w-6xl px-4 py-2">{secondaryRow}</div>
        )}
        {/* Tertiary row: a second tier that sticks with the one above it
            rather than under it, so the two move as one block. The library
            puts the source chips here, below its status row. */}
        {tertiaryRow && (
          <div className="mx-auto max-w-6xl px-4 pb-2">{tertiaryRow}</div>
        )}
			</div>

      {/* The indicator hangs below the chrome. How much chrome there is
          varies — the filter row wraps to two lines on a narrow screen — so
          PullToRefresh measures the sticky row rather than taking an offset. */}
      <PullToRefresh />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 mt-15 pb-20 md:pb-6">
				{children}
      </main>

      <TabNav />
    </div>
  );
}
