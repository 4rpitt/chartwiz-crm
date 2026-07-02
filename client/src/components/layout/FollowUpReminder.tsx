import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, CalendarClock, BellRing } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useNotifications } from "@/hooks/useData";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "chartwiz-followup-reminder-date";
const todayKey = () => new Date().toISOString().slice(0, 10);

/**
 * Shows a reminder popup once per day, when the user opens the app, listing the
 * follow-ups they need to do today (plus any overdue). Data comes from the live
 * notifications feed (counselors see only their own).
 */
export function FollowUpReminder() {
  const { data } = useNotifications();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const items = (data?.items ?? []).filter((i) => i.type === "FOLLOWUP_TODAY" || i.type === "FOLLOWUP_OVERDUE");
  const today = items.filter((i) => i.type === "FOLLOWUP_TODAY");
  const overdue = items.filter((i) => i.type === "FOLLOWUP_OVERDUE");

  useEffect(() => {
    if (!data) return;
    if (items.length === 0) return;
    // Only auto-open once per calendar day.
    if (localStorage.getItem(STORAGE_KEY) === todayKey()) return;
    localStorage.setItem(STORAGE_KEY, todayKey());
    setOpen(true);
  }, [data, items.length]);

  if (items.length === 0) return null;

  const go = (link?: string) => {
    if (link) {
      setOpen(false);
      navigate(link);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="mb-1 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <BellRing className="h-5 w-5" />
          </div>
          <DialogTitle>Follow-up reminders</DialogTitle>
          <DialogDescription>
            You have {today.length} follow-up{today.length === 1 ? "" : "s"} to do today
            {overdue.length > 0 ? ` and ${overdue.length} overdue` : ""}.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[50vh] space-y-2 overflow-y-auto">
          {overdue.length > 0 && (
            <p className="px-1 pt-1 text-xs font-semibold uppercase tracking-wide text-destructive">Overdue</p>
          )}
          {overdue.map((i) => <Row key={i.id} item={i} tone="overdue" onClick={() => go(i.link)} />)}

          {today.length > 0 && (
            <p className="px-1 pt-2 text-xs font-semibold uppercase tracking-wide text-amber-600">Today</p>
          )}
          {today.map((i) => <Row key={i.id} item={i} tone="today" onClick={() => go(i.link)} />)}
        </div>

        <DialogFooter className="sm:justify-between">
          <Button variant="ghost" onClick={() => setOpen(false)}>Dismiss</Button>
          <Button onClick={() => { setOpen(false); navigate("/follow-ups"); }}>
            <CalendarClock className="h-4 w-4" /> Open Follow Ups
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Row({ item, tone, onClick }: { item: { title: string; body?: string }; tone: "overdue" | "today"; onClick: () => void }) {
  const Icon = tone === "overdue" ? AlertCircle : CalendarClock;
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-lg border border-border p-3 text-left transition-colors hover:bg-accent"
    >
      <span
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
          tone === "overdue" ? "bg-red-100 text-red-600 dark:bg-red-950" : "bg-amber-100 text-amber-600 dark:bg-amber-950"
        )}
      >
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{item.body ?? "Lead"}</p>
        <p className="text-xs text-muted-foreground">{item.title}</p>
      </div>
    </button>
  );
}
