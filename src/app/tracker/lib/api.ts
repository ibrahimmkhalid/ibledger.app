export type ApiError = { error: string; field?: string };

/** Carries the server's optional `field` alongside the message. */
export class ApiRequestError extends Error {
  readonly field?: string;

  constructor(message: string, field?: string) {
    super(message);
    this.name = "ApiRequestError";
    this.field = field;
  }
}

const FALLBACK_ERROR = "Something went wrong. Try again.";

export async function apiJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(init?.headers ?? {}),
    },
  }).catch(() => {
    throw new Error("Can't reach ibLedger. Check your connection.");
  });
  if (res.status >= 500) {
    throw new Error(`Server error (${res.status}). Try again.`);
  }

  // Error responses from proxies or crashes may be empty or HTML; a parse
  // failure must not preempt the friendly error below with a SyntaxError.
  const data = (await res.json().catch(() => null)) as T | ApiError | null;
  if (!res.ok) {
    // Only surface the server's message when it is an actual non-empty string;
    // error bodies from proxies can carry "" or non-string shapes here.
    const body = data as ApiError | null;
    const message = body?.error;
    const field = typeof body?.field === "string" ? body.field : undefined;
    throw new ApiRequestError(
      typeof message === "string" && message !== "" ? message : FALLBACK_ERROR,
      field,
    );
  }

  if (data === null) {
    throw new Error(FALLBACK_ERROR);
  }

  return data as T;
}
