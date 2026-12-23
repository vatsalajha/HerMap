import { z } from "zod";
import { endpoint, lat, lon } from "@/server/api";
import { shops } from "@/server/outside";

export const GET = endpoint({ name: "shops", perMinute: 12, schema: z.object({ lat, lon }) }, async (at) => { const s = await shops(at); return { shops: s ?? [], down: s === null, credit: "© OpenStreetMap contributors" }; });
