import * as React from "react";
import { cn } from "@/lib/utils";

/** Lightweight initials avatar with a deterministic background color. */
export function Avatar({
  name,
  color,
  size = 36,
  className,
}: {
  name: string;
  color?: string;
  size?: number;
  className?: string;
}) {
  const initials = name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <span
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white", className)}
      style={{ width: size, height: size, background: color ?? "#6366f1", fontSize: size * 0.38 }}
      title={name}
    >
      {initials}
    </span>
  );
}
