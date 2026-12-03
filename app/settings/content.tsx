"use client";

import type { ComponentProps, ReactNode } from "react";
import NextLink from "next/link";
import type { UserIdentity } from "@supabase/supabase-js";
import { Block, BlockFooter, BlockHeader, BlockTitle, Chip, List, ListItem, Segmented, SegmentedButton } from "konsta/react";

import { AgeRangeForm } from "@/components/settings/age-range-form";
import { AniListDisconnect } from "@/components/settings/anilist-disconnect";
import { CustomSources } from "@/components/settings/custom-sources";
import { LinkedLogins } from "@/components/settings/linked-logins";
import { MalDisconnect } from "@/components/settings/mal-disconnect";
import { MatureContent } from "@/components/settings/mature-content";
import { RemovalRules } from "@/components/settings/removal-rules";
import { PasswordReset } from "@/components/settings/password-reset";
import { ThemePreference } from "@/components/settings/theme-preference";
import { textButtonClass } from "@/components/grouped-list";
import { ProTeaser } from "@/components/pro-teaser";
import { cn } from "@/lib/utils";

// Konsta types linkComponent as a tag name, but renders any component there;
// next/link keeps these rows on client-side navigation.
const nextLink = NextLink as unknown as "a";

type Site = {
  linked: boolean;
  status: string;
  /** The connection expired: the status reads in red. */
  expired?: boolean;
};

export type SettingsContentProps = {
  error?: string;
  displayName: string | null;
  identities: UserIdentity[];
  hasPassword: boolean;
  isPro: boolean;
  admin: boolean;
  mal: Site;
  anilist: Site;
  /** When the sites were last copied; set only while both connections are live. */
  lastCopied: string | null;
  /** How many possible duplicates; set only once both sites are linked. */
  duplicateCount: number | null;
  sources: ComponentProps<typeof CustomSources>;
  removalRules: ComponentProps<typeof RemovalRules>;
  ageRange: string | null;
  hideMature: boolean;
  isAdult: boolean;
  theme: string | null;
};

/** A titled inset group with its grey footnote, in Konsta's iOS spacing. */
function Section({
  title,
  description,
  footer,
  id,
  children,
}: {
  title: string;
  description?: ReactNode;
  footer?: ReactNode;
  id?: string;
  children: ReactNode;
}) {
  return (
    <section
		id={id}
		className={id ? "scroll-mt-24" : undefined}
		>
      <BlockTitle component='h2'>
        {title}
      </BlockTitle>
			{description && (
				<BlockHeader component='span'>{description}</BlockHeader>
			)}
      {children}
      {footer ? (
        <BlockFooter inset>{footer}</BlockFooter>
      ) : null}
    </section>
  );
}

/** Connect / Reconnect, or the Pro teaser when linking a second site needs Pro. */
function ConnectLink({ href, linked, gated }: { href: string; linked: boolean; gated: boolean }) {
  if (gated) return <ProTeaser feature="sync" />;
  return (
    <NextLink href={href} className={textButtonClass}>
      {linked ? "Reconnect" : "Connect"}
    </NextLink>
  );
}

/**
 * The Settings page body, in Konsta's inset lists. The page fetches and
 * shapes everything; this only lays it out.
 *
 * No Konsta <Page> or <Navbar>: Page is an absolutely positioned scroll
 * container, which would take scrolling away from the window — and with it the
 * shell's sticky rows and pull-to-refresh — and the shell's header already
 * is the bar.
 */
export default function SettingsContent(props: SettingsContentProps) {
  const { mal, anilist, isPro } = props;

  return (
    <div className="mx-auto w-full max-w-3xl">
      <h1 className="px-4 text-[34px] font-bold leading-[41px]">Settings</h1>

      {props.error ? (
        <Block strong inset>
          <p role="alert" className="text-destructive">
            {props.error}
          </p>
        </Block>
      ) : null}

      <Section title="Account" description={props.displayName ?? "Your account"}>
        <LinkedLogins identities={props.identities} />
        <List strong inset dividers>
          <ListItem
            link
            href="/pro"
            linkComponent={nextLink}
            title="Pro"
            after={isPro ? "On" : "Get Pro"}
          />
          {props.admin ? (
            <ListItem link href="/admin" linkComponent={nextLink} title="Admin" />
          ) : null}
        </List>
      </Section>

      <Section
        title="Forgot password"
        footer={
          props.hasPassword
            ? "We’ll email your account a link to choose a new password."
            : "You signed up with a social login, so there’s no password yet. The link sets one — a second way in, and a way to recover your account."
        }
      >
        <PasswordReset hasPassword={props.hasPassword} />
      </Section>

      <Section
        title="Sync"
        footer={
          <>
            <p>Syncing sends your status and chapter progress to the linked accounts.</p>
            {!mal.linked ? (
              <p>Searching works without MyAnimeList — connect it to add titles and sync your list.</p>
            ) : null}
          </>
        }
      >
        <List strong inset dividers>
          <ListItem
            title="MyAnimeList"
            footer={mal.status}
            after={
              <div className="flex items-center gap-3">
                <ConnectLink
                  href="/api/mal/connect"
                  linked={mal.linked}
                  gated={!mal.linked && anilist.linked && !isPro}
                />
                {mal.linked ? <MalDisconnect /> : null}
              </div>
            }
          />
          <ListItem
            title="AniList"
            footer={
              <span className={cn(anilist.expired && "text-destructive")}>
                {anilist.status}
              </span>
            }
            after={
              <div className="flex items-center gap-3">
                <ConnectLink
                  href="/api/anilist/connect"
                  linked={anilist.linked}
                  gated={!anilist.linked && mal.linked && !isPro}
                />
                {anilist.linked ? <AniListDisconnect /> : null}
              </div>
            }
          />
          {props.lastCopied ? (
            <ListItem
              link
              href="/settings/copy-between-sites"
              linkComponent={nextLink}
              title="Copy between sites"
              after={props.lastCopied}
            />
          ) : null}
          {props.duplicateCount !== null ? (
            <ListItem
              link
              href="/settings/duplicates"
              linkComponent={nextLink}
              title="Possible duplicates"
              after={props.duplicateCount === 0 ? "None" : props.duplicateCount}
            />
          ) : null}
        </List>
      </Section>

      <Section
        title="Sources"
        footer="Your own sources are private to you, and grouped under “Other” anywhere sources are aggregated."
      >
        <CustomSources {...props.sources} />
      </Section>

      <Section
        title="Exclusion rules"
        footer="Remove every title with a status, source or genre — the ones in your library now, and any that match later."
      >
        <RemovalRules {...props.removalRules} />
      </Section>

      <Section
        title="Content"
        footer="MyAnimeList rates some titles as explicit or borderline. This decides whether they show up as you browse; an entry you already track stays on your list either way. Your age is a range, not a birthday — until you confirm you are 18 or over, adult titles stay hidden."
      >
        <Block strong inset>
          <AgeRangeForm current={props.ageRange} />
        </Block>
        <List strong inset>
          <MatureContent initialHidden={props.hideMature} locked={!props.isAdult} />
        </List>
      </Section>

      <Section
        title="Appearance"
        footer="Saved to your account and used on every device you sign in on. The theme button in the header sets the same thing."
      >
        <List strong inset>
					<ListItem title="Color" after={
						<Segmented strong rounded>
							<SegmentedButton aria-label="Blue">
								<Chip
									className="w-6 h-6"
									colors={{ fillBgIos: 'bg-blue-500', fillTextIos: 'text-white' }}
								/>
							</SegmentedButton>
							<SegmentedButton aria-label="Purple">
								<Chip
									className="w-6 h-6"
									colors={{ fillBgIos: 'bg-purple-500', fillTextIos: 'text-white' }}
								/>
							</SegmentedButton>
							<SegmentedButton aria-label="Pink">
								<Chip
									className="w-6 h-6"
									colors={{ fillBgIos: 'bg-pink-500', fillTextIos: 'text-white' }}
								/>
							</SegmentedButton>
							<SegmentedButton aria-label="Red">
								<Chip
									className="w-6 h-6"
									colors={{ fillBgIos: 'bg-red-500', fillTextIos: 'text-white' }}
								/>
							</SegmentedButton>
							<SegmentedButton aria-label="Orange">
								<Chip
									className="w-6 h-6"
									colors={{ fillBgIos: 'bg-orange-500', fillTextIos: 'text-white' }}
								/>
							</SegmentedButton>
							<SegmentedButton active={true} aria-label="Yellow">
								<Chip
									className="w-6 h-6"
									colors={{ fillBgIos: 'bg-yellow-500', fillTextIos: 'text-white' }}
								/>
							</SegmentedButton>
							<SegmentedButton aria-label="Green">
								<Chip
									className="w-6 h-6"
									colors={{ fillBgIos: 'bg-green-500', fillTextIos: 'text-white' }}
								/>
							</SegmentedButton>
						</Segmented>
					} />
          <ListItem title="Theme" after={<ThemePreference saved={props.theme} />} />
        </List>
      </Section>

      <Section title="About">
        <List strong inset dividers>
          <ListItem
            link
            href="/privacy-policy"
            linkComponent={nextLink}
            title="Privacy policy"
          />
          <ListItem
            link
            href="/terms-of-service"
            linkComponent={nextLink}
            title="Terms of service"
          />
        </List>
      </Section>
    </div>
  );
}
