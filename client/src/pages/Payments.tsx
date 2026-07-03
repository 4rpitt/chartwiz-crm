import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Link } from "react-router-dom";
import { Download, Wallet, IndianRupee, Clock, CheckCircle2 } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Pagination } from "@/components/common/Pagination";
import { EmptyState } from "@/components/common/EmptyState";
import { StatusBadge } from "@/components/common/StageBadge";
import { StatCard } from "@/components/dashboard/StatCard";
import { usePayments, usePaymentSummary } from "@/hooks/useData";
import { downloadFile } from "@/lib/api";
import { currency, compactCurrency, fmtDate, fmtDateTime } from "@/lib/format";

export default function Payments() {
  const [params] = useSearchParams();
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
        <StatCard label="Students with Dues" value={sum?.studentsWithDues ?? 0} icon={Wallet} tone="red" />
      </div>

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
    </div>
  );
}
