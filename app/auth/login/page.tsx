import Link from "next/link";

import { UserRound } from "lucide-react";

import { AuthHeader } from "@/components/auth/auth-parts";
import { LoginForm } from "@/components/auth/login-form";
import { OAuthButtons } from "@/components/auth/oauth-buttons";

export const metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: PageProps<"/auth/login">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : undefined;
  const error = typeof params.error === "string" ? params.error : undefined;

  return (
    <div className="grid gap-6">
      <AuthHeader icon={UserRound} title="Sign in to track your reading">
        Keep your library and reading progress in sync across your devices.
      </AuthHeader>

      {error ? (
        <p
          role="alert"
          className="rounded-2xl bg-card px-4 py-3 text-[15px] leading-5 text-destructive"
        >
          {error}
        </p>
      ) : null}

      <OAuthButtons next={next} />

      <div className="flex items-center gap-3 px-1">
        <span className="h-px flex-1 bg-border" />
        <span className="text-[13px] text-muted-foreground">or</span>
        <span className="h-px flex-1 bg-border" />
      </div>

      <LoginForm next={next} />

      <p className="text-center text-[15px] text-muted-foreground">
        No account?{" "}
        <Link
          href="/auth/signup"
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          Sign up
        </Link>
      </p>
    </div>
  );
}
