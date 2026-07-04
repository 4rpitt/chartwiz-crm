import { useState, useEffect } from "react";
import { Plus, CalendarDays, Pencil, Trash2, Clock } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { EmptyState } from "@/components/common/EmptyState";
import { useBatches, useBatchMutations, type Batch } from "@/hooks/useData";
import { useCourses } from "@/hooks/useMeta";
import { WEEKDAYS, WEEKDAY_LABEL } from "@/types/enums";
import { confirmTwice } from "@/lib/confirm";
import { errMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export default function Batches() {
  const { data: batches } = useBatches();
  const { remove } = useBatchMutations();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Batch | null>(null);

  const onDelete = (b: Batch) => {
    if (!confirmTwice(`Delete batch "${b.name}"?`)) return;
    remove.mutate(b.id, { onSuccess: () => toast.success("Batch deleted"), onError: (e) => toast.error(errMessage(e)) });
  };

  return (
    <div>
      <PageHeader
        title="Batches"
        subtitle="Class batches — weekdays & timings for each course"
        actions={<Button onClick={() => { setEditing(null); setOpen(true); }}><Plus className="h-4 w-4" /> New Batch</Button>}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {batches?.map((b) => (
          <Card key={b.id}>
            <CardContent className="pt-5">
              <div className="flex items-start justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: `${b.course?.color ?? "#6366f1"}20`, color: b.course?.color ?? "#6366f1" }}>
                  <CalendarDays className="h-5 w-5" />
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon-sm" onClick={() => { setEditing(b); setOpen(true); }}><Pencil className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon-sm" className="text-destructive" onClick={() => onDelete(b)}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </div>
              <h3 className="mt-3 font-semibold">{b.name}</h3>
              <p className="text-sm text-muted-foreground">{b.course?.name ?? "Any course"}</p>
              <div className="mt-3 flex flex-wrap gap-1">
                {WEEKDAYS.map((d) => (
                  <span key={d} className={cn("rounded px-1.5 py-0.5 text-[11px] font-medium", b.days.includes(d) ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground/50")}>
                    {WEEKDAY_LABEL[d]}
                  </span>
                ))}
              </div>
              {(b.startTime || b.endTime) && (
                <p className="mt-3 flex items-center gap-1.5 text-sm"><Clock className="h-4 w-4 text-muted-foreground" /> {b.startTime}{b.endTime ? ` – ${b.endTime}` : ""}</p>
              )}
              {!b.isActive && <Badge variant="secondary" className="mt-2">Inactive</Badge>}
            </CardContent>
          </Card>
        ))}
      </div>
      {!batches?.length && <EmptyState icon={CalendarDays} title="No batches yet" description="Create your first batch with weekdays and timing." />}

      <BatchDialog open={open} onOpenChange={setOpen} batch={editing} />
    </div>
  );
}

function BatchDialog({ open, onOpenChange, batch }: { open: boolean; onOpenChange: (o: boolean) => void; batch: Batch | null }) {
  const { create, update } = useBatchMutations();
  const { data: courses } = useCourses();
  const [name, setName] = useState("");
  const [courseId, setCourseId] = useState("");
  const [days, setDays] = useState<string[]>([]);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");

  useEffect(() => {
    if (!open) return;
    setName(batch?.name ?? "");
    setCourseId(batch?.courseId ?? "");
    setDays(batch?.days ?? []);
    setStartTime(batch?.startTime ?? "");
    setEndTime(batch?.endTime ?? "");
  }, [open, batch]);

  const toggleDay = (d: string) => setDays((s) => (s.includes(d) ? s.filter((x) => x !== d) : [...s, d]));

  const submit = async () => {
    if (!name.trim()) return toast.error("Batch name required");
    const data = { name, courseId: courseId || null, days, startTime: startTime || null, endTime: endTime || null };
    try {
      if (batch) await update.mutateAsync({ id: batch.id, data });
      else await create.mutateAsync(data);
      toast.success(batch ? "Batch updated" : "Batch created");
      onOpenChange(false);
    } catch (e) {
      toast.error(errMessage(e));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>{batch ? "Edit Batch" : "New Batch"}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5"><Label>Batch Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Morning JEE 7-9 AM" /></div>
          <div className="space-y-1.5">
            <Label>Course</Label>
            <Select value={courseId} onValueChange={setCourseId}>
              <SelectTrigger><SelectValue placeholder="Any course" /></SelectTrigger>
              <SelectContent>{courses?.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Days of the week</Label>
            <div className="flex flex-wrap gap-2">
              {WEEKDAYS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => toggleDay(d)}
                  className={cn("h-9 w-11 rounded-lg border text-sm font-medium transition-colors", days.includes(d) ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-accent")}
                >
                  {WEEKDAY_LABEL[d]}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>Start Time</Label><Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>End Time</Label><Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} /></div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={create.isPending || update.isPending}>
            {create.isPending || update.isPending ? "Saving…" : batch ? "Save" : "Create"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
