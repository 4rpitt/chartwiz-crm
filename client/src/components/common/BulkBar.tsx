import { Trash2, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Floating selection toolbar shown when one or more items are selected. */
export function BulkBar({
  count,
  noun = "items",
  busy,
  onDelete,
  onClear,
  actionLabel = "Delete Selected",
  mark = false,
}: {
  count: number;
  noun?: string;
  busy?: boolean;
  onDelete: () => void;
  onClear: () => void;
  actionLabel?: string;
  mark?: boolean; // true → "mark to delete" style (not a hard delete)
}) {
  if (count === 0) return null;
  return (
    <div className="sticky top-2 z-20 mb-3 flex items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/10 px-4 py-2.5 shadow-soft backdrop-blur">
      <div className="flex items-center gap-2 text-sm font-medium">
        <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1.5 text-xs text-primary-foreground">{count}</span>
        {count === 1 ? `1 ${noun.replace(/s$/, "")} selected` : `${count} ${noun} selected`}
      </div>
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={onClear} disabled={busy}>
          <X className="h-4 w-4" /> Clear
        </Button>
        <Button variant={mark ? "outline" : "destructive"} size="sm" onClick={onDelete} disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} {actionLabel}
        </Button>
      </div>
    </div>
  );
}
