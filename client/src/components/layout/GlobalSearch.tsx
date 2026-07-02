import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Search, User2, GraduationCap, Megaphone, BookOpen } from "lucide-react";
import { api } from "@/lib/api";
import { useDebounce } from "@/hooks/useDebounce";
import { Popover, PopoverContent, PopoverAnchor } from "@/components/ui/popover";
import { Spinner } from "@/components/common/EmptyState";

interface SearchResults {
  leads: { id: string; code: string; studentName: string; phone: string; stage: string }[];
  students: { id: string; name: string; rollNo: string; phone: string }[];
  campaigns: { id: string; name: string; platform: string }[];
  courses: { id: string; name: string; color: string }[];
}

export function GlobalSearch() {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const debounced = useDebounce(q, 250);
  const navigate = useNavigate();

  const { data, isFetching } = useQuery({
    queryKey: ["search", debounced],
    queryFn: async () => (await api.get<SearchResults>("/search", { params: { q: debounced } })).data,
    enabled: debounced.length >= 2,
  });

  const go = (path: string) => {
    setOpen(false);
    setQ("");
    navigate(path);
  };

  const hasResults = data && (data.leads.length || data.students.length || data.campaigns.length || data.courses.length);

  return (
    <Popover open={open && q.length >= 2} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
            }}
            placeholder="Search leads, students, phone, campaigns…"
            className="h-9 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm shadow-soft focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
      </PopoverAnchor>
      <PopoverContent align="start" className="w-[28rem] max-w-[90vw] p-2" onOpenAutoFocus={(e) => e.preventDefault()}>
        {isFetching && (
          <div className="flex items-center gap-2 px-2 py-3 text-sm text-muted-foreground">
            <Spinner className="h-4 w-4" /> Searching…
          </div>
        )}
        {!isFetching && !hasResults && <p className="px-2 py-3 text-sm text-muted-foreground">No results found.</p>}
        {!!data?.leads.length && (
          <Group label="Leads">
            {data.leads.map((l) => (
              <Item key={l.id} icon={<User2 className="h-4 w-4 text-primary" />} title={l.studentName} subtitle={`${l.code} • ${l.phone}`} onClick={() => go(`/leads/${l.id}`)} />
            ))}
          </Group>
        )}
        {!!data?.students.length && (
          <Group label="Students">
            {data.students.map((s) => (
              <Item key={s.id} icon={<GraduationCap className="h-4 w-4 text-green-600" />} title={s.name} subtitle={`${s.rollNo} • ${s.phone}`} onClick={() => go(`/students/${s.id}`)} />
            ))}
          </Group>
        )}
        {!!data?.campaigns.length && (
          <Group label="Campaigns">
            {data.campaigns.map((c) => (
              <Item key={c.id} icon={<Megaphone className="h-4 w-4 text-fuchsia-600" />} title={c.name} subtitle={c.platform} onClick={() => go(`/campaigns`)} />
            ))}
          </Group>
        )}
        {!!data?.courses.length && (
          <Group label="Courses">
            {data.courses.map((c) => (
              <Item key={c.id} icon={<BookOpen className="h-4 w-4" style={{ color: c.color }} />} title={c.name} subtitle="Course" onClick={() => go(`/courses`)} />
            ))}
          </Group>
        )}
      </PopoverContent>
    </Popover>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-1">
      <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

function Item({ icon, title, subtitle, onClick }: { icon: React.ReactNode; title: string; subtitle: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left text-sm hover:bg-accent">
      <span className="flex h-8 w-8 items-center justify-center rounded-md bg-muted">{icon}</span>
      <span className="min-w-0">
        <span className="block truncate font-medium">{title}</span>
        <span className="block truncate text-xs text-muted-foreground">{subtitle}</span>
      </span>
    </button>
  );
}
