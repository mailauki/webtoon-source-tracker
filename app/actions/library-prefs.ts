"use server";

import { z } from "zod";

import { verifySession } from "@/lib/auth/dal";
import { CARD_PARTS } from "@/lib/data/card-parts";
import { ALL } from "@/lib/data/library-prefs";
import { createClient } from "@/lib/supabase/server";

/**
 * Remembers the library filter chips between visits.
 *
 * Fire-and-forget by design: the filter chips already navigate, and that
 * navigation is what updates the view. This write only affects the *next*
 * visit, so a failure is silent — losing a remembered filter is not worth
 * interrupting a filter click with an error, and the URL still reflects the
 * choice the user just made.
 *
 * Values are stored as given rather than validated against the live status or
 * source list. A source can be deleted and MAL can rename a status; a stale
 * preference should resolve to an empty grid, not a failed write. The schema
 * only bounds the length, so this cannot be used to stash arbitrary data.
 */

const prefSchema = z.string().trim().max(64).nullable();

const prefsSchema = z.object({
  status: prefSchema.optional(),
  source: prefSchema.optional(),
  // Stored as a `key:direction` pair. Not validated against the known keys —
  // resolveSort() falls back to the default for anything it does not
  // recognise, which is the behaviour we want for a stale preference too.
  sort: prefSchema.optional(),
  // Plain booleans, not the text-with-sentinel the chips use: a toggle has
  // only two meaningful states, so there is no "never chose" to preserve.
  hideHiatus: z.boolean().optional(),
  ownedOnly: z.boolean().optional(),
  // The Series filter. Text with the `all` sentinel, like status and source:
  // it is a one-of-three choice, and resolvePublication reads anything it
  // does not know as All.
  publication: prefSchema.optional(),
  // The search page's two switches. Boolean for NSFW, which is off unless
  // asked for; text for the novels/webtoons side, which — like `sort` — is
  // stored as written and resolved leniently on read, so a value this version
  // does not know falls back to the default instead of failing the write.
  includeNsfw: z.boolean().optional(),
  mediaKind: prefSchema.optional(),
  // The settings switch, and the only preference here that is not about one
  // page: it narrows the library, the collections and the category pages
  // alike. Deliberately NOT the same field as `includeNsfw` above — that one
  // widens what the search page asks MyAnimeList for, this one narrows what
  // the app shows from its own catalog, and a user may sensibly want both.
  hideNsfw: z.boolean().optional(),
  // Grid or list. Stored as written and resolved leniently on read, like
  // `sort` — a value this version does not know falls back to the default
  // instead of failing the write.
  layout: prefSchema.optional(),
  official: prefSchema.optional(),
  hidePaid: z.boolean().optional(),
  // The whole list of hidden card labels and buttons, not a change to it.
  hiddenCardParts: z.array(z.enum(CARD_PARTS)).max(CARD_PARTS.length).optional(),
});

export type LibraryPrefsPatch = z.input<typeof prefsSchema>;

export async function saveLibraryPrefs(patch: LibraryPrefsPatch) {
  const { userId } = await verifySession();

  const parsed = prefsSchema.safeParse(patch);
  if (!parsed.success) return;

  // Only the keys actually passed get written, so saving a status does not
  // clear the saved source. An empty string is normalised to the explicit
  // `all` sentinel: both mean "show everything", but null already means
  // "never chose", and those must not collapse into each other.
  const row: {
    user_id: string;
    status?: string;
    source?: string;
    sort?: string | null;
    hide_hiatus?: boolean;
    owned_only?: boolean;
    publication?: string;
    search_include_nsfw?: boolean;
    search_media_kind?: string | null;
    hide_nsfw?: boolean;
    layout?: string | null;
    official?: string;
    hide_paid?: boolean;
    hidden_card_parts?: string[];
  } = {
    user_id: userId,
  };
  if (parsed.data.status !== undefined) {
    row.status = parsed.data.status || ALL;
  }
  if (parsed.data.source !== undefined) {
    row.source = parsed.data.source || ALL;
  }
  // Sort takes no `all` sentinel: there is no unsorted grid, so an empty value
  // is not "show everything" but "no preference", which is exactly null.
  if (parsed.data.sort !== undefined) {
    row.sort = parsed.data.sort || null;
  }
  // Written straight through — false is a real choice ("show them again"), not
  // an empty value to normalise away.
  if (parsed.data.hideHiatus !== undefined) {
    row.hide_hiatus = parsed.data.hideHiatus;
  }
  // Same, read the other way: false is "show the whole shelf again", which is
  // as deliberate a choice as narrowing to what the user owns.
  if (parsed.data.ownedOnly !== undefined) {
    row.owned_only = parsed.data.ownedOnly;
  }
  // "" is the All choice, normalised to the sentinel like the chips above.
  if (parsed.data.publication !== undefined) {
    row.publication = parsed.data.publication || ALL;
  }
  // Also written straight through: false is "hide them again", which is as
  // deliberate a choice as asking for them.
  if (parsed.data.includeNsfw !== undefined) {
    row.search_include_nsfw = parsed.data.includeNsfw;
  }
  // No `all` sentinel, for the same reason sort has none: the switch always
  // has a side selected, so an empty value is "no preference" — which is null.
  if (parsed.data.mediaKind !== undefined) {
    row.search_media_kind = parsed.data.mediaKind || null;
  }
  // Straight through again: false is "show them again", the state the column
  // ships in and the one nothing disappears under.
  if (parsed.data.hideNsfw !== undefined) {
    row.hide_nsfw = parsed.data.hideNsfw;
  }

  // No `all` sentinel, for the same reason sort has none: the shelf is always
  // drawn some way, so an empty value is "no preference" — which is null.
  if (parsed.data.layout !== undefined) {
    row.layout = parsed.data.layout || null;
  }

  // The same sentinel as the chips, which is what the iOS app reads back.
  if (parsed.data.official !== undefined) {
    row.official = parsed.data.official || ALL;
  }
  if (parsed.data.hidePaid !== undefined) {
    row.hide_paid = parsed.data.hidePaid;
  }
  // An empty list is written too: it is "show everything again".
  if (parsed.data.hiddenCardParts !== undefined) {
    row.hidden_card_parts = parsed.data.hiddenCardParts;
  }

  if (Object.keys(row).length === 1) return;

  // No revalidatePath: the chip's own navigation re-renders the page, and
  // revalidating here would make every filter click refetch the library twice.
  // The settings switch needs no exception — every page it narrows is
  // server-rendered per request (`ƒ` in the build output), so the next visit
  // to the library or to /discover already reads the new value.
  const supabase = await createClient();
  await supabase.from("library_prefs").upsert(row, { onConflict: "user_id" });
}
