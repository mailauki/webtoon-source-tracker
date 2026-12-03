import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

export function HeroSection() {
  return (
    <section className="mx-auto max-w-3xl px-6 pt-16 pb-20 text-center sm:pt-24">
      <h1 className="font-display text-4xl font-bold tracking-tight text-balance sm:text-5xl">
        MyAnimeList knows <span className="text-muted-foreground">what</span>{" "}
        you read.
        <br />
        This knows <span className="text-brand">where</span>.
      </h1>

      <p className="mx-auto mt-6 max-w-xl text-base text-pretty text-muted-foreground sm:text-lg">
        Series move between apps. Licenses lapse, official releases stall,
        and chapter 42 lives somewhere different from chapter 41. Webtoon
        Source Tracker keeps the one thing your reading list leaves out —
        the platform each chapter was actually on.
      </p>

      <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
        <Button asChild size="lg" className="rounded-pill">
          <Link href="/auth/signup">
            Create a free account
            <ArrowRight className="size-4" />
          </Link>
        </Button>
        <Button
          asChild
          size="lg"
          variant="outline"
          className="rounded-pill"
        >
          <Link href="/auth/login">Sign in</Link>
        </Button>
      </div>

      <p className="mt-4 text-xs text-muted-foreground">
        Free, no ads, no tracking. A MyAnimeList account is optional.
      </p>
    </section>
  );
}
