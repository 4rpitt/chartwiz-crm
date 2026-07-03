import { useState, lazy, Suspense } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Download, Search, Filter, Upload, X, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Pagination } from "@/components/common/Pagination";
import { EmptyState } from "@/components/common/EmptyState";
import { BulkBar } from "@/components/common/BulkBar";
import { Checkbox } from "@/components/ui/checkbox";
import { StageBadge, PriorityBadge, StatusBadge } from "@/components/common/StageBadge";
import { ContactButtons } from "@/components/leads/ContactButtons";
import { LeadFormDialog } from "@/components/leads/LeadFormDialog";
import type { ImportField } from "@/components/common/DataImportDialog";
const DataImportDialog = lazy(() => import("@/components/common/DataImportDialog").then((m) => ({ default: m.DataImportDialog })));

const LEAD_IMPORT_FIELDS: ImportField[] = [
  { key: "studentName", label: "Student Name", required: true },
  { key: "phone", label: "Phone No", required: true },
  { key: "emergencyContact", label: "Emergency Contact" },
  { key: "email", label: "Email" },
  { key: "parentName", label: "Parent Name" },
  { key: "className", label: "Class" },
  { key: "school", label: "School" },
  { key: "board", label: "Board" },
  { key: "qualification", label: "Educational Qualification" },
  { key: "city", label: "City" },
  { key: "state", label: "State" },
  { key: "course", label: "Course Interested", resolve: "course" },
  { key: "source", label: "Lead Source", resolve: "source" },
  { key: "remarks", label: "Remarks" },
];
import { useLeads, useDeleteLead, type LeadFilters } from "@/hooks/useLeads";
import { useCourses, useSources, useCounselors, useCampaigns } from "@/hooks/useMeta";
import { useDebounce } from "@/hooks/useDebounce";
import { useSelection } from "@/hooks/useSelection";
import { useMarkForDeletion } from "@/hooks/useData";
import { confirmTwice } from "@/lib/confirm";
import { bulkDelete, bulkMarkForDeletion } from "@/lib/bulk";
import { downloadFile, errMessage } from "@/lib/api";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { fmtDate } from "@/lib/format";
import { LEAD_STAGES, STAGE_META, LEAD_STATUSES, PRIORITIES } from "@/types/enums";
import { useAuth } from "@/store/auth";

export default function Leads() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const debounced = useDebounce(search);
  const [filters, setFilters] = useState<LeadFilters>({ page: 1, pageSize: 25 });
  const [showFilters, setShowFilters] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const query = { ...filters, search: debounced };
  const { data, isLoading, isFetching } = useLeads(query);
  const { data: courses } = useCourses();
  const { data: sources } = useSources();
  const { data: campaigns } = useCampaigns();
  const { data: counselors } = useCounselors();
  const del = useDeleteLead();
  const qc = useQueryClient();
  const sel = useSelection();
  const [bulkBusy, setBulkBusy] = useState(false);
  const isAdmin = user?.role === "ADMIN";
  const pageIds = (data?.data ?? []).map((l) => l.id);

  const mark = useMarkForDeletion();

  const bulkRemove = async () => {
    if (isAdmin) {
      if (!confirmTwice(`Delete ${sel.count} selected lead(s)? This also removes their notes, tasks, follow-ups and timeline.`)) return;
      setBulkBusy(true);
      const { ok, fail } = await bulkDelete("leads", sel.ids);
      setBulkBusy(false);
      sel.clear();
      qc.invalidateQueries();
      toast.success(`${ok} deleted${fail ? `, ${fail} skipped (converted leads)` : ""}`);
    } else {
      setBulkBusy(true);
      const rows = (data?.data ?? []).filter((l) => sel.isSelected(l.id));
      const { ok } = await bulkMarkForDeletion("Lead", rows.map((l) => ({ id: l.id, label: `${l.studentName} (${l.code})` })));
      setBulkBusy(false);
      sel.clear();
      toast.success(`${ok} marked for deletion — admin will review.`);
    }
  };

  const onDelete = (id: string, name: string) => {
    if (!confirmTwice(`Delete lead "${name}"? This removes its notes, tasks, follow-ups and timeline.`)) return;
    del.mutate(id, {
      onSuccess: () => toast.success("Lead deleted"),
      onError: (e) => toast.error(errMessage(e)),
    });
  };

  const onMark = (id: string, name: string, code: string) => {
    mark.mutate(
      { entity: "Lead", entityId: id, label: `${name} (${code})` },
      {
        onSuccess: () => toast.success("Marked for deletion — admin will review."),
        onError: (e) => toast.error(errMessage(e)),
      }
    );
  };

  const set = (patch: Partial<LeadFilters>) => setFilters((f) => ({ ...f, ...patch, page: 1 }));
  const activeFilterCount = ["stage", "status", "priority", "courseId", "sourceId", "counselorId", "campaignId"].filter(
    (k) => filters[k as keyof LeadFilters]
  ).length;

  const exportLeads = (format: string) => {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([k, v]) => v && k !== "page" && k !== "pageSize" && params.set(k, String(v)));
    params.set("format", format);
    downloadFile(`/export/leads?${params.toString()}`);
  };

  return (
    <div>
      <PageHeader
        title="Leads"
        subtitle={`${data?.pagination.total ?? 0} leads in your pipeline`}
        actions={
          <>
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4" /> Import
            </Button>
            <Select onValueChange={exportLeads}>
              <SelectTrigger className="w-[120px]">
                <Download className="h-4 w-4" />
                <span>Export</span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="csv">CSV</SelectItem>
                <SelectItem value="xlsx">Excel</SelectItem>
                <SelectItem value="pdf">PDF</SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={() => setAddOpen(true)}>
              <Plus className="h-4 w-4" /> New Lead
            </Button>
          </>
        }
      />

      <BulkBar count={sel.count} noun="leads" busy={bulkBusy} onDelete={bulkRemove} onClear={sel.clear} mark={!isAdmin} actionLabel={isAdmin ? "Delete Selected" : "Mark to Delete"} />

      <Card>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, phone, parent, lead ID, city…" className="pl-9" />
          </div>
          <Button variant={showFilters ? "default" : "outline"} onClick={() => setShowFilters((s) => !s)}>
            <Filter className="h-4 w-4" /> Filters {activeFilterCount > 0 && <span className="ml-1 rounded-full bg-background/20 px-1.5 text-xs">{activeFilterCount}</span>}
          </Button>
        </div>

        {showFilters && (
          <div className="grid grid-cols-2 gap-3 border-t border-border p-4 md:grid-cols-4 lg:grid-cols-7">
            <FilterSelect label="Stage" value={filters.stage} onChange={(v) => set({ stage: v })} options={LEAD_STAGES.map((s) => ({ value: s, label: STAGE_META[s].label }))} />
            <FilterSelect label="Status" value={filters.status} onChange={(v) => set({ status: v })} options={LEAD_STATUSES.map((s) => ({ value: s, label: s }))} />
            <FilterSelect label="Priority" value={filters.priority} onChange={(v) => set({ priority: v })} options={PRIORITIES.map((p) => ({ value: p, label: p }))} />
            <FilterSelect label="Course" value={filters.courseId} onChange={(v) => set({ courseId: v })} options={(courses ?? []).map((c) => ({ value: c.id, label: c.name }))} />
            <FilterSelect label="Source" value={filters.sourceId} onChange={(v) => set({ sourceId: v })} options={(sources ?? []).map((s) => ({ value: s.id, label: s.name }))} />
            <FilterSelect label="Campaign" value={filters.campaignId} onChange={(v) => set({ campaignId: v })} options={(campaigns ?? []).map((c) => ({ value: c.id, label: c.name }))} />
            {user?.role !== "COUNSELOR" && (
              <FilterSelect label="Counselor" value={filters.counselorId} onChange={(v) => set({ counselorId: v })} options={(counselors ?? []).map((c) => ({ value: c.id, label: c.name }))} />
            )}
            {activeFilterCount > 0 && (
              <Button variant="ghost" className="self-end" onClick={() => setFilters({ page: 1, pageSize: 25 })}>
                <X className="h-4 w-4" /> Clear
              </Button>
            )}
          </div>
        )}

        <div className={isFetching ? "opacity-60 transition-opacity" : ""}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox checked={sel.allSelected(pageIds)} onCheckedChange={() => sel.toggleAll(pageIds)} aria-label="Select all" />
                </TableHead>
                <TableHead>Lead</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Course</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Counselor</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading &&
                Array.from({ length: 8 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={11}>
                      <Skeleton className="h-8 w-full" />
                    </TableCell>
                  </TableRow>
                ))}
              {!isLoading &&
                data?.data.map((lead) => (
                  <TableRow key={lead.id} className="cursor-pointer" onClick={() => navigate(`/leads/${lead.id}`)} data-state={sel.isSelected(lead.id) ? "selected" : undefined}>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <Checkbox checked={sel.isSelected(lead.id)} onCheckedChange={() => sel.toggle(lead.id)} aria-label="Select lead" />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar name={lead.studentName} color={lead.assignedTo?.avatarColor} size={34} />
                        <div className="min-w-0">
                          <p className="truncate font-medium">{lead.studentName}</p>
                          <p className="text-xs text-muted-foreground">{lead.code} {lead.city ? `• ${lead.city}` : ""}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <p className="text-sm">{lead.phone}</p>
                      {lead.parentName && <p className="text-xs text-muted-foreground">{lead.parentName}</p>}
                    </TableCell>
                    <TableCell>
                      {lead.course ? (
                        <span className="inline-flex items-center gap-1.5 text-sm">
                          <span className="h-2 w-2 rounded-full" style={{ background: lead.course.color }} /> {lead.course.name}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {lead.source ? <span className="text-sm" style={{ color: lead.source.color }}>{lead.source.name}</span> : <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell>
                      <StageBadge stage={lead.stage} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={lead.status} />
                    </TableCell>
                    <TableCell>
                      <PriorityBadge priority={lead.priority} />
                    </TableCell>
                    <TableCell>
                      {lead.assignedTo ? (
                        <div className="flex items-center gap-2">
                          <Avatar name={lead.assignedTo.name} color={lead.assignedTo.avatarColor} size={24} />
                          <span className="text-sm">{lead.assignedTo.name.split(" ")[0]}</span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">Unassigned</span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{fmtDate(lead.createdAt)}</TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()} className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <ContactButtons leadId={lead.id} phone={lead.phone} />
                        {isAdmin ? (
                          <Button variant="ghost" size="icon-sm" className="text-destructive hover:bg-destructive/10" title="Delete lead" onClick={() => onDelete(lead.id, lead.studentName)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        ) : (
                          <Button variant="ghost" size="icon-sm" className="text-amber-600 hover:bg-amber-500/10" title="Mark to delete" onClick={() => onMark(lead.id, lead.studentName, lead.code)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
          {!isLoading && !data?.data.length && <EmptyState icon={Search} title="No leads found" description="Try adjusting filters or add a new lead." action={<Button onClick={() => setAddOpen(true)}><Plus className="h-4 w-4" /> New Lead</Button>} />}
        </div>

        {!!data?.data.length && (
          <Pagination
            page={data.pagination.page}
            totalPages={data.pagination.totalPages}
            total={data.pagination.total}
            pageSize={data.pagination.pageSize}
            onPage={(p) => setFilters((f) => ({ ...f, page: p }))}
          />
        )}
      </Card>

      <LeadFormDialog open={addOpen} onOpenChange={setAddOpen} />
      {importOpen && (
        <Suspense fallback={null}>
          <DataImportDialog
            open={importOpen}
            onOpenChange={setImportOpen}
            title="Import Leads"
            noun="leads"
            endpoint="/leads/import"
            fields={LEAD_IMPORT_FIELDS}
            invalidate={["leads", "dashboard"]}
          />
        </Suspense>
      )}
    </div>
  );
}

function FilterSelect({ label, value, onChange, options }: { label: string; value?: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <div className="space-y-1">
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      <Select value={value ?? "ALL"} onValueChange={(v) => onChange(v === "ALL" ? "" : v)}>
        <SelectTrigger className="h-8">
          <SelectValue placeholder="All" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">All</SelectItem>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
