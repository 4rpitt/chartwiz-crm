import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCourses, useSources, useUserOptions } from "@/hooks/useMeta";
import { useCreateLead, useUpdateLead } from "@/hooks/useLeads";
import { isValidPhone } from "@/lib/phone";
import { LEAD_STAGES, PRIORITIES, STAGE_META } from "@/types/enums";
import type { Lead } from "@/types";
import { errMessage } from "@/lib/api";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  lead?: Lead | null;
}

type FormValues = Record<string, string>;

export function LeadFormDialog({ open, onOpenChange, lead }: Props) {
  const isEdit = !!lead;
  const { data: courses } = useCourses();
  const { data: sources } = useSources();
  const { data: users } = useUserOptions();
  const create = useCreateLead();
  const update = useUpdateLead();

  const { register, handleSubmit, reset, setValue, watch } = useForm<FormValues>();

  useEffect(() => {
    if (open) {
      reset({
        studentName: lead?.studentName ?? "",
        phone: lead?.phone ?? "",
        emergencyContact: lead?.emergencyContact ?? "",
        email: lead?.email ?? "",
        city: lead?.city ?? "",
        state: lead?.state ?? "",
        courseId: lead?.courseId ?? "",
        sourceId: lead?.sourceId ?? "",
        qualification: lead?.qualification ?? "",
        remarks: lead?.remarks ?? "",
        assignedToId: lead?.assignedToId ?? "",
        priority: lead?.priority ?? "MEDIUM",
        stage: lead?.stage ?? "NEW",
      });
    }
  }, [open, lead, reset]);

  const onSubmit = async (values: FormValues) => {
    if (!isValidPhone(values.phone ?? "")) return toast.error("Phone number must be exactly 10 digits");
    if (values.emergencyContact && !isValidPhone(values.emergencyContact)) return toast.error("Emergency contact must be exactly 10 digits");
    const payload: Record<string, unknown> = { ...values };
    Object.keys(payload).forEach((k) => {
      if (payload[k] === "" || payload[k] === undefined) payload[k] = null;
    });
    payload.studentName = values.studentName;
    payload.phone = values.phone;
    try {
      if (isEdit && lead) {
        await update.mutateAsync({ id: lead.id, data: payload });
        toast.success("Lead updated");
      } else {
        await create.mutateAsync(payload);
        toast.success("Lead created");
      }
      onOpenChange(false);
    } catch (e) {
      toast.error(errMessage(e));
    }
  };

  const Field = ({ name, label, type = "text", placeholder, required }: { name: string; label: string; type?: string; placeholder?: string; required?: boolean }) => (
    <div className="space-y-1.5">
      <Label htmlFor={name}>
        {label} {required && <span className="text-destructive">*</span>}
      </Label>
      <Input id={name} type={type} placeholder={placeholder} {...register(name, { required })} />
    </div>
  );

  const SelectField = ({ name, label, options, placeholder }: { name: string; label: string; options: { value: string; label: string }[]; placeholder?: string }) => (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Select value={watch(name) || ""} onValueChange={(v) => setValue(name, v)}>
        <SelectTrigger>
          <SelectValue placeholder={placeholder ?? "Select"} />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Lead" : "New Lead"}</DialogTitle>
          <DialogDescription>{isEdit ? `Update ${lead?.code}` : "Capture a new lead from any source."}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field name="studentName" label="Student Name" placeholder="Full name" required />
            <Field name="phone" label="Phone No" placeholder="9876543210" required />
            <Field name="emergencyContact" label="Emergency Contact No" placeholder="Alternate / guardian number" />
            <Field name="email" label="Email" type="email" placeholder="name@example.com" />
            <Field name="city" label="City" />
            <Field name="state" label="State" />
            <SelectField name="courseId" label="Course Interested" options={(courses ?? []).map((c) => ({ value: c.id, label: c.name }))} />
            <SelectField name="sourceId" label="Lead Source" options={(sources ?? []).map((s) => ({ value: s.id, label: s.name }))} />
            <Field name="qualification" label="Educational Qualification" placeholder="e.g. B.Com, Engineer, Student" />
          </section>

          <div className="space-y-1.5">
            <Label htmlFor="remarks">Remark</Label>
            <Textarea id="remarks" placeholder="Notes about this lead…" {...register("remarks")} />
          </div>

          {isEdit && (
            <section className="grid grid-cols-1 gap-4 border-t border-border pt-4 sm:grid-cols-3">
              <SelectField name="assignedToId" label="Assign Counselor" options={(users ?? []).map((u) => ({ value: u.id, label: u.name }))} />
              <SelectField name="priority" label="Priority" options={PRIORITIES.map((p) => ({ value: p, label: p[0] + p.slice(1).toLowerCase() }))} />
              <SelectField name="stage" label="Stage" options={LEAD_STAGES.map((s) => ({ value: s, label: STAGE_META[s].label }))} />
            </section>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={create.isPending || update.isPending}>
              {isEdit ? "Save Changes" : "Create Lead"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
