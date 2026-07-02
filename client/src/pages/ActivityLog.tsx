import { useState } from "react";
import { Search, ScrollText, Plus, Trash2, RefreshCw, LogIn, GraduationCap } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Avatar } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Pagination } from "@/components/common/Pagination";
import { EmptyState } from "@/components/common/EmptyState";
import { useAudit } from "@/hooks/useData";
import { useCounselors } from "@/hooks/useMeta";
import { useDebounce } from "@/hooks/useDebounce";
import { fmtDateTime, fromNow } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

const ACTIONS: Record<string, { label: string; icon: LucideIcon; cls: string }> = {
  CREATE: { label: "Created", icon: Plus, cls: "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400" },
  DELETE: { label: "Deleted", icon: Trash2, cls: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400" },
  UPDATE: { label: "Updated", icon: RefreshCw, cls: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400" },
  CONVERT: { label: "Converted", icon: GraduationCap, cls: "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-400" },
  LOGIN: { label: "Signed in", icon: LogIn, cls: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
};

const ENTITIES = ["Lead", "Student", "Admission", "Payment", "Course", "Campaign", "User", "Task", "FollowUp", "Auth"];

export default function ActivityLog() {
  const [search, setSearch] = useState("");
  const debounced = useDebounce(search);
  const [page, setPage] = useState(1);
  const [userId, setUserId] = useState("");
  const [action, setAction] = useState("");
  const [entity, setEntity] = useState("");
  const { data: staff } = useCounselors();
  const { data, isLoading } = useAudit({ search: debounced, page, pageSize: 30, userId, action, entity });

  return (
    <div>
      <PageHeader title="Activity Log" subtitle="Full audit trail — who created, deleted or changed what" />

      <Card>
        <div className="flex flex-col gap-3 p-4 lg:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by record, staff or type…" className="pl-9" />
          </div>
          <Select value={userId || "ALL"} onValueChange={(v) => { setUserId(v === "ALL" ? "" : v); setPage(1); }}>
            <SelectTrigger className="w-44"><SelectValue placeholder="Staff" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All staff</SelectItem>
              {staff?.map((u) => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={action || "ALL"} onValueChange={(v) => { setAction(v === "ALL" ? "" : v); setPage(1); }}>
            <SelectTrigger className="w-36"><SelectValue placeholder="Action" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All actions</SelectItem>
              {Object.keys(ACTIONS).map((a) => <SelectItem key={a} value={a}>{ACTIONS[a].label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={entity || "ALL"} onValueChange={(v) => { setEntity(v === "ALL" ? "" : v); setPage(1); }}>
            <SelectTrigger className="w-40"><SelectValue placeholder="Type" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All types</SelectItem>
              {ENTITIES.map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Staff</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Record</TableHead>
              <TableHead>When</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && Array.from({ length: 8 }).map((_, i) => <TableRow key={i}><TableCell colSpan={5}><Skeleton className="h-8 w-full" /></TableCell></TableRow>)}
            {data?.data.map((a) => {
              const meta = ACTIONS[a.action] ?? { label: a.action, icon: ScrollText, cls: "bg-muted text-muted-foreground" };
              const Icon = meta.icon;
              return (
                <TableRow key={a.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Avatar name={a.userName} color={a.user?.avatarColor} size={28} />
                      <div>
                        <p className="text-sm font-medium">{a.userName}</p>
                        {a.userRole && <p className="text-[11px] text-muted-foreground">{a.userRole}</p>}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", meta.cls)}>
                      <Icon className="h-3 w-3" /> {meta.label}
                    </span>
                  </TableCell>
                  <TableCell className="text-sm">{a.entity}</TableCell>
                  <TableCell className="max-w-[320px] truncate text-sm text-muted-foreground">{a.label ?? "—"}</TableCell>
                  <TableCell className="whitespace-nowrap text-sm text-muted-foreground" title={fmtDateTime(a.createdAt)}>{fromNow(a.createdAt)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        {!isLoading && !data?.data.length && <EmptyState icon={ScrollText} title="No activity yet" description="Staff actions (create, delete, sign-in) will appear here." />}
        {!!data?.data.length && <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} pageSize={data.pagination.pageSize} onPage={setPage} />}
      </Card>
    </div>
  );
}
