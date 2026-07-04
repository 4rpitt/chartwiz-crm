import { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { ArrowLeft, Plus, Wallet, GraduationCap, ExternalLink, ClipboardList } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { StatusBadge } from "@/components/common/StageBadge";
import { PaymentDialog } from "@/components/payments/PaymentDialog";
import { StudentDetailsDialog } from "@/components/students/StudentDetailsDialog";
import { useStudent } from "@/hooks/useData";
import { currency, fmtDate, fmtDateTime } from "@/lib/format";

export default function StudentProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: s, isLoading } = useStudent(id);
  const [payOpen, setPayOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);

  if (isLoading || !s) return <div className="space-y-4"><Skeleton className="h-32 w-full" /><Skeleton className="h-80 w-full" /></div>;

  const fees = s.fees ?? { netFee: 0, paid: 0, pending: 0 };

  return (
    <div>
      <button onClick={() => navigate(-1)} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back
      </button>

      <Card className="mb-5">
        <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            {s.photoUrl ? (
              <img src={s.photoUrl} alt={s.name} className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-border" />
            ) : (
              <Avatar name={s.name} color={s.course?.color ?? "#10b981"} size={56} />
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold">{s.name}</h1>
                <StatusBadge status={s.status} />
              </div>
              <p className="mt-0.5 text-sm text-muted-foreground">{s.phone} {s.city ? `• ${s.city}` : ""} {s.course ? `• ${s.course.name}` : ""}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {s.leadId && (
              <Button asChild variant="outline">
                <Link to={`/leads/${s.leadId}`}><ExternalLink className="h-4 w-4" /> Lead History</Link>
              </Button>
            )}
            <Button variant="outline" onClick={() => setDetailsOpen(true)}><ClipboardList className="h-4 w-4" /> Admission Form</Button>
            <Button onClick={() => setPayOpen(true)}><Plus className="h-4 w-4" /> Record Payment</Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <FeeCard label="Total Fee" value={currency(fees.netFee)} tone="bg-gradient-to-br from-primary to-indigo-600" />
        <FeeCard label="Collected" value={currency(fees.paid)} tone="bg-gradient-to-br from-green-500 to-emerald-600" />
        <FeeCard label="Pending" value={currency(fees.pending)} tone="bg-gradient-to-br from-amber-500 to-orange-600" />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader><CardTitle className="text-base">Details</CardTitle></CardHeader>
          <CardContent className="space-y-0 text-sm">
            <Detail label="Parent" value={s.parentName} />
            <Detail label="Email" value={s.email} />
            <Detail label="Class" value={s.className} />
            <Detail label="School" value={s.school} />
            <Detail label="Batch" value={s.batch} />
            <Detail label="Joined" value={fmtDate(s.joinedAt)} />
            {s.admission && <Detail label="Enrollment" value={s.admission.enrollmentNo} />}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Payment History</CardTitle>
            <Button variant="outline" size="sm" onClick={() => setPayOpen(true)}><Wallet className="h-4 w-4" /> Add</Button>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Receipt</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Mode</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!s.payments?.length && <TableRow><TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">No payments recorded</TableCell></TableRow>}
                {s.payments?.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono text-xs">{p.receiptNo}</TableCell>
                    <TableCell className="font-medium">{currency(p.amount)}</TableCell>
                    <TableCell className="text-sm">{p.mode.replace(/_/g, " ")}</TableCell>
                    <TableCell><StatusBadge status={p.status} /></TableCell>
                    <TableCell className="text-sm text-muted-foreground">{p.status === "PAID" ? fmtDateTime(p.paidAt) : `Due ${fmtDate(p.dueAt)}`}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Full admission-form record */}
      <Card className="mt-4">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Admission Form Details</CardTitle>
          <Button variant="outline" size="sm" onClick={() => setDetailsOpen(true)}><ClipboardList className="h-4 w-4" /> Edit</Button>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-x-8 md:grid-cols-3">
          <div>
            <SectionTitle>Personal</SectionTitle>
            <Detail label="Date of Birth" value={fmtDate(s.dateOfBirth)} />
            <Detail label="Gender" value={cap(s.gender)} />
            <Detail label="Nationality" value={s.nationality} />
            <Detail label="Aadhaar No" value={s.aadhaarNo} />
            <Detail label="Aadhaar Card" value={<span className={s.aadhaarSubmitted ? "font-medium text-green-600 dark:text-green-400" : "text-amber-600 dark:text-amber-400"}>{s.aadhaarSubmitted ? "Submitted ✓" : "Not submitted"}</span>} />
            <Detail label="Address" value={s.address} />
            <Detail label="Postal Code" value={s.postalCode} />
            <Detail label="Program" value={cap(s.preferredProgram)} />
          </div>
          <div>
            <SectionTitle>Parent / Guardian</SectionTitle>
            <Detail label="Father" value={s.fatherName} />
            <Detail label="Father's Occupation" value={s.fatherOccupation} />
            <Detail label="Father's Contact" value={s.fatherContact} />
            <Detail label="Mother" value={s.motherName} />
            <Detail label="Mother's Occupation" value={s.motherOccupation} />
            <Detail label="Mother's Contact" value={s.motherContact} />
            <Detail label="Guardian" value={s.guardianName} />
            <Detail label="Guardian Relation" value={s.guardianRelation} />
            <Detail label="Guardian Contact" value={s.guardianContact} />
          </div>
          <div>
            <SectionTitle>Emergency Contact</SectionTitle>
            <Detail label="Name" value={s.emergencyName} />
            <Detail label="Relationship" value={s.emergencyRelation} />
            <Detail label="Contact" value={s.emergencyContact} />
            <SectionTitle>Additional</SectionTitle>
            <Detail label="How they heard" value={s.howHeard} />
          </div>
        </CardContent>
      </Card>

      <PaymentDialog open={payOpen} onOpenChange={setPayOpen} studentId={s.id} />
      <StudentDetailsDialog open={detailsOpen} onOpenChange={setDetailsOpen} student={s} />
    </div>
  );
}

const cap = (v?: string | null) => (v ? v[0] + v.slice(1).toLowerCase() : undefined);

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <p className="mb-1 mt-3 text-xs font-semibold uppercase tracking-wide text-primary first:mt-0">{children}</p>;
}

function FeeCard({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className={`relative overflow-hidden rounded-xl p-5 text-white shadow-card ${tone}`}>
      <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/10" />
      <Wallet className="h-6 w-6 opacity-90" />
      <p className="mt-3 text-xs font-medium uppercase tracking-wide text-white/80">{label}</p>
      <p className="mt-0.5 text-2xl font-bold">{value}</p>
    </div>
  );
}

function Detail({ label, value }: { label: string; value?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between border-b border-border/60 py-2.5 last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value ?? "—"}</span>
    </div>
  );
}
