import Link from "next/link";
import { WifiOff } from "lucide-react";

export const metadata = { title: "Offline" };

/**
 * What public/sw.js serves for a page that was never visited while online.
 * Static, so it is cached once when the service worker installs.
 */
export default function OfflinePage() {
  return (
    <main className="mx-auto grid max-w-sm flex-1 content-center justify-items-center gap-3 px-4 text-center">
      <WifiOff aria-hidden className="size-10 text-muted-foreground" />
      <h1 className="text-xl font-semibold">You&apos;re offline</h1>
      <p className="text-[15px] text-muted-foreground">
        This page hasn&apos;t been opened on this device yet. Pages you&apos;ve
        visited, like your library, still open without a connection.
      </p>
      <Link href="/library" className="font-semibold text-primary">
        Go to your library
      </Link>
    </main>
  );
}
