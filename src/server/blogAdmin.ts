import { ApiRequestError, backendBase, validatedRetryAfter } from "../services/api";
import { privateHeaders, validOwnerToken } from "./backend";
import {
  blogLimits,
  inputFields,
  isObject,
  validateBlogInput,
} from "../services/blog-admin-contract";

export class BlogAdminError extends ApiRequestError {
  constructor(
    status: number,
    public fields: Record<string, string> = {},
    retryAfter?: number,
  ) {
    super(status, retryAfter);
  }
}
// Bound both incoming JSON and upstream responses; never relay arbitrary provider text.
export async function readJson(
  body: ReadableStream<Uint8Array> | null,
  maximum: number = blogLimits.jsonBytes,
): Promise<unknown> {
  const reader = body?.getReader();
  if (!reader) throw new BlogAdminError(400);
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > maximum) {
        void reader.cancel().catch(() => {});
        throw new BlogAdminError(413);
      }
      chunks.push(chunk.value);
    }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)));
  } catch (error) {
    throw error instanceof BlogAdminError ? error : new BlogAdminError(400);
  } finally {
    reader.releaseLock();
  }
}
export async function adminBody(request: Request) {
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  )
    throw new BlogAdminError(415);
  return readJson(request.body);
}
export async function postBody(request: Request) {
  const value = await adminBody(request);
  const fields = validateBlogInput(value);
  if (Object.keys(fields).length) throw new BlogAdminError(422, fields);
  return Object.fromEntries(
    inputFields
      .filter((key) => (value as Record<string, unknown>)[key] !== undefined)
      .map((key) => [key, (value as Record<string, unknown>)[key]]),
  );
}
export function adminQuery(url: URL) {
  const query = new URLSearchParams();
  for (const [key, fallback, pattern] of [
    ["status", "", /^(draft|published)$/],
    ["language", "", /^(en|es)$/],
    ["page", "1", /^(?:[1-9]\d{0,2}|1000)$/],
    ["limit", "25", /^(?:[1-9]|[1-4]\d|50)$/],
  ] as const) {
    const value = url.searchParams.get(key) ?? fallback;
    if (
      url.searchParams.getAll(key).length > 1 ||
      (value && !pattern.test(value))
    )
      throw new BlogAdminError(400);
    if (value) query.set(key, value);
  }
  return query.toString();
}
async function backendError(response: Response) {
  const fields: Record<string, string> = {};
  // Only field names are accepted from validation errors, never messages/values.
  if ([400, 422].includes(response.status)) {
    const data = await readJson(response.body, 64 * 1024).catch(() => null);
    if (isObject(data)) {
      const errors = data.errors || data.fields;
      if (isObject(errors))
        for (const key of inputFields)
          if (key in errors)
            fields[key] = "Rejected by the backend. Check this field.";
    }
  } else await response.body?.cancel();
  return new BlogAdminError(
    response.status,
    fields,
    response.status === 429
      ? validatedRetryAfter(response.headers.get("retry-after"))
      : undefined,
  );
}

async function backendResult<T>(response: Response, method: string | undefined, validate: (data: unknown) => data is T): Promise<T> {
  if (!response.ok) throw await backendError(response);
  if (method === "DELETE") {
    await response.body?.cancel();
    return undefined as T;
  }
  let data: unknown;
  try {
    data = await readJson(response.body, 2 * 1024 * 1024);
  } catch {
    throw new BlogAdminError(502);
  }
  if (!validate(data)) throw new BlogAdminError(502);
  return data;
}

function backendSignal(request: Request, env: NodeJS.ProcessEnv) {
  const timeout = Number(env.BACKEND_TIMEOUT_MS || "8000");
  if (!Number.isInteger(timeout) || timeout < 1 || timeout > 30000)
    throw new BlogAdminError(503);
  return AbortSignal.any([
    request.signal,
    AbortSignal.timeout(timeout),
  ]);
}

export async function blogBackend<T>(
  path: string,
  request: Request,
  validate: (data: unknown) => data is T,
  init: RequestInit = {},
  env = process.env,
): Promise<T> {
  if (!validOwnerToken(env.OWNER_API_TOKEN)) throw new BlogAdminError(503);
  const signal = backendSignal(request, env);
  try {
    const response = await fetch(
      new URL(
        path,
        backendBase(
          env.PUBLIC_BACKEND_API_URL || import.meta.env.PUBLIC_BACKEND_API_URL,
          import.meta.env.DEV,
        ),
      ),
      {
        ...init,
        signal,
        redirect: "error",
        cache: "no-store",
        credentials: "omit",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.OWNER_API_TOKEN}`,
        },
      },
    );
    return await backendResult(response, init.method, validate);
  } catch (error) {
    if (error instanceof ApiRequestError) throw error;
    throw new BlogAdminError(signal.aborted ? 504 : 502);
  }
}
export async function adminResult(work: () => Promise<unknown>) {
  try {
    return Response.json((await work()) ?? { ok: true }, {
      headers: privateHeaders,
    });
  } catch (error) {
    const status = error instanceof ApiRequestError ? error.status : 503;
    const messages: Record<number, string> = {
      400: "Invalid request. Check your post and filters.",
      401: "Owner access expired or backend authorization failed. Reload to sign in.",
      403: "Request denied. Reload this page and try again.",
      404: "Post no longer exists.",
      409: "This slug is already in use. Choose another slug.",
      413: "Post is too large.",
      415: "Expected JSON.",
      422: "Check the highlighted fields. The backend rejected this post.",
      429: "Too many requests. Wait a moment and try again.",
    };
    const headers = new Headers(privateHeaders);
    if (status === 429 && error instanceof BlogAdminError && error.retryAfter)
      headers.set("Retry-After", String(error.retryAfter));
    return Response.json(
      {
        error:
          messages[status] || "Blog service unavailable. Try again shortly.",
        fields: error instanceof BlogAdminError ? error.fields : {},
      },
      { status, headers },
    );
  }
}
