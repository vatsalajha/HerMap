import { placeInput } from "@/core/input";
import { endpoint, visitor } from "@/server/api";
import { add, report } from "@/server/live";

export const POST = endpoint({ name: "add", perMinute: 10, schema: placeInput }, async ({ first, ...input }, req) => {
  const place = await add(input);
  if (first) await report({ place: place.id, ...first }, visitor(req, true));
  return place;
});
