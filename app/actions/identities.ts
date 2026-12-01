"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { AuthError } from "@supabase/supabase-js";
import { z } from "zod";

import { verifySession } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

export type IdentityState = { error?: string; message?: string } | null;

function siteUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}

/**
 * Turn a linking failure into something the person who clicked the button can
 * act on. Supabase's own messages are accurate but describe the *server's*
 * configuration ("Manual linking is disabled"), which reads as a bug rather
 * than a setting.
 */
function linkErrorMessage(error: AuthError | null): string {
  switch (error?.code) {
    case "manual_linking_disabled":
      // Dashboard toggle: Authentication → Advanced. OFF by default.
      return "Linking extra logins isn't switched on for this app yet. You can still sign in with any provider that uses the same email address as your account.";
    case "identity_already_exists":
      return "That login is already connected to another account.";
    default:
      return error?.message ?? "Could not start linking.";
  }
}

/**
 * Link an additional OAuth provider to the CURRENT account.
 *
 * Same-email identities auto-link on sign-in, so this is for the other case:
 * a provider using a *different* address (Discord on a personal email, say).
 * Requires "Manual Linking" to be enabled in Supabase → Authentication.
 */
export async function linkProvider(formData: FormData) {
  await verifySession();

  // TODO(apple-login): mirror any provider added to signInWithProvider here —
  // a provider you can sign up with but not link is a confusing half-state.
  const provider = formData.get("provider");
  if (provider !== "google" && provider !== "discord") {
    throw new Error("Unsupported provider");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.linkIdentity({
    provider,
    options: {
      // `linked=1` tells the callback this was a LINK, not a sign-in, so a
      // failure returns to /settings instead of /login. Encode `next` the same
      // way the sign-in flow does — Supabase round-trips this whole string
      // through the provider and back.
      redirectTo: `${siteUrl()}/auth/callback?linked=1&next=${encodeURIComponent("/settings")}`,
    },
  });

  if (error || !data?.url) {
    redirect(`/settings?error=${encodeURIComponent(linkErrorMessage(error))}`);
  }

  redirect(data.url);
}

/**
 * Unlink an identity.
 *
 * Supabase requires at least two identities to unlink one — otherwise the
 * account would have no way to sign in. The UI disables the last one too, but
 * this is the authoritative check since actions are reachable directly.
 */
export async function unlinkProvider(
  _prev: IdentityState,
  formData: FormData,
): Promise<IdentityState> {
  await verifySession();

  const parsed = z.string().min(1).safeParse(formData.get("identity_id"));
  if (!parsed.success) {
    return { error: "Missing identity." };
  }

  const supabase = await createClient();
  const { data, error: listError } = await supabase.auth.getUserIdentities();

  if (listError || !data) {
    return { error: "Could not load your linked logins." };
  }

  if (data.identities.length < 2) {
    return {
      error:
        "This is your only way to sign in. Add another login before removing this one.",
    };
  }

  const identity = data.identities.find(
    (i) => i.identity_id === parsed.data,
  );
  if (!identity) {
    return { error: "That login is not linked to your account." };
  }

  const { error } = await supabase.auth.unlinkIdentity(identity);
  if (error) {
    if (error.code === "single_identity_not_deletable") {
      return {
        error:
          "This is your only way to sign in. Add another login before removing this one.",
      };
    }
    if (error.code === "manual_linking_disabled") {
      return {
        error:
          "Managing linked logins isn't switched on for this app yet. Your existing logins all still work.",
      };
    }
    return { error: error.message };
  }

  revalidatePath("/settings");
  return { message: `Removed ${identity.provider}.` };
}

/**
 * Email the signed-in user a password reset link.
 *
 * The address comes from the session, never the form, so this can only ever
 * mail the account's own inbox. The link runs through the same recovery flow
 * as the public "Forgot password" page (/auth/confirm → /auth/reset-password,
 * where updateUser sets the new password) — which also works for an account
 * made with Google or Discord: following the link sets its first password.
 */
export async function sendPasswordReset(): Promise<IdentityState> {
  await verifySession();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = data?.claims?.email;
  if (typeof email !== "string" || !email) {
    return { error: "Your account has no email address to send a link to." };
  }

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteUrl()}/auth/confirm?type=recovery&next=/auth/reset-password`,
  });
  if (error) return { error: error.message };

  return { message: `A reset link is on its way to ${email}.` };
}
