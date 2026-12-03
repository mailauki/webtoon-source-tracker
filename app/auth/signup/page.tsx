import Link from "next/link";

import { UserRoundPlus } from "lucide-react";

import { AuthHeader } from "@/components/auth/auth-parts";
import { OAuthButtons } from "@/components/auth/oauth-buttons";
import { SignupForm } from "@/components/auth/signup-form";

export const metadata = { title: "Sign up" };

export default function SignupPage() {
  return (
    <div className="grid gap-6">
      <AuthHeader icon={UserRoundPlus} title="Create your account">
        Then connect MyAnimeList or AniList to bring in your list.
      </AuthHeader>

      <OAuthButtons />

      <div className="flex items-center gap-3 px-1">
        <span className="h-px flex-1 bg-border" />
        <span className="text-[13px] text-muted-foreground">or</span>
        <span className="h-px flex-1 bg-border" />
      </div>

      <SignupForm />

      <p className="text-center text-[15px] text-muted-foreground">
        Already have an account?{" "}
        <Link
          href="/auth/login"
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
