import { ShellSkeleton } from "@/components/app-shell";
import NavToolbar from "@/components/nav-toolbar";
import {
  CardGridSkeleton,
  HeadingSkeleton,
} from "@/components/skeletons";

export default function MyCollectionLoading() {
  return (
    <ShellSkeleton>
      <NavToolbar back={{ href: "/discover", label: "Discover" }} />
      <div className="grid gap-6">
        <HeadingSkeleton title="w-56" line="w-64" />
        <CardGridSkeleton count={5} tracked={false} />
      </div>
    </ShellSkeleton>
  );
}
