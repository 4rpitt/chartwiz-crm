import { useEffect, useRef, useState } from "react";
import { Camera, Loader2, User } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useStudentMutations } from "@/hooks/useData";
import { GENDERS, PROGRAMS, STUDENT_STATUSES } from "@/types/enums";
import { toInputDate } from "@/lib/format";
import { errMessage } from "@/lib/api";
import type { Student } from "@/types";
import { toast } from "sonner";

type Form = Record<string, string>;

const FIELDS_TEXT = (k: string) => k; // identity helper for keys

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

export function StudentDetailsDialog({ open, onOpenChange, student }: { open: boolean; onOpenChange: (o: boolean) => void; student: Student }) {
  const { update } = useStudentMutations();
  const [form, setForm] = useState<Form>({});
  const [photo, setPhoto] = useState<string>("");
  const [uploading, setUploading] = useState(false);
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
  }, [open, student]);

  const upd = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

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
    const payload: Record<string, unknown> = { ...form, photoUrl: photo || null };
    // empty strings → null
    Object.keys(payload).forEach((k) => {
      if (payload[k] === "") payload[k] = null;
    });
    payload.dateOfBirth = form.dateOfBirth ? form.dateOfBirth : null;
    try {
      await update.mutateAsync({ id: student.id, data: payload });
      toast.success("Student details saved");
      onOpenChange(false);
    } catch (e) {
      toast.error(errMessage(e));
    }
  };

  const T = ({ k, label, type = "text", placeholder }: { k: string; label: string; type?: string; placeholder?: string }) => (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input type={type} value={form[FIELDS_TEXT(k)] ?? ""} placeholder={placeholder} onChange={(e) => upd(k, e.target.value)} />
    </div>
  );

  const Sel = ({ k, label, options }: { k: string; label: string; options: string[] }) => (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Select value={form[k] || ""} onValueChange={(v) => upd(k, v)}>
        <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
        <SelectContent>
          {options.map((o) => <SelectItem key={o} value={o}>{o[0] + o.slice(1).toLowerCase()}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );

  const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div className="space-y-3">
      <h4 className="rounded-md bg-foreground px-3 py-1.5 text-sm font-semibold text-background">{title}</h4>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
    </div>
  );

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
            <T k="name" label="Full Name" />
            <T k="dateOfBirth" label="Date of Birth" type="date" />
            <Sel k="gender" label="Gender" options={[...GENDERS]} />
            <T k="nationality" label="Nationality" />
            <T k="phone" label="Phone No" />
            <T k="email" label="Email Address" type="email" />
            <div className="sm:col-span-2"><T k="address" label="Address" /></div>
            <T k="city" label="City" />
            <T k="postalCode" label="Postal Code" />
            <T k="aadhaarNo" label="Aadhaar No" />
            <T k="state" label="State" />
          </Section>

          <Section title="2. Course Opted">
            <Sel k="preferredProgram" label="Preferred Program" options={[...PROGRAMS]} />
            <T k="batch" label="Batch" />
            <Sel k="status" label="Status" options={[...STUDENT_STATUSES]} />
          </Section>

          <Section title="3. Parent / Guardian Information">
            <T k="fatherName" label="Father's Name" />
            <T k="fatherOccupation" label="Father's Occupation" />
            <T k="fatherContact" label="Father's Contact No" />
            <T k="motherName" label="Mother's Name" />
            <T k="motherOccupation" label="Mother's Occupation" />
            <T k="motherContact" label="Mother's Contact No" />
            <T k="guardianName" label="Guardian's Name (if applicable)" />
            <T k="guardianRelation" label="Relationship with Student" />
            <T k="guardianContact" label="Guardian Contact No" />
          </Section>

          <Section title="4. Emergency Contact">
            <T k="emergencyName" label="Name" />
            <T k="emergencyRelation" label="Relationship" />
            <T k="emergencyContact" label="Contact No" />
          </Section>

          <div className="space-y-3">
            <h4 className="rounded-md bg-foreground px-3 py-1.5 text-sm font-semibold text-background">5. Additional Information</h4>
            <div className="space-y-1.5">
              <Label>From where did you come to know our institute?</Label>
              <Textarea value={form.howHeard ?? ""} onChange={(e) => upd("howHeard", e.target.value)} placeholder="Social media / friends / Google / website…" />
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
