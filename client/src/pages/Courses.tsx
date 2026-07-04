import { useState, useEffect } from "react";
import { Plus, BookOpen, Pencil, Users2, GraduationCap, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { BulkBar } from "@/components/common/BulkBar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useCourses, useCrud } from "@/hooks/useMeta";
import { useSelection } from "@/hooks/useSelection";
import { useAuth } from "@/store/auth";
import { confirmTwice } from "@/lib/confirm";
import { bulkDelete } from "@/lib/bulk";
import { currency } from "@/lib/format";
import { errMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import type { Course } from "@/types";
import { toast } from "sonner";

const COLORS = ["#6366f1", "#10b981", "#f59e0b", "#0ea5e9", "#ef4444", "#8b5cf6", "#ec4899", "#14b8a6"];

export default function Courses() {
  const { data: courses } = useCourses();
  const { user } = useAuth();
  const { remove } = useCrud("courses", ["courses"]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Course | null>(null);
  const isAdmin = user?.role === "ADMIN";
  const qc = useQueryClient();
  const sel = useSelection();
  const [bulkBusy, setBulkBusy] = useState(false);
  const pageIds = (courses ?? []).map((c) => c.id);

  const bulkRemove = async () => {
    if (!confirmTwice(`Delete ${sel.count} selected course(s)?`)) return;
    setBulkBusy(true);
    const { ok, fail } = await bulkDelete("courses", sel.ids);
    setBulkBusy(false);
    sel.clear();
    qc.invalidateQueries();
    toast.success(`${ok} deleted${fail ? `, ${fail} skipped` : ""}`);
  };

  const onDelete = (c: Course) => {
    const linked = (c._count?.leads ?? 0) + (c._count?.admissions ?? 0) + (c._count?.students ?? 0);
    const msg = linked > 0
      ? `"${c.name}" has ${linked} linked record(s). It will be archived (hidden but history kept). Continue?`
      : `Delete "${c.name}" permanently? This cannot be undone.`;
    if (!confirm(msg)) return;
    remove.mutate(c.id, {
      onSuccess: (res: { archived?: boolean; deleted?: boolean }) =>
        toast.success(res?.archived ? "Course archived" : "Course deleted"),
      onError: (e) => toast.error(errMessage(e)),
    });
  };

  return (
    <div>
      <PageHeader
        title="Courses"
        subtitle="Programs offered by your institute"
        actions={isAdmin && <Button onClick={() => { setEditing(null); setOpen(true); }}><Plus className="h-4 w-4" /> New Course</Button>}
      />
      {isAdmin && <BulkBar count={sel.count} noun="courses" busy={bulkBusy} onDelete={bulkRemove} onClear={sel.clear} />}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {courses?.map((c) => (
          <Card key={c.id} className={cn(!c.isActive && "opacity-60", sel.isSelected(c.id) && "ring-2 ring-primary")}>
            <CardContent className="pt-5">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  {isAdmin && <Checkbox checked={sel.isSelected(c.id)} onCheckedChange={() => sel.toggle(c.id)} aria-label="Select course" />}
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: `${c.color}20`, color: c.color }}>
                    <BookOpen className="h-5 w-5" />
                  </div>
                </div>
                {isAdmin && (
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon-sm" onClick={() => { setEditing(c); setOpen(true); }} title="Edit">
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon-sm" className="text-destructive hover:bg-destructive/10" onClick={() => onDelete(c)} title="Delete">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
              <h3 className="mt-3 flex items-center gap-2 font-semibold">
                {c.name}
                {!c.isActive && <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase text-muted-foreground">Archived</span>}
              </h3>
              {c.description && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{c.description}</p>}
              <p className="mt-3 text-2xl font-bold">{currency(c.fee)}</p>
              <p className="text-xs text-muted-foreground">{c.durationMonths ? `${c.durationMonths} months` : "Duration N/A"}</p>
              <div className="mt-3 flex gap-3 border-t border-border pt-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><Users2 className="h-3.5 w-3.5" /> {c._count?.leads ?? 0} leads</span>
                <span className="flex items-center gap-1"><GraduationCap className="h-3.5 w-3.5" /> {c._count?.students ?? 0} students</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      {isAdmin && <CourseDialog open={open} onOpenChange={setOpen} course={editing} />}
    </div>
  );
}

function CourseDialog({ open, onOpenChange, course }: { open: boolean; onOpenChange: (o: boolean) => void; course: Course | null }) {
  const { create, update } = useCrud("courses", ["courses"]);
  const [name, setName] = useState("");
  const [fee, setFee] = useState(0);
  const [durationMonths, setDuration] = useState(0);
  const [description, setDescription] = useState("");
  const [color, setColor] = useState(COLORS[0]);
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    if (!open) return;
    setName(course?.name ?? "");
    setFee(course?.fee ?? 0);
    setDuration(course?.durationMonths ?? 0);
    setDescription(course?.description ?? "");
    setColor(course?.color ?? COLORS[0]);
    setIsActive(course?.isActive ?? true);
  }, [open, course]);

  const submit = async () => {
    if (!name.trim()) return toast.error("Name required");
    const data = { name, fee, durationMonths, description, color, isActive };
    try {
      if (course) await update.mutateAsync({ id: course.id, data });
      else await create.mutateAsync(data);
      toast.success(course ? "Course updated" : "Course created");
      onOpenChange(false);
    } catch (e) {
      toast.error(errMessage(e));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>{course ? "Edit Course" : "New Course"}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5"><Label>Course Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="JEE Advanced" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>Fee</Label><Input type="number" value={fee} onChange={(e) => setFee(Number(e.target.value))} /></div>
            <div className="space-y-1.5"><Label>Duration (months)</Label><Input type="number" value={durationMonths} onChange={(e) => setDuration(Number(e.target.value))} /></div>
          </div>
          <div className="space-y-1.5"><Label>Description</Label><Textarea value={description} onChange={(e) => setDescription(e.target.value)} /></div>
          <div className="space-y-1.5">
            <Label>Color</Label>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <button key={c} onClick={() => setColor(c)} className={`h-7 w-7 rounded-full ring-2 ring-offset-2 ring-offset-card transition-all ${color === c ? "ring-foreground" : "ring-transparent"}`} style={{ background: c }} />
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between"><Label>Active</Label><Switch checked={isActive} onCheckedChange={setIsActive} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={create.isPending || update.isPending}>
            {create.isPending || update.isPending ? "Saving…" : course ? "Save" : "Create"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
