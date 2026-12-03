'use client'

import { PasswordReset } from "@/components/settings/password-reset";
import { Section } from "./section";

export function PasswordSection({ hasPassword }: { hasPassword: boolean }) {
  return (
    <Section
      title="Forgot password"
      footer={
        hasPassword
          ? "We’ll email your account a link to choose a new password."
          : "You signed up with a social login, so there’s no password yet. The link sets one — a second way in, and a way to recover your account."
      }
    >
      <PasswordReset hasPassword={hasPassword} />
    </Section>
  );
}
