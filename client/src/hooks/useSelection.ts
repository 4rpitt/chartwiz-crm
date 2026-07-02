import { useCallback, useState } from "react";

/** Manages a set of selected row/card ids for bulk actions. */
export function useSelection() {
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const toggle = useCallback((id: string) => {
    setSelected((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }, []);

  const clear = useCallback(() => setSelected(new Set()), []);

  const isSelected = useCallback((id: string) => selected.has(id), [selected]);

  const allSelected = (ids: string[]) => ids.length > 0 && ids.every((i) => selected.has(i));

  const toggleAll = useCallback((ids: string[]) => {
    setSelected((s) => (ids.length > 0 && ids.every((i) => s.has(i)) ? new Set() : new Set(ids)));
  }, []);

  return { selected, ids: [...selected], count: selected.size, toggle, clear, isSelected, allSelected, toggleAll };
}
