import Link from "next/link";
import { FileQuestion } from "lucide-react";

import { AuthHeader, authButtonClass } from "@/components/auth/auth-parts";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 pb-12">
      <div className="grid w-full max-w-[360px] gap-5">
        <AuthHeader icon={FileQuestion} title="Page not found">
          That page doesn&apos;t exist.
        </AuthHeader>
        <Button asChild className={cn(authButtonClass, "font-semibold")}>
          <Link href="/library">Go to library</Link>
        </Button>
      </div>
    </div>
  );
}
