import { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useStudentMutations, useBatches } from "@/hooks/useData";
import { useCourses } from "@/hooks/useMeta";
import { PROGRAMS, PAYMENT_MODES } from "@/types/enums";
import { toInputDate } from "@/lib/format";
import { errMessage } from "@/lib/api";
import { sanitizePhone, isValidPhone } from "@/lib/phone";
import { toast } from "sonner";

const empty = {
  name: "", phone: "", email: "", parentName: "", city: "", state: "",
  courseId: "", batch: "", preferredProgram: "", aadhaarSubmitted: false,
  joinedAt: toInputDate(new Date()),
  totalFee: "", discount: "", initialPayment: "", paymentMode: "CASH",
};

/** Module-level field so it is NOT recreated on every keystroke (that caused focus loss). */
function Fld({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <Label>
        {label} {required && <span className="text-destructive">*</span>}
      </Label>
      <Input type={type} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function AddStudentDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { create } = useStudentMutations();
  const { data: courses } = useCourses();
  const [f, setF] = useState({ ...empty });
  const { data: batches } = useBatches(f.courseId || undefined);
  const upd = (k: string, v: string) => setF((s) => ({ ...s, [k]: v }));

  // Start fresh each time the dialog opens (don't keep stale text after cancel).
  useEffect(() => {
    if (open) setF({ ...empty, joinedAt: toInputDate(new Date()) });
  }, [open]);

  const submit = async () => {
    if (!f.name.trim() || !f.phone.trim()) return toast.error("Name and phone are required");
    if (!isValidPhone(f.phone)) return toast.error("Phone number must be exactly 10 digits");
    const payload: Record<string, unknown> = {
      name: f.name, phone: f.phone, email: f.email || null, parentName: f.parentName || null,
      city: f.city || null, state: f.state || null, courseId: f.courseId || null,
      batch: f.batch || null, preferredProgram: f.preferredProgram || null,
      aadhaarSubmitted: f.aadhaarSubmitted,
      joinedAt: f.joinedAt || null,
    };
    if (f.courseId && f.totalFee !== "") {
      payload.totalFee = Number(f.totalFee);
      payload.discount = f.discount ? Number(f.discount) : 0;
      payload.paymentMode = f.paymentMode;
      if (f.initialPayment) payload.initialPayment = Number(f.initialPayment);
    }
    try {
      await create.mutateAsync(payload);
      toast.success("Student added");
      onOpenChange(false);
      setF({ ...empty });
    } catch (e) {
      toast.error(errMessage(e));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Student</DialogTitle>
          <DialogDescription>Add an existing / old student directly. Full personal, parent &amp; emergency details can be filled from the student's Admission Form after saving.</DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Fld label="Full Name" value={f.name} onChange={(v) => upd("name", v)} required placeholder="Student name" />
            <Fld label="Phone No" value={f.phone} onChange={(v) => upd("phone", sanitizePhone(v))} required placeholder="9876543210" />
            <Fld label="Email" type="email" value={f.email} onChange={(v) => upd("email", v)} />
            <Fld label="Parent / Guardian Name" value={f.parentName} onChange={(v) => upd("parentName", v)} />
            <Fld label="City" value={f.city} onChange={(v) => upd("city", v)} />
            <Fld label="State" value={f.state} onChange={(v) => upd("state", v)} />
            <Fld label="Joined / Admission Date" type="date" value={f.joinedAt} onChange={(v) => upd("joinedAt", v)} />
            <div className="space-y-1.5">
              <Label>Program</Label>
              <Select value={f.preferredProgram} onValueChange={(v) => upd("preferredProgram", v)}>
                <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent>{PROGRAMS.map((p) => <SelectItem key={p} value={p}>{p[0] + p.slice(1).toLowerCase()}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2 sm:col-span-2">
              <div>
                <Label>Aadhaar card submitted?</Label>
                <p className="text-xs text-muted-foreground">Did the student hand in their Aadhaar card?</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">{f.aadhaarSubmitted ? "Yes" : "No"}</span>
                <Switch checked={f.aadhaarSubmitted} onCheckedChange={(c) => setF((s) => ({ ...s, aadhaarSubmitted: c }))} />
              </div>
            </div>
          </section>

          <section className="space-y-4 rounded-lg border border-border p-4">
            <p className="text-sm font-semibold">Course &amp; Fees <span className="font-normal text-muted-foreground">(optional)</span></p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Course</Label>
                <Select value={f.courseId} onValueChange={(v) => upd("courseId", v)}>
                  <SelectTrigger><SelectValue placeholder="Select course" /></SelectTrigger>
                  <SelectContent>{courses?.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Batch</Label>
                <Select value={f.batch} onValueChange={(v) => upd("batch", v)}>
                  <SelectTrigger><SelectValue placeholder={batches?.length ? "Select batch" : "No batches — create in Batches"} /></SelectTrigger>
                  <SelectContent>{batches?.map((b) => <SelectItem key={b.id} value={b.name}>{b.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <Fld label="Total Fee" type="number" value={f.totalFee} onChange={(v) => upd("totalFee", v)} />
              <Fld label="Discount" type="number" value={f.discount} onChange={(v) => upd("discount", v)} />
              <Fld label="Amount Paid Now" type="number" value={f.initialPayment} onChange={(v) => upd("initialPayment", v)} />
              <div className="space-y-1.5">
                <Label>Payment Mode</Label>
                <Select value={f.paymentMode} onValueChange={(v) => upd("paymentMode", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{PAYMENT_MODES.map((m) => <SelectItem key={m} value={m}>{m.replace(/_/g, " ")}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">Enter a course + total fee to track fees &amp; pending balance. Leave blank to add just the student.</p>
          </section>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={create.isPending}>{create.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Add Student</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
