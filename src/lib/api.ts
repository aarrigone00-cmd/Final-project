import type {
  AutocompleteResponse,
  AutocompleteResult,
  SearchRequest,
  SearchResponse,
  SearchType,
} from "./types";

/** Error with a plain-language message safe to show as-is, plus a status for the "Details" disclosure. */
export class ApiError extends Error {
  status: number | null;
  constructor(message: string, status: number | null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

const TIMEOUT_MS = 15_000;
const GENERIC = "We couldn't load data from USAspending.gov. This is usually temporary.";

export const isAbort = (e: unknown) => e instanceof DOMException && e.name === "AbortError";

async function postJson<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  // Combine the caller's signal (cancel when a newer request starts) with a 15s timeout.
  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, TIMEOUT_MS);
  const onAbort = () => ctrl.abort();
  signal?.addEventListener("abort", onAbort);

  try {
    let res: Response;
    try {
      res = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
    } catch (e) {
      if (timedOut) throw new ApiError("USAspending.gov took too long to answer. This is usually temporary.", null);
      if (signal?.aborted || isAbort(e)) throw e;
      throw new ApiError("We couldn't connect. Check your internet connection, then try again.", null);
    }

    let data: unknown = null;
    try {
      data = await res.json();
    } catch {
      /* non-JSON body */
    }
    if (!res.ok) {
      const msg =
        data && typeof data === "object" && typeof (data as { error?: unknown }).error === "string"
          ? (data as { error: string }).error
          : GENERIC;
      throw new ApiError(msg, res.status);
    }
    if (data === null) throw new ApiError(GENERIC, res.status);
    return data as T;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

export async function autocomplete(
  type: SearchType,
  text: string,
  signal?: AbortSignal,
): Promise<AutocompleteResult[]> {
  const data = await postJson<AutocompleteResponse>("/api/autocomplete", { type, text }, signal);
  return Array.isArray(data.results) ? data.results : [];
}

export function search(req: SearchRequest, signal?: AbortSignal): Promise<SearchResponse> {
  return postJson<SearchResponse>("/api/search", req, signal);
}
