/**
 * After a new deployment, a tab that was opened on the previous version can ask for code files that
 * no longer exist. That is not a real failure: loading the page again fixes it. We reload once
 * automatically (guarded so a genuine error can never cause a reload loop).
 */
const KEY = "muhurto:recovered-at";

export function isStaleVersionError(error: unknown): boolean {
  const e = error as { name?: string; message?: string } | null;
  const text = `${e?.name ?? ""} ${e?.message ?? ""}`;
  return /ChunkLoadError|Loading (CSS )?chunk|dynamically imported module|Importing a module script failed|Failed to find Server Action|deployment|NEXT_NOT_FOUND_CHUNK|Unexpected token '<'/i.test(text);
}

/** Reloads the page once per minute at most. Returns true when a reload was started. */
export function reloadOnce(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const last = Number(sessionStorage.getItem(KEY) || 0);
    if (Date.now() - last < 60_000) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    /* storage blocked: still reload, the browser itself stops true loops */
  }
  window.location.reload();
  return true;
}
