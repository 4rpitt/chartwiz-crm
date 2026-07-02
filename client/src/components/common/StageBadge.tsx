import { STAGE_META, type LeadStage, PRIORITY_META, type Priority } from "@/types/enums";
import { cn } from "@/lib/utils";

export function StageBadge({ stage, className }: { stage: LeadStage; className?: string }) {
  const meta = STAGE_META[stage];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium", meta.color, className)}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: meta.dot }} />
      {meta.label}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  const meta = PRIORITY_META[priority];
  return <span className={cn("rounded-md px-2 py-0.5 text-xs font-medium", meta.color)}>{meta.label}</span>;
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    ACTIVE: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
    CONVERTED: "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300",
    LOST: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
    INACTIVE: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
    PAID: "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300",
    PENDING: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
    COMPLETED: "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300",
    MISSED: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
    DROPPED: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
  };
  return (
    <span className={cn("rounded-md px-2 py-0.5 text-xs font-medium", map[status] ?? "bg-slate-100 text-slate-600")}>
      {status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, " ")}
    </span>
  );
}
