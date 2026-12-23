import { z } from "zod";
import { endpoint } from "@/server/api";
import { about, countries, supplies, totals } from "@/server/db";
import { tally } from "@/server/live";

export const GET = endpoint({ name: "stats", perMinute: 60, cache: 60, schema: z.object({}) }, async () => ({ lists: about(), totals: totals(), supplies: supplies(), visitors: await tally(), countries: countries() }));
