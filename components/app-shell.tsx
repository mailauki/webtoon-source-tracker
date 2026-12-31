import { CardPartsProvider } from "@/components/card-parts-provider";
import { OfflineBanner } from "@/components/offline-banner";
import { OutboxFlusher } from "@/components/outbox-flusher";
import { PullToRefresh } from "@/components/pull-to-refresh";
import { TabNav } from "@/components/tab-nav";
import { ThemeDefault } from "@/components/theme-default";
import { getLibraryPrefs, getProfile, type Profile } from "@/lib/auth/dal";
import { resolveHiddenCardParts } from "@/lib/data/card-parts";
import Main from "@/components/main";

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
 * There is no search control here any more. Search is its own page now, so it
 * is a nav destination like any other — which also means it no longer has to
 * be gated to the one page whose shelf it used to filter.
 */
type ShellProps = {
  children: React.ReactNode;
};

export async function AppShell(props: ShellProps) {
  const [profile, prefs] = await Promise.all([getProfile(), getLibraryPrefs()]);
  return (
    <CardPartsProvider hidden={resolveHiddenCardParts(prefs?.hidden_card_parts)}>
      <ShellFrame {...props} profile={profile} />
    </CardPartsProvider>
  );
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
      {profile?.id ? <OutboxFlusher userId={profile.id} /> : null}
      <div data-app-chrome className="sticky top-15 z-40">
        <OfflineBanner />
      </div>

      {/* The indicator hangs below the chrome. How much chrome there is
          varies — the filter row wraps to two lines on a narrow screen — so
          PullToRefresh measures the sticky row rather than taking an offset. */}
      <PullToRefresh />

      <Main>{children}</Main>

      <TabNav />
    </div>
  );
}
