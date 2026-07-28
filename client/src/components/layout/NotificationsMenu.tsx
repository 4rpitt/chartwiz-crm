import { useNavigate } from "react-router-dom";
import { Bell, AlertCircle, CalendarClock, UserPlus, Wallet, GraduationCap, ShieldAlert } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { useNotifications } from "@/hooks/useData";
import { fromNow } from "@/lib/format";
import { EmptyState } from "@/components/common/EmptyState";

const ICONS: Record<string, typeof Bell> = {
  FOLLOWUP_OVERDUE: AlertCircle,
  FOLLOWUP_TODAY: CalendarClock,
  NEW_LEAD: UserPlus,
  PENDING_PAYMENT: Wallet,
  UPCOMING_ADMISSION: GraduationCap,
  SECURITY_WEAK_PASSWORD: ShieldAlert,
};

const COLORS: Record<string, string> = {
  FOLLOWUP_OVERDUE: "text-red-600 bg-red-100 dark:bg-red-950",
  FOLLOWUP_TODAY: "text-amber-600 bg-amber-100 dark:bg-amber-950",
  NEW_LEAD: "text-blue-600 bg-blue-100 dark:bg-blue-950",
  PENDING_PAYMENT: "text-fuchsia-600 bg-fuchsia-100 dark:bg-fuchsia-950",
  UPCOMING_ADMISSION: "text-green-600 bg-green-100 dark:bg-green-950",
  SECURITY_WEAK_PASSWORD: "text-red-600 bg-red-100 dark:bg-red-950",
};

export function NotificationsMenu() {
  const { data } = useNotifications();
  const navigate = useNavigate();
  const count = data?.count ?? 0;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-[18px] w-[18px]" />
          {count > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
              {count > 99 ? "99+" : count}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-96 p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <p className="text-sm font-semibold">Notifications</p>
          <span className="text-xs text-muted-foreground">{count} pending</span>
        </div>
        <div className="max-h-[26rem] overflow-y-auto">
          {!data?.items.length && <EmptyState icon={Bell} title="All caught up" description="No pending notifications." />}
          {data?.items.map((n) => {
            const Icon = ICONS[n.type] ?? Bell;
            return (
              <button
                key={n.id}
                onClick={() => n.link && navigate(n.link)}
                className="flex w-full items-start gap-3 border-b border-border/60 px-4 py-3 text-left transition-colors last:border-0 hover:bg-accent"
              >
                <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${COLORS[n.type] ?? "bg-muted text-muted-foreground"}`}>
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{n.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{n.body}</span>
                </span>
                <span className="shrink-0 text-[11px] text-muted-foreground">{fromNow(n.at)}</span>
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
