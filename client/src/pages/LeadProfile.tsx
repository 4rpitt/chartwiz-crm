import { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  ArrowLeft,
  Pencil,
  GraduationCap,
  Clock,
  StickyNote,
  CheckSquare,
  CalendarClock,
  Wallet,
  FileText,
  UserCircle2,
  Trash2,
  Plus,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Avatar } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { StageBadge, PriorityBadge, StatusBadge } from "@/components/common/StageBadge";
import { ContactButtons } from "@/components/leads/ContactButtons";
import { LeadFormDialog } from "@/components/leads/LeadFormDialog";
import { ConvertDialog } from "@/components/leads/ConvertDialog";
import { FollowUpDialog } from "@/components/leads/FollowUpDialog";
import { Timeline } from "@/components/leads/Timeline";
import { NotesPanel } from "@/components/leads/NotesPanel";
import { LeadTasksPanel, LeadFollowUpsPanel } from "@/components/leads/LeadPanels";
import { useLead, useChangeStage, useDeleteLead } from "@/hooks/useLeads";
import { LEAD_STAGES, STAGE_META } from "@/types/enums";
import { fmtDate, fmtDateTime, currency } from "@/lib/format";
import { useAuth } from "@/store/auth";
import { toast } from "sonner";

export default function LeadProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: lead, isLoading } = useLead(id);
  const changeStage = useChangeStage();
  const del = useDeleteLead();
  const [editOpen, setEditOpen] = useState(false);
  const [convertOpen, setConvertOpen] = useState(false);
  const [followUpOpen, setFollowUpOpen] = useState(false);

  if (isLoading || !lead) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  const isConverted = lead.status === "CONVERTED" || !!lead.studentId;

  return (
    <div>
      <button onClick={() => navigate(-1)} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back
      </button>

      {/* Header card */}
      <Card className="mb-5">
        <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <Avatar name={lead.studentName} color={lead.assignedTo?.avatarColor ?? "#6366f1"} size={56} />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold">{lead.studentName}</h1>
                <Badge variant="outline">{lead.code}</Badge>
                {isConverted && <Badge variant="success">Converted</Badge>}
              </div>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {lead.phone} {lead.city ? `• ${lead.city}` : ""} {lead.className ? `• ${lead.className}` : ""}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <StatusBadge status={lead.status} />
                <PriorityBadge priority={lead.priority} />
                {lead.tags.map((t) => (
                  <span key={t.id} className="rounded-md px-2 py-0.5 text-xs" style={{ background: `${t.color}20`, color: t.color }}>
                    {t.name}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ContactButtons leadId={lead.id} phone={lead.phone} size="sm" />
            <Select value={lead.stage} onValueChange={(stage) => changeStage.mutate({ id: lead.id, stage })}>
              <SelectTrigger className="w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LEAD_STAGES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {STAGE_META[s].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <Pencil className="h-4 w-4" /> Edit
            </Button>
            {!isConverted ? (
              <Button variant="success" onClick={() => setConvertOpen(true)}>
                <GraduationCap className="h-4 w-4" /> Convert
              </Button>
            ) : lead.studentId ? (
              <Button asChild>
                <Link to={`/students/${lead.studentId}`}>
                  <GraduationCap className="h-4 w-4" /> View Student
                </Link>
              </Button>
            ) : null}
            {user?.role === "ADMIN" && (
              <Button
                variant="ghost"
                size="icon"
                className="text-destructive"
                onClick={() => {
                  if (confirm("Delete this lead permanently?")) {
                    del.mutate(lead.id, { onSuccess: () => { toast.success("Lead deleted"); navigate("/leads"); } });
                  }
                }}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="overview">
        <TabsList className="flex h-auto flex-wrap justify-start">
          <TabsTrigger value="overview"><UserCircle2 /> Overview</TabsTrigger>
          <TabsTrigger value="timeline"><Clock /> Timeline</TabsTrigger>
          <TabsTrigger value="notes"><StickyNote /> Notes</TabsTrigger>
          <TabsTrigger value="tasks"><CheckSquare /> Tasks</TabsTrigger>
          <TabsTrigger value="followups"><CalendarClock /> Follow Ups</TabsTrigger>
          <TabsTrigger value="payments"><Wallet /> Payments</TabsTrigger>
          <TabsTrigger value="admission"><GraduationCap /> Admission</TabsTrigger>
          <TabsTrigger value="documents"><FileText /> Documents</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <Overview lead={lead} />
        </TabsContent>
        <TabsContent value="timeline">
          <Card><CardContent className="pt-5"><Timeline leadId={lead.id} /></CardContent></Card>
        </TabsContent>
        <TabsContent value="notes">
          <NotesPanel leadId={lead.id} />
        </TabsContent>
        <TabsContent value="tasks">
          <LeadTasksPanel leadId={lead.id} tasks={lead.tasks ?? []} />
        </TabsContent>
        <TabsContent value="followups">
          <div className="mb-3 flex justify-end">
            <Button onClick={() => setFollowUpOpen(true)}><Plus className="h-4 w-4" /> Schedule Follow-up</Button>
          </div>
          <LeadFollowUpsPanel followUps={lead.followUps ?? []} />
        </TabsContent>
        <TabsContent value="payments">
          <PaymentsTab lead={lead} />
        </TabsContent>
        <TabsContent value="admission">
          <AdmissionTab lead={lead} onConvert={() => setConvertOpen(true)} />
        </TabsContent>
        <TabsContent value="documents">
          <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">Document storage is local-only. Attach physical/file references in Notes for now.</CardContent></Card>
        </TabsContent>
      </Tabs>

      <LeadFormDialog open={editOpen} onOpenChange={setEditOpen} lead={lead} />
      <ConvertDialog open={convertOpen} onOpenChange={setConvertOpen} lead={lead} />
      <FollowUpDialog open={followUpOpen} onOpenChange={setFollowUpOpen} leadId={lead.id} />
    </div>
  );
}

function Row({ label, value }: { label: string; value?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border/60 py-2.5 last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-right text-sm font-medium">{value ?? "—"}</span>
    </div>
  );
}

function Overview({ lead }: { lead: import("@/types").Lead }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader><CardTitle className="text-base">Student & Contact</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
          <div>
            <Row label="Student Name" value={lead.studentName} />
            <Row label="Phone" value={lead.phone} />
            <Row label="Emergency Contact" value={lead.emergencyContact} />
            <Row label="Email" value={lead.email} />
            <Row label="Educational Qualification" value={lead.qualification} />
          </div>
          <div>
            <Row label="City" value={lead.city} />
            <Row label="State" value={lead.state} />
            <Row label="Lead Score" value={<Badge variant="secondary">{lead.leadScore}/100</Badge>} />
            <Row label="Stage" value={<StageBadge stage={lead.stage} />} />
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader><CardTitle className="text-base">Attribution</CardTitle></CardHeader>
          <CardContent>
            <Row label="Source" value={lead.source ? <span style={{ color: lead.source.color }}>{lead.source.name}</span> : "—"} />
            <Row label="Campaign" value={lead.campaign?.name} />
            <Row label="Ad Set" value={lead.campaign?.adSet} />
            <Row label="UTM Campaign" value={lead.utmCampaign} />
            <Row label="Course Interested" value={lead.course?.name} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Pipeline</CardTitle></CardHeader>
          <CardContent>
            <Row label="Counselor" value={lead.assignedTo?.name} />
            <Row label="Created" value={fmtDate(lead.createdAt)} />
            <Row label="Last Contact" value={lead.lastContactAt ? fmtDateTime(lead.lastContactAt) : "—"} />
            <Row label="Next Follow-up" value={lead.nextFollowUpAt ? fmtDateTime(lead.nextFollowUpAt) : "—"} />
            <Row label="Expected Joining" value={fmtDate(lead.expectedJoinDate)} />
          </CardContent>
        </Card>
      </div>

      {lead.remarks && (
        <Card className="lg:col-span-3">
          <CardHeader><CardTitle className="text-base">Remarks</CardTitle></CardHeader>
          <CardContent><p className="text-sm">{lead.remarks}</p></CardContent>
        </Card>
      )}
    </div>
  );
}

function PaymentsTab({ lead }: { lead: import("@/types").Lead }) {
  const payments = lead.student?.payments ?? [];
  if (!lead.studentId) {
    return <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">Payments appear after the lead is converted to a student.</CardContent></Card>;
  }
  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Payment History</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        {payments.length === 0 && <p className="text-sm text-muted-foreground">No payments recorded.</p>}
        {payments.map((p) => (
          <div key={p.id} className="flex items-center justify-between rounded-lg border border-border p-3">
            <div>
              <p className="font-medium">{currency(p.amount)}</p>
              <p className="text-xs text-muted-foreground">{p.receiptNo} • {p.mode}</p>
            </div>
            <StatusBadge status={p.status} />
          </div>
        ))}
        <Button asChild variant="outline" className="w-full">
          <Link to={`/students/${lead.studentId}`}>Manage in Student Profile</Link>
        </Button>
      </CardContent>
    </Card>
  );
}

function AdmissionTab({ lead, onConvert }: { lead: import("@/types").Lead; onConvert: () => void }) {
  if (!lead.admission) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
          <GraduationCap className="h-10 w-10 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">This lead has not been admitted yet.</p>
          {lead.status !== "CONVERTED" && <Button variant="success" onClick={onConvert}><GraduationCap className="h-4 w-4" /> Convert to Student</Button>}
        </CardContent>
      </Card>
    );
  }
  const a = lead.admission;
  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Admission Details</CardTitle></CardHeader>
      <CardContent className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
        <div>
          <Row label="Enrollment No" value={a.enrollmentNo} />
          <Row label="Course" value={a.course?.name} />
          <Row label="Batch" value={a.batch} />
          <Row label="Admission Date" value={fmtDate(a.admissionDate)} />
        </div>
        <div>
          <Row label="Total Fee" value={currency(a.totalFee)} />
          <Row label="Discount" value={currency(a.discount)} />
          <Row label="Net Fee" value={<span className="font-bold">{currency(a.netFee)}</span>} />
          <Row label="Payment Mode" value={a.paymentMode} />
        </div>
      </CardContent>
    </Card>
  );
}
