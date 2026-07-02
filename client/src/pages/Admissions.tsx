import { useState } from "react";
import { Link } from "react-router-dom";
import { Search, UserCheck } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Avatar } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Pagination } from "@/components/common/Pagination";
import { EmptyState } from "@/components/common/EmptyState";
import { useAdmissions } from "@/hooks/useData";
import { useDebounce } from "@/hooks/useDebounce";
import { currency, fmtDate } from "@/lib/format";
import type { Paginated, Admission } from "@/types";

export default function Admissions() {
  const [search, setSearch] = useState("");
  const debounced = useDebounce(search);
  const [page, setPage] = useState(1);
  const { data, isLoading } = useAdmissions({ search: debounced, page, pageSize: 25 }) as { data?: Paginated<Admission>; isLoading: boolean };

  return (
    <div>
      <PageHeader title="Admissions" subtitle={`${data?.pagination.total ?? 0} admissions recorded`} />
      <Card>
        <div className="p-4">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search enrollment no or student…" className="pl-9" />
          </div>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Enrollment</TableHead>
              <TableHead>Student</TableHead>
              <TableHead>Course</TableHead>
              <TableHead>Batch</TableHead>
              <TableHead>Net Fee</TableHead>
              <TableHead>Counselor</TableHead>
              <TableHead>Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && Array.from({ length: 6 }).map((_, i) => <TableRow key={i}><TableCell colSpan={7}><Skeleton className="h-8 w-full" /></TableCell></TableRow>)}
            {data?.data.map((a) => (
              <TableRow key={a.id}>
                <TableCell className="font-mono text-xs">{a.enrollmentNo}</TableCell>
                <TableCell>
                  <Link to={`/students/${a.studentId}`} className="flex items-center gap-2 font-medium hover:text-primary">
                    <Avatar name={a.student?.name ?? "S"} color={a.course?.color} size={28} />
                    {a.student?.name}
                  </Link>
                </TableCell>
                <TableCell>{a.course?.name}</TableCell>
                <TableCell className="text-sm text-muted-foreground">{a.batch ?? "—"}</TableCell>
                <TableCell className="font-medium">{currency(a.netFee)}</TableCell>
                <TableCell className="text-sm">{a.counselor?.name ?? "—"}</TableCell>
                <TableCell className="text-sm text-muted-foreground">{fmtDate(a.admissionDate)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {!isLoading && !data?.data.length && <EmptyState icon={UserCheck} title="No admissions yet" description="Convert a lead to create the first admission." />}
        {!!data?.data.length && <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} pageSize={data.pagination.pageSize} onPage={setPage} />}
      </Card>
    </div>
  );
}
