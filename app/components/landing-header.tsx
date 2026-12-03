import Image from "next/image";
import Link from "next/link";

import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";

export function LandingHeader() {
  return (
    <header className="flex items-center justify-between px-6 py-4">
      <div className="flex items-center gap-2">
        {/* One icon in both themes, matching AppShell. The 192px asset,
        served as-is: see CoverImage for why nothing here leans on the image
        optimizer, and note that at 32px even a 3x screen wants only 96px. */}
        <Image
          src="/android-chrome-192x192.png"
          alt=""
          width={192}
          height={192}
          preload
          unoptimized
          className="size-8 rounded-md"
        />
        <span className="font-display text-lg font-bold tracking-tight">
          Source<span className="text-brand">Tracker</span>
        </span>
      </div>

      <div className="flex items-center gap-1">
        <ThemeToggle />
        <Button asChild variant="ghost" size="sm" className="rounded-pill">
          <Link href="/auth/login">Sign in</Link>
        </Button>
      </div>
    </header>
  );
}
