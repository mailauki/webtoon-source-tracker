import { Suspense } from "react";
import { notFound } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import NavToolbar from "@/components/nav-toolbar";
import { EntryAniListLink } from "./components/entry-anilist-link";
import { EntryAuthorWorks } from "./components/entry-author-works";
import { EditDoneButton, EditModeProvider, EditOnly } from "./components/edit-mode";
import { EntryCollections } from "./components/entry-collections";
import { EntryHeader } from "./components/entry-header";
import { EntryMalLink } from "./components/entry-mal-link";
import { EntryMoreInfo } from "./components/entry-more-info";
import { EntryRemove } from "./components/entry-remove";
import { EntryReportIssue } from "./components/entry-report-issue";
import { EntrySyncStatus } from "./components/entry-sync-status";
import { EntrySourceEditor } from "./components/entry-source-editor";
import { EntryTags } from "./components/entry-tags";
import { PosterPicker } from "./components/poster-picker";
import { ProgressEditor } from "./components/progress-editor";
import { RefreshDetailsButton } from "./components/refresh-details-button";
import {
  getAniListConnection,
  getMalConnection,
  isAdmin,
  verifySession,
} from "@/lib/auth/dal";
import { catalogLinks, higherChapterCount } from "@/lib/data/anilist-links";
import { chapterTotal } from "@/lib/data/chapter-totals";
import { getCollectionTargets } from "@/lib/data/collections";
import { displayTitle, secondaryTitle } from "@/lib/data/display-title";
import { linkedSites } from "@/lib/data/sync-targets";
import { getEntry } from "@/lib/data/entries";
import { posterOptions } from "@/lib/data/entry-cover";
import { readLiveDetails } from "@/lib/data/live-details";
import { getIsPro } from "@/lib/data/pro";
import { getSources, getTopSources } from "@/lib/data/sources";
import { getMyTagSuggestions } from "@/lib/data/suggestions";
import type { Tag } from "@/lib/data/tag-items";
import { getActiveTags, getTagsForTitle } from "@/lib/data/tags";
import { formatLastSynced } from "@/lib/sync/staleness";
import { AniListLinks } from "./components/anilist-links";
import { AuthorWorks } from "./components/author-works";
import { AuthorsLine } from "./components/authors";
import { ChapterCheck } from "./components/chapter-check";
import {
  EntryTagsWithLiveGenres,
  apiTagIds,
} from "./components/entry-tags-with-live-genres";
import { PosterPickerWithLive } from "./components/poster-picker-with-live";

export async function generateMetadata({ params }: PageProps<"/entry/[id]">) {
  const { id } = await params;
  const entry = await getEntry(Number(id));
  return {
    title: entry ? displayTitle(entry.media_titles) : "Not found",
  };
}

export default async function EntryPage({ params }: PageProps<"/entry/[id]">) {
  await verifySession();

  const { id } = await params;
  const entryId = Number(id);
  if (!Number.isInteger(entryId) || entryId <= 0) notFound();

  // isAdmin() is called here and only here: the spec deliberately avoids an
  // admin check on every page render (AppShell included), so this is the one
  // place — the reader's own entry page — that asks.
  const [
    entry,
    catalog,
    collections,
    admin,
    isPro,
    topSources,
    malConnection,
    anilistConnection,
  ] = await Promise.all([
    getEntry(entryId),
    getSources(),
    // withItemIds: this page can take a title back out of a collection, and
    // removing needs the collection_items id.
    getCollectionTargets({ withItemIds: true }),
    isAdmin(),
    getIsPro(),
    getTopSources(),
    getMalConnection(),
    getAniListConnection(),
  ]);

  // RLS makes "does not exist" and "belongs to someone else" indistinguishable
  // here, which is what we want: both 404 rather than confirming existence.
  if (!entry) notFound();

  // The header owns every derived display value now — both names, the
  // progress percentage, the badges. This page keeps only what the sections
  // below it need.
  const title = entry.media_titles;

  // From the copy stored on the title (see lib/data/live-details.ts): no
  // waiting on AniList, MyAnimeList or Jikan unless the title has never been
  // read. A copy a day old is refreshed after this response is sent.
  const live = readLiveDetails(title);
  const anilist = live.then((details) => details.anilist);
  const malLive = live.then((details) => details.mal);
  // Null for an AniList-only title, which has nothing on MAL to read.
  const malChapters =
    title.mal_media_id === null
      ? Promise.resolve(null)
      : malLive.then((mal) => mal?.numChapters ?? title.num_chapters);

  // Everyone gets the tag picker: an admin's tags the title, a reader's
  // suggests a tag. Only a reader has pending suggestions to show.
  const [tags, allTags, suggestedTags] = await Promise.all([
    getTagsForTitle(title.id),
    getActiveTags(),
    admin ? Promise.resolve([]) : getMyTagSuggestions(title.id),
  ]);

  return (
    <AppShell>
      {/* Edit mode spans the navbar's Edit/Done and every section under it. */}
      <EditModeProvider>
        <NavToolbar
          back={{ href: "/library", label: "Library" }}
          right={<EditDoneButton />}
        />
        {/* Laid out like Settings: the Konsta sections bring their own iOS
            spacing and insets, and the parts that aren't lists sit in the same
            gutter as them. */}
        <div className="relative mx-auto w-full max-w-3xl">
          <div className="grid gap-4 px-4 mt-4">
            <EntryHeader
              entry={entry}
              formatTag={formatTagFor(title, tags)}
              // The stored covers first, then every poster both sites have once
              // they answer — so the picker opens at once and grows.
              coverAction={
                <EditOnly>
                  <Suspense
                    fallback={
                      <PosterPicker
                        entryId={entry.id}
                        title={displayTitle(title)}
                        catalog={title.main_picture_url}
                        current={entry.cover_url}
                        isPro={isPro}
                        options={posterOptions({
                          catalog: title.main_picture_url,
                          current: entry.cover_url,
                        })}
                      />
                    }
                  >
                    <PosterPickerWithLive
                      entryId={entry.id}
                      title={displayTitle(title)}
                      catalog={title.main_picture_url}
                      current={entry.cover_url}
                      isPro={isPro}
                      extras={anilist}
                      malLive={malLive}
                    />
                  </Suspense>
                </EditOnly>
              }
            >
              {/* The saved tags first, then merged with both sites' live genres
                  once they answer — so a genre either site has added since the
                  last sync shows without waiting for one. */}
              <Suspense
                fallback={
                  <EntryTags
                    titleId={title.id}
                    tags={tags}
                    lockedTagIds={apiTagIds(tags)}
                    allTags={allTags}
                    suggestedTags={suggestedTags}
                    isAdmin={admin}
                  />
                }
              >
                <EntryTagsWithLiveGenres
                  titleId={title.id}
                  saved={tags}
                  allTags={allTags}
                  suggestedTags={suggestedTags}
                  isAdmin={admin}
                  extras={anilist}
                  malLive={malLive}
                />
              </Suspense>
            </EntryHeader>

            {/* Only for a MAL-backed title: an AniList-only row's num_chapters
                already came from AniList, so there is nothing to compare. */}
            {title.mal_media_id !== null ? (
              <Suspense fallback={null}>
                <ChapterCheck extras={anilist} malChapters={malChapters} />
              </Suspense>
            ) : null}
          </div>

          {/* Both editors render from the database at once and stay mounted:
              the live answers reach them as promises, so the count to count up
              to and AniList's links arrive in place, without remounting an
              editor someone is typing into. */}
          <ProgressEditor
            entry={entry}
            // So Sync names only the sites it can actually reach.
            linked={linkedSites(malConnection, anilistConnection)}
            liveTotal={Promise.all([anilist, malChapters]).then(([media, mal]) =>
              higherChapterCount(title.num_chapters, mal, media?.chapters),
            )}
          />

          <EntrySourceEditor
            entryId={entry.id}
            sources={entry.entry_sources}
            catalog={catalog}
            total={chapterTotal(title)}
            topSources={topSources}
            isPro={isPro}
            liveAnilistLinks={anilist.then((media) =>
              catalogLinks(media?.externalLinks, catalog),
            )}
          />

          <Suspense fallback={null}>
            <AniListLinks
              extras={anilist}
              entryId={entry.id}
              attached={entry.entry_sources}
            />
          </Suspense>

          {/* Below the sources: where you read a title is the point of the app,
              and which lists you filed it under is the lighter question. */}
          <EntryCollections titleId={title.id} collections={collections} />

          {/* After the reader's own filing: this looks outward, at titles they
              may not track. Pro, and the works are only asked of AniList for
              Pro — without it the teaser needs nothing from anywhere. */}
          {isPro ? (
            <Suspense fallback={null}>
              <AuthorWorks live={live} malMediaId={title.mal_media_id} />
            </Suspense>
          ) : (
            <EntryAuthorWorks isPro={false} />
          )}

          <EntryMoreInfo
            releaseStatus={releaseLabel(title.mal_status)}
            romanized={secondaryTitle(title)}
            altTitles={title.alt_titles}
            // Both sites' credits, merged, once both have answered. Nothing
            // until then: a half-list would name one author and then grow a
            // second, which reads as the first being wrong.
            authors={
              <Suspense fallback={null}>
                <AuthorsLine extras={anilist} malLive={malLive} />
              </Suspense>
            }
          />

          {/* The way out to each catalog, and whether progress still travels
              there. Built from ids rather than a stored URL, so a title only
              AniList has gets no MyAnimeList link pointing at /manga/null. */}
          <EntrySyncStatus
            action={
              <RefreshDetailsButton
                entryId={entry.id}
                label={formatLastSynced(title.live_details_at)
                  .replace("Synced", "Updated")
                  .replace("synced", "updated")}
              />
            }
            malMediaId={title.mal_media_id}
            anilistMediaId={title.anilist_media_id}
            syncToMal={entry.sync_to_mal}
            syncToAniList={entry.sync_to_anilist}
            archived={entry.archived_at !== null}
          >
            {/* Only for a title only AniList has: how to link it to MyAnimeList.
                Streams in, since finding the MyAnimeList twin is a live search. */}
            {title.mal_media_id === null && title.anilist_media_id !== null ? (
              <Suspense fallback={null}>
                <EntryMalLink
                  entryId={entry.id}
                  title={{ ...title, anilist_media_id: title.anilist_media_id }}
                />
              </Suspense>
            ) : null}
            {/* And the other way round, for a title only MyAnimeList has. */}
            {title.anilist_media_id === null && title.mal_media_id !== null ? (
              <Suspense fallback={null}>
                <EntryAniListLink
                  title={{ ...title, mal_media_id: title.mal_media_id }}
                />
              </Suspense>
            ) : null}
          </EntrySyncStatus>

          <EntryReportIssue
            name={displayTitle(title)}
            malMediaId={title.mal_media_id}
            anilistMediaId={title.anilist_media_id}
          />

          {/* Last on the page: this is the one action here
              that can reach past the app and change a list on another site. */}
          <EntryRemove
            entryId={entry.id}
            title={displayTitle(title)}
            onMal={title.mal_media_id !== null}
            onAniList={title.anilist_media_id !== null}
            syncToMal={entry.sync_to_mal}
            syncToAniList={entry.sync_to_anilist}
            archived={entry.archived_at !== null}
          />
        </div>
      </EditModeProvider>
    </AppShell>
  );
}

/**
 * The format tag to show as the header's format badge: the one matching the
 * title's kind (whose slug is the kind with `_` as `-`), else any format tag
 * the title carries. Null leaves the header showing the kind as plain text.
 */
function formatTagFor(
  title: { mal_media_kind: string | null },
  tags: Tag[],
): Tag | null {
  const formats = tags.filter((tag) => tag.kind === "format");
  const slug = title.mal_media_kind?.replaceAll("_", "-");
  return formats.find((tag) => tag.slug === slug) ?? formats[0] ?? null;
}

const RELEASE_LABELS: Record<string, string> = {
  currently_publishing: "Ongoing",
  finished: "Finished",
  on_hiatus: "On hiatus",
  discontinued: "Discontinued",
  not_yet_published: "Not yet published",
};

/** MyAnimeList's publishing state, worded for a reader. */
function releaseLabel(status: string | null): string | null {
  if (!status) return null;
  return RELEASE_LABELS[status] ?? status.replaceAll("_", " ");
}
