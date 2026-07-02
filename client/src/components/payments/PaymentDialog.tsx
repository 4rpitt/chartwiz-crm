import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePaymentMutations } from "@/hooks/useData";
import { PAYMENT_MODES, PAYMENT_STATUSES } from "@/types/enums";
import { errMessage } from "@/lib/api";
import { toInputDate } from "@/lib/format";
import { toast } from "sonner";

export function PaymentDialog({ open, onOpenChange, studentId }: { open: boolean; onOpenChange: (o: boolean) => void; studentId: string }) {
  const { create } = usePaymentMutations();
  const [amount, setAmount] = useState(0);
  const [mode, setMode] = useState("CASH");
  const [status, setStatus] = useState("PAID");
  const [dueAt, setDueAt] = useState("");
  const [notes, setNotes] = useState("");

  const submit = async () => {
    if (amount <= 0) return toast.error("Enter a valid amount");
    try {
      await create.mutateAsync({ studentId, amount, mode: mode as never, status: status as never, dueAt: status === "PENDING" && dueAt ? new Date(dueAt).toISOString() : null, notes });
      toast.success("Payment recorded");
      onOpenChange(false);
      setAmount(0);
      setNotes("");
    } catch (e) {
      toast.error(errMessage(e));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Record Payment</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Amount</Label>
            <Input type="number" value={amount} onChange={(e) => setAmount(Number(e.target.value))} autoFocus />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Mode</Label>
              <Select value={mode} onValueChange={setMode}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{PAYMENT_MODES.map((m) => <SelectItem key={m} value={m}>{m.replace(/_/g, " ")}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{PAYMENT_STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          {status === "PENDING" && (
            <div className="space-y-1.5">
              <Label>Due / Reminder Date</Label>
              <Input type="date" value={dueAt || toInputDate(new Date())} onChange={(e) => setDueAt(e.target.value)} />
              <p className="text-xs text-muted-foreground">You'll be reminded to collect this fee on this date.</p>
            </div>
          )}
          <div className="space-y-1.5">
            <Label>Notes</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Installment 2, etc." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={create.isPending}>Save Payment</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
