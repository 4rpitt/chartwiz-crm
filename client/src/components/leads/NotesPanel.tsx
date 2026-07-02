import { useState } from "react";
import { Pin, PinOff, Trash2, Pencil, Check, X } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/common/EmptyState";
import { useNotes, useNoteMutations } from "@/hooks/useData";
import { fmtDateTime } from "@/lib/format";
import { StickyNote } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export function NotesPanel({ leadId }: { leadId: string }) {
  const { data: notes } = useNotes(leadId);
  const { create, update, remove } = useNoteMutations(leadId);
  const [body, setBody] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState("");

  const add = async () => {
    if (!body.trim()) return;
    await create.mutateAsync({ leadId, body: body.trim() });
    setBody("");
    toast.success("Note added");
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="pt-5">
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write a note about this lead… (parents' concerns, fee discussion, etc.)" rows={3} />
          <div className="mt-2 flex justify-end">
            <Button onClick={add} disabled={!body.trim() || create.isPending}>
              Add Note
            </Button>
          </div>
        </CardContent>
      </Card>

      {!notes?.length && <EmptyState icon={StickyNote} title="No notes yet" description="Add the first note above." />}

      <div className="space-y-3">
        {notes?.map((n) => (
          <Card key={n.id} className={cn(n.isPinned && "border-primary/40 bg-primary/5")}>
            <CardContent className="pt-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Avatar name={n.author?.name ?? "U"} color={n.author?.avatarColor} size={28} />
                  <div>
                    <p className="text-sm font-medium">{n.author?.name ?? "Unknown"}</p>
                    <p className="text-xs text-muted-foreground">{fmtDateTime(n.createdAt)}{n.updatedAt !== n.createdAt ? " • edited" : ""}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon-sm" onClick={() => update.mutate({ id: n.id, data: { isPinned: !n.isPinned } })} title={n.isPinned ? "Unpin" : "Pin"}>
                    {n.isPinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
                  </Button>
                  <Button variant="ghost" size="icon-sm" onClick={() => { setEditId(n.id); setEditBody(n.body); }}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon-sm" className="text-destructive" onClick={() => remove.mutate(n.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              {editId === n.id ? (
                <div className="mt-3 space-y-2">
                  <Textarea value={editBody} onChange={(e) => setEditBody(e.target.value)} rows={3} />
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" size="sm" onClick={() => setEditId(null)}><X className="h-4 w-4" /> Cancel</Button>
                    <Button size="sm" onClick={() => { update.mutate({ id: n.id, data: { body: editBody } }); setEditId(null); }}><Check className="h-4 w-4" /> Save</Button>
                  </div>
                </div>
              ) : (
                <p className="mt-3 whitespace-pre-wrap text-sm">{n.body}</p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
