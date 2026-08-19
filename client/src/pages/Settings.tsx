import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Building2, Tags, Database, KeyRound, Plus, Trash2, Download, RotateCcw, Save, RefreshCw, CheckCircle2, Clock, CalendarClock } from "lucide-react";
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
          {/* Everyone manages their own sign-in details, not just the admin. */}
          {!authDisabled && <TabsTrigger value="security"><KeyRound /> Sign-in</TabsTrigger>}
        </TabsList>

        <TabsContent value="institute"><InstituteSettings readOnly={!isAdmin} /></TabsContent>
        {isAdmin && <TabsContent value="sources"><SourcesSettings /></TabsContent>}
        {isAdmin && <TabsContent value="database"><DatabaseSettings /></TabsContent>}
        {!authDisabled && <TabsContent value="security"><SecuritySettings /></TabsContent>}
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

type AutoUpdate = { supported: boolean; enabled: boolean; summary: string };

function UpdateSection() {
  const [supported, setSupported] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<string | null>(null);
  const [phase, setPhase] = useState<"idle" | "running" | "done" | "timeout">("idle");
  const [progress, setProgress] = useState(0);
  const [auto, setAuto] = useState<AutoUpdate | null>(null);
  const [savingAuto, setSavingAuto] = useState(false);

  useEffect(() => {
    api.get("/system/update-status").then(({ data }) => setSupported(!!data.supported)).catch(() => {});
    api.get("/system/version").then(({ data }) => setLastUpdate(data.lastUpdate ?? null)).catch(() => {});
    api.get("/system/auto-update").then(({ data }) => setAuto(data)).catch(() => {});
  }, []);

  // Turning this on registers the Windows scheduled task; turning it off deletes it.
  // The switch reflects what Windows reports back afterwards rather than what was
  // asked for, so a schedule that could not be created never looks like it worked.
  const toggleAuto = async () => {
    if (!auto) return;
    const turningOn = !auto.enabled;
    setSavingAuto(true);
    try {
      const { data } = await api.post("/system/auto-update", { enabled: turningOn });
      setAuto((a) => (a ? { ...a, enabled: !!data.enabled } : a));
      toast.success(
        data.enabled
          ? `Automatic updates are on — ${String(data.summary ?? auto.summary).toLowerCase()}.`
          : "Automatic updates are off. You can still use Update Now."
      );
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setSavingAuto(false);
    }
  };

  const runUpdate = async () => {
    if (!confirm("Install the latest updates now? ChartWiz will close and reopen automatically in a few minutes. Your data is backed up first.")) return;
    const before = lastUpdate;
    setPhase("running");
    setProgress(3);
    try {
      await api.post("/system/update");
    } catch (e) {
      toast.error(errMessage(e));
      setPhase("idle");
      setProgress(0);
      return;
    }

    // The updater stops the server while it rebuilds, so it can't report live
    // progress. We ease a bar toward 95% on a time estimate, then jump to 100%
    // the moment the rebuilt server comes back online.
    const startedAt = Date.now();
    const ESTIMATE_MS = 180_000; // ~3 min typical
    let serverWentDown = false;
    let finished = false;

    const tick = setInterval(() => {
      const pct = Math.min(95, Math.round(((Date.now() - startedAt) / ESTIMATE_MS) * 95));
      setProgress((p) => Math.max(p, pct));
    }, 1000);

    const poll = setInterval(async () => {
      try {
        const { data } = await api.get("/system/version");
        // Reaching this branch means the server is up. Completion = it came back
        // AFTER going down (a real restart), which is what an update does.
        if (serverWentDown) {
          finished = true;
          clearInterval(poll); clearInterval(tick);
          setLastUpdate(data.lastUpdate ?? before);
          setProgress(100);
          setPhase("done");
        }
      } catch {
        serverWentDown = true; // unreachable → update is in progress
      }
    }, 3000);

    // Safety net: if it never comes back, stop pretending after 10 minutes.
    setTimeout(() => {
      if (finished) return;
      clearInterval(poll); clearInterval(tick);
      setPhase("timeout");
    }, 600_000);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Software Update</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Clock className="h-3.5 w-3.5" /> Last updated: <span className="font-medium text-foreground">{lastUpdate ? fmtDateTime(lastUpdate) : "—"}</span>
        </p>

        {phase === "running" && (
          <div className="rounded-lg bg-primary/10 p-4">
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="font-medium text-foreground">Updating ChartWiz…</span>
              <span className="font-semibold text-primary">{progress}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Please keep the computer on. The app closes and reopens by itself when it's done.</p>
          </div>
        )}

        {phase === "done" && (
          <div className="rounded-lg bg-green-500/10 p-4">
            <p className="flex items-center gap-2 text-sm font-medium text-green-600 dark:text-green-400">
              <CheckCircle2 className="h-4 w-4" /> Update complete — you're on the latest version.
            </p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => window.location.reload()}>
              <RefreshCw className="h-4 w-4" /> Reload ChartWiz
            </Button>
          </div>
        )}

        {phase === "timeout" && (
          <div className="rounded-lg bg-amber-500/10 p-4 text-sm text-amber-700 dark:text-amber-400">
            This is taking longer than usual. ChartWiz should reopen on its own shortly. If it doesn't, open it from the desktop icon.
          </div>
        )}

        {(phase === "idle") && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              {supported
                ? "Install the latest version with one click. Your data is backed up automatically first."
                : "Updates for this system are installed manually. Ask your setup person to run the update."}
            </p>
            {supported && (
              <Button onClick={runUpdate} className="shrink-0">
                <RefreshCw className="h-4 w-4" /> Update Now
              </Button>
            )}
          </div>
        )}

        {auto?.supported && (
          <div className="flex flex-col gap-3 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2">
              <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">
                  Automatic updates{" "}
                  <Badge variant={auto.enabled ? "success" : "secondary"} className="ml-1 align-middle">
                    {auto.enabled ? "On" : "Off"}
                  </Badge>
                </p>
                <p className="text-xs text-muted-foreground">
                  {auto.enabled
                    ? `ChartWiz checks for updates on its own — ${auto.summary.toLowerCase()}.`
                    : `Let ChartWiz check for updates on its own — ${auto.summary.toLowerCase()}.`}
                </p>
              </div>
            </div>
            <Button
              variant={auto.enabled ? "outline" : "default"}
              onClick={toggleAuto}
              disabled={savingAuto}
              className="shrink-0"
            >
              <CalendarClock className="h-4 w-4" />
              {savingAuto ? "Saving…" : auto.enabled ? "Turn Off" : "Turn On"}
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

/**
 * Change the email and/or password you sign in with.
 *
 * Both live in one form because they are the same decision — "how do I get in" —
 * and the admin often needs to move off the setup email and its default password
 * at the same moment.
 */
function SecuritySettings() {
  const { user, setUser } = useAuth();
  const [email, setEmail] = useState(user?.email ?? "");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);

  const emailChanged = email.trim().toLowerCase() !== (user?.email ?? "").toLowerCase();
  const wantsNewPassword = next.length > 0 || confirm.length > 0;

  const submit = async () => {
    if (!emailChanged && !wantsNewPassword) {
      return toast.error("Change your email or your password first");
    }
    if (emailChanged && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return toast.error("Enter a valid email address");
    }
    if (wantsNewPassword) {
      if (next.length < 8 || !/[A-Za-z]/.test(next) || !/[0-9]/.test(next)) {
        return toast.error("Password must be at least 8 characters with a letter and a number");
      }
      if (next !== confirm) return toast.error("Passwords do not match");
    }
    if (!current) return toast.error("Enter your current password to confirm");

    setSaving(true);
    try {
      const { data } = await api.post("/auth/change-login", {
        currentPassword: current,
        ...(emailChanged ? { newEmail: email.trim().toLowerCase() } : {}),
        ...(wantsNewPassword ? { newPassword: next } : {}),
      });
      // Keep the header/profile in step with the new email without a reload.
      if (user && data?.email) setUser({ ...user, email: data.email });
      toast.success(
        emailChanged && wantsNewPassword
          ? "Email and password updated"
          : emailChanged
            ? "Email updated — sign in with it next time"
            : "Password changed"
      );
      setCurrent(""); setNext(""); setConfirm("");
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="max-w-md">
      <CardHeader>
        <CardTitle className="text-base">Sign-in Details</CardTitle>
        <p className="text-xs text-muted-foreground">
          The email and password you use to sign in. Changing either signs you out of
          your other devices.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <Label>Email (your username)</Label>
          <Input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>

        <div className="space-y-1.5">
          <Label>New Password <span className="text-muted-foreground">(leave blank to keep)</span></Label>
          <Input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
          <p className="text-[11px] text-muted-foreground">At least 8 characters, including a letter and a number.</p>
        </div>

        {wantsNewPassword && (
          <div className="space-y-1.5">
            <Label>Confirm New Password</Label>
            <Input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </div>
        )}

        <div className="space-y-1.5 border-t pt-4">
          <Label>Current Password</Label>
          <Input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
          <p className="text-[11px] text-muted-foreground">Required to confirm it is really you.</p>
        </div>

        <Button onClick={submit} disabled={saving}>
          <KeyRound className="h-4 w-4" /> {saving ? "Saving…" : "Save Sign-in Details"}
        </Button>
      </CardContent>
    </Card>
  );
}
