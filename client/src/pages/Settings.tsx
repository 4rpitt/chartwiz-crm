import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Building2, Tags, Database, KeyRound, Plus, Trash2, Download, RotateCcw, Save, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useSettings, useSaveSettings, useSources, useCrud } from "@/hooks/useMeta";
import { useBackups, useBackupMutations } from "@/hooks/useData";
import { api, errMessage, downloadFile } from "@/lib/api";
import { useAuth } from "@/store/auth";
import { fmtDateTime } from "@/lib/format";
import { toast } from "sonner";

export default function Settings() {
  const [params] = useSearchParams();
  const { user, authDisabled } = useAuth();
  const tab = params.get("tab") ?? "institute";
  const isAdmin = user?.role === "ADMIN";

  return (
    <div>
      <PageHeader title="Settings" subtitle="Configure your institute and account" />
      <Tabs defaultValue={tab}>
        <TabsList className="flex h-auto flex-wrap justify-start">
          <TabsTrigger value="institute"><Building2 /> Institute</TabsTrigger>
          {isAdmin && <TabsTrigger value="sources"><Tags /> Lead Sources</TabsTrigger>}
          {isAdmin && <TabsTrigger value="database"><Database /> Database & Backup</TabsTrigger>}
          {!authDisabled && isAdmin && <TabsTrigger value="security"><KeyRound /> Security</TabsTrigger>}
        </TabsList>

        <TabsContent value="institute"><InstituteSettings readOnly={!isAdmin} /></TabsContent>
        {isAdmin && <TabsContent value="sources"><SourcesSettings /></TabsContent>}
        {isAdmin && <TabsContent value="database"><DatabaseSettings /></TabsContent>}
        {!authDisabled && isAdmin && <TabsContent value="security"><SecuritySettings /></TabsContent>}
      </Tabs>
    </div>
  );
}

function InstituteSettings({ readOnly }: { readOnly: boolean }) {
  const { data } = useSettings();
  const save = useSaveSettings();
  const [form, setForm] = useState<Record<string, string>>({});

  useEffect(() => {
    if (data) setForm(data as Record<string, string>);
  }, [data]);

  const fields = [
    ["instituteName", "Institute Name"],
    ["phone", "Phone"],
    ["email", "Email"],
    ["address", "Address"],
    ["city", "City"],
    ["state", "State"],
    ["countryCode", "Country Code (for WhatsApp)"],
    ["currencySymbol", "Currency Symbol"],
  ];

  const submit = async () => {
    try {
      await save.mutateAsync(form);
      toast.success("Settings saved");
    } catch (e) {
      toast.error(errMessage(e));
    }
  };

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Institute Profile</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {fields.map(([key, label]) => (
            <div key={key} className="space-y-1.5">
              <Label>{label}</Label>
              <Input value={form[key] ?? ""} disabled={readOnly} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
            </div>
          ))}
        </div>
        {!readOnly && <Button onClick={submit} disabled={save.isPending}><Save className="h-4 w-4" /> Save Changes</Button>}
      </CardContent>
    </Card>
  );
}

function SourcesSettings() {
  const { data: sources } = useSources();
  const { create, remove } = useCrud("sources", ["sources"]);
  const [name, setName] = useState("");

  const add = async () => {
    if (!name.trim()) return;
    await create.mutateAsync({ name: name.trim(), color: "#6366f1" });
    setName("");
    toast.success("Source added");
  };

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Lead Sources</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <div className="flex gap-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Add custom source (e.g. YouTube)" onKeyDown={(e) => e.key === "Enter" && add()} />
          <Button onClick={add}><Plus className="h-4 w-4" /> Add</Button>
        </div>
        <div className="space-y-2">
          {sources?.map((s) => (
            <div key={s.id} className="flex items-center justify-between rounded-lg border border-border p-3">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full" style={{ background: s.color }} />
                <span className="font-medium">{s.name}</span>
                {s.isSystem && <Badge variant="secondary">System</Badge>}
                <span className="text-xs text-muted-foreground">{s._count?.leads ?? 0} leads</span>
              </div>
              {!s.isSystem && (
                <Button variant="ghost" size="icon-sm" className="text-destructive" onClick={() => remove.mutate(s.id)}><Trash2 className="h-4 w-4" /></Button>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function UpdateSection() {
  const [busy, setBusy] = useState(false);
  const [started, setStarted] = useState(false);

  const runUpdate = async () => {
    if (!confirm("Install the latest updates now? ChartWiz will close and reopen automatically in a few minutes. Your data is backed up first.")) return;
    setBusy(true);
    try {
      await api.post("/system/update");
      setStarted(true);
      toast.success("Update started");
    } catch (e) {
      toast.error(errMessage(e));
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Software Update</CardTitle>
      </CardHeader>
      <CardContent>
        {started ? (
          <div className="rounded-lg bg-primary/10 p-4 text-sm">
            <p className="font-medium text-foreground">Updating ChartWiz…</p>
            <p className="mt-1 text-muted-foreground">The app will close and reopen automatically in a few minutes. Please wait — a black window shows the progress. You can close this tab.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">Download &amp; install the latest version. Your data is kept safe and backed up automatically before updating.</p>
            <Button onClick={runUpdate} disabled={busy} className="shrink-0">
              <RefreshCw className={busy ? "h-4 w-4 animate-spin" : "h-4 w-4"} /> {busy ? "Starting…" : "Update Now"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function DatabaseSettings() {
  const { data: backups } = useBackups();
  const { create, restore, remove } = useBackupMutations();

  return (
    <div className="space-y-4">
    <UpdateSection />
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Database Backups</CardTitle>
        <Button onClick={() => create.mutate(undefined, { onSuccess: () => toast.success("Backup created") })}><Database className="h-4 w-4" /> Backup Now</Button>
      </CardHeader>
      <CardContent className="space-y-2">
        <p className="text-sm text-muted-foreground">A backup runs automatically every day. Backups are stored locally in <code className="rounded bg-muted px-1">server/backups</code>.</p>
        {!backups?.length && <p className="py-4 text-sm text-muted-foreground">No backups yet.</p>}
        {backups?.map((b) => (
          <div key={b.name} className="flex items-center justify-between rounded-lg border border-border p-3">
            <div>
              <p className="font-mono text-sm">{b.name}</p>
              <p className="text-xs text-muted-foreground">{fmtDateTime(b.createdAt)} • {(b.size / 1024).toFixed(0)} KB</p>
            </div>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon-sm" onClick={() => downloadFile(`/backup/${b.name}/download`, b.name)}><Download className="h-4 w-4" /></Button>
              <Button variant="ghost" size="icon-sm" onClick={() => { if (confirm("Restore this backup? Current data will be snapshotted first.")) restore.mutate(b.name, { onSuccess: () => toast.success("Restored. Restart server to fully apply.") }); }}><RotateCcw className="h-4 w-4" /></Button>
              <Button variant="ghost" size="icon-sm" className="text-destructive" onClick={() => remove.mutate(b.name)}><Trash2 className="h-4 w-4" /></Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
    </div>
  );
}

function SecuritySettings() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");

  const submit = async () => {
    if (next.length < 6) return toast.error("New password must be at least 6 characters");
    if (next !== confirm) return toast.error("Passwords do not match");
    try {
      await api.post("/auth/change-password", { currentPassword: current, newPassword: next });
      toast.success("Password changed");
      setCurrent(""); setNext(""); setConfirm("");
    } catch (e) {
      toast.error(errMessage(e));
    }
  };

  return (
    <Card className="max-w-md">
      <CardHeader><CardTitle className="text-base">Change Password</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5"><Label>Current Password</Label><Input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} /></div>
        <div className="space-y-1.5"><Label>New Password</Label><Input type="password" value={next} onChange={(e) => setNext(e.target.value)} /></div>
        <div className="space-y-1.5"><Label>Confirm New Password</Label><Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></div>
        <Button onClick={submit}><KeyRound className="h-4 w-4" /> Update Password</Button>
      </CardContent>
    </Card>
  );
}
