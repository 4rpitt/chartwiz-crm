import { useState } from "react";
import { Trash2, X, ShieldAlert, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Pagination } from "@/components/common/Pagination";
import { EmptyState } from "@/components/common/EmptyState";
import { useDeletionRequests } from "@/hooks/useData";
import { api, errMessage } from "@/lib/api";
import { ENTITY_ENDPOINT } from "@/lib/bulk";
import { confirmTwice } from "@/lib/confirm";
import { useQueryClient } from "@tanstack/react-query";
import { fmtDateTime, fromNow } from "@/lib/format";
import { toast } from "sonner";

export default function DeletionRequests() {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useDeletionRequests({ page, pageSize: 30 });
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);

  const refresh = () => qc.invalidateQueries();

  const approveDelete = async (id: string, entity: string, entityId: string, label: string | null) => {
    const endpoint = ENTITY_ENDPOINT[entity];
    if (!endpoint) return toast.error("Unknown record type");
    if (!confirmTwice(`Permanently delete ${entity.toLowerCase()} "${label ?? entityId}"? This cannot be undone.`)) return;
    setBusy(id);
    try {
      await api.delete(`/${endpoint}/${entityId}`);
      await api.delete(`/deletion-requests/${id}`).catch(() => {});
      toast.success("Deleted");
    } catch (e) {
      // If the record was already removed, just clear the request.
      await api.delete(`/deletion-requests/${id}`).catch(() => {});
      toast.error(errMessage(e));
    } finally {
      setBusy(null);
      refresh();
    }
  };

  const dismiss = async (id: string) => {
    setBusy(id);
    try {
      await api.delete(`/deletion-requests/${id}`);
      toast.success("Request dismissed — record kept");
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setBusy(null);
      refresh();
    }
  };

  return (
    <div>
      <PageHeader title="Deletion Requests" subtitle="Records your staff marked for deletion — review and delete or keep" />

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Type</TableHead>
              <TableHead>Record</TableHead>
              <TableHead>Requested by</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>When</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && Array.from({ length: 6 }).map((_, i) => <TableRow key={i}><TableCell colSpan={6}><Skeleton className="h-8 w-full" /></TableCell></TableRow>)}
            {data?.data.map((r) => (
              <TableRow key={r.id}>
                <TableCell><Badge variant="secondary">{r.entity}</Badge></TableCell>
                <TableCell className="max-w-[240px] truncate font-medium">{r.label ?? r.entityId}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Avatar name={r.requestedByName || "?"} size={26} />
                    <div>
                      <p className="text-sm">{r.requestedByName || "Unknown"}</p>
                      {r.requestedByRole && <p className="text-[11px] text-muted-foreground">{r.requestedByRole}</p>}
                    </div>
                  </div>
                </TableCell>
                <TableCell className="max-w-[200px] truncate text-sm text-muted-foreground">{r.reason ?? "—"}</TableCell>
                <TableCell className="whitespace-nowrap text-sm text-muted-foreground" title={fmtDateTime(r.createdAt)}>{fromNow(r.createdAt)}</TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <Button variant="ghost" size="sm" onClick={() => dismiss(r.id)} disabled={busy === r.id} title="Keep the record, remove this request">
                      <X className="h-4 w-4" /> Keep
                    </Button>
                    <Button variant="destructive" size="sm" onClick={() => approveDelete(r.id, r.entity, r.entityId, r.label)} disabled={busy === r.id}>
                      {busy === r.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} Delete
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {!isLoading && !data?.data.length && <EmptyState icon={ShieldAlert} title="No deletion requests" description="When staff mark a record for deletion, it appears here for your approval." />}
        {!!data?.data.length && <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} pageSize={data.pagination.pageSize} onPage={setPage} />}
      </Card>
    </div>
  );
}
