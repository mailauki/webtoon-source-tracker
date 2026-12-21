import { ShellSkeleton } from "@/components/app-shell";
import NavToolbar from "@/components/nav-toolbar";
import {
  CardGridSkeleton,
  HeadingSkeleton,
} from "@/components/skeletons";

export default function TagLoading() {
  return (
    <ShellSkeleton>
      <NavToolbar back={{ href: "/discover", label: "Discover" }} />
      <div className="grid gap-6">
        <HeadingSkeleton title="w-48" />
        <CardGridSkeleton tracked={false} />
      </div>
    </ShellSkeleton>
  );
}
