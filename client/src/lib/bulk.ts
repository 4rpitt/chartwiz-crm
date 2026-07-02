import { api } from "./api";

/** entity name → REST collection used to delete it (admin panel). */
export const ENTITY_ENDPOINT: Record<string, string> = {
  Lead: "leads",
  Student: "students",
  Task: "tasks",
  Payment: "payments",
  FollowUp: "follow-ups",
  Course: "courses",
  Campaign: "campaigns",
  User: "users",
};

/** Non-admins request deletion of many records ("Mark to Delete"). */
export async function bulkMarkForDeletion(
  entity: string,
  items: Array<{ id: string; label?: string }>
): Promise<{ ok: number; fail: number }> {
  let ok = 0;
  let fail = 0;
  await Promise.all(
    items.map(async (it) => {
      try {
        await api.post("/deletion-requests", { entity, entityId: it.id, label: it.label });
        ok++;
      } catch {
        fail++;
      }
    })
  );
  return { ok, fail };
}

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
