import {
  Users2,
  UserPlus,
  TrendingUp,
  IndianRupee,
  Clock,
  CalendarClock,
  AlertTriangle,
  PhoneMissed,
  GraduationCap,
  Trophy,
  Target,
  Timer,
  CalendarDays,
  XCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/dashboard/StatCard";
import { AreaTrend, LineSeries, Donut, MultiBar } from "@/components/charts/Charts";
import { useDashboard, useDashboardCharts } from "@/hooks/useData";
import { useAuth } from "@/store/auth";
import { currency, compactCurrency } from "@/lib/format";

export default function Dashboard() {
  const { user } = useAuth();
  const { data: k, isLoading } = useDashboard();
  const { data: charts } = useDashboardCharts();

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
            <StatCard index={10} label="Missed Calls" value={k.missedCalls} icon={PhoneMissed} tone="amber" />
            <StatCard index={11} label="Avg. Conversion Time" value={`${k.avgConversionDays}d`} icon={Timer} tone="violet" />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <HighlightCard icon={Trophy} title="Best Campaign" value={k.bestCampaign?.name ?? "—"} sub={k.bestCampaign ? `${k.bestCampaign.admissions} admissions` : "No data"} tone="bg-gradient-to-br from-amber-500 to-orange-600" />
            <HighlightCard icon={Headset} title="Best Counselor" value={k.bestCounselor?.name ?? "—"} sub={k.bestCounselor ? `${k.bestCounselor.admissions} admissions` : "No data"} tone="bg-gradient-to-br from-violet-500 to-fuchsia-600" />
            <HighlightCard icon={CalendarDays} title="Today" value={`${k.admissionsToday} admissions`} sub={`${k.leadsToday} new leads • ${k.followUpsToday} follow-ups`} tone="bg-gradient-to-br from-primary to-indigo-600" />
          </div>
        </>
      )}

      {/* Charts */}
      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <ChartCard className="lg:col-span-2" title="Lead Trend" subtitle="Last 30 days">
          <AreaTrend data={charts?.leadTrend ?? []} dataKey="leads" />
        </ChartCard>
        <ChartCard title="Lead Sources">
          <Donut data={charts?.sourceDistribution ?? []} />
          <Legend items={charts?.sourceDistribution ?? []} />
        </ChartCard>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard title="Revenue Trend" subtitle="Last 12 months">
          <LineSeries data={charts?.revenueTrend ?? []} dataKey="revenue" />
        </ChartCard>
        <ChartCard title="Admissions Trend" subtitle="Last 12 months">
          <MultiBar data={charts?.admissionsTrend ?? []} bars={[{ key: "admissions", color: "#6366f1" }]} />
        </ChartCard>
      </div>
    </div>
  );
}

import { Headset } from "lucide-react";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

function ChartCard({ title, subtitle, children, className }: { title: string; subtitle?: string; children: React.ReactNode; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      </CardHeader>
      <CardContent>
        <div className="h-64">{children}</div>
      </CardContent>
    </Card>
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

function Legend({ items }: { items: { name: string; color: string; value: number }[] }) {
  return (
    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
      {items.slice(0, 6).map((i) => (
        <span key={i.name} className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: i.color }} />
          {i.name} ({i.value})
        </span>
      ))}
    </div>
  );
}
