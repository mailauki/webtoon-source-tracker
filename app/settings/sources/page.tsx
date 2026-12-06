import { AppShell } from "@/components/app-shell";
import NavToolbar from "@/components/nav-toolbar";
import { Group, Row, Section } from "@/components/grouped-list";
import { verifySession } from "@/lib/auth/dal";
import { getLibrary } from "@/lib/data/entries";
import { countTitlesBySource, getSources } from "@/lib/data/sources";

export const metadata = { title: "Main sources" };

/**
 * The shared source catalog with how many library titles use each — pushed
 * from Settings' Sources section, the way Pro is. Under /settings so the
 * Settings tab stays selected.
 */
export default async function MainSourcesPage() {
  await verifySession();
  const [catalog, library] = await Promise.all([getSources(), getLibrary()]);

  const counts = countTitlesBySource(library);
  // Most-used first; ties keep the catalog's order (sort is stable).
  const others = catalog
    .filter((s) => s.owner_id === null)
    .sort((a, b) => (counts[b.id] ?? 0) - (counts[a.id] ?? 0));

  return (
    <AppShell>
      <NavToolbar pageTitle="Main sources" back={{ href: "/settings", label: "Settings" }} />
      <div className="mx-auto grid w-full max-w-3xl gap-6">
        <p className="px-1 text-[15px] leading-5 text-muted-foreground">
          The sites in the shared catalog, most used first.
        </p>

        <Section
          title="Catalog"
          footer="Your own sources are private to you, and grouped under “Other” anywhere sources are aggregated. Add or rename them in Settings."
        >
          <Group>
            {others.map((source) => {
              const count = counts[source.id] ?? 0;
              return (
                <Row
                  key={source.id}
                  title={source.name}
                  trailing={`${count} ${count === 1 ? "title" : "titles"}`}
                />
              );
            })}
          </Group>
        </Section>
      </div>
    </AppShell>
  );
}
