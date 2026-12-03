"use client";

import { useEffect } from "react";
import Link from "next/link";

import { TriangleAlert } from "lucide-react";

import { AuthHeader, authButtonClass } from "@/components/auth/auth-parts";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Error boundary for the authed app.
 *
 * Deliberately does NOT render `error.message`: these can carry Postgres or
 * MyAnimeList internals, and a user can act on none of it. The digest is shown
 * instead so a report can be correlated with server logs.
 */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="grid w-full max-w-[360px] gap-5">
        <AuthHeader icon={TriangleAlert} title="Something went wrong">
          That page didn&apos;t load. Your library and sources are safe —
          nothing was changed.
        </AuthHeader>
        <div className="grid gap-2">
          <Button onClick={reset} className={cn(authButtonClass, "font-semibold")}>
            Try again
          </Button>
          <Button asChild variant="secondary" className={cn(authButtonClass, "font-normal")}>
            <Link href="/library">Back to library</Link>
          </Button>
        </div>
        {error.digest ? (
          <p className="text-center text-[13px] leading-[18px] text-muted-foreground">
            Reference: <code className="font-mono">{error.digest}</code>
          </p>
        ) : null}
      </div>
    </div>
  );
}
