import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Users2,
  GraduationCap,
  UserCheck,
  BookOpen,
  Wallet,
  CheckSquare,
  CalendarClock,
  BarChart3,
  Headset,
  Megaphone,
  FileText,
  Settings,
  GitBranch,
  ScrollText,
  TrendingUp,
  Trash2,
  CalendarDays,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/store/auth";
import { useDeletionRequestCount } from "@/hooks/useData";

// `staff: true` → visible to counselors/reception. Admin sees everything.
const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/leads", label: "Leads", icon: Users2, staff: true },
  { to: "/pipeline", label: "Pipeline", icon: GitBranch, staff: true },
  { to: "/admissions", label: "Admissions", icon: UserCheck, staff: true },
  { to: "/students", label: "Students", icon: GraduationCap, staff: true },
  { to: "/payments", label: "Payments", icon: Wallet, staff: true },
  { to: "/tasks", label: "Tasks", icon: CheckSquare, staff: true },
  { to: "/follow-ups", label: "Follow Ups", icon: CalendarClock, staff: true },
  { to: "/courses", label: "Courses", icon: BookOpen },
  { to: "/batches", label: "Batches", icon: CalendarDays },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/counselors", label: "Staff", icon: Headset },
  { to: "/campaigns", label: "Campaigns", icon: Megaphone },
  { to: "/reports", label: "Reports", icon: FileText },
  { to: "/deletion-requests", label: "Deletion Requests", icon: Trash2 },
  { to: "/activity-log", label: "Activity Log", icon: ScrollText },
  { to: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const visible = NAV.filter((n) => isAdmin || n.staff);
  const { data: delCount } = useDeletionRequestCount(isAdmin);
  const settings = (window as unknown as { __crmSettings?: { instituteName?: string } }).__crmSettings;

  return (
    <aside className="flex h-full w-64 flex-col border-r border-border bg-sidebar">
      <div className="flex h-16 items-center gap-2.5 px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-soft">
          <TrendingUp className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold leading-tight text-sidebar-foreground">
            {settings?.instituteName ?? "ChartWiz"}
          </p>
          <p className="text-[11px] text-muted-foreground">Lead → Admission OS</p>
        </div>
      </div>

      <nav className="no-scrollbar flex-1 space-y-0.5 overflow-y-auto px-3 py-2">
        {visible.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-primary/10 text-primary"
                  : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground"
              )
            }
          >
            {({ isActive }) => (
              <>
                <item.icon className={cn("h-[18px] w-[18px] shrink-0", isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground")} />
                <span className="flex-1">{item.label}</span>
                {item.to === "/deletion-requests" && !!delCount && delCount > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 text-[10px] font-bold text-destructive-foreground">
                    {delCount > 99 ? "99+" : delCount}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-border p-3">
        <div className="rounded-lg bg-gradient-to-br from-primary/10 to-primary/5 p-3">
          <p className="text-xs font-semibold text-foreground">Signed in as {user?.role.toLowerCase()}</p>
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{user?.email}</p>
        </div>
      </div>
    </aside>
  );
}
