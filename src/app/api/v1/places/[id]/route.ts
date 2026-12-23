import { z } from "zod";
import { openNow } from "@/core/open";
import { endpoint, UserError } from "@/server/api";
import { find, reportsFor, spotsIn, withLooks } from "@/server/live";

export const GET = endpoint({ name: "place", perMinute: 120, schema: z.object({}) }, async (_, __, { id }) => {
  const p = await find(id!);
  if (!p) throw new UserError("That place is not on the map.", 404);
  const [seen] = await withLooks([p]);
  return { ...seen, open: openNow(p), reports: (await reportsFor([p.id])).get(p.id) ?? [], ...(p.kind === "building" ? { spots: await withLooks(await spotsIn(p.id)) } : {}) };
});
