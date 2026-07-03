import { useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { Download, Wallet, IndianRupee, Clock, CheckCircle2, BellRing, ArrowLeft, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar } from "@/components/ui/avatar";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Pagination } from "@/components/common/Pagination";
import { EmptyState } from "@/components/common/EmptyState";
import { StatusBadge } from "@/components/common/StageBadge";
import { StatCard } from "@/components/dashboard/StatCard";
import { ContactButtons } from "@/components/leads/ContactButtons";
import { usePayments, usePaymentSummary, usePaymentDues, useSetFeeReminder, type StudentDue } from "@/hooks/useData";
import { downloadFile, errMessage } from "@/lib/api";
import { currency, compactCurrency, fmtDate, fmtDateTime, toInputDate } from "@/lib/format";
import { toast } from "sonner";

export default function Payments() {
  const [params] = useSearchParams();
  const [view, setView] = useState<"payments" | "dues">(params.get("view") === "dues" ? "dues" : "payments");
  const [filter, setFilter] = useState(params.get("filter") === "pending" ? "pending" : "");
  const [page, setPage] = useState(1);
  const { data, isLoading } = usePayments({ filter, page, pageSize: 25 });
  const { data: sum } = usePaymentSummary();

  return (
    <div>
      <PageHeader
        title="Payments"
        subtitle="All fee collections and pending dues"
        actions={
          <Button variant="outline" onClick={() => downloadFile(`/export/payments?format=xlsx`)}>
            <Download className="h-4 w-4" /> Export
          </Button>
        }
      />

      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-4">
        <StatCard label="Total Fees" value={compactCurrency(sum?.billed ?? 0)} icon={IndianRupee} tone="primary" hint={currency(sum?.billed ?? 0)} />
        <StatCard label="Total Collected" value={compactCurrency(sum?.collected ?? 0)} icon={CheckCircle2} tone="green" hint={currency(sum?.collected ?? 0)} />
        <StatCard label="Pending" value={compactCurrency(sum?.pending ?? 0)} icon={Clock} tone="amber" hint={currency(sum?.pending ?? 0)} />
        <button onClick={() => setView("dues")} className="text-left focus:outline-none focus:ring-2 focus:ring-primary rounded-xl" title="View students with dues">
          <StatCard label="Students with Dues" value={sum?.studentsWithDues ?? 0} icon={Wallet} tone="red" hint="Click to view" />
        </button>
      </div>

      {view === "dues" ? (
        <DuesView onBack={() => setView("payments")} />
      ) : (
        <Card>
          <div className="p-4">
            <Tabs value={filter || "all"} onValueChange={(v) => { setFilter(v === "all" ? "" : v); setPage(1); }}>
              <TabsList>
                <TabsTrigger value="all">All</TabsTrigger>
                <TabsTrigger value="pending">Pending</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Receipt</TableHead>
                <TableHead>Student</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Mode</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Collected By</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && Array.from({ length: 6 }).map((_, i) => <TableRow key={i}><TableCell colSpan={7}><Skeleton className="h-8 w-full" /></TableCell></TableRow>)}
              {data?.data.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono text-xs">{p.receiptNo}</TableCell>
                  <TableCell>
                    {p.student ? <Link className="font-medium hover:text-primary hover:underline" to={`/students/${p.studentId}`}>{p.student.name}</Link> : "—"}
                  </TableCell>
                  <TableCell className="font-medium">{currency(p.amount)}</TableCell>
                  <TableCell className="text-sm">{p.mode.replace(/_/g, " ")}</TableCell>
                  <TableCell><StatusBadge status={p.status} /></TableCell>
                  <TableCell className="text-sm text-muted-foreground">{p.status === "PAID" ? fmtDateTime(p.paidAt) : `Due ${fmtDate(p.dueAt)}`}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{p.collectedBy?.name ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {!isLoading && !data?.data.length && <EmptyState icon={Wallet} title="No payments" description="Record payments from a student's profile." />}
          {!!data?.data.length && <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} pageSize={data.pagination.pageSize} onPage={setPage} />}
        </Card>
      )}
    </div>
  );
}

function DuesView({ onBack }: { onBack: () => void }) {
  const { data: dues, isLoading } = usePaymentDues();
  const [reminderFor, setReminderFor] = useState<StudentDue | null>(null);

  return (
    <Card>
      <div className="flex items-center justify-between p-4">
        <button onClick={onBack} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to payments
        </button>
        <p className="text-sm font-medium">{dues?.length ?? 0} student{dues?.length === 1 ? "" : "s"} with pending fees</p>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Student</TableHead>
            <TableHead>Course</TableHead>
            <TableHead>Total Fee</TableHead>
            <TableHead>Paid</TableHead>
            <TableHead>Pending</TableHead>
            <TableHead>Reminder</TableHead>
            <TableHead className="text-right">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading && Array.from({ length: 5 }).map((_, i) => <TableRow key={i}><TableCell colSpan={7}><Skeleton className="h-8 w-full" /></TableCell></TableRow>)}
          {dues?.map((d) => (
            <TableRow key={d.studentId}>
              <TableCell>
                <Link to={`/students/${d.studentId}`} className="flex items-center gap-2 font-medium hover:text-primary">
                  <Avatar name={d.name} color={d.courseColor ?? undefined} size={30} />
                  <div>
                    <p>{d.name}</p>
                    <p className="text-xs text-muted-foreground">{d.phone}</p>
                  </div>
                </Link>
              </TableCell>
              <TableCell className="text-sm">{d.course ?? "—"}</TableCell>
              <TableCell>{currency(d.netFee)}</TableCell>
              <TableCell className="text-muted-foreground">{currency(d.paid)}</TableCell>
              <TableCell className="font-semibold text-amber-600">{currency(d.pending)}</TableCell>
              <TableCell className="text-sm text-muted-foreground">{d.reminderAt ? fmtDate(d.reminderAt) : "—"}</TableCell>
              <TableCell className="text-right">
                <div className="flex items-center justify-end gap-1">
                  <ContactButtons phone={d.phone} />
                  <Button variant="outline" size="sm" onClick={() => setReminderFor(d)}>
                    <BellRing className="h-4 w-4" /> {d.reminderAt ? "Edit" : "Set"} Reminder
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {!isLoading && !dues?.length && <EmptyState icon={CheckCircle2} title="No pending fees" description="All students have cleared their fees. 🎉" />}
      {reminderFor && <SetReminderDialog due={reminderFor} onClose={() => setReminderFor(null)} />}
    </Card>
  );
}

function SetReminderDialog({ due, onClose }: { due: StudentDue; onClose: () => void }) {
  const setReminder = useSetFeeReminder();
  const [date, setDate] = useState(due.reminderAt ? toInputDate(due.reminderAt) : toInputDate(new Date()));

  const submit = async () => {
    if (!date) return toast.error("Pick a date");
    try {
      await setReminder.mutateAsync({ studentId: due.studentId, dueAt: new Date(`${date}T12:00:00`).toISOString() });
      toast.success(`Reminder set for ${due.name}`);
      onClose();
    } catch (e) {
      toast.error(errMessage(e));
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Fee collection reminder</DialogTitle>
          <DialogDescription>{due.name} owes {currency(due.pending)}. You'll be reminded on this day to collect it.</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label>Reminder Date</Label>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={setReminder.isPending}>{setReminder.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Set Reminder</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
