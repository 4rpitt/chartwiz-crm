import { Target, IndianRupee, Timer, Repeat, TrendingUp, Trophy, BookOpen, Headset } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { StatCard } from "@/components/dashboard/StatCard";
import { useAnalytics } from "@/hooks/useData";
import { compactCurrency, currency } from "@/lib/format";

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
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Monthly Performance</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Month</TableHead>
                  <TableHead className="text-right">Leads</TableHead>
                  <TableHead className="text-right">Admissions</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.monthly.slice(-6).map((m) => (
                  <TableRow key={m.label}>
                    <TableCell>{m.label}</TableCell>
                    <TableCell className="text-right">{m.leads}</TableCell>
                    <TableCell className="text-right font-medium">{m.admissions}</TableCell>
                    <TableCell className="text-right">{currency(m.revenue)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Lead Aging</CardTitle><p className="text-xs text-muted-foreground">Active leads by age</p></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Age</TableHead>
                  <TableHead className="text-right">Leads</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.leadAging.map((b) => (
                  <TableRow key={b.range}>
                    <TableCell>{b.range}</TableCell>
                    <TableCell className="text-right font-medium">{b.count}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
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
