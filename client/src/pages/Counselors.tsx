import { useState, useEffect } from "react";
import QRCode from "qrcode";
import { Link } from "react-router-dom";
import { Plus, Headset, Pencil, Trash2, Share2, Copy, Check, Wifi, Smartphone, Phone, UserCircle2 } from "lucide-react";
import { sanitizePhone, isValidPhone } from "@/lib/phone";
import { PageHeader } from "@/components/common/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { BulkBar } from "@/components/common/BulkBar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { useCounselors } from "@/hooks/useMeta";
import { useConfig } from "@/hooks/useData";
import { useSelection } from "@/hooks/useSelection";
import { api, errMessage } from "@/lib/api";
import { confirmTwice } from "@/lib/confirm";
import { bulkDelete } from "@/lib/bulk";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/store/auth";
import { cn } from "@/lib/utils";
import { ROLES } from "@/types/enums";
import { fromNow } from "@/lib/format";
import type { User } from "@/types";
import { toast } from "sonner";

export default function Counselors() {
  const { data: users } = useCounselors();
  const { user: me } = useAuth();
  const qc = useQueryClient();
  const sel = useSelection();
  const [bulkBusy, setBulkBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);

  const bulkRemove = async () => {
    if (!confirmTwice(`Delete ${sel.count} selected user(s)?`)) return;
    setBulkBusy(true);
    const { ok, fail } = await bulkDelete("users", sel.ids);
    setBulkBusy(false);
    sel.clear();
    qc.invalidateQueries();
    toast.success(`${ok} deleted${fail ? `, ${fail} skipped` : ""}`);
  };

  const onDelete = async (u: User) => {
    const linked = (u.stats?.assigned ?? 0) + (u.stats?.admissionsThisMonth ?? 0);
    const first = linked > 0
      ? `"${u.name}" has assigned leads/admissions. They will be deactivated (hidden but their records stay). Continue?`
      : `Delete user "${u.name}" permanently?`;
    if (!confirmTwice(first)) return;
    try {
      const { data } = await api.delete(`/users/${u.id}`);
      qc.invalidateQueries({ queryKey: ["counselors"] });
      qc.invalidateQueries({ queryKey: ["user-options"] });
      toast.success(data?.archived ? "User deactivated" : "User deleted");
    } catch (e) {
      toast.error(errMessage(e));
    }
  };

  const [shareOpen, setShareOpen] = useState(false);

  return (
    <div>
      <PageHeader
        title="Team"
        subtitle="Manage your team, salary, attendance & performance"
        actions={
          <>
            <Button variant="outline" onClick={() => setShareOpen(true)}><Share2 className="h-4 w-4" /> Share Link</Button>
            <Button onClick={() => { setEditing(null); setOpen(true); }}><Plus className="h-4 w-4" /> Add User</Button>
          </>
        }
      />
      <BulkBar count={sel.count} noun="users" busy={bulkBusy} onDelete={bulkRemove} onClear={sel.clear} />
      <ShareDialog open={shareOpen} onOpenChange={setShareOpen} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {users?.map((u) => (
          <Card key={u.id} className={cn(!u.isActive && "opacity-60", sel.isSelected(u.id) && "ring-2 ring-primary")}>
            <CardContent className="pt-5">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  {u.id !== me?.id && <Checkbox checked={sel.isSelected(u.id)} onCheckedChange={() => sel.toggle(u.id)} aria-label="Select user" />}
                  <Avatar name={u.name} color={u.avatarColor} size={44} />
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{u.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                    {u.phone && (
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                        <Phone className="h-3 w-3" /> {u.phone}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {u.id !== me?.id && (
                    <Button variant="ghost" size="icon-sm" className="text-destructive hover:bg-destructive/10" title="Delete user" onClick={() => onDelete(u)}><Trash2 className="h-4 w-4" /></Button>
                  )}
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <Badge variant={u.role === "ADMIN" ? "default" : "secondary"}>{u.role}</Badge>
                {!u.isActive && <Badge variant="destructive">Inactive</Badge>}
                <span className="text-xs text-muted-foreground">{u.lastLoginAt ? `Active ${fromNow(u.lastLoginAt)}` : "Never logged in"}</span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border pt-3 text-center">
                <Stat label="Leads" value={u.stats?.assigned ?? 0} />
                <Stat label="Converted" value={u.stats?.converted ?? 0} />
                <Stat label="Conv. %" value={`${(u.stats?.conversion ?? 0).toFixed(0)}%`} />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Button asChild variant="default">
                  <Link to={`/team/${u.id}`}><UserCircle2 className="h-4 w-4" /> View profile</Link>
                </Button>
                <Button variant="outline" onClick={() => { setEditing(u); setOpen(true); }}>
                  <Pencil className="h-4 w-4" /> Edit
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <UserDialog open={open} onOpenChange={setOpen} user={editing} />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <p className="text-lg font-bold">{value}</p>
      <p className="text-[11px] text-muted-foreground">{label}</p>
    </div>
  );
}

function UserDialog({ open, onOpenChange, user }: { open: boolean; onOpenChange: (o: boolean) => void; user: User | null }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({ name: "", email: "", role: "COUNSELOR", phone: "", password: "", isActive: true, address: "", fatherName: "", qualification: "" });
  const [saving, setSaving] = useState(false);

  // Load the selected user's details whenever the dialog opens (works for programmatic open).
  useEffect(() => {
    if (open) setForm({ name: user?.name ?? "", email: user?.email ?? "", role: user?.role ?? "COUNSELOR", phone: user?.phone ?? "", password: "", isActive: user?.isActive ?? true, address: user?.address ?? "", fatherName: user?.fatherName ?? "", qualification: user?.qualification ?? "" });
  }, [open, user]);

  const submit = async () => {
    if (!form.name || !form.email) return toast.error("Name and email required");
    if (form.phone && !isValidPhone(form.phone)) return toast.error("Phone number must be exactly 10 digits");
    setSaving(true);
    try {
      if (user) {
        const { password, ...rest } = form;
        await api.patch(`/users/${user.id}`, { ...rest, ...(password ? { password } : {}) });
      } else {
        if (!form.password) return toast.error("Password required for new user");
        await api.post("/auth/register", { name: form.name, email: form.email, role: form.role, phone: form.phone, password: form.password, address: form.address, fatherName: form.fatherName, qualification: form.qualification });
      }
      qc.invalidateQueries({ queryKey: ["counselors"] });
      qc.invalidateQueries({ queryKey: ["user-options"] });
      toast.success(user ? "User updated" : "User created");
      onOpenChange(false);
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto">
        <DialogHeader><DialogTitle>{user ? "Edit staff details" : "Add staff"}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5"><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>Email</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Role</Label>
              <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{ROLES.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>Phone (10 digits)</Label><Input inputMode="numeric" value={form.phone} onChange={(e) => setForm({ ...form, phone: sanitizePhone(e.target.value) })} placeholder="9876543210" /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>Father's Name</Label><Input value={form.fatherName} onChange={(e) => setForm({ ...form, fatherName: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Qualification</Label><Input value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} placeholder="e.g. B.Com" /></div>
          </div>
          <div className="space-y-1.5"><Label>Address</Label><Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>{user ? "New Password (optional)" : "Password"}</Label><Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder={user ? "Leave blank to keep" : "Min 8, a letter & a number"} /><p className="text-[11px] text-muted-foreground">At least 8 characters, including a letter and a number.</p></div>
          {user && <div className="flex items-center justify-between"><Label>Active</Label><Switch checked={form.isActive} onCheckedChange={(c) => setForm({ ...form, isActive: c })} /></div>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={saving}>{saving ? "Saving…" : user ? "Save" : "Create"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ShareDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { data: config } = useConfig();
  const [copied, setCopied] = useState(false);
  const [qr, setQr] = useState("");
  const url = config?.shareUrl ?? "";

  useEffect(() => {
    if (!url) { setQr(""); return; }
    QRCode.toDataURL(url, { width: 260, margin: 1, errorCorrectionLevel: "M" })
      .then(setQr)
      .catch(() => setQr(""));
  }, [url]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Link copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy — select and copy manually");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="mb-1 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Share2 className="h-5 w-5" /></div>
          <DialogTitle>Share ChartWiz with your team</DialogTitle>
          <DialogDescription>Staff on the same office Wi-Fi can open this link and sign in with the ID &amp; password you created for them.</DialogDescription>
        </DialogHeader>

        {url ? (
          <>
            {qr && (
              <div className="flex flex-col items-center gap-2 rounded-xl border bg-white p-4">
                <img src={qr} alt="Scan to open ChartWiz" width={200} height={200} className="rounded-lg" />
                <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Smartphone className="h-3.5 w-3.5" /> Scan with your phone camera to open ChartWiz
                </p>
              </div>
            )}
            <div className="flex items-center gap-2">
              <Input readOnly value={url} onFocus={(e) => e.target.select()} className="font-mono text-sm" />
              <Button onClick={copy} className="shrink-0">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy"}</Button>
            </div>
            <div className="mt-2 space-y-2 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
              <p className="flex items-center gap-1.5"><Wifi className="h-3.5 w-3.5" /> This computer must be ON and running ChartWiz, on the same Wi-Fi/network.</p>
              <p><span className="font-medium text-foreground">Phone:</span> point your camera at the QR code, then tap the link.</p>
              <p><span className="font-medium text-foreground">Another PC:</span> type the link above into Chrome/Edge.</p>
              <p>Tip: open the link in Edge/Chrome → menu → Apps → "Install this site as an app" for a ChartWiz icon.</p>
            </div>
          </>
        ) : (
          <p className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">Couldn't detect a network address. Connect this PC to Wi-Fi/LAN and try again.</p>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
