import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const tones: Record<string, string> = {
  blank: "bg-paper text-muted",
  assigned: "bg-ok-bg text-ok",
  sold: "bg-danger-bg text-danger",
  placed: "bg-warn-bg text-warn",
  completed: "bg-ok-bg text-ok",
  cancelled: "bg-danger-bg text-danger",
  warn: "bg-warn-bg text-warn",
  ink: "bg-accent text-accent-fg",
};

export function Badge({
  tone,
  className,
  children,
}: {
  tone?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-full px-2 text-[0.65rem] font-medium uppercase tracking-[0.08em]",
        tones[tone ?? "blank"] ?? tones.blank,
        className,
      )}
    >
      {children}
    </span>
  );
}
