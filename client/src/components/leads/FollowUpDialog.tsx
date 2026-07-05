import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useFollowUpMutations } from "@/hooks/useData";
import { PRIORITIES } from "@/types/enums";
import { errMessage } from "@/lib/api";
import { toast } from "sonner";

export function FollowUpDialog({
  open,
  onOpenChange,
  leadId,
  title = "Schedule Follow-up",
  dateLabel = "Date",
  defaultNotes = "",
  onScheduled,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  leadId: string;
  title?: string;
  dateLabel?: string;
  defaultNotes?: string;
  onScheduled?: () => void;
}) {
  const { create } = useFollowUpMutations();
  const [scheduledAt, setScheduledAt] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [notes, setNotes] = useState("");

  // Fresh defaults each time the dialog opens (so demo vs. follow-up read right).
  useEffect(() => {
    if (open) {
      setScheduledAt("");
      setPriority("MEDIUM");
      setNotes(defaultNotes);
    }
  }, [open, defaultNotes]);

  const submit = async () => {
    if (!scheduledAt) return toast.error("Pick a date");
    try {
      // Store at local midday so the follow-up always lands on the chosen day.
      await create.mutateAsync({ leadId, scheduledAt: new Date(`${scheduledAt}T12:00:00`).toISOString(), priority: priority as never, notes });
      toast.success("Date saved");
      onScheduled?.(); // apply any pending stage change now that a date exists
      onOpenChange(false);
    } catch (e) {
      toast.error(errMessage(e));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>{dateLabel}</Label>
            <Input type="date" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Priority</Label>
            <Select value={priority} onValueChange={setPriority}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PRIORITIES.map((p) => (
                  <SelectItem key={p} value={p}>
                    {p[0] + p.slice(1).toLowerCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Notes</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What to discuss…" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={create.isPending}>
            Schedule
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
