import { useState } from "react";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import { UploadCloud, FileSpreadsheet, ArrowRight, CheckCircle2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api, errMessage } from "@/lib/api";
import { useCourses, useSources } from "@/hooks/useMeta";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export interface ImportField {
  key: string;
  label: string;
  required?: boolean;
  /** "course" → resolve column value to courseId by name; "source" → sourceId. */
  resolve?: "course" | "source";
}

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  noun: string; // "leads" | "students"
  endpoint: string; // "/leads/import" | "/students/import"
  fields: ImportField[];
  invalidate: string[]; // query keys to refetch
}

type Row = Record<string, string>;

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

// header aliases → field key
const ALIASES: Record<string, string[]> = {
  studentName: ["name", "student", "studentname", "fullname", "candidate"],
  name: ["name", "student", "studentname", "fullname", "candidate"],
  phone: ["phone", "mobile", "contact", "phoneno", "number", "mobileno", "contactno", "whatsapp"],
  altPhone: ["altphone", "alternate", "alternatephone", "phone2", "secondaryphone"],
  emergencyContact: ["emergency", "emergencycontact", "emergencyno"],
  email: ["email", "emailaddress", "mail"],
  parentName: ["parent", "guardian", "father", "fathername", "parentname"],
  className: ["class", "grade", "std", "standard"],
  school: ["school", "college", "institute"],
  board: ["board"],
  qualification: ["qualification", "education", "educationalqualification", "degree"],
  city: ["city", "town"],
  state: ["state"],
  address: ["address", "addr"],
  postalCode: ["postal", "pincode", "pin", "zip", "postalcode"],
  aadhaarNo: ["aadhaar", "aadhar", "aadhaarno", "adhaar"],
  gender: ["gender", "sex"],
  nationality: ["nationality"],
  dateOfBirth: ["dob", "dateofbirth", "birthdate", "birth"],
  batch: ["batch"],
  preferredProgram: ["program", "mode", "preferredprogram", "onlineoffline"],
  fatherName: ["father", "fathername"],
  fatherContact: ["fathercontact", "fatherphone", "fatherno"],
  motherName: ["mother", "mothername"],
  motherContact: ["mothercontact", "motherphone", "motherno"],
  guardianName: ["guardian", "guardianname"],
  guardianContact: ["guardiancontact", "guardianphone"],
  emergencyName: ["emergencyname"],
  course: ["course", "courseinterested", "program", "batchcourse"],
  source: ["source", "leadsource", "reference", "from"],
  remarks: ["remark", "remarks", "notes", "note", "comment", "comments", "description"],
};

export function DataImportDialog({ open, onOpenChange, title, noun, endpoint, fields, invalidate }: Props) {
  const qc = useQueryClient();
  const { data: courses } = useCourses();
  const { data: sources } = useSources();
  const [step, setStep] = useState<"upload" | "map" | "result">("upload");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [result, setResult] = useState<{ imported: number; skipped: number; total: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setStep("upload");
    setHeaders([]);
    setRows([]);
    setMapping({});
    setResult(null);
  };

  const autoMap = (hdrs: string[]) => {
    const m: Record<string, string> = {};
    for (const f of fields) {
      const aliases = ALIASES[f.key] ?? [norm(f.key)];
      const found = hdrs.find((h) => aliases.includes(norm(h))) ?? hdrs.find((h) => aliases.some((a) => norm(h).includes(a)));
      if (found) m[f.key] = found;
    }
    setMapping(m);
  };

  const onFile = (file: File) => {
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (ext === "csv") {
      Papa.parse<Row>(file, {
        header: true,
        skipEmptyLines: true,
        complete: (res) => {
          const hdrs = (res.meta.fields ?? []).filter(Boolean);
          setHeaders(hdrs);
          setRows(res.data);
          autoMap(hdrs);
          setStep("map");
        },
      });
    } else {
      const reader = new FileReader();
      reader.onload = (e) => {
        const wb = XLSX.read(e.target?.result, { type: "binary" });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json<Row>(sheet, { defval: "" });
        const hdrs = Object.keys(json[0] ?? {});
        setHeaders(hdrs);
        setRows(json);
        autoMap(hdrs);
        setStep("map");
      };
      reader.readAsBinaryString(file);
    }
  };

  const resolveId = (kind: "course" | "source", value: string): string | null => {
    const v = norm(value);
    if (!v) return null;
    const list = kind === "course" ? courses ?? [] : sources ?? [];
    const hit = list.find((x) => norm(x.name) === v) ?? list.find((x) => norm(x.name).includes(v) || v.includes(norm(x.name)));
    return hit?.id ?? null;
  };

  const usedColumns = () => new Set(Object.values(mapping).filter(Boolean));

  const buildRows = () => {
    const used = usedColumns();
    const requiredKeys = fields.filter((f) => f.required).map((f) => f.key);
    return rows
      .map((r) => {
        const out: Record<string, string> = {};
        const extras: string[] = [];
        for (const f of fields) {
          const col = mapping[f.key];
          if (!col) continue;
          const value = String(r[col] ?? "").trim();
          if (!value) continue;
          if (f.resolve) {
            const id = resolveId(f.resolve, value);
            if (id) out[f.resolve === "course" ? "courseId" : "sourceId"] = id;
            else extras.push(`${f.label}: ${value}`); // couldn't match → keep as note
          } else {
            out[f.key] = value;
          }
        }
        // any column not mapped to a field → fold into remarks
        for (const h of headers) {
          if (used.has(h)) continue;
          const value = String(r[h] ?? "").trim();
          if (value) extras.push(`${h}: ${value}`);
        }
        if (extras.length) out.remarks = [out.remarks, ...extras].filter(Boolean).join(" | ");
        return out;
      })
      .filter((r) => requiredKeys.every((k) => r[k]));
  };

  const doImport = async () => {
    setBusy(true);
    try {
      const { data } = await api.post(endpoint, { rows: buildRows(), skipDuplicates: true });
      setResult(data);
      setStep("result");
      invalidate.forEach((key) => qc.invalidateQueries({ queryKey: [key] }));
      toast.success(`Imported ${data.imported} ${noun}`);
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const validCount = buildRows().length;

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) reset(); onOpenChange(o); }}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Upload an Excel or CSV file. Columns are matched automatically; anything extra is saved into Remarks. Missing fields are left empty.</DialogDescription>
        </DialogHeader>

        {step === "upload" && (
          <label
            className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border py-14 transition-colors hover:border-primary hover:bg-accent/40"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files[0]) onFile(e.dataTransfer.files[0]); }}
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"><UploadCloud className="h-7 w-7" /></div>
            <div className="text-center">
              <p className="font-medium">Drag &amp; drop or click to upload</p>
              <p className="text-sm text-muted-foreground">.xlsx, .xls, .csv</p>
            </div>
            <input type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
          </label>
        )}

        {step === "map" && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 rounded-lg bg-muted/50 p-3 text-sm">
              <FileSpreadsheet className="h-5 w-5 text-primary" />
              <span>{rows.length} rows • {headers.length} columns detected. Adjust any mapping below.</span>
            </div>
            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {fields.map((f) => (
                <div key={f.key} className="grid grid-cols-2 items-center gap-3">
                  <span className="text-sm font-medium">{f.label}{f.required && <span className="text-destructive"> *</span>}</span>
                  <Select value={mapping[f.key] ?? "NONE"} onValueChange={(v) => setMapping((m) => ({ ...m, [f.key]: v === "NONE" ? "" : v }))}>
                    <SelectTrigger className="h-8"><SelectValue placeholder="— skip —" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NONE">— skip —</SelectItem>
                      {headers.map((h) => <SelectItem key={h} value={h}>{h}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>
            <div className="rounded-lg border border-border p-3 text-sm">
              <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-success" /> {validCount} valid rows ready. Unmapped columns → Remarks.</span>
            </div>
          </div>
        )}

        {step === "result" && result && (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-success/10 text-success"><CheckCircle2 className="h-8 w-8" /></div>
            <div>
              <p className="text-lg font-semibold">Import complete</p>
              <p className="text-sm text-muted-foreground">{result.imported} imported • {result.skipped} skipped • {result.total} total</p>
            </div>
          </div>
        )}

        <DialogFooter>
          {step === "map" && (
            <>
              <Button variant="outline" onClick={() => setStep("upload")}>Back</Button>
              <Button onClick={doImport} disabled={busy || validCount === 0}>Import {validCount} {noun} <ArrowRight className="h-4 w-4" /></Button>
            </>
          )}
          {step === "result" && <Button onClick={() => { reset(); onOpenChange(false); }}>Done</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
