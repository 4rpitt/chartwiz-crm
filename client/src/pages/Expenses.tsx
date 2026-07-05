import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { IndianRupee, TrendingUp, TrendingDown, Clock, Plus, Trash2, Wallet, Users2, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { api, errMessage } from "@/lib/api";
import { currency, compactCurrency } from "@/lib/format";
import { confirmTwice } from "@/lib/confirm";
import dayjs from "dayjs";
import { toast } from "sonner";

const CATEGORIES = ["RENT", "UTILITIES", "MARKETING", "SUPPLIES", "MAINTENANCE", "OTHER"];
const fmtDay = (d?: string | null) => (d ? dayjs(d).format("DD MMM YYYY") : "—");

interface Due { studentId: string; name: string; phone: string; course: string; netFee: number; paid: number; pending: number }
interface Summary {
  month: string;
  collected: number;
  salaryTotal: number;
  expenseTotal: number;
  totalExpenses: number;
  profit: number;
  pending: number;
  dues: Due[];
  salaries: { id: string; user: string; amount: number; paidAt: string; mode: string; forMonth?: string | null }[];
  expenses: { id: string; title: string; category: string; amount: number; date: string; notes?: string | null }[];
}
type History = { month: string; label: string; collected: number; expenses: number; profit: number }[];
type Breakdown = null | "dues" | "salaries" | "expenses";

export default function Expenses() {
  const qc = useQueryClient();
  const [month, setMonth] = useState(dayjs().format("YYYY-MM"));
  const [breakdown, setBreakdown] = useState<Breakdown>(null);

  const { data, isLoading } = useQuery<Summary>({
    queryKey: ["expense-summary", month],
    queryFn: async () => (await api.get(`/expenses/summary?month=${month}`)).data,
  });
  const { data: history } = useQuery<History>({
    queryKey: ["expense-history"],
    queryFn: async () => (await api.get(`/expenses/history?months=12`)).data,
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["expense-summary"] });
    qc.invalidateQueries({ queryKey: ["expense-history"] });
  };

  const monthLabel = dayjs(month + "-01").format("MMMM YYYY");

  return (
    <div>
      <PageHeader
        title="Expenses & Profit"
        subtitle="Salaries, expenses and monthly profit"
        actions={<Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-[180px]" />}
      />

      {isLoading || !data ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28" />)}</div>
      ) : (
        <>
          {/* Profit indicator */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
            <div className={`rounded-xl p-5 text-white shadow-card lg:col-span-2 ${data.profit >= 0 ? "bg-gradient-to-br from-green-500 to-emerald-600" : "bg-gradient-to-br from-red-500 to-rose-600"}`}>
              <div className="flex items-center gap-2 text-white/90">
                {data.profit >= 0 ? <TrendingUp className="h-5 w-5" /> : <TrendingDown className="h-5 w-5" />}
                <span className="text-xs font-medium uppercase tracking-wide">{data.profit >= 0 ? "Profit" : "Loss"} · {monthLabel}</span>
              </div>
              <p className="mt-1 text-4xl font-bold">{currency(Math.abs(data.profit))}</p>
              <p className="mt-1 text-sm text-white/80">Collected {currency(data.collected)} − Expenses {currency(data.totalExpenses)}</p>
            </div>
            <MoneyCard label="Revenue Collected" value={data.collected} icon={IndianRupee} tone="text-green-600" sub="Received this month" />
            <MoneyCard label="Pending Fees" value={data.pending} icon={Clock} tone="text-amber-600" sub={`${data.dues.length} student${data.dues.length === 1 ? "" : "s"} owe — tap to see`} onClick={() => setBreakdown("dues")} />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-3">
            <MoneyCard label="Total Expenses" value={data.totalExpenses} icon={Wallet} tone="text-red-600" sub="Tap to see how it's calculated" onClick={() => setBreakdown("expenses")} />
            <MoneyCard label="Staff Salaries" value={data.salaryTotal} icon={Users2} tone="text-violet-600" sub="Tap to see per staff" onClick={() => setBreakdown("salaries")} />
            <MoneyCard label="Other Expenses" value={data.expenseTotal} icon={Wallet} tone="text-blue-600" sub="Rent, ads, etc." />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <AddExpense month={month} onAdded={refresh} />

            <Card className="lg:col-span-2">
              <CardHeader className="pb-2"><CardTitle className="text-base">Expenses — {monthLabel}</CardTitle></CardHeader>
              <CardContent>
                {data.expenses.length === 0 && <p className="text-sm text-muted-foreground">No expenses added for this month.</p>}
                {data.expenses.length > 0 && (
                  <Table>
                    <TableHeader><TableRow><TableHead>Title</TableHead><TableHead>Category</TableHead><TableHead>Date</TableHead><TableHead className="text-right">Amount</TableHead><TableHead></TableHead></TableRow></TableHeader>
                    <TableBody>
                      {data.expenses.map((e) => (
                        <TableRow key={e.id}>
                          <TableCell className="font-medium">{e.title}{e.notes && <p className="text-xs font-normal text-muted-foreground">{e.notes}</p>}</TableCell>
                          <TableCell className="text-sm">{cap(e.category)}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{fmtDay(e.date)}</TableCell>
                          <TableCell className="text-right font-medium">{currency(e.amount)}</TableCell>
                          <TableCell className="text-right">
                            <Button variant="ghost" size="icon-sm" className="text-destructive hover:bg-destructive/10" onClick={async () => { if (!confirmTwice("Delete this expense?")) return; try { await api.delete(`/expenses/${e.id}`); toast.success("Deleted"); refresh(); } catch (err) { toast.error(errMessage(err)); } }}><Trash2 className="h-4 w-4" /></Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Monthly profit history */}
          <Card className="mt-4">
            <CardHeader className="pb-2"><CardTitle className="text-base">Monthly Profit History</CardTitle><p className="text-xs text-muted-foreground">Tap a month to view it above</p></CardHeader>
            <CardContent>
              <Table>
                <TableHeader><TableRow><TableHead>Month</TableHead><TableHead className="text-right">Collected</TableHead><TableHead className="text-right">Expenses</TableHead><TableHead className="text-right">Profit</TableHead></TableRow></TableHeader>
                <TableBody>
                  {(history ?? []).map((h) => (
                    <TableRow key={h.month} className="cursor-pointer" onClick={() => setMonth(h.month)} data-state={h.month === month ? "selected" : undefined}>
                      <TableCell className="font-medium">{h.label}</TableCell>
                      <TableCell className="text-right">{compactCurrency(h.collected)}</TableCell>
                      <TableCell className="text-right">{compactCurrency(h.expenses)}</TableCell>
                      <TableCell className={`text-right font-semibold ${h.profit >= 0 ? "text-green-600" : "text-red-600"}`}>{compactCurrency(h.profit)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Breakdown dialogs */}
          <Dialog open={breakdown === "dues"} onOpenChange={(o) => !o && setBreakdown(null)}>
            <DialogContent className="max-w-xl">
              <DialogHeader>
                <DialogTitle>Students with pending fees</DialogTitle>
                <DialogDescription>Total pending: {currency(data.pending)} across {data.dues.length} student{data.dues.length === 1 ? "" : "s"}.</DialogDescription>
              </DialogHeader>
              {data.dues.length === 0 ? <p className="text-sm text-muted-foreground">Everyone has cleared their fees. 🎉</p> : (
                <Table>
                  <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>Course</TableHead><TableHead className="text-right">Paid</TableHead><TableHead className="text-right">Pending</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {data.dues.map((d) => (
                      <TableRow key={d.studentId} className="cursor-pointer" onClick={() => setBreakdown(null)}>
                        <TableCell><Link to={`/students/${d.studentId}`} className="font-medium hover:text-primary hover:underline">{d.name}</Link><p className="text-xs text-muted-foreground">{d.phone}</p></TableCell>
                        <TableCell className="text-sm">{d.course || "—"}</TableCell>
                        <TableCell className="text-right text-muted-foreground">{currency(d.paid)} / {currency(d.netFee)}</TableCell>
                        <TableCell className="text-right font-semibold text-amber-600">{currency(d.pending)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </DialogContent>
          </Dialog>

          <Dialog open={breakdown === "salaries"} onOpenChange={(o) => !o && setBreakdown(null)}>
            <DialogContent className="max-w-xl">
              <DialogHeader>
                <DialogTitle>Staff salaries — {monthLabel}</DialogTitle>
                <DialogDescription>Total salaries paid: {currency(data.salaryTotal)}.</DialogDescription>
              </DialogHeader>
              {data.salaries.length === 0 ? <p className="text-sm text-muted-foreground">No salaries paid this month. Record them from a team member's profile.</p> : (
                <Table>
                  <TableHeader><TableRow><TableHead>Team Member</TableHead><TableHead>Paid On</TableHead><TableHead>Mode</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {data.salaries.map((s) => (
                      <TableRow key={s.id}>
                        <TableCell className="font-medium">{s.user}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{fmtDay(s.paidAt)}</TableCell>
                        <TableCell className="text-sm">{s.mode.replace(/_/g, " ")}</TableCell>
                        <TableCell className="text-right font-medium">{currency(s.amount)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </DialogContent>
          </Dialog>

          <Dialog open={breakdown === "expenses"} onOpenChange={(o) => !o && setBreakdown(null)}>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>How total expenses is calculated</DialogTitle>
                <DialogDescription>{monthLabel}</DialogDescription>
              </DialogHeader>
              <div className="space-y-1 text-sm">
                <div className="flex items-center justify-between py-1.5"><span className="text-muted-foreground">Staff salaries</span><span className="font-medium">{currency(data.salaryTotal)}</span></div>
                <div className="flex items-center justify-between py-1.5"><span className="text-muted-foreground">Other expenses ({data.expenses.length})</span><span className="font-medium">{currency(data.expenseTotal)}</span></div>
                <div className="mt-1 flex items-center justify-between border-t border-border pt-2 text-base font-bold"><span>Total Expenses</span><span>{currency(data.totalExpenses)}</span></div>
              </div>
              {data.expenses.length > 0 && (
                <div className="mt-2 max-h-56 space-y-1 overflow-y-auto rounded-lg bg-muted/40 p-2 text-sm">
                  {data.expenses.map((e) => (
                    <div key={e.id} className="flex items-center justify-between px-1 py-0.5"><span className="truncate text-muted-foreground">{e.title} <span className="text-xs">({cap(e.category)})</span></span><span className="font-medium">{currency(e.amount)}</span></div>
                  ))}
                </div>
              )}
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  );
}

function cap(s: string) { return s[0] + s.slice(1).toLowerCase(); }

function MoneyCard({ label, value, icon: Icon, tone, sub, onClick }: { label: string; value: number; icon: typeof Wallet; tone: string; sub: string; onClick?: () => void }) {
  return (
    <Card className={onClick ? "cursor-pointer transition-shadow hover:shadow-elevated" : ""} onClick={onClick}>
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
          <Icon className={`h-4 w-4 ${tone}`} />
        </div>
        <p className="mt-1 text-2xl font-bold">{currency(value)}</p>
        <p className="flex items-center gap-0.5 text-xs text-muted-foreground">{sub}{onClick && <ChevronRight className="h-3 w-3" />}</p>
      </CardContent>
    </Card>
  );
}

function AddExpense({ month, onAdded }: { month: string; onAdded: () => void }) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("OTHER");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(dayjs(month + "-01").format("YYYY-MM-DD"));
  const [notes, setNotes] = useState("");

  const add = useMutation({
    mutationFn: async () => (await api.post("/expenses", { title, category, amount: Number(amount), date, notes })).data,
    onSuccess: () => { toast.success("Expense added"); setTitle(""); setAmount(""); setNotes(""); onAdded(); },
    onError: (e) => toast.error(errMessage(e)),
  });

  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-base">Add Expense</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-1.5"><Label>What for?</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Office Rent" /></div>
        <div className="space-y-1.5">
          <Label>Category</Label>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{cap(c)}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5"><Label>Amount (₹)</Label><Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" /></div>
          <div className="space-y-1.5"><Label>Date</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
        </div>
        <div className="space-y-1.5"><Label>Notes</Label><Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" /></div>
        <Button className="w-full" disabled={!title || !amount || add.isPending} onClick={() => add.mutate()}>
          <Plus className="h-4 w-4" /> {add.isPending ? "Saving…" : "Add Expense"}
        </Button>
      </CardContent>
    </Card>
  );
}
