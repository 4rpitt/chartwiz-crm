import { useState, lazy, Suspense } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Download, GraduationCap, Trash2, Plus, Upload } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import type { ImportField } from "@/components/common/DataImportDialog";
const DataImportDialog = lazy(() => import("@/components/common/DataImportDialog").then((m) => ({ default: m.DataImportDialog })));
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Pagination } from "@/components/common/Pagination";
import { EmptyState } from "@/components/common/EmptyState";
import { BulkBar } from "@/components/common/BulkBar";
import { Checkbox } from "@/components/ui/checkbox";
import { StatusBadge } from "@/components/common/StageBadge";
import { ContactButtons } from "@/components/leads/ContactButtons";
import { AddStudentDialog } from "@/components/students/AddStudentDialog";
import { useStudents, useStudentMutations } from "@/hooks/useData";
import { useCourses } from "@/hooks/useMeta";
import { useDebounce } from "@/hooks/useDebounce";
import { useSelection } from "@/hooks/useSelection";
import { useMarkForDeletion } from "@/hooks/useData";
import { confirmTwice } from "@/lib/confirm";
import { bulkDelete, bulkMarkForDeletion } from "@/lib/bulk";
import { downloadFile, errMessage } from "@/lib/api";
import { currency, fmtDate } from "@/lib/format";
import { useAuth } from "@/store/auth";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

const STUDENT_IMPORT_FIELDS: ImportField[] = [
  { key: "name", label: "Full Name", required: true },
  { key: "phone", label: "Phone No" },
  { key: "altPhone", label: "Alternate Phone" },
  { key: "email", label: "Email" },
  { key: "parentName", label: "Parent / Guardian" },
  { key: "course", label: "Course", resolve: "course" },
  { key: "batch", label: "Batch" },
  { key: "className", label: "Class" },
  { key: "school", label: "School" },
  { key: "city", label: "City" },
  { key: "state", label: "State" },
  { key: "address", label: "Address" },
  { key: "postalCode", label: "Postal Code" },
  { key: "aadhaarNo", label: "Aadhaar No" },
  { key: "gender", label: "Gender" },
  { key: "dateOfBirth", label: "Date of Birth" },
  { key: "fatherName", label: "Father's Name" },
  { key: "fatherContact", label: "Father's Contact" },
  { key: "motherName", label: "Mother's Name" },
  { key: "motherContact", label: "Mother's Contact" },
  { key: "emergencyContact", label: "Emergency Contact" },
  { key: "remarks", label: "Remarks" },
];

export default function Students() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { remove } = useStudentMutations();
  const mark = useMarkForDeletion();
  const onDelete = (id: string, name: string) => {
    if (!confirmTwice(`Delete student "${name}"? This removes their admission and all payment records, and reopens the original lead.`)) return;
    remove.mutate(id, { onSuccess: () => toast.success("Student deleted"), onError: (e) => toast.error(errMessage(e)) });
  };
  const onMark = (id: string, name: string, rollNo: string) => {
    mark.mutate({ entity: "Student", entityId: id, label: `${name} (${rollNo})` }, {
      onSuccess: () => toast.success("Marked for deletion — admin will review."),
      onError: (e) => toast.error(errMessage(e)),
    });
  };
  const [search, setSearch] = useState("");
  const debounced = useDebounce(search);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [courseId, setCourseId] = useState("");
  const { data: courses } = useCourses();
  const { data, isLoading } = useStudents({ search: debounced, page, pageSize: 25, status, courseId });
  const qc = useQueryClient();
  const sel = useSelection();
  const [bulkBusy, setBulkBusy] = useState(false);
  const isAdmin = user?.role === "ADMIN";
  const pageIds = (data?.data ?? []).map((s) => s.id);
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const bulkRemove = async () => {
    if (!isAdmin) {
      setBulkBusy(true);
      const rows = (data?.data ?? []).filter((s) => sel.isSelected(s.id));
      const { ok } = await bulkMarkForDeletion("Student", rows.map((s) => ({ id: s.id, label: `${s.name} (${s.rollNo})` })));
      setBulkBusy(false);
      sel.clear();
      toast.success(`${ok} marked for deletion — admin will review.`);
      return;
    }
    if (!confirmTwice(`Delete ${sel.count} selected student(s)? This removes their admissions and payment records and reopens the original leads.`)) return;
    setBulkBusy(true);
    const { ok, fail } = await bulkDelete("students", sel.ids);
    setBulkBusy(false);
    sel.clear();
    qc.invalidateQueries();
    toast.success(`${ok} deleted${fail ? `, ${fail} skipped` : ""}`);
  };

  return (
    <div>
      <PageHeader
        title="Students"
        subtitle={`${data?.pagination.total ?? 0} admitted students`}
        actions={
          <>
            <Select onValueChange={(f) => downloadFile(`/export/students?format=${f}`)}>
              <SelectTrigger className="w-[120px]"><Download className="h-4 w-4" /> Export</SelectTrigger>
              <SelectContent>
                <SelectItem value="csv">CSV</SelectItem>
                <SelectItem value="xlsx">Excel</SelectItem>
                <SelectItem value="pdf">PDF</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={() => setImportOpen(true)}><Upload className="h-4 w-4" /> Import</Button>
            <Button onClick={() => setAddOpen(true)}><Plus className="h-4 w-4" /> Add Student</Button>
          </>
        }
      />

      <BulkBar count={sel.count} noun="students" busy={bulkBusy} onDelete={bulkRemove} onClear={sel.clear} mark={!isAdmin} actionLabel={isAdmin ? "Delete Selected" : "Mark to Delete"} />

      <Card>
        <div className="flex flex-col gap-3 p-4 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, roll no, phone…" className="pl-9" />
          </div>
          <Select value={status || "ALL"} onValueChange={(v) => { setStatus(v === "ALL" ? "" : v); setPage(1); }}>
            <SelectTrigger className="w-40"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All status</SelectItem>
              <SelectItem value="ACTIVE">Active</SelectItem>
              <SelectItem value="COMPLETED">Completed</SelectItem>
              <SelectItem value="DROPPED">Dropped</SelectItem>
            </SelectContent>
          </Select>
          <Select value={courseId || "ALL"} onValueChange={(v) => { setCourseId(v === "ALL" ? "" : v); setPage(1); }}>
            <SelectTrigger className="w-48"><SelectValue placeholder="Course" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All courses</SelectItem>
              {courses?.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox checked={sel.allSelected(pageIds)} onCheckedChange={() => sel.toggleAll(pageIds)} aria-label="Select all" />
              </TableHead>
              <TableHead>Student</TableHead>
              <TableHead>Course</TableHead>
              <TableHead>Batch</TableHead>
              <TableHead>Fees</TableHead>
              <TableHead>Pending</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead className="text-right">Contact</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && Array.from({ length: 6 }).map((_, i) => <TableRow key={i}><TableCell colSpan={9}><Skeleton className="h-8 w-full" /></TableCell></TableRow>)}
            {data?.data.map((s) => (
              <TableRow key={s.id} className="cursor-pointer" onClick={() => navigate(`/students/${s.id}`)} data-state={sel.isSelected(s.id) ? "selected" : undefined}>
                <TableCell onClick={(e) => e.stopPropagation()}>
                  <Checkbox checked={sel.isSelected(s.id)} onCheckedChange={() => sel.toggle(s.id)} aria-label="Select student" />
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Avatar name={s.name} color={s.course?.color} size={34} />
                    <div>
                      <p className="font-medium">{s.name}</p>
                      <p className="text-xs text-muted-foreground">{s.phone}</p>
                    </div>
                  </div>
                </TableCell>
                <TableCell>{s.course?.name ?? "—"}</TableCell>
                <TableCell className="text-sm text-muted-foreground">{s.batch ?? "—"}</TableCell>
                <TableCell className="text-sm">{currency(s.fees?.paid ?? 0)} / {currency(s.fees?.netFee ?? 0)}</TableCell>
                <TableCell className={s.fees?.pending ? "font-medium text-amber-600" : "text-muted-foreground"}>{currency(s.fees?.pending ?? 0)}</TableCell>
                <TableCell><StatusBadge status={s.status} /></TableCell>
                <TableCell className="text-sm text-muted-foreground">{fmtDate(s.joinedAt)}</TableCell>
                <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center justify-end gap-1">
                    <ContactButtons phone={s.phone} />
                    {isAdmin ? (
                      <Button variant="ghost" size="icon-sm" className="text-destructive hover:bg-destructive/10" title="Delete student" onClick={() => onDelete(s.id, s.name)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    ) : (
                      <Button variant="ghost" size="icon-sm" className="text-amber-600 hover:bg-amber-500/10" title="Mark to delete" onClick={() => onMark(s.id, s.name, s.rollNo)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {!isLoading && !data?.data.length && <EmptyState icon={GraduationCap} title="No students yet" description="Add an existing student, or convert a lead to create one." />}
        {!!data?.data.length && <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} pageSize={data.pagination.pageSize} onPage={setPage} />}
      </Card>

      <AddStudentDialog open={addOpen} onOpenChange={setAddOpen} />
      {importOpen && (
        <Suspense fallback={null}>
          <DataImportDialog
            open={importOpen}
            onOpenChange={setImportOpen}
            title="Import Students"
            noun="students"
            endpoint="/students/import"
            fields={STUDENT_IMPORT_FIELDS}
            invalidate={["students", "payments"]}
          />
        </Suspense>
      )}
    </div>
  );
}
