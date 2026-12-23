import { z } from "zod";

const text = (n: number) => z.string().trim().max(n).refine((s) => !/https?:|www\.|\p{Cc}/iu.test(s), "Leave out links").transform((s) => s.replace(/\s+/g, " "));
const level = z.enum(["ok", "low", "out"]);
export const reportInput = z.object({ place: z.string().max(60), kind: z.enum(["stock", "none", "gone"]), pads: level.optional(), tampons: level.optional(), cost: z.enum(["free", "paid"]).optional(), near: z.boolean().optional(), sign: z.string().max(20).optional(), at: z.number().int().positive().optional() });
export const placeInput = z.object({
  lat: z.number().min(-85).max(85), lon: z.number().min(-180).max(180), name: text(80).optional(), who: z.enum(["all", "w", "m", "wm"]).optional(), floor: text(30).optional(), where: text(120).optional(), kind: z.literal("machine").optional(),
  wheel: z.enum(["yes", "no"]).optional(), change: z.boolean().optional(), bin: z.boolean().optional(), inside: z.string().max(60).optional(), team: z.string().max(60).optional(), building: text(80).optional(), first: reportInput.pick({ kind: true, pads: true, tampons: true, cost: true, near: true }).optional(),
});
export const teamInput = z.object({ name: text(80).refine((s) => s.length >= 3, "Give the campus a name"), lat: z.number().min(-85).max(85), lon: z.number().min(-180).max(180) });
export const boardInput = z.discriminatedUnion("do", [
  z.object({ do: z.literal("refill"), place: z.string().max(60), pads: z.boolean(), tampons: z.boolean() }).refine((x) => x.pads || x.tampons, "Say what you filled"),
  z.object({ do: z.literal("remove"), place: z.string().max(60) }),
  z.object({ do: z.literal("hook"), url: z.string().max(300) }),
]);
