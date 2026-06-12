// Stable per-browser device id — required by POST /api/v1/auth/lm/login.
// Generated once and persisted in localStorage so the backend sees a consistent
// device across logins/refreshes on this browser.

const DEVICE_KEY = "ft_device_id";

export function getDeviceId(): string {
  if (typeof window === "undefined") return "server";
  let id = window.localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}
