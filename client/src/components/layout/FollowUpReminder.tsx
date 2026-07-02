import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, CalendarClock, BellRing, Wallet } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useNotifications } from "@/hooks/useData";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "chartwiz-reminder-date";
const todayKey = () => new Date().toISOString().slice(0, 10);
const isTodayOrPast = (at?: string) => !!at && at.slice(0, 10) <= todayKey();

/**
 * Daily reminder popup shown once per day when the user opens the app. Lists:
 *  - follow-ups to do today (and overdue), and
 *  - students whose fee is pending on/before today (the payment's due date is the
 *    "remind me" day) — so you get reminded to collect the fee on that day.
 */
export function FollowUpReminder() {
  const { data } = useNotifications();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const items = data?.items ?? [];
  const overdueFu = items.filter((i) => i.type === "FOLLOWUP_OVERDUE");
  const todayFu = items.filter((i) => i.type === "FOLLOWUP_TODAY");
  // Fee reminders: pending payments whose due date is today or already past.
  const fees = items.filter((i) => i.type === "PENDING_PAYMENT" && isTodayOrPast(i.at));

  const total = overdueFu.length + todayFu.length + fees.length;

  useEffect(() => {
    if (!data || total === 0) return;
    if (localStorage.getItem(STORAGE_KEY) === todayKey()) return; // only once per day
    localStorage.setItem(STORAGE_KEY, todayKey());
    setOpen(true);
  }, [data, total]);

  if (total === 0) return null;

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
          <DialogTitle>Today's reminders</DialogTitle>
          <DialogDescription>
            {todayFu.length + overdueFu.length > 0 && `${todayFu.length + overdueFu.length} follow-up${todayFu.length + overdueFu.length === 1 ? "" : "s"}`}
            {(todayFu.length + overdueFu.length > 0) && fees.length > 0 ? " · " : ""}
            {fees.length > 0 && `${fees.length} fee${fees.length === 1 ? "" : "s"} to collect`}
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[55vh] space-y-2 overflow-y-auto">
          {overdueFu.length > 0 && <SectionLabel className="text-destructive">Overdue follow-ups</SectionLabel>}
          {overdueFu.map((i) => <Row key={i.id} icon={AlertCircle} tone="red" title={i.body ?? "Lead"} sub={i.title} onClick={() => go(i.link)} />)}

          {todayFu.length > 0 && <SectionLabel className="text-amber-600">Follow-ups today</SectionLabel>}
          {todayFu.map((i) => <Row key={i.id} icon={CalendarClock} tone="amber" title={i.body ?? "Lead"} sub={i.title} onClick={() => go(i.link)} />)}

          {fees.length > 0 && <SectionLabel className="text-emerald-600">Fees to collect</SectionLabel>}
          {fees.map((i) => <Row key={i.id} icon={Wallet} tone="green" title={i.body ?? "Student"} sub="Fee pending" onClick={() => go(i.link)} />)}
        </div>

        <DialogFooter className="sm:justify-between">
          <Button variant="ghost" onClick={() => setOpen(false)}>Dismiss</Button>
          <div className="flex gap-2">
            {fees.length > 0 && (
              <Button variant="outline" onClick={() => { setOpen(false); navigate("/payments?filter=pending"); }}>
                <Wallet className="h-4 w-4" /> Pending Fees
              </Button>
            )}
            <Button onClick={() => { setOpen(false); navigate("/follow-ups"); }}>
              <CalendarClock className="h-4 w-4" /> Follow Ups
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SectionLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("px-1 pt-2 text-xs font-semibold uppercase tracking-wide", className)}>{children}</p>;
}

function Row({ icon: Icon, tone, title, sub, onClick }: { icon: typeof BellRing; tone: "red" | "amber" | "green"; title: string; sub: string; onClick: () => void }) {
  const tones = {
    red: "bg-red-100 text-red-600 dark:bg-red-950",
    amber: "bg-amber-100 text-amber-600 dark:bg-amber-950",
    green: "bg-emerald-100 text-emerald-600 dark:bg-emerald-950",
  };
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 rounded-lg border border-border p-3 text-left transition-colors hover:bg-accent">
      <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", tones[tone])}>
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{title}</p>
        <p className="text-xs text-muted-foreground">{sub}</p>
      </div>
    </button>
  );
}
