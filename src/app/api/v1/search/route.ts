import { z } from "zod";
import { endpoint } from "@/server/api";
import { search } from "@/server/db";
import { address } from "@/server/outside";

/** Towns and named places come from this site. Street addresses are looked up only when `address` is set. */
export const GET = endpoint({ name: "search", perMinute: 120, cache: 300, schema: z.object({ q: z.string().trim().min(2).max(120), address: z.literal("1").optional() }) }, async ({ q, address: deep }) => ({ ...search(q), ...(deep ? { addresses: await address(q) } : {}) }));
