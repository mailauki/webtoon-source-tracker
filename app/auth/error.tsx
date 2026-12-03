"use client";

import { useEffect } from "react";
import Link from "next/link";

import { TriangleAlert } from "lucide-react";

import { AuthHeader, authButtonClass } from "@/components/auth/auth-parts";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function AuthError({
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
    <div className="grid gap-5">
      <AuthHeader icon={TriangleAlert} title="Something went wrong">
        We couldn&apos;t complete that. Please try again.
      </AuthHeader>
      <div className="grid gap-2">
        <Button onClick={reset} className={cn(authButtonClass, "font-semibold")}>
          Try again
        </Button>
        <Button asChild variant="secondary" className={cn(authButtonClass, "font-normal")}>
          <Link href="/auth/login">Back to sign in</Link>
        </Button>
      </div>
    </div>
  );
}
