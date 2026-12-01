import { LockKeyhole } from "lucide-react";

import { AuthHeader } from "@/components/auth/auth-parts";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { verifySession } from "@/lib/auth/dal";

export const metadata = { title: "New password" };

/**
 * Reached via the recovery link, which /auth/confirm has already exchanged for
 * a session — so the user is authenticated here and `updateUser` can set the
 * new password. verifySession() bounces anyone arriving without that session.
 */
export default async function ResetPasswordPage() {
  await verifySession();

  return (
    <div className="grid gap-6">
      <AuthHeader icon={LockKeyhole} title="Set a new password">
        Choose something you haven&apos;t used before.
      </AuthHeader>

      <ResetPasswordForm />
    </div>
  );
}
