import Link from "next/link";

import { KeyRound } from "lucide-react";

import { AuthHeader } from "@/components/auth/auth-parts";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <div className="grid gap-6">
      <AuthHeader icon={KeyRound} title="Reset your password">
        We&apos;ll email you a link to set a new one.
      </AuthHeader>

      <ForgotPasswordForm />

      <p className="text-center text-[15px]">
        <Link
          href="/auth/login"
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
