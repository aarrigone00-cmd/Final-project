// JSON response helpers. Errors are plain language because the UI shows them as-is.

const SUCCESS_CACHE = "public, max-age=0, s-maxage=300";

export function ok(data: unknown): Response {
  return Response.json(data, { status: 200, headers: { "Cache-Control": SUCCESS_CACHE } });
}

export function fail(status: number, message: string, extraHeaders: Record<string, string> = {}): Response {
  return Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store", ...extraHeaders } });
}

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const MAX_BODY_BYTES = 4_096;

/** Accept POST only; parse a small JSON object body. Throws HttpError on bad input. */
export async function readJsonBody(req: Request): Promise<Record<string, unknown>> {
  if (req.method !== "POST") {
    throw new HttpError(405, "This address only accepts searches sent from the app (POST requests).");
  }
  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) {
    throw new HttpError(413, "That request is too large.");
  }
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new HttpError(400, "The request could not be read. Please try again.");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "The request could not be read. Please try again.");
  }
  return body as Record<string, unknown>;
}

/** Turn any thrown error into a plain-language JSON error response. */
export function toErrorResponse(err: unknown): Response {
  if (err instanceof HttpError) {
    return fail(err.status, err.message, err.status === 405 ? { Allow: "POST" } : {});
  }
  console.error("Unexpected error:", err);
  return fail(500, "Something went wrong on our side. Please try again.");
}
