import {
  Plus,
  Pencil,
  GitBranch,
  UserCog,
  Phone,
  MessageCircle,
  CalendarPlus,
  CalendarCheck,
  StickyNote,
  CheckSquare,
  GraduationCap,
  Wallet,
  Activity as ActivityIcon,
  Upload,
} from "lucide-react";
import { useLeadTimeline } from "@/hooks/useLeads";
import { Avatar } from "@/components/ui/avatar";
import { Spinner, EmptyState } from "@/components/common/EmptyState";
import { fmtDateTime, fromNow } from "@/lib/format";
import type { LucideIcon } from "lucide-react";

const ICONS: Record<string, { icon: LucideIcon; color: string }> = {
  LEAD_CREATED: { icon: Plus, color: "bg-primary/10 text-primary" },
  LEAD_EDITED: { icon: Pencil, color: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
  STAGE_CHANGED: { icon: GitBranch, color: "bg-violet-100 text-violet-600 dark:bg-violet-950 dark:text-violet-400" },
  STATUS_CHANGED: { icon: ActivityIcon, color: "bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400" },
  COUNSELOR_CHANGED: { icon: UserCog, color: "bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400" },
  PHONE_CALL: { icon: Phone, color: "bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400" },
  WHATSAPP_OPENED: { icon: MessageCircle, color: "bg-green-100 text-green-600 dark:bg-green-950 dark:text-green-400" },
  FOLLOWUP_ADDED: { icon: CalendarPlus, color: "bg-orange-100 text-orange-600 dark:bg-orange-950 dark:text-orange-400" },
  FOLLOWUP_COMPLETED: { icon: CalendarCheck, color: "bg-green-100 text-green-600 dark:bg-green-950 dark:text-green-400" },
  NOTE_ADDED: { icon: StickyNote, color: "bg-yellow-100 text-yellow-700 dark:bg-yellow-950 dark:text-yellow-400" },
  TASK_ADDED: { icon: CheckSquare, color: "bg-fuchsia-100 text-fuchsia-600 dark:bg-fuchsia-950 dark:text-fuchsia-400" },
  ADMISSION_CREATED: { icon: GraduationCap, color: "bg-green-100 text-green-600 dark:bg-green-950 dark:text-green-400" },
  PAYMENT_ADDED: { icon: Wallet, color: "bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400" },
  IMPORTED: { icon: Upload, color: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
};

export function Timeline({ leadId }: { leadId: string }) {
  const { data, isLoading } = useLeadTimeline(leadId);

  if (isLoading)
    return (
      <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
        <Spinner className="h-4 w-4" /> Loading timeline…
      </div>
    );
  if (!data?.length) return <EmptyState icon={ActivityIcon} title="No activity yet" description="Actions on this lead will appear here." />;

  return (
    <div className="relative space-y-1">
      <div className="absolute bottom-2 left-[18px] top-2 w-px bg-border" />
      {data.map((a) => {
        const meta = ICONS[a.type] ?? { icon: ActivityIcon, color: "bg-muted text-muted-foreground" };
        const Icon = meta.icon;
        return (
          <div key={a.id} className="relative flex gap-3 py-2">
            <span className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-4 ring-card ${meta.color}`}>
              <Icon className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1 pt-1">
              <p className="text-sm font-medium">{a.title}</p>
              <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                {a.user && (
                  <span className="flex items-center gap-1">
                    <Avatar name={a.user.name} color={a.user.avatarColor} size={16} /> {a.user.name}
                  </span>
                )}
                <span className="font-medium text-foreground/80">{fmtDateTime(a.createdAt)}</span>
                <span className="text-muted-foreground/70">· {fromNow(a.createdAt)}</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
