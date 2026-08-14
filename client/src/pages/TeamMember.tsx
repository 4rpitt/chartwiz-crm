import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, IndianRupee, CalendarCheck, Target, UserPlus, Trophy, CheckSquare, Plus, Trash2, Check, X, KeyRound, Eye, EyeOff } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { StatCard } from "@/components/dashboard/StatCard";
import { api, errMessage } from "@/lib/api";
import { currency } from "@/lib/format";
import dayjs from "dayjs";
import { confirmTwice } from "@/lib/confirm";
import { toast } from "sonner";

const PAY_MODES = ["CASH", "BANK_TRANSFER", "UPI", "CHEQUE", "CARD"];
const fmtDay = (d?: string | null) => (d ? dayjs(d).format("DD MMM YYYY") : "—");

interface Profile {
  user: { id: string; name: string; email: string; phone?: string | null; role: string; avatarColor: string; isActive: boolean; address?: string | null; fatherName?: string | null; qualification?: string | null; lastLoginAt?: string | null };
  performance: { leadsGenerated: number; leadsAssigned: number; converted: number; conversion: number; admissionsThisMonth: number; followUpsDone: number; followUps: { id: string; date: string; status: string; priority: string; lead: string; code: string; notes: string }[] };
  salaries: { id: string; amount: number; paidAt: string; forMonth?: string | null; mode: string; notes?: string | null }[];
  salaryTotal: number;
  attendance: { id: string; date: string; status: string; markedBy: string }[];
  attendanceSummary: { present: number; absent: number };
}

export default function TeamMember() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery<Profile>({
    queryKey: ["team-member", id],
    queryFn: async () => (await api.get(`/users/${id}/profile`)).data,
    enabled: !!id,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["team-member", id] });
  const [pwOpen, setPwOpen] = useState(false);

  // Without this the page sits on loading skeletons forever when the request fails,
  // so a stopped server or a dropped Wi-Fi link looks like "View profile does nothing".
  if (isError) {
    return (
      <Card className="mx-auto mt-10 max-w-md">
        <CardContent className="p-6 text-center">
          <p className="font-medium">Could not load this profile</p>
          <p className="mt-1 text-sm text-muted-foreground">{errMessage(error)}</p>
          <div className="mt-4 flex justify-center gap-2">
            <Button variant="outline" onClick={() => navigate(-1)}>
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
            <Button onClick={() => refetch()} disabled={isFetching}>
              {isFetching ? "Retrying…" : "Try again"}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (isLoading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  const { user, performance, salaries, salaryTotal, attendance, attendanceSummary } = data;

  return (
    <div>
      <button onClick={() => navigate(-1)} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back
      </button>

      <Card className="mb-5">
        <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <Avatar name={user.name} color={user.avatarColor} size={56} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold">{user.name}</h1>
                <Badge variant={user.role === "ADMIN" ? "default" : "secondary"}>{user.role}</Badge>
                {!user.isActive && <Badge variant="destructive">Inactive</Badge>}
              </div>
              <p className="mt-0.5 text-sm text-muted-foreground">{user.email} {user.phone ? `• ${user.phone}` : ""}</p>
            </div>
          </div>
          <Button variant="outline" onClick={() => setPwOpen(true)}><KeyRound className="h-4 w-4" /> Change Password</Button>
        </CardContent>
      </Card>

      <ChangePasswordDialog open={pwOpen} onOpenChange={setPwOpen} userId={id!} name={user.name} />

      <div className="mb-5 grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard index={0} label="Leads Generated" value={performance.leadsGenerated} icon={UserPlus} tone="primary" />
        <StatCard index={1} label="Assigned Leads" value={performance.leadsAssigned} icon={Target} tone="blue" />
        <StatCard index={2} label="Converted" value={performance.converted} icon={Trophy} tone="green" hint={`${performance.conversion}% rate`} />
        <StatCard index={3} label="Follow-ups Done" value={performance.followUpsDone} icon={CheckSquare} tone="violet" />
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="flex h-auto flex-wrap justify-start">
          <TabsTrigger value="overview"><Target className="h-4 w-4" /> Overview</TabsTrigger>
          <TabsTrigger value="salary"><IndianRupee className="h-4 w-4" /> Salary</TabsTrigger>
          <TabsTrigger value="attendance"><CalendarCheck className="h-4 w-4" /> Attendance</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Details</CardTitle></CardHeader>
              <CardContent className="text-sm">
                <Row label="Father's Name" value={user.fatherName} />
                <Row label="Qualification" value={user.qualification} />
                <Row label="Address" value={user.address} />
                <Row label="Phone" value={user.phone} />
                <Row label="Email" value={user.email} />
                <Row label="Last Login" value={user.lastLoginAt ? dayjs(user.lastLoginAt).format("DD MMM YYYY, h:mm A") : "Never"} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Recent Follow-ups</CardTitle><p className="text-xs text-muted-foreground">What they did and when</p></CardHeader>
              <CardContent>
                {performance.followUps.length === 0 && <p className="text-sm text-muted-foreground">No follow-ups yet.</p>}
                <div className="max-h-80 space-y-2 overflow-y-auto">
                  {performance.followUps.map((f) => (
                    <div key={f.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{f.lead || "—"} <span className="text-xs text-muted-foreground">{f.code}</span></p>
                        {f.notes && <p className="truncate text-xs text-muted-foreground">{f.notes}</p>}
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-medium">{fmtDay(f.date)}</p>
                        <Badge variant={f.status === "COMPLETED" ? "success" : "secondary"} className="text-[10px]">{f.status}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="salary">
          <SalaryTab userId={id!} salaries={salaries} total={salaryTotal} onChange={refresh} />
        </TabsContent>

        <TabsContent value="attendance">
          <AttendanceTab userId={id!} attendance={attendance} summary={attendanceSummary} onChange={refresh} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ChangePasswordDialog({ open, onOpenChange, userId, name }: { open: boolean; onOpenChange: (o: boolean) => void; userId: string; name: string }) {
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) {
      return toast.error("Password must be at least 8 characters with a letter and a number");
    }
    setSaving(true);
    try {
      await api.patch(`/users/${userId}`, { password: pw });
      toast.success("Password changed — share it with the team member");
      setPw("");
      onOpenChange(false);
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) { setPw(""); setShow(false); } }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Change password — {name}</DialogTitle>
          <DialogDescription>Set a new password for this team member and tell them the new one. (Existing passwords are encrypted and can't be shown.)</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label>New Password</Label>
          <div className="relative">
            <Input type={show ? "text" : "password"} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Min 8, a letter & a number" className="pr-9" />
            <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <p className="text-[11px] text-muted-foreground">Tip: turn on the eye icon so you can note the password down.</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={saving}>{saving ? "Saving…" : "Change Password"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Row({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border/60 py-2 last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value || "—"}</span>
    </div>
  );
}

function SalaryTab({ userId, salaries, total, onChange }: { userId: string; salaries: Profile["salaries"]; total: number; onChange: () => void }) {
  const [amount, setAmount] = useState("");
  const [paidAt, setPaidAt] = useState(dayjs().format("YYYY-MM-DD"));
  const [forMonth, setForMonth] = useState(dayjs().format("YYYY-MM"));
  const [mode, setMode] = useState("CASH");
  const [notes, setNotes] = useState("");

  const add = useMutation({
    mutationFn: async () => (await api.post(`/users/${userId}/salaries`, { amount: Number(amount), paidAt, forMonth, mode, notes })).data,
    onSuccess: () => { toast.success("Salary recorded"); setAmount(""); setNotes(""); onChange(); },
    onError: (e) => toast.error(errMessage(e)),
  });
  const remove = useMutation({
    mutationFn: async (sid: string) => (await api.delete(`/users/salaries/${sid}`)).data,
    onSuccess: () => { toast.success("Deleted"); onChange(); },
    onError: (e) => toast.error(errMessage(e)),
  });

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-1">
        <CardHeader className="pb-2"><CardTitle className="text-base">Record Salary Payment</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5"><Label>Amount (₹)</Label><Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 15000" /></div>
          <div className="space-y-1.5"><Label>Paid On</Label><Input type="date" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>For Month</Label><Input type="month" value={forMonth} onChange={(e) => setForMonth(e.target.value)} /></div>
          <div className="space-y-1.5">
            <Label>Payment Mode</Label>
            <Select value={mode} onValueChange={setMode}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{PAY_MODES.map((m) => <SelectItem key={m} value={m}>{m.replace(/_/g, " ")}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5"><Label>Notes</Label><Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" /></div>
          <Button className="w-full" disabled={!amount || add.isPending} onClick={() => add.mutate()}>
            <Plus className="h-4 w-4" /> {add.isPending ? "Saving…" : "Add Payment"}
          </Button>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <CardTitle className="text-base">Salary History</CardTitle>
          <span className="text-sm text-muted-foreground">Total paid: <span className="font-bold text-foreground">{currency(total)}</span></span>
        </CardHeader>
        <CardContent>
          {salaries.length === 0 && <p className="text-sm text-muted-foreground">No salary recorded yet.</p>}
          {salaries.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Paid On</TableHead>
                  <TableHead>For Month</TableHead>
                  <TableHead>Mode</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {salaries.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>{fmtDay(s.paidAt)}</TableCell>
                    <TableCell>{s.forMonth ? dayjs(s.forMonth + "-01").format("MMM YYYY") : "—"}</TableCell>
                    <TableCell>{s.mode.replace(/_/g, " ")}</TableCell>
                    <TableCell className="text-right font-medium">{currency(s.amount)}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon-sm" className="text-destructive hover:bg-destructive/10" onClick={() => { if (confirmTwice("Delete this salary record?")) remove.mutate(s.id); }}><Trash2 className="h-4 w-4" /></Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function AttendanceTab({ userId, attendance, summary, onChange }: { userId: string; attendance: Profile["attendance"]; summary: Profile["attendanceSummary"]; onChange: () => void }) {
  const [date, setDate] = useState(dayjs().format("YYYY-MM-DD"));

  const mark = useMutation({
    mutationFn: async (status: "PRESENT" | "ABSENT") => (await api.post(`/users/${userId}/attendance`, { date, status })).data,
    onSuccess: () => { toast.success("Attendance updated"); onChange(); },
    onError: (e) => toast.error(errMessage(e)),
  });

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-1">
        <CardHeader className="pb-2"><CardTitle className="text-base">Mark Attendance</CardTitle><p className="text-xs text-muted-foreground">Staff are auto-marked present when they log in. Use this to correct a day.</p></CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5"><Label>Date</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="success" disabled={mark.isPending} onClick={() => mark.mutate("PRESENT")}><Check className="h-4 w-4" /> Present</Button>
            <Button variant="outline" className="text-destructive" disabled={mark.isPending} onClick={() => mark.mutate("ABSENT")}><X className="h-4 w-4" /> Absent</Button>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-2">
            <div className="rounded-lg bg-green-500/10 p-3 text-center"><p className="text-2xl font-bold text-green-600 dark:text-green-400">{summary.present}</p><p className="text-xs text-muted-foreground">Present days</p></div>
            <div className="rounded-lg bg-red-500/10 p-3 text-center"><p className="text-2xl font-bold text-red-600 dark:text-red-400">{summary.absent}</p><p className="text-xs text-muted-foreground">Absent days</p></div>
          </div>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader className="pb-2"><CardTitle className="text-base">Recent Attendance</CardTitle></CardHeader>
        <CardContent>
          {attendance.length === 0 && <p className="text-sm text-muted-foreground">No attendance recorded yet.</p>}
          {attendance.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Marked By</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {attendance.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>{dayjs(a.date).format("ddd, DD MMM YYYY")}</TableCell>
                    <TableCell><Badge variant={a.status === "PRESENT" ? "success" : "destructive"}>{a.status}</Badge></TableCell>
                    <TableCell className="text-sm text-muted-foreground">{a.markedBy === "SYSTEM" ? "Auto (login)" : "Admin"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
