import { useState } from "react";
import { Plus, CheckCircle2, Circle, CalendarClock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/common/EmptyState";
import { PriorityBadge, StatusBadge } from "@/components/common/StageBadge";
import { useTaskMutations, useFollowUpMutations } from "@/hooks/useData";
import { fmtDateTime, fmtDate, isOverdue } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Task, FollowUp } from "@/types";
import { toast } from "sonner";

export function LeadTasksPanel({ leadId, tasks }: { leadId: string; tasks: Task[] }) {
  const { create, update } = useTaskMutations();
  const [title, setTitle] = useState("");

  const add = async () => {
    if (!title.trim()) return;
    await create.mutateAsync({ leadId, title: title.trim() });
    setTitle("");
    toast.success("Task added");
  };

  return (
    <Card>
      <CardContent className="space-y-3 pt-5">
        <div className="flex gap-2">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Add a task for this lead…" onKeyDown={(e) => e.key === "Enter" && add()} />
          <Button onClick={add} disabled={!title.trim()}><Plus className="h-4 w-4" /> Add</Button>
        </div>
        {!tasks.length && <EmptyState icon={CheckCircle2} title="No tasks" description="Create the first task above." />}
        {tasks.map((t) => (
          <div key={t.id} className="flex items-center gap-3 rounded-lg border border-border p-3">
            <Checkbox
              checked={t.status === "COMPLETED"}
              onCheckedChange={(c) => update.mutate({ id: t.id, data: { status: c ? "COMPLETED" : "PENDING" } })}
            />
            <div className="flex-1">
              <p className={cn("text-sm font-medium", t.status === "COMPLETED" && "text-muted-foreground line-through")}>{t.title}</p>
              {t.dueAt && <p className="text-xs text-muted-foreground">Due {fmtDateTime(t.dueAt)}</p>}
            </div>
            <PriorityBadge priority={t.priority} />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export function LeadFollowUpsPanel({ followUps }: { followUps: FollowUp[] }) {
  const { update } = useFollowUpMutations();
  if (!followUps.length) return <EmptyState icon={CalendarClock} title="No follow-ups" description="Schedule a follow-up to stay on track." />;
  return (
    <div className="space-y-2">
      {followUps.map((f) => (
        <Card key={f.id}>
          <CardContent className="flex items-center justify-between gap-3 py-3">
            <div className="flex items-center gap-3">
              <button onClick={() => update.mutate({ id: f.id, data: { status: f.status === "COMPLETED" ? "PENDING" : "COMPLETED" } })}>
                {f.status === "COMPLETED" ? <CheckCircle2 className="h-5 w-5 text-success" /> : <Circle className="h-5 w-5 text-muted-foreground" />}
              </button>
              <div>
                <p className={cn("text-sm font-medium", isOverdue(f.scheduledAt) && f.status !== "COMPLETED" && "text-destructive")}>
                  {fmtDate(f.scheduledAt)}
                </p>
                {f.notes && <p className="text-xs text-muted-foreground">{f.notes}</p>}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <PriorityBadge priority={f.priority} />
              <StatusBadge status={f.status} />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
