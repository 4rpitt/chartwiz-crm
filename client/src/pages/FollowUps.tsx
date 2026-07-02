import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, CheckCircle2, Circle, Phone } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/common/EmptyState";
import { PriorityBadge, StatusBadge } from "@/components/common/StageBadge";
import { ContactButtons } from "@/components/leads/ContactButtons";
import { useFollowUps, useFollowUpMutations } from "@/hooks/useData";
import { fmtDateTime, isOverdue } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function FollowUps() {
  const [tab, setTab] = useState("today");
  const params = tab === "all" ? { pageSize: 100 } : tab === "overdue" ? { filter: "overdue", pageSize: 100 } : tab === "today" ? { filter: "today", pageSize: 100 } : { status: "PENDING", pageSize: 100 };
  const { data, isLoading } = useFollowUps(params);
  const { update } = useFollowUpMutations();
  const items = data?.data ?? [];

  return (
    <div>
      <PageHeader title="Follow Ups" subtitle="Stay on top of every conversation" />
      <Card>
        <div className="p-4">
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList>
              <TabsTrigger value="today">Today</TabsTrigger>
              <TabsTrigger value="overdue">Overdue</TabsTrigger>
              <TabsTrigger value="pending">Upcoming</TabsTrigger>
              <TabsTrigger value="all">All</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <CardContent className="space-y-2">
          {isLoading && Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}
          {!isLoading && !items.length && <EmptyState icon={CalendarClock} title="Nothing here" description="No follow-ups in this view." />}
          {items.map((f) => (
            <div key={f.id} className="flex items-center gap-3 rounded-lg border border-border p-3">
              <button onClick={() => update.mutate({ id: f.id, data: { status: f.status === "COMPLETED" ? "PENDING" : "COMPLETED" } })}>
                {f.status === "COMPLETED" ? <CheckCircle2 className="h-5 w-5 text-success" /> : <Circle className="h-5 w-5 text-muted-foreground" />}
              </button>
              <div className="flex flex-1 items-center gap-3 min-w-0">
                {f.lead && <Avatar name={f.lead.studentName} size={32} color={f.user?.avatarColor} />}
                <div className="min-w-0">
                  {f.lead ? <Link to={`/leads/${f.leadId}`} className="font-medium hover:text-primary">{f.lead.studentName}</Link> : <span className="font-medium">Lead</span>}
                  <p className={cn("text-xs", isOverdue(f.scheduledAt) && f.status !== "COMPLETED" ? "text-destructive" : "text-muted-foreground")}>
                    {fmtDateTime(f.scheduledAt)} {f.notes ? `• ${f.notes}` : ""}
                  </p>
                </div>
              </div>
              <PriorityBadge priority={f.priority} />
              <StatusBadge status={f.status} />
              {f.lead && <ContactButtons leadId={f.leadId} phone={f.lead.phone} />}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
