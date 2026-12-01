import { Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";

type BrandMarkProps = {
  className?: string;
};

export function BrandMark({ className }: BrandMarkProps) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-brand to-brand-2 text-white shadow-sm shadow-brand/30",
        className,
      )}
    >
      <Sparkles className="size-4" />
    </span>
  );
}
