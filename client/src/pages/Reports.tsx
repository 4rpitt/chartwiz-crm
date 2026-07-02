import { useState } from "react";
import { FileText, Calendar, Megaphone, Headset, XCircle, Wallet, FileDown, Sheet, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useReport } from "@/hooks/useData";
import { downloadFile, errMessage } from "@/lib/api";
import { currency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const PERIODS = [
  { key: "week", label: "1 Week" },
  { key: "month", label: "1 Month" },
  { key: "3m", label: "3 Months" },
  { key: "6m", label: "6 Months" },
  { key: "1y", label: "1 Year" },
];

const REPORTS = [
  { key: "summary", label: "Summary", icon: Calendar },
  { key: "campaigns", label: "Campaign", icon: Megaphone },
  { key: "counselors", label: "Counselor", icon: Headset },
  { key: "lost-leads", label: "Lost Leads", icon: XCircle },
  { key: "pending-payments", label: "Pending Payments", icon: Wallet },
];

export default function Reports() {
  const [active, setActive] = useState("summary");
  const [preset, setPreset] = useState("monthly");
  const [pdfPeriod, setPdfPeriod] = useState("month");
  const [downloading, setDownloading] = useState<"pdf" | "excel" | null>(null);
  const { data } = useReport(active, active === "summary" ? { preset } : {});

  const downloadPdf = async () => {
    setDownloading("pdf");
    try {
      await downloadFile(`/reports/full-pdf?period=${pdfPeriod}`);
      toast.success("Report downloaded");
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setDownloading(null);
    }
  };

  const exportAllExcel = async () => {
    setDownloading("excel");
    try {
      await downloadFile(`/export/all`);
      toast.success("All data exported to Excel");
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Reports"
        subtitle="Generate operational and financial reports"
        actions={
          <Button variant="outline" onClick={exportAllExcel} disabled={downloading === "excel"}>
            {downloading === "excel" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sheet className="h-4 w-4" />}
            Export All Data (Excel)
          </Button>
        }
      />

      {/* Detailed PDF report */}
      <Card className="mb-5 overflow-hidden">
        <div className="flex flex-col gap-4 bg-gradient-to-br from-primary/10 to-primary/5 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <FileDown className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-semibold">Download Detailed Report (PDF)</h3>
              <p className="text-sm text-muted-foreground">Full performance report — leads, admissions, revenue, counselors & campaigns for the selected period.</p>
            </div>
          </div>
          <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
            <div className="flex flex-wrap gap-1.5">
              {PERIODS.map((p) => (
                <button
                  key={p.key}
                  onClick={() => setPdfPeriod(p.key)}
                  className={cn(
                    "rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors",
                    pdfPeriod === p.key ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-accent"
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <Button onClick={downloadPdf} disabled={downloading === "pdf"}>
              {downloading === "pdf" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
              Download PDF
            </Button>
          </div>
        </div>
      </Card>

      <div className="mb-5 flex flex-wrap gap-2">
        {REPORTS.map((r) => (
          <Button key={r.key} variant={active === r.key ? "default" : "outline"} onClick={() => setActive(r.key)}>
            <r.icon className="h-4 w-4" /> {r.label}
          </Button>
        ))}
      </div>

      {active === "summary" && (
        <div className="mb-4 flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Period:</span>
          <Select value={preset} onValueChange={setPreset}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="daily">Today</SelectItem>
              <SelectItem value="weekly">This Week</SelectItem>
              <SelectItem value="monthly">This Month</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center gap-2">
          <FileText className="h-5 w-5 text-primary" />
          <CardTitle className="text-base">{REPORTS.find((r) => r.key === active)?.label} Report</CardTitle>
        </CardHeader>
        <CardContent>
          {active === "summary" && data && <SummaryReport data={data} />}
          {active === "campaigns" && data && <CampaignReport rows={data.rows} />}
          {active === "counselors" && data && <CounselorReport rows={data.rows} />}
          {active === "lost-leads" && data && <LostLeadsReport rows={data.rows} />}
          {active === "pending-payments" && data && <PendingPaymentsReport data={data} />}
        </CardContent>
      </Card>
    </div>
  );
}

function SummaryReport({ data }: { data: any }) {
  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">{data.range.from} → {data.range.to}</p>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        {[
          ["New Leads", data.totals.newLeads],
          ["Admissions", data.totals.admissions],
          ["Revenue", currency(data.totals.revenue)],
          ["Lost", data.totals.lost],
          ["Conversion", `${data.totals.conversion}%`],
        ].map(([l, v]) => (
          <div key={l} className="rounded-lg border border-border p-4">
            <p className="text-xs text-muted-foreground">{l}</p>
            <p className="mt-1 text-xl font-bold">{v}</p>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <p className="mb-2 text-sm font-semibold">By Stage</p>
          {data.byStage.map((s: any) => (
            <div key={s.stage} className="flex justify-between border-b border-border/60 py-1.5 text-sm"><span className="capitalize">{s.stage.replace(/_/g, " ").toLowerCase()}</span><span className="font-medium">{s.count}</span></div>
          ))}
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold">By Source</p>
          {data.bySource.map((s: any) => (
            <div key={s.name} className="flex justify-between border-b border-border/60 py-1.5 text-sm"><span>{s.name}</span><span className="font-medium">{s.count}</span></div>
          ))}
        </div>
      </div>
    </div>
  );
}

function CampaignReport({ rows }: { rows: any[] }) {
  return (
    <Table>
      <TableHeader><TableRow><TableHead>Campaign</TableHead><TableHead>Leads</TableHead><TableHead>Admissions</TableHead><TableHead>Conv.</TableHead><TableHead>Revenue</TableHead><TableHead>Spend</TableHead><TableHead>ROI</TableHead></TableRow></TableHeader>
      <TableBody>
        {rows.map((r, i) => (
          <TableRow key={i}>
            <TableCell className="font-medium">{r.name}</TableCell>
            <TableCell>{r.leads}</TableCell>
            <TableCell>{r.admissions}</TableCell>
            <TableCell>{r.conversion}%</TableCell>
            <TableCell>{currency(r.revenue)}</TableCell>
            <TableCell>{currency(r.spend)}</TableCell>
            <TableCell className={cn("font-medium", r.roi >= 0 ? "text-success" : "text-destructive")}>{r.roi}%</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function CounselorReport({ rows }: { rows: any[] }) {
  return (
    <Table>
      <TableHeader><TableRow><TableHead>Counselor</TableHead><TableHead>Assigned</TableHead><TableHead>Converted</TableHead><TableHead>Lost</TableHead><TableHead>Conv.</TableHead><TableHead>Revenue</TableHead></TableRow></TableHeader>
      <TableBody>
        {rows.map((r, i) => (
          <TableRow key={i}>
            <TableCell className="font-medium">{r.name}</TableCell>
            <TableCell>{r.assigned}</TableCell>
            <TableCell>{r.converted}</TableCell>
            <TableCell>{r.lost}</TableCell>
            <TableCell>{r.conversion}%</TableCell>
            <TableCell>{currency(r.revenue)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function LostLeadsReport({ rows }: { rows: any[] }) {
  return (
    <Table>
      <TableHeader><TableRow><TableHead>Lead</TableHead><TableHead>Phone</TableHead><TableHead>Course</TableHead><TableHead>Source</TableHead><TableHead>Counselor</TableHead><TableHead>Lost On</TableHead></TableRow></TableHeader>
      <TableBody>
        {rows.map((r, i) => (
          <TableRow key={i}>
            <TableCell className="font-medium">{r.studentName} <span className="text-xs text-muted-foreground">{r.code}</span></TableCell>
            <TableCell>{r.phone}</TableCell>
            <TableCell>{r.course}</TableCell>
            <TableCell>{r.source}</TableCell>
            <TableCell>{r.counselor}</TableCell>
            <TableCell className="text-muted-foreground">{r.lostOn}</TableCell>
          </TableRow>
        ))}
        {!rows.length && <TableRow><TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">No lost leads 🎉</TableCell></TableRow>}
      </TableBody>
    </Table>
  );
}

function PendingPaymentsReport({ data }: { data: any }) {
  return (
    <div>
      <div className="mb-3 rounded-lg bg-amber-50 p-3 text-sm dark:bg-amber-950/40">
        Total pending: <span className="font-bold">{currency(data.total)}</span>
      </div>
      <Table>
        <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>Roll No</TableHead><TableHead>Phone</TableHead><TableHead>Amount</TableHead><TableHead>Due</TableHead></TableRow></TableHeader>
        <TableBody>
          {data.rows.map((r: any, i: number) => (
            <TableRow key={i}>
              <TableCell className="font-medium">{r.student}</TableCell>
              <TableCell className="font-mono text-xs">{r.rollNo}</TableCell>
              <TableCell>{r.phone}</TableCell>
              <TableCell className="font-medium">{currency(r.amount)}</TableCell>
              <TableCell className={r.overdue ? "text-destructive" : "text-muted-foreground"}>{r.dueAt}{r.overdue ? " (overdue)" : ""}</TableCell>
            </TableRow>
          ))}
          {!data.rows.length && <TableRow><TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">No pending payments 🎉</TableCell></TableRow>}
        </TableBody>
      </Table>
    </div>
  );
}
