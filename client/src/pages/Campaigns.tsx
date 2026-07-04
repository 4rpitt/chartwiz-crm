import { useState, useEffect } from "react";
import { Plus, Megaphone, TrendingUp, TrendingDown, Pencil, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { BulkBar } from "@/components/common/BulkBar";
import { useCampaigns } from "@/hooks/useMeta";
import { useCampaignMutations } from "@/hooks/useData";
import { useSelection } from "@/hooks/useSelection";
import { useAuth } from "@/store/auth";
import { confirmTwice } from "@/lib/confirm";
import { bulkDelete } from "@/lib/bulk";
import { CAMPAIGN_PLATFORMS } from "@/types/enums";
import { currency, compactCurrency } from "@/lib/format";
import { errMessage } from "@/lib/api";
import { useQueryClient } from "@tanstack/react-query";
import type { Campaign } from "@/types";
import { toast } from "sonner";

export default function Campaigns() {
  const { data: campaigns } = useCampaigns();
  const { user } = useAuth();
  const { remove } = useCampaignMutations();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Campaign | null>(null);
  const isAdmin = user?.role === "ADMIN";
  const qc = useQueryClient();
  const sel = useSelection();
  const [bulkBusy, setBulkBusy] = useState(false);
  const pageIds = (campaigns ?? []).map((c) => c.id);

  const bulkRemove = async () => {
    if (!confirmTwice(`Delete ${sel.count} selected campaign(s)?`)) return;
    setBulkBusy(true);
    const { ok, fail } = await bulkDelete("campaigns", sel.ids);
    setBulkBusy(false);
    sel.clear();
    qc.invalidateQueries();
    toast.success(`${ok} deleted${fail ? `, ${fail} skipped` : ""}`);
  };

  const onDelete = (c: Campaign) => {
    const first = (c.totalLeads ?? 0) > 0
      ? `"${c.name}" has ${c.totalLeads} linked lead(s). It will be archived (kept for attribution). Continue?`
      : `Delete campaign "${c.name}" permanently?`;
    if (!confirmTwice(first)) return;
    remove.mutate(c.id, {
      onSuccess: (res: { archived?: boolean }) => toast.success(res?.archived ? "Campaign archived" : "Campaign deleted"),
      onError: (e) => toast.error(errMessage(e)),
    });
  };

  const totals = (campaigns ?? []).reduce(
    (acc, c) => ({
      leads: acc.leads + (c.totalLeads ?? 0),
      admissions: acc.admissions + (c.admissions ?? 0),
      revenue: acc.revenue + (c.revenue ?? 0),
      spend: acc.spend + (c.spend ?? 0),
    }),
    { leads: 0, admissions: 0, revenue: 0, spend: 0 }
  );

  return (
    <div>
      <PageHeader
        title="Campaigns"
        subtitle="Meta ad performance & ROI"
        actions={isAdmin && <Button onClick={() => { setEditing(null); setOpen(true); }}><Plus className="h-4 w-4" /> New Campaign</Button>}
      />

      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MiniStat label="Total Leads" value={totals.leads} />
        <MiniStat label="Admissions" value={totals.admissions} />
        <MiniStat label="Revenue" value={compactCurrency(totals.revenue)} />
        <MiniStat label="Ad Spend" value={compactCurrency(totals.spend)} />
      </div>

      {isAdmin && <BulkBar count={sel.count} noun="campaigns" busy={bulkBusy} onDelete={bulkRemove} onClear={sel.clear} />}

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              {isAdmin && (
                <TableHead className="w-10">
                  <Checkbox checked={sel.allSelected(pageIds)} onCheckedChange={() => sel.toggleAll(pageIds)} aria-label="Select all" />
                </TableHead>
              )}
              <TableHead>Campaign</TableHead>
              <TableHead>Platform</TableHead>
              <TableHead>Leads</TableHead>
              <TableHead>Admissions</TableHead>
              <TableHead>Conv.</TableHead>
              <TableHead>CPL</TableHead>
              <TableHead>Revenue</TableHead>
              <TableHead>ROI</TableHead>
              {isAdmin && <TableHead></TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {campaigns?.map((c) => (
              <TableRow key={c.id} data-state={sel.isSelected(c.id) ? "selected" : undefined}>
                {isAdmin && (
                  <TableCell>
                    <Checkbox checked={sel.isSelected(c.id)} onCheckedChange={() => sel.toggle(c.id)} aria-label="Select campaign" />
                  </TableCell>
                )}
                <TableCell>
                  <p className="font-medium">{c.name}</p>
                  <p className="text-xs text-muted-foreground">{c.adSet ?? ""}{c.adName ? ` • ${c.adName}` : ""}</p>
                </TableCell>
                <TableCell><Badge variant="secondary">{c.platform}</Badge></TableCell>
                <TableCell>{c.totalLeads ?? 0}</TableCell>
                <TableCell>{c.admissions ?? 0}</TableCell>
                <TableCell>{(c.conversion ?? 0).toFixed(0)}%</TableCell>
                <TableCell>{currency(c.costPerLead)}</TableCell>
                <TableCell className="font-medium">{currency(c.revenue ?? 0)}</TableCell>
                <TableCell>
                  <span className={`inline-flex items-center gap-1 font-medium ${(c.roi ?? 0) >= 0 ? "text-success" : "text-destructive"}`}>
                    {(c.roi ?? 0) >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                    {(c.roi ?? 0).toFixed(0)}%
                  </span>
                </TableCell>
                {isAdmin && (
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon-sm" onClick={() => { setEditing(c); setOpen(true); }} title="Edit"><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon-sm" className="text-destructive hover:bg-destructive/10" title="Delete campaign" onClick={() => onDelete(c)}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </TableCell>
                )}
              </TableRow>
            ))}
            {!campaigns?.length && <TableRow><TableCell colSpan={isAdmin ? 10 : 9} className="py-12 text-center text-sm text-muted-foreground">No campaigns yet</TableCell></TableRow>}
          </TableBody>
        </Table>
      </Card>

      {isAdmin && <CampaignDialog open={open} onOpenChange={setOpen} campaign={editing} />}
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string | number }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 py-4">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><Megaphone className="h-5 w-5" /></span>
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="text-xl font-bold">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function CampaignDialog({ open, onOpenChange, campaign }: { open: boolean; onOpenChange: (o: boolean) => void; campaign: Campaign | null }) {
  const { create, update } = useCampaignMutations();
  const [form, setForm] = useState({ name: "", adSet: "", adName: "", platform: "META", budget: 0, costPerLead: 0 });

  useEffect(() => {
    if (!open) return;
    setForm({
      name: campaign?.name ?? "",
      adSet: campaign?.adSet ?? "",
      adName: campaign?.adName ?? "",
      platform: campaign?.platform ?? "META",
      budget: campaign?.budget ?? 0,
      costPerLead: campaign?.costPerLead ?? 0,
    });
  }, [open, campaign]);

  const submit = async () => {
    if (!form.name.trim()) return toast.error("Name required");
    try {
      if (campaign) await update.mutateAsync({ id: campaign.id, data: form });
      else await create.mutateAsync(form);
      toast.success(campaign ? "Campaign updated" : "Campaign created");
      onOpenChange(false);
    } catch (e) {
      toast.error(errMessage(e));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>{campaign ? "Edit Campaign" : "New Campaign"}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5"><Label>Campaign Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>Ad Set</Label><Input value={form.adSet} onChange={(e) => setForm({ ...form, adSet: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Ad Name</Label><Input value={form.adName} onChange={(e) => setForm({ ...form, adName: e.target.value })} /></div>
          </div>
          <div className="space-y-1.5">
            <Label>Platform</Label>
            <Select value={form.platform} onValueChange={(v) => setForm({ ...form, platform: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{CAMPAIGN_PLATFORMS.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>Budget</Label><Input type="number" value={form.budget} onChange={(e) => setForm({ ...form, budget: Number(e.target.value) })} /></div>
            <div className="space-y-1.5"><Label>Cost / Lead</Label><Input type="number" value={form.costPerLead} onChange={(e) => setForm({ ...form, costPerLead: Number(e.target.value) })} /></div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={create.isPending || update.isPending}>
            {create.isPending || update.isPending ? "Saving…" : campaign ? "Save" : "Create"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
