import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

export function HowItWorksSection() {
  return (
    <section className="px-6 py-16">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="font-display text-2xl font-bold">How it works</h2>
        <ol className="mt-8 grid gap-5 text-left">
          {[
            "Create an account with email, Google, or Discord.",
            "Connect MyAnimeList to pull in your manga list — or skip it and add titles by hand.",
            "Tag each title with where you read it, and keep the URL, progress, and notes that go with it.",
          ].map((step, i) => (
            <li key={step} className="flex gap-4">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand font-display text-sm font-bold text-on-brand">
                {i + 1}
              </span>
              <span className="pt-0.5 text-sm leading-relaxed text-muted-foreground">
                {step}
              </span>
            </li>
          ))}
        </ol>

        <Button asChild size="lg" className="mt-10 rounded-pill">
          <Link href="/auth/signup">
            Get started
            <ArrowRight className="size-4" />
          </Link>
        </Button>
      </div>
    </section>
  );
}
