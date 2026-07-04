import { useEffect, useRef, useState } from "react";
import { Camera, Loader2, User } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useStudentMutations, useBatches } from "@/hooks/useData";
import { GENDERS, PROGRAMS, STUDENT_STATUSES } from "@/types/enums";
import { toInputDate } from "@/lib/format";
import { errMessage } from "@/lib/api";
import { sanitizePhone, isValidPhone } from "@/lib/phone";
import type { Student } from "@/types";
import { toast } from "sonner";

type Form = Record<string, string>;

/** Resizes an image file to a small JPEG data URL so it stays light in the local DB. */
function fileToResizedDataUrl(file: File, max = 480): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas not supported"));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Module-level field components — defined once, so they are NOT recreated on every
// keystroke (recreating them was what made the input lose focus after one character).
function Fld({ label, value, onChange, type = "text", placeholder }: { label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input type={type} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function SelField({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
        <SelectContent>
          {options.map((o) => <SelectItem key={o} value={o}>{o[0] + o.slice(1).toLowerCase()}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <h4 className="rounded-md bg-foreground px-3 py-1.5 text-sm font-semibold text-background">{title}</h4>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
    </div>
  );
}

export function StudentDetailsDialog({ open, onOpenChange, student }: { open: boolean; onOpenChange: (o: boolean) => void; student: Student }) {
  const { update } = useStudentMutations();
  const { data: batches } = useBatches();
  const [form, setForm] = useState<Form>({});
  const [photo, setPhoto] = useState<string>("");
  const [uploading, setUploading] = useState(false);
  const [aadhaarSubmitted, setAadhaarSubmitted] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const s = student as unknown as Record<string, unknown>;
    const init: Form = {};
    [
      "name", "phone", "altPhone", "email", "city", "state", "address", "postalCode",
      "nationality", "gender", "aadhaarNo", "preferredProgram", "batch", "status",
      "fatherName", "fatherOccupation", "fatherContact", "motherName", "motherOccupation",
      "motherContact", "guardianName", "guardianRelation", "guardianContact",
      "emergencyName", "emergencyRelation", "emergencyContact", "howHeard",
    ].forEach((k) => (init[k] = (s[k] as string) ?? ""));
    init.dateOfBirth = toInputDate(student.dateOfBirth);
    setForm(init);
    setPhoto(student.photoUrl ?? "");
    setAadhaarSubmitted(!!student.aadhaarSubmitted);
  }, [open, student]);

  const upd = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const V = (k: string) => form[k] ?? "";

  const onPhoto = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    try {
      setPhoto(await fileToResizedDataUrl(file));
    } catch {
      toast.error("Could not read image");
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    if (form.phone && !isValidPhone(form.phone)) return toast.error("Phone number must be exactly 10 digits");
    const payload: Record<string, unknown> = { ...form, photoUrl: photo || null };
    Object.keys(payload).forEach((k) => {
      if (payload[k] === "") payload[k] = null;
    });
    payload.dateOfBirth = form.dateOfBirth ? form.dateOfBirth : null;
    payload.aadhaarSubmitted = aadhaarSubmitted;
    try {
      await update.mutateAsync({ id: student.id, data: payload });
      toast.success("Student details saved");
      onOpenChange(false);
    } catch (e) {
      toast.error(errMessage(e));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Student Admission Form</DialogTitle>
          <DialogDescription>Complete record for {student.name} ({student.rollNo}).</DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Photo + name */}
          <div className="flex items-center gap-4">
            <div className="flex h-24 w-20 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted">
              {photo ? <img src={photo} alt="student" className="h-full w-full object-cover" /> : <User className="h-8 w-8 text-muted-foreground" />}
            </div>
            <div>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onPhoto(e.target.files?.[0])} />
              <Button type="button" variant="outline" onClick={() => fileRef.current?.click()} disabled={uploading}>
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />} Upload Photo
              </Button>
              {photo && <Button type="button" variant="ghost" className="ml-2 text-destructive" onClick={() => setPhoto("")}>Remove</Button>}
              <p className="mt-1 text-xs text-muted-foreground">Passport-size photo. Stored locally.</p>
            </div>
          </div>

          <Section title="1. Personal Information">
            <Fld label="Full Name" value={V("name")} onChange={(v) => upd("name", v)} />
            <Fld label="Date of Birth" type="date" value={V("dateOfBirth")} onChange={(v) => upd("dateOfBirth", v)} />
            <SelField label="Gender" options={[...GENDERS]} value={V("gender")} onChange={(v) => upd("gender", v)} />
            <Fld label="Nationality" value={V("nationality")} onChange={(v) => upd("nationality", v)} />
            <Fld label="Phone No" value={V("phone")} onChange={(v) => upd("phone", sanitizePhone(v))} />
            <Fld label="Email Address" type="email" value={V("email")} onChange={(v) => upd("email", v)} />
            <div className="sm:col-span-2"><Fld label="Address" value={V("address")} onChange={(v) => upd("address", v)} /></div>
            <Fld label="City" value={V("city")} onChange={(v) => upd("city", v)} />
            <Fld label="Postal Code" value={V("postalCode")} onChange={(v) => upd("postalCode", v)} />
            <Fld label="Aadhaar No" value={V("aadhaarNo")} onChange={(v) => upd("aadhaarNo", v)} />
            <Fld label="State" value={V("state")} onChange={(v) => upd("state", v)} />
            <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2 sm:col-span-2">
              <Label>Aadhaar card submitted?</Label>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">{aadhaarSubmitted ? "Yes" : "No"}</span>
                <Switch checked={aadhaarSubmitted} onCheckedChange={setAadhaarSubmitted} />
              </div>
            </div>
          </Section>

          <Section title="2. Course Opted">
            <SelField label="Preferred Program" options={[...PROGRAMS]} value={V("preferredProgram")} onChange={(v) => upd("preferredProgram", v)} />
            <div className="space-y-1.5">
              <Label>Batch</Label>
              <Select value={V("batch")} onValueChange={(v) => upd("batch", v)}>
                <SelectTrigger><SelectValue placeholder={batches?.length ? "Select batch" : "No batches yet"} /></SelectTrigger>
                <SelectContent>{batches?.map((b) => <SelectItem key={b.id} value={b.name}>{b.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <SelField label="Status" options={[...STUDENT_STATUSES]} value={V("status")} onChange={(v) => upd("status", v)} />
          </Section>

          <Section title="3. Parent / Guardian Information">
            <Fld label="Father's Name" value={V("fatherName")} onChange={(v) => upd("fatherName", v)} />
            <Fld label="Father's Occupation" value={V("fatherOccupation")} onChange={(v) => upd("fatherOccupation", v)} />
            <Fld label="Father's Contact No" value={V("fatherContact")} onChange={(v) => upd("fatherContact", v)} />
            <Fld label="Mother's Name" value={V("motherName")} onChange={(v) => upd("motherName", v)} />
            <Fld label="Mother's Occupation" value={V("motherOccupation")} onChange={(v) => upd("motherOccupation", v)} />
            <Fld label="Mother's Contact No" value={V("motherContact")} onChange={(v) => upd("motherContact", v)} />
            <Fld label="Guardian's Name (if applicable)" value={V("guardianName")} onChange={(v) => upd("guardianName", v)} />
            <Fld label="Relationship with Student" value={V("guardianRelation")} onChange={(v) => upd("guardianRelation", v)} />
            <Fld label="Guardian Contact No" value={V("guardianContact")} onChange={(v) => upd("guardianContact", v)} />
          </Section>

          <Section title="4. Emergency Contact">
            <Fld label="Name" value={V("emergencyName")} onChange={(v) => upd("emergencyName", v)} />
            <Fld label="Relationship" value={V("emergencyRelation")} onChange={(v) => upd("emergencyRelation", v)} />
            <Fld label="Contact No" value={V("emergencyContact")} onChange={(v) => upd("emergencyContact", v)} />
          </Section>

          <div className="space-y-3">
            <h4 className="rounded-md bg-foreground px-3 py-1.5 text-sm font-semibold text-background">5. Additional Information</h4>
            <div className="space-y-1.5">
              <Label>From where did you come to know our institute?</Label>
              <Textarea value={V("howHeard")} onChange={(e) => upd("howHeard", e.target.value)} placeholder="Social media / friends / Google / website…" />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={update.isPending}>{update.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save Details</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
