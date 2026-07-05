import {
  Users2,
  UserPlus,
  IndianRupee,
  Clock,
  CalendarClock,
  AlertTriangle,
  GraduationCap,
  Trophy,
  Target,
  CalendarDays,
  XCircle,
  Headset,
} from "lucide-react";
import { TrendingUp, TrendingDown } from "lucide-react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/dashboard/StatCard";
import { useDashboard, useDashboardCharts } from "@/hooks/useData";
import { useAuth } from "@/store/auth";
import { api } from "@/lib/api";
import { currency, compactCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

export default function Dashboard() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const { data: k, isLoading } = useDashboard();
  const { data: charts } = useDashboardCharts();
  const { data: money } = useQuery<{ collected: number; totalExpenses: number; profit: number; pending: number }>({
    queryKey: ["expense-summary", "dashboard"],
    queryFn: async () => (await api.get("/expenses/summary")).data,
    enabled: isAdmin,
  });

  const sources = charts?.sourceDistribution ?? [];
  const maxSource = Math.max(1, ...sources.map((s) => s.value));
  const months = charts?.admissionsTrend ?? [];
  const recentMonths = months.slice(-6);

  return (
    <div>
      <PageHeader
        title={`Welcome back, ${user?.name?.split(" ")[0] ?? ""} 👋`}
        subtitle="Here's what's happening across your institute today."
      />

      {isLoading || !k ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <StatCard index={0} label="Leads Today" value={k.leadsToday} icon={UserPlus} tone="primary" hint={`${k.leadsWeek} this week`} />
            <StatCard index={1} label="Leads This Month" value={k.leadsMonth} icon={Users2} tone="blue" hint={`${k.totalLeads} total`} />
            <StatCard index={2} label="Admissions (Month)" value={k.admissionsMonth} icon={GraduationCap} tone="green" hint={`${k.admissionsToday} today`} />
            <StatCard index={3} label="Conversion Rate" value={`${k.conversionRate}%`} icon={Target} tone="violet" hint={`${k.totalAdmissions} admissions`} />
            <StatCard index={4} label="Total Revenue" value={compactCurrency(k.totalRevenue)} icon={IndianRupee} tone="green" hint={currency(k.totalRevenue)} />
            <StatCard index={5} label="Pending Revenue" value={compactCurrency(k.pendingRevenue)} icon={Clock} tone="amber" hint="To be collected" />
            <StatCard index={6} label="Follow-ups Today" value={k.followUpsToday} icon={CalendarClock} tone="blue" />
            <StatCard index={7} label="Overdue Follow-ups" value={k.overdueFollowUps} icon={AlertTriangle} tone="red" />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
            <StatCard index={8} label="New Leads" value={k.newLeads} icon={UserPlus} tone="primary" />
            <StatCard index={9} label="Lost Leads" value={k.lostLeads} icon={XCircle} tone="red" />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <HighlightCard icon={Trophy} title="Best Campaign" value={k.bestCampaign?.name ?? "—"} sub={k.bestCampaign ? `${k.bestCampaign.admissions} admissions` : "No data"} tone="bg-gradient-to-br from-amber-500 to-orange-600" />
            <HighlightCard icon={Headset} title="Best Counselor" value={k.bestCounselor?.name ?? "—"} sub={k.bestCounselor ? `${k.bestCounselor.admissions} admissions` : "No data"} tone="bg-gradient-to-br from-violet-500 to-fuchsia-600" />
            <HighlightCard icon={CalendarDays} title="Today" value={`${k.admissionsToday} admissions`} sub={`${k.leadsToday} new leads • ${k.followUpsToday} follow-ups`} tone="bg-gradient-to-br from-primary to-indigo-600" />
          </div>

          {isAdmin && money && (
            <Link to="/expenses" className="mt-4 block">
              <Card className="transition-shadow hover:shadow-elevated">
                <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className={`flex items-center gap-3 ${money.profit >= 0 ? "text-green-600" : "text-red-600"}`}>
                    {money.profit >= 0 ? <TrendingUp className="h-8 w-8" /> : <TrendingDown className="h-8 w-8" />}
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">This month's {money.profit >= 0 ? "profit" : "loss"}</p>
                      <p className="text-2xl font-bold">{currency(Math.abs(money.profit))}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-4 text-center">
                    <div><p className="text-sm font-bold text-green-600">{compactCurrency(money.collected)}</p><p className="text-[11px] text-muted-foreground">Collected</p></div>
                    <div><p className="text-sm font-bold text-red-600">{compactCurrency(money.totalExpenses)}</p><p className="text-[11px] text-muted-foreground">Expenses</p></div>
                    <div><p className="text-sm font-bold text-amber-600">{compactCurrency(money.pending)}</p><p className="text-[11px] text-muted-foreground">Pending</p></div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          )}

          {/* Lightweight breakdowns (no chart library) */}
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Leads by Source</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {sources.length === 0 && <p className="text-sm text-muted-foreground">No data yet.</p>}
                {sources.map((s) => (
                  <div key={s.name} className="flex items-center gap-3">
                    <span className="w-28 shrink-0 truncate text-sm">{s.name}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full" style={{ width: `${(s.value / maxSource) * 100}%`, background: s.color }} />
                    </div>
                    <span className="w-8 shrink-0 text-right text-sm font-medium">{s.value}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Last 6 Months</CardTitle></CardHeader>
              <CardContent>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted-foreground">
                      <th className="pb-1 font-medium">Month</th>
                      <th className="pb-1 text-right font-medium">Admissions</th>
                      <th className="pb-1 text-right font-medium">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentMonths.map((m) => (
                      <tr key={m.label} className="border-t border-border/60">
                        <td className="py-1.5">{m.label}</td>
                        <td className="py-1.5 text-right font-medium">{m.admissions}</td>
                        <td className="py-1.5 text-right">{currency(m.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function HighlightCard({ icon: Icon, title, value, sub, tone }: { icon: LucideIcon; title: string; value: string; sub: string; tone: string }) {
  return (
    <div className={cn("relative overflow-hidden rounded-xl p-5 text-white shadow-card", tone)}>
      <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/10" />
      <Icon className="h-6 w-6 opacity-90" />
      <p className="mt-3 text-xs font-medium uppercase tracking-wide text-white/80">{title}</p>
      <p className="mt-0.5 truncate text-lg font-bold">{value}</p>
      <p className="text-xs text-white/80">{sub}</p>
    </div>
  );
}
