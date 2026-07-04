import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useCourses } from "@/hooks/useMeta";
import { useBatches } from "@/hooks/useData";
import { useConvertLead } from "@/hooks/useData";
import { PAYMENT_MODES } from "@/types/enums";
import { currency, toInputDate } from "@/lib/format";
import { errMessage } from "@/lib/api";
import type { Lead } from "@/types";
import { toast } from "sonner";

export function ConvertDialog({ open, onOpenChange, lead }: { open: boolean; onOpenChange: (o: boolean) => void; lead: Lead }) {
  const { data: courses } = useCourses();
  const convert = useConvertLead();
  const [courseId, setCourseId] = useState(lead.courseId ?? "");
  const { data: batches } = useBatches(courseId || undefined);
  const [batch, setBatch] = useState("");
  const [admissionDate, setAdmissionDate] = useState(toInputDate(new Date()));
  const [totalFee, setTotalFee] = useState(0);
  const [discount, setDiscount] = useState(0);
  const [paymentMode, setPaymentMode] = useState("CASH");
  const [initialPayment, setInitialPayment] = useState(0);
  const [notes, setNotes] = useState("");
  const [aadhaarSubmitted, setAadhaarSubmitted] = useState(false);

  useEffect(() => {
    const c = courses?.find((x) => x.id === courseId);
    if (c) setTotalFee(c.fee);
  }, [courseId, courses]);

  useEffect(() => {
    if (open) {
      setCourseId(lead.courseId ?? courses?.[0]?.id ?? "");
      setAadhaarSubmitted(false);
    }
  }, [open, lead.courseId, courses]);

  const netFee = Math.max(0, totalFee - discount);

  const submit = async () => {
    if (!courseId) return toast.error("Select a course");
    try {
      await convert.mutateAsync({ leadId: lead.id, courseId, batch, admissionDate, totalFee, discount, paymentMode, initialPayment, notes, aadhaarSubmitted });
      toast.success("Lead converted to student 🎓");
      onOpenChange(false);
    } catch (e) {
      toast.error(errMessage(e));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Convert to Student</DialogTitle>
          <DialogDescription>Create an admission for {lead.studentName}. The lead history is preserved.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Course</Label>
            <Select value={courseId} onValueChange={setCourseId}>
              <SelectTrigger>
                <SelectValue placeholder="Select course" />
              </SelectTrigger>
              <SelectContent>
                {courses?.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} — {currency(c.fee)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Batch</Label>
              <Select value={batch} onValueChange={setBatch}>
                <SelectTrigger><SelectValue placeholder={batches?.length ? "Select batch" : "No batches yet"} /></SelectTrigger>
                <SelectContent>{batches?.map((b) => <SelectItem key={b.id} value={b.name}>{b.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Admission Date</Label>
              <Input type="date" value={admissionDate} onChange={(e) => setAdmissionDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Total Fee</Label>
              <Input type="number" value={totalFee} onChange={(e) => setTotalFee(Number(e.target.value))} />
            </div>
            <div className="space-y-1.5">
              <Label>Discount</Label>
              <Input type="number" value={discount} onChange={(e) => setDiscount(Number(e.target.value))} />
            </div>
            <div className="space-y-1.5">
              <Label>Payment Mode</Label>
              <Select value={paymentMode} onValueChange={setPaymentMode}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_MODES.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m.replace(/_/g, " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Initial Payment</Label>
              <Input type="number" value={initialPayment} onChange={(e) => setInitialPayment(Number(e.target.value))} placeholder="0" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Notes</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Admission notes…" />
          </div>
          <div className="flex items-center justify-between rounded-lg border border-border px-4 py-2.5">
            <Label>Aadhaar card submitted?</Label>
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">{aadhaarSubmitted ? "Yes" : "No"}</span>
              <Switch checked={aadhaarSubmitted} onCheckedChange={setAadhaarSubmitted} />
            </div>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-muted/60 px-4 py-3">
            <span className="text-sm text-muted-foreground">Net Payable</span>
            <span className="text-lg font-bold">{currency(netFee)}</span>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={convert.isPending} variant="success">
            Confirm Admission
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
