import { createHash, randomBytes } from "node:crypto";
import { LRUCache } from "lru-cache";
import { z } from "zod";

/** Answers can be used by any website. Nothing here depends on who asks. */
export const OPEN = { "Access-Control-Allow-Origin": "*" };
const buckets = new LRUCache<string, { tokens: number; at: number }>({ max: 20000 });

/** Token bucket per visitor and route. Kept in memory, so each server instance counts on its own. */
function allowed(key: string, perMinute: number): boolean {
  const now = Date.now(), b = buckets.get(key) ?? { tokens: perMinute, at: now };
  b.tokens = Math.min(perMinute, b.tokens + ((now - b.at) / 60000) * perMinute);
  b.at = now;
  buckets.set(key, b);
  if (b.tokens < 1) return false;
  b.tokens--;
  return true;
}

const salt = randomBytes(16);
/** Used only to count requests, in memory, under a random salt that is lost at every restart. Never written down. */
export function visitor(req: Request, withDevice = false): string {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
  return createHash("sha256").update(salt).update(ip).update(withDevice ? (req.headers.get("user-agent") ?? "") : "").digest("base64url").slice(0, 16);
}

export const fail = (status: number, message: string, headers?: Record<string, string>) => Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store", ...OPEN, ...headers } });

/** Thrown for problems the visitor can fix. The message is shown as is. */
export class UserError extends Error {
  constructor(message: string, readonly status = 422) { super(message); }
}

type Rule<T> = { name: string; perMinute: number; schema: z.ZodType<T>; cache?: number };
type Ctx = { params: Promise<Record<string, string>> };
const MAX_BODY = 16_000;

/** Wraps a handler with rate limiting, input checks and one error shape. */
export function endpoint<T>(rule: Rule<T>, run: (input: T, req: Request, params: Record<string, string>) => unknown) {
  return async (req: Request, ctx: Ctx): Promise<Response> => {
    if (!allowed(`${rule.name}:${visitor(req)}`, rule.perMinute)) return fail(429, "Too many requests. Wait a minute and try again.", { "Retry-After": "30" });
    let raw: unknown;
    if (req.method === "GET") raw = Object.fromEntries(new URL(req.url).searchParams);
    else {
      const text = await req.text();
      if (text.length > MAX_BODY) return fail(413, "That request is too large.");
      try { raw = JSON.parse(text); } catch { return fail(400, "The request was not valid JSON."); }
    }
    const input = rule.schema.safeParse(raw);
    if (!input.success) return fail(400, input.error.issues.map((i) => (i.code === "custom" || !i.path.length ? i.message : `${i.path.join(".")}: ${i.message}`)).join(". "));
    try {
      const data = await run(input.data, req, await ctx.params);
      if (data instanceof Response) return data;
      return Response.json(data, { headers: { "Cache-Control": rule.cache ? `public, max-age=${rule.cache}` : "no-store", ...(req.method === "GET" ? OPEN : {}) } });
    } catch (e) {
      if (e instanceof UserError) return fail(e.status, e.message);
      console.error(`[${rule.name}]`, e);
      return fail(500, "Something broke on our side.");
    }
  };
}

export const lat = z.coerce.number().min(-85).max(85);
export const lon = z.coerce.number().min(-180).max(180);
export const yes = z.enum(["1", "true", "yes"]).transform(() => true).optional();
