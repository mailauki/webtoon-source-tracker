import { PosterPicker } from "@/components/poster-picker";
import type { AniListMediaExtras } from "@/lib/anilist/types";
import { posterOptions } from "@/lib/data/entry-cover";
import type { MalLiveDetails } from "@/lib/mal/endpoints";

/**
 * The poster picker, offering every poster MyAnimeList and AniList have —
 * AniList's banner included.
 */
export async function PosterPickerWithLive({
  extras,
  malLive,
  ...props
}: {
  entryId: number;
  title: string;
  catalog: string | null;
  current: string | null;
  isPro: boolean;
  extras: Promise<AniListMediaExtras | null>;
  malLive: Promise<MalLiveDetails | null>;
}) {
  const [media, mal] = await Promise.all([extras, malLive]);

  return (
    <PosterPicker
      {...props}
      options={posterOptions({
        catalog: props.catalog,
        current: props.current,
        myanimelist: mal?.pictures,
        anilist: [media?.coverImage?.extraLarge ?? media?.coverImage?.large],
        anilistBanner: media?.bannerImage,
      })}
    />
  );
}
