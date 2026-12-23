import { z } from "zod";
import { reportInput } from "@/core/input";
import { endpoint, visitor } from "@/server/api";
import { report, since, undo } from "@/server/live";

export const GET = endpoint({ name: "feed", perMinute: 30, cache: 30, schema: z.object({ since: z.coerce.number().int().min(0).default(0), limit: z.coerce.number().int().min(1).max(1000).default(500) }) }, async ({ since: at, limit }) => {
  const reports = await since(at, limit);
  return { reports, next: reports.at(-1)?.at ?? at, licence: "CC0 1.0" };
});
export const POST = endpoint({ name: "report", perMinute: 12, schema: reportInput }, (input, req) => report(input, visitor(req, true)));
export const DELETE = endpoint({ name: "undo", perMinute: 12, schema: z.object({ id: z.string().max(40), undo: z.string().max(40) }) }, async (x) => { await undo(x.id, x.undo); return { done: true }; });
