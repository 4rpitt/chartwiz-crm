import axios, { type AxiosError } from "axios";
import { useAuth } from "@/store/auth";
import { toast } from "sonner";

export const api = axios.create({
  baseURL: "/api",
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = useAuth.getState().token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error: AxiosError<{ error?: { message?: string; code?: string } }>) => {
    const status = error.response?.status;
    const message = error.response?.data?.error?.message ?? error.message;

    if (status === 401) {
      const hadToken = useAuth.getState().token;
      useAuth.getState().logout();
      if (hadToken && !location.pathname.includes("/login")) {
        toast.error("Session expired. Please sign in again.");
        location.href = "/login";
      }
    }
    return Promise.reject({ ...error, message });
  }
);

/** Helper to extract a friendly message from a rejected api promise. */
export function errMessage(e: unknown): string {
  if (typeof e === "object" && e && "message" in e) return String((e as { message: unknown }).message);
  return "Something went wrong";
}

/** Triggers a browser download from an authenticated export endpoint. */
export async function downloadFile(url: string, filename?: string) {
  const res = await api.get(url, { responseType: "blob" });
  const blob = new Blob([res.data]);
  const link = document.createElement("a");
  const objectUrl = URL.createObjectURL(blob);
  link.href = objectUrl;
  const disposition = res.headers["content-disposition"] as string | undefined;
  const serverName = disposition?.match(/filename="?([^"]+)"?/)?.[1];
  link.download = filename ?? serverName ?? "export";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
}
