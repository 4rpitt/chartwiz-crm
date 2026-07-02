import { useState } from "react";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import { UploadCloud, FileSpreadsheet, ArrowRight, CheckCircle2, AlertTriangle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api, errMessage } from "@/lib/api";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

// Destination fields users can map their columns to.
const FIELDS = [
  { key: "studentName", label: "Student Name *", required: true },
  { key: "parentName", label: "Parent Name" },
  { key: "phone", label: "Phone *", required: true },
  { key: "altPhone", label: "Alternate Phone" },
  { key: "email", label: "Email" },
  { key: "className", label: "Class" },
  { key: "school", label: "School" },
  { key: "board", label: "Board" },
  { key: "city", label: "City" },
  { key: "state", label: "State" },
  { key: "remarks", label: "Remarks" },
];

type Row = Record<string, string>;

export function ImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const qc = useQueryClient();
  const [step, setStep] = useState<"upload" | "map" | "result">("upload");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [duplicatePhones, setDuplicatePhones] = useState<string[]>([]);
  const [result, setResult] = useState<{ imported: number; skipped: number; total: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setStep("upload");
    setHeaders([]);
    setRows([]);
    setMapping({});
    setDuplicatePhones([]);
    setResult(null);
  };

  const autoMap = (hdrs: string[]) => {
    const m: Record<string, string> = {};
    for (const f of FIELDS) {
      const found = hdrs.find((h) => h.toLowerCase().replace(/[^a-z]/g, "").includes(f.key.toLowerCase().replace(/[^a-z]/g, "")));
      if (found) m[f.key] = found;
    }
    // common aliases
    const alias: Record<string, string[]> = { studentName: ["name", "student"], phone: ["mobile", "contact", "number"], parentName: ["parent", "guardian"] };
    for (const [field, aliases] of Object.entries(alias)) {
      if (!m[field]) {
        const found = hdrs.find((h) => aliases.some((a) => h.toLowerCase().includes(a)));
        if (found) m[field] = found;
      }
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
          const hdrs = res.meta.fields ?? [];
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

  const mappedRows = () =>
    rows
      .map((r) => {
        const out: Row = {};
        for (const [field, col] of Object.entries(mapping)) {
          if (col) out[field] = String(r[col] ?? "").trim();
        }
        return out;
      })
      .filter((r) => r.studentName && r.phone);

  const checkDuplicates = async () => {
    const phones = mappedRows().map((r) => r.phone);
    try {
      const { data } = await api.post<{ duplicatePhones: string[] }>("/import/check-duplicates", { phones });
      setDuplicatePhones(data.duplicatePhones);
    } catch {
      /* ignore */
    }
  };

  const proceedToMap = async () => {
    await checkDuplicates();
  };

  const doImport = async () => {
    setBusy(true);
    try {
      const { data } = await api.post("/leads/import", { rows: mappedRows(), skipDuplicates: true });
      setResult(data);
      setStep("result");
      qc.invalidateQueries({ queryKey: ["leads"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(`Imported ${data.imported} leads`);
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const valid = FIELDS.filter((f) => f.required).every((f) => mapping[f.key]);
  const validCount = mappedRows().length;

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Import Leads</DialogTitle>
          <DialogDescription>Upload a CSV or Excel file. Map columns, then preview before importing.</DialogDescription>
        </DialogHeader>

        {step === "upload" && (
          <label
            className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border py-14 transition-colors hover:border-primary hover:bg-accent/40"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (e.dataTransfer.files[0]) onFile(e.dataTransfer.files[0]);
            }}
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <UploadCloud className="h-7 w-7" />
            </div>
            <div className="text-center">
              <p className="font-medium">Drag & drop or click to upload</p>
              <p className="text-sm text-muted-foreground">.csv, .xlsx, .xls — phone & student name required</p>
            </div>
            <input type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
          </label>
        )}

        {step === "map" && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 rounded-lg bg-muted/50 p-3 text-sm">
              <FileSpreadsheet className="h-5 w-5 text-primary" />
              <span>{rows.length} rows detected • {headers.length} columns</span>
            </div>
            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {FIELDS.map((f) => (
                <div key={f.key} className="grid grid-cols-2 items-center gap-3">
                  <span className="text-sm font-medium">{f.label}</span>
                  <Select value={mapping[f.key] ?? "NONE"} onValueChange={(v) => setMapping((m) => ({ ...m, [f.key]: v === "NONE" ? "" : v }))}>
                    <SelectTrigger className="h-8">
                      <SelectValue placeholder="— skip —" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NONE">— skip —</SelectItem>
                      {headers.map((h) => (
                        <SelectItem key={h} value={h}>
                          {h}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border p-3 text-sm">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-success" /> {validCount} valid rows
              </span>
              {duplicatePhones.length > 0 && (
                <span className="flex items-center gap-2 text-amber-600">
                  <AlertTriangle className="h-4 w-4" /> {duplicatePhones.length} duplicates (will skip)
                </span>
              )}
            </div>
          </div>
        )}

        {step === "result" && result && (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-success/10 text-success">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <div>
              <p className="text-lg font-semibold">Import complete</p>
              <p className="text-sm text-muted-foreground">
                {result.imported} imported • {result.skipped} skipped • {result.total} total
              </p>
            </div>
          </div>
        )}

        <DialogFooter>
          {step === "map" && (
            <>
              <Button variant="outline" onClick={() => setStep("upload")}>
                Back
              </Button>
              <Button variant="outline" onClick={proceedToMap}>
                Check Duplicates
              </Button>
              <Button onClick={doImport} disabled={!valid || busy || validCount === 0}>
                Import {validCount} Leads <ArrowRight className="h-4 w-4" />
              </Button>
            </>
          )}
          {step === "result" && (
            <Button
              onClick={() => {
                reset();
                onOpenChange(false);
              }}
            >
              Done
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
