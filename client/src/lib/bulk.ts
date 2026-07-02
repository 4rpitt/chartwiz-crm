import { api } from "./api";

/**
 * Deletes many records by calling the resource's DELETE endpoint for each id.
 * Reuses the same per-item logic (archive-vs-delete, guards) as single deletes.
 * Returns how many succeeded vs were skipped (e.g. converted leads, self-delete).
 */
export async function bulkDelete(resource: string, ids: string[]): Promise<{ ok: number; fail: number }> {
  let ok = 0;
  let fail = 0;
  await Promise.all(
    ids.map(async (id) => {
      try {
        await api.delete(`/${resource}/${id}`);
        ok++;
      } catch {
        fail++;
      }
    })
  );
  return { ok, fail };
}
