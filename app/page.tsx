import { redirect } from "next/navigation";

import { getOptionalSession } from "@/lib/auth/dal";
import { FeaturesSection } from "./components/features-section";
import { HeroSection } from "./components/hero-section";
import { HowItWorksSection } from "./components/how-it-works-section";
import { LandingFooter } from "./components/landing-footer";
import { LandingHeader } from "./components/landing-header";

/**
 * Public landing page.
 *
 * This route reads cookies to decide whether to render or redirect, so it
 * cannot be prerendered at build time — `cookies()` is unavailable then, and
 * the static shell 500s in production even though dev renders it fine.
 */
export const dynamic = "force-dynamic";

export const metadata = {
  // Bare `title` would get the "· Webtoon Source Tracker" template suffix
  // appended to the product's own name. `absolute` opts out of the template.
  title: { absolute: "Webtoon Source Tracker" },
};

export default async function RootPage({ searchParams }: PageProps<"/">) {
  const session = await getOptionalSession();

  // Supabase reports OAuth failures that happen BEFORE the code exchange by
  // appending them to the root of the configured redirect target, not to
  // /auth/callback — so they arrive here rather than at our callback route.
  // Forwarding them keeps the reason visible; dropping them (as this route
  // used to) leaves the user bounced to /login with no explanation.
  const params = await searchParams;
  const reason =
    typeof params.error_description === "string"
      ? params.error_description
      : typeof params.error === "string"
        ? params.error
        : undefined;

  if (reason) {
    // Signed-in users were mid-link; everyone else was mid-sign-in.
    const page = session ? "/settings" : "/auth/login";
    redirect(`${page}?error=${encodeURIComponent(reason)}`);
  }

  // Signed-in visitors have no use for the pitch.
  if (session) redirect("/library");

  return (
    <div className="flex min-h-screen flex-col">
      <LandingHeader />
      <main className="flex-1">
        <HeroSection />
        <FeaturesSection />
        <HowItWorksSection />
      </main>
      <LandingFooter />
    </div>
  );
}
