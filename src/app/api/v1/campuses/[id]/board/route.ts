import { z } from "zod";
import { boardInput } from "@/core/input";
import { endpoint } from "@/server/api";
import { board, caretaker, refill, removeSpot, setHook } from "@/server/live";

export const GET = endpoint({ name: "board", perMinute: 60, schema: z.object({}) }, async (_, req, { id }) => board(await caretaker(req, id!)));
export const POST = endpoint({ name: "board-do", perMinute: 60, schema: boardInput }, async (x, req, { id }) => {
  const t = await caretaker(req, id!);
  if (x.do === "refill") await refill(t, x.place, x);
  else if (x.do === "remove") await removeSpot(t, x.place);
  else await setHook(t.id, x.url);
  return board(await caretaker(req, id!));
});
