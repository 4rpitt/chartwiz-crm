import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
  type DragStartEvent,
  type DragEndEvent,
} from "@dnd-kit/core";
import { useDroppable, useDraggable } from "@dnd-kit/core";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { PriorityBadge } from "@/components/common/StageBadge";
import { ContactButtons } from "@/components/leads/ContactButtons";
import { LeadFormDialog } from "@/components/leads/LeadFormDialog";
import { useKanban, useChangeStage } from "@/hooks/useLeads";
import { LEAD_STAGES, STAGE_META, type LeadStage } from "@/types/enums";
import { fromNow } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Lead } from "@/types";
import { toast } from "sonner";

export default function Pipeline() {
  const { data, isLoading } = useKanban({});
  const changeStage = useChangeStage();
  const [activeLead, setActiveLead] = useState<Lead | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const navigate = useNavigate();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const columns = useMemo(() => {
    const map = new Map<string, Lead[]>();
    LEAD_STAGES.forEach((s) => map.set(s, []));
    data?.columns.forEach((c) => map.set(c.stage, c.leads));
    return map;
  }, [data]);

  const onDragStart = (e: DragStartEvent) => {
    const lead = findLead(e.active.id as string);
    setActiveLead(lead ?? null);
  };

  const findLead = (id: string): Lead | undefined => {
    for (const leads of columns.values()) {
      const found = leads.find((l) => l.id === id);
      if (found) return found;
    }
  };

  const onDragEnd = (e: DragEndEvent) => {
    setActiveLead(null);
    const leadId = e.active.id as string;
    const overStage = e.over?.id as LeadStage | undefined;
    if (!overStage || !LEAD_STAGES.includes(overStage)) return;
    const lead = findLead(leadId);
    if (!lead || lead.stage === overStage) return;
    changeStage.mutate(
      { id: leadId, stage: overStage },
      { onSuccess: () => toast.success(`Moved to ${STAGE_META[overStage].label}`) }
    );
  };

  return (
    <div className="flex h-[calc(100vh-7rem)] flex-col">
      <PageHeader
        title="Lead Pipeline"
        subtitle={`${data?.columns.reduce((n, c) => n + c.leads.length, 0) ?? 0} leads · drag cards between stages to update them`}
        actions={
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" /> New Lead
          </Button>
        }
      />

      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={onDragStart} onDragEnd={onDragEnd}>
        <div className="no-scrollbar flex flex-1 gap-3 overflow-x-auto pb-4">
          {LEAD_STAGES.map((stage) => (
            <Column key={stage} stage={stage} leads={columns.get(stage) ?? []} loading={isLoading} onOpen={(id) => navigate(`/leads/${id}`)} />
          ))}
        </div>
        <DragOverlay>{activeLead && <LeadCard lead={activeLead} dragging />}</DragOverlay>
      </DndContext>

      <LeadFormDialog open={addOpen} onOpenChange={setAddOpen} />
    </div>
  );
}

function Column({ stage, leads, loading, onOpen }: { stage: LeadStage; leads: Lead[]; loading: boolean; onOpen: (id: string) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  const meta = STAGE_META[stage];
  return (
    <div className="flex w-72 shrink-0 flex-col">
      <div className="mb-2 flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: meta.dot }} />
          <span className="text-sm font-semibold">{meta.label}</span>
          <span className="rounded-full bg-muted px-1.5 text-xs text-muted-foreground">{leads.length}</span>
        </div>
      </div>
      <div
        ref={setNodeRef}
        className={cn(
          "no-scrollbar flex-1 space-y-2 overflow-y-auto rounded-xl border border-border bg-muted/40 p-2 transition-colors",
          isOver && "border-primary bg-primary/5"
        )}
      >
        {loading && <div className="h-24 animate-pulse rounded-lg bg-muted" />}
        {leads.map((lead) => (
          <DraggableCard key={lead.id} lead={lead} onOpen={onOpen} />
        ))}
        {!loading && leads.length === 0 && <p className="px-2 py-6 text-center text-xs text-muted-foreground">No leads</p>}
      </div>
    </div>
  );
}

function DraggableCard({ lead, onOpen }: { lead: Lead; onOpen: (id: string) => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: lead.id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined, opacity: isDragging ? 0.4 : 1 }}
      {...attributes}
      {...listeners}
    >
      <LeadCard lead={lead} onOpen={onOpen} />
    </div>
  );
}

function LeadCard({ lead, onOpen, dragging }: { lead: Lead; onOpen?: (id: string) => void; dragging?: boolean }) {
  return (
    <div
      onClick={() => onOpen?.(lead.id)}
      className={cn(
        "cursor-pointer rounded-lg border border-border bg-card p-3 shadow-soft transition-shadow hover:shadow-elevated",
        dragging && "rotate-2 shadow-elevated"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{lead.studentName}</p>
          <p className="text-xs text-muted-foreground">{lead.code}</p>
        </div>
        <PriorityBadge priority={lead.priority} />
      </div>
      {lead.course && (
        <span className="mt-2 inline-flex items-center gap-1 text-xs" style={{ color: lead.course.color }}>
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: lead.course.color }} /> {lead.course.name}
        </span>
      )}
      <div className="mt-3 flex items-center justify-between" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-1.5">
          {lead.assignedTo && <Avatar name={lead.assignedTo.name} color={lead.assignedTo.avatarColor} size={22} />}
          <span className="text-[11px] text-muted-foreground">{fromNow(lead.updatedAt)}</span>
        </div>
        <ContactButtons leadId={lead.id} phone={lead.phone} />
      </div>
    </div>
  );
}
