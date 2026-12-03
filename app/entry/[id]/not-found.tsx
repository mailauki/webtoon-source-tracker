import Link from "next/link";
import { BookX } from "lucide-react";

import { AuthHeader, authButtonClass } from "@/components/auth/auth-parts";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function EntryNotFound() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="grid w-full max-w-[360px] gap-5">
        <AuthHeader icon={BookX} title="Title not found">
          This entry doesn&apos;t exist, or it isn&apos;t part of your library.
        </AuthHeader>
        <Button asChild className={cn(authButtonClass, "font-semibold")}>
          <Link href="/library">Back to library</Link>
        </Button>
      </div>
    </div>
  );
}
