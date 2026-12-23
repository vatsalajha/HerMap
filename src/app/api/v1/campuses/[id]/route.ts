import { z } from "zod";
import { endpoint, UserError } from "@/server/api";
import { getTeam, teamPlaces } from "@/server/live";

export const GET = endpoint({ name: "campus", perMinute: 60, schema: z.object({}) }, async (_, __, { id }) => {
  const campus = await getTeam(id!);
  if (!campus) throw new UserError("That campus does not exist.", 404);
  return { campus, ...(await teamPlaces(campus.id)) };
});
