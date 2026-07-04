import { useState } from "react";
import { Link } from "react-router-dom";
import { Plus, CheckSquare, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { EmptyState } from "@/components/common/EmptyState";
import { BulkBar } from "@/components/common/BulkBar";
import { PriorityBadge } from "@/components/common/StageBadge";
import { useTasks, useTaskMutations, useMarkForDeletion } from "@/hooks/useData";
import { useSelection } from "@/hooks/useSelection";
import { useAuth } from "@/store/auth";
import { confirmTwice } from "@/lib/confirm";
import { errMessage } from "@/lib/api";
import { bulkDelete, bulkMarkForDeletion } from "@/lib/bulk";
import { PRIORITIES } from "@/types/enums";
import { fmtDateTime, isOverdue } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export default function Tasks() {
  const [tab, setTab] = useState("all");
  const params = tab === "all" ? {} : tab === "pending" ? { status: "PENDING" } : { status: "COMPLETED" };
  const { data } = useTasks({ ...params, pageSize: 100 });
  const { update, remove } = useTaskMutations();
  const mark = useMarkForDeletion();
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const sel = useSelection();
  const [bulkBusy, setBulkBusy] = useState(false);

  const tasks = data?.data ?? [];

  const bulkRemove = async () => {
    if (!isAdmin) {
      setBulkBusy(true);
      const rows = tasks.filter((t) => sel.isSelected(t.id));
      const { ok } = await bulkMarkForDeletion("Task", rows.map((t) => ({ id: t.id, label: t.title })));
      setBulkBusy(false);
      sel.clear();
      toast.success(`${ok} marked for deletion — admin will review.`);
      return;
    }
    if (!confirmTwice(`Delete ${sel.count} selected task(s)?`)) return;
    setBulkBusy(true);
    const { ok, fail } = await bulkDelete("tasks", sel.ids);
    setBulkBusy(false);
    sel.clear();
    qc.invalidateQueries();
    toast.success(`${ok} deleted${fail ? `, ${fail} skipped` : ""}`);
  };

  return (
    <div>
      <PageHeader title="Tasks" subtitle="Your personal to-dos" actions={<Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> New Task</Button>} />
      <BulkBar count={sel.count} noun="tasks" busy={bulkBusy} onDelete={bulkRemove} onClear={sel.clear} mark={!isAdmin} actionLabel={isAdmin ? "Delete Selected" : "Mark to Delete"} />
      <Card>
        <div className="p-4">
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="pending">Pending</TabsTrigger>
              <TabsTrigger value="completed">Completed</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <CardContent className="space-y-2">
          {!tasks.length && <EmptyState icon={CheckSquare} title="No tasks" description="Create a task to get started." />}
          {tasks.map((t) => (
            <div key={t.id} className={cn("flex items-center gap-3 rounded-lg border border-border p-3", sel.isSelected(t.id) && "border-primary/40 bg-primary/5")}>
              <Checkbox checked={sel.isSelected(t.id)} onCheckedChange={() => sel.toggle(t.id)} aria-label="Select task" className="border-primary/50" />
              <span className="h-5 w-px bg-border" />
              <Checkbox checked={t.status === "COMPLETED"} onCheckedChange={(c) => update.mutate({ id: t.id, data: { status: c ? "COMPLETED" : "PENDING" } })} />
              <div className="flex-1 min-w-0">
                <p className={cn("text-sm font-medium", t.status === "COMPLETED" && "text-muted-foreground line-through")}>{t.title}</p>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  {t.description && <span>{t.description}</span>}
                  {t.dueAt && <span className={isOverdue(t.dueAt) && t.status !== "COMPLETED" ? "text-destructive" : ""}>Due {fmtDateTime(t.dueAt)}</span>}
                  {t.lead && <Link to={`/leads/${t.lead.id}`} className="text-primary hover:underline">{t.lead.studentName}</Link>}
                </div>
              </div>
              <PriorityBadge priority={t.priority} />
              {isAdmin ? (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-destructive"
                  title="Delete task"
                  onClick={() => {
                    if (confirmTwice(`Delete task "${t.title}"?`)) {
                      remove.mutate(t.id, { onSuccess: () => toast.success("Task deleted") });
                    }
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-amber-600 hover:bg-amber-500/10"
                  title="Mark to delete"
                  onClick={() => mark.mutate({ entity: "Task", entityId: t.id, label: t.title }, { onSuccess: () => toast.success("Marked for deletion — admin will review.") })}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
      <TaskDialog open={open} onOpenChange={setOpen} />
    </div>
  );
}

function TaskDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { create } = useTaskMutations();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [dueAt, setDueAt] = useState("");

  const submit = async () => {
    if (!title.trim()) return toast.error("Title required");
    try {
      await create.mutateAsync({ title, description, priority: priority as never, dueAt: dueAt ? new Date(dueAt).toISOString() : null });
      toast.success("Task created");
      onOpenChange(false);
      setTitle(""); setDescription(""); setDueAt("");
    } catch (e) {
      toast.error(errMessage(e));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>New Task</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5"><Label>Title</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus /></div>
          <div className="space-y-1.5"><Label>Description</Label><Textarea value={description} onChange={(e) => setDescription(e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{PRIORITIES.map((p) => <SelectItem key={p} value={p}>{p[0] + p.slice(1).toLowerCase()}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>Due</Label><Input type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} /></div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={create.isPending}>{create.isPending ? "Saving…" : "Create"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
