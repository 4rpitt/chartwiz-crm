import { Target, IndianRupee, Timer, Repeat, TrendingUp, Trophy, BookOpen, Headset } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/dashboard/StatCard";
import { MultiBar, LineSeries, BarSeries } from "@/components/charts/Charts";
import { useAnalytics } from "@/hooks/useData";
import { compactCurrency } from "@/lib/format";

interface AnalyticsData {
  summary: {
    totalLeads: number;
    converted: number;
    conversionRate: number;
    totalRevenue: number;
    avgResponseHours: number;
    avgFollowUps: number;
    avgConversionDays: number;
    revenueGrowth: number;
    bestCourse: { name: string; count: number } | null;
    bestCampaign: { name: string; count: number } | null;
    bestCounselor: { name: string; count: number } | null;
  };
  leadAging: { range: string; count: number }[];
  monthly: { label: string; admissions: number; revenue: number; leads: number }[];
}

export default function Analytics() {
  const { data, isLoading } = useAnalytics() as { data?: AnalyticsData; isLoading: boolean };

  if (isLoading || !data) {
    return (
      <div>
        <PageHeader title="Analytics" subtitle="Deep insights into your funnel" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
      </div>
    );
  }

  const s = data.summary;

  return (
    <div>
      <PageHeader title="Analytics" subtitle="Deep insights into your funnel" />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard index={0} label="Conversion Rate" value={`${s.conversionRate}%`} icon={Target} tone="violet" hint={`${s.converted} of ${s.totalLeads}`} />
        <StatCard index={1} label="Total Revenue" value={compactCurrency(s.totalRevenue)} icon={IndianRupee} tone="green" />
        <StatCard index={2} label="Revenue Growth" value={`${s.revenueGrowth}%`} icon={TrendingUp} tone={s.revenueGrowth >= 0 ? "green" : "red"} hint="vs last month" />
        <StatCard index={3} label="Avg Response Time" value={`${s.avgResponseHours}h`} icon={Timer} tone="amber" />
        <StatCard index={4} label="Avg Conversion Time" value={`${s.avgConversionDays}d`} icon={Timer} tone="blue" />
        <StatCard index={5} label="Avg Follow-ups / Lead" value={s.avgFollowUps} icon={Repeat} tone="primary" />
        <StatCard index={6} label="Total Leads" value={s.totalLeads} icon={Target} tone="blue" />
        <StatCard index={7} label="Total Conversions" value={s.converted} icon={Trophy} tone="green" />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Highlight icon={Trophy} title="Best Campaign" name={s.bestCampaign?.name} sub={s.bestCampaign ? `${s.bestCampaign.count} admissions` : "—"} tone="from-amber-500 to-orange-600" />
        <Highlight icon={BookOpen} title="Best Course" name={s.bestCourse?.name} sub={s.bestCourse ? `${s.bestCourse.count} admissions` : "—"} tone="from-sky-500 to-blue-600" />
        <Highlight icon={Headset} title="Best Counselor" name={s.bestCounselor?.name} sub={s.bestCounselor ? `${s.bestCounselor.count} admissions` : "—"} tone="from-violet-500 to-fuchsia-600" />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard title="Revenue Per Month">
          <LineSeries data={data.monthly} dataKey="revenue" />
        </ChartCard>
        <ChartCard title="Admissions vs Leads">
          <MultiBar data={data.monthly} bars={[{ key: "leads", color: "#cbd5e1" }, { key: "admissions", color: "#6366f1" }]} />
        </ChartCard>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard title="Lead Aging" subtitle="Active leads by age">
          <BarSeries data={data.leadAging.map((b) => ({ label: b.range, value: b.count }))} dataKey="value" color="#f59e0b" />
        </ChartCard>
        <ChartCard title="Admissions Per Month">
          <BarSeries data={data.monthly.map((m) => ({ label: m.label, value: m.admissions }))} dataKey="value" color="#10b981" />
        </ChartCard>
      </div>
    </div>
  );
}

function ChartCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      </CardHeader>
      <CardContent><div className="h-64">{children}</div></CardContent>
    </Card>
  );
}

function Highlight({ icon: Icon, title, name, sub, tone }: { icon: typeof Trophy; title: string; name?: string; sub: string; tone: string }) {
  return (
    <div className={`relative overflow-hidden rounded-xl bg-gradient-to-br ${tone} p-5 text-white shadow-card`}>
      <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/10" />
      <Icon className="h-6 w-6 opacity-90" />
      <p className="mt-3 text-xs font-medium uppercase tracking-wide text-white/80">{title}</p>
      <p className="mt-0.5 truncate text-lg font-bold">{name ?? "—"}</p>
      <p className="text-xs text-white/80">{sub}</p>
    </div>
  );
}
