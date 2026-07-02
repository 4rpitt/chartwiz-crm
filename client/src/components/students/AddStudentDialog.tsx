import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useStudentMutations } from "@/hooks/useData";
import { useCourses } from "@/hooks/useMeta";
import { PROGRAMS, PAYMENT_MODES } from "@/types/enums";
import { toInputDate } from "@/lib/format";
import { errMessage } from "@/lib/api";
import { toast } from "sonner";

const empty = {
  name: "", phone: "", email: "", parentName: "", city: "", state: "",
  courseId: "", batch: "", preferredProgram: "",
  joinedAt: toInputDate(new Date()),
  totalFee: "", discount: "", initialPayment: "", paymentMode: "CASH",
};

export function AddStudentDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { create } = useStudentMutations();
  const { data: courses } = useCourses();
  const [f, setF] = useState({ ...empty });
  const upd = (k: string, v: string) => setF((s) => ({ ...s, [k]: v }));

  const submit = async () => {
    if (!f.name.trim() || !f.phone.trim()) return toast.error("Name and phone are required");
    const payload: Record<string, unknown> = {
      name: f.name, phone: f.phone, email: f.email || null, parentName: f.parentName || null,
      city: f.city || null, state: f.state || null, courseId: f.courseId || null,
      batch: f.batch || null, preferredProgram: f.preferredProgram || null,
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

  const T = ({ k, label, type = "text", ph, req }: { k: keyof typeof empty; label: string; type?: string; ph?: string; req?: boolean }) => (
    <div className="space-y-1.5">
      <Label>{label} {req && <span className="text-destructive">*</span>}</Label>
      <Input type={type} value={f[k]} placeholder={ph} onChange={(e) => upd(k, e.target.value)} />
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Student</DialogTitle>
          <DialogDescription>Add an existing / old student directly. Full personal, parent & emergency details can be filled from the student's Admission Form after saving.</DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <T k="name" label="Full Name" req ph="Student name" />
            <T k="phone" label="Phone No" req ph="9876543210" />
            <T k="email" label="Email" type="email" />
            <T k="parentName" label="Parent / Guardian Name" />
            <T k="city" label="City" />
            <T k="state" label="State" />
            <T k="joinedAt" label="Joined / Admission Date" type="date" />
            <div className="space-y-1.5">
              <Label>Program</Label>
              <Select value={f.preferredProgram} onValueChange={(v) => upd("preferredProgram", v)}>
                <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent>{PROGRAMS.map((p) => <SelectItem key={p} value={p}>{p[0] + p.slice(1).toLowerCase()}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </section>

          <section className="space-y-4 rounded-lg border border-border p-4">
            <p className="text-sm font-semibold">Course & Fees <span className="font-normal text-muted-foreground">(optional)</span></p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Course</Label>
                <Select value={f.courseId} onValueChange={(v) => upd("courseId", v)}>
                  <SelectTrigger><SelectValue placeholder="Select course" /></SelectTrigger>
                  <SelectContent>{courses?.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <T k="batch" label="Batch" ph="2026 Morning" />
              <T k="totalFee" label="Total Fee" type="number" />
              <T k="discount" label="Discount" type="number" />
              <T k="initialPayment" label="Amount Paid Now" type="number" />
              <div className="space-y-1.5">
                <Label>Payment Mode</Label>
                <Select value={f.paymentMode} onValueChange={(v) => upd("paymentMode", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{PAYMENT_MODES.map((m) => <SelectItem key={m} value={m}>{m.replace(/_/g, " ")}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">Enter a course + total fee to track fees & pending balance. Leave blank to add just the student.</p>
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
