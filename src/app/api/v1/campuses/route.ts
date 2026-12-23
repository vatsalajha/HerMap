import { z } from "zod";
import { teamInput } from "@/core/input";
import { endpoint } from "@/server/api";
import { listedTeams, newTeam } from "@/server/live";

export const GET = endpoint({ name: "campuses", perMinute: 60, cache: 60, schema: z.object({}) }, async () => ({ campuses: await listedTeams() }));
export const POST = endpoint({ name: "campus-new", perMinute: 3, schema: teamInput }, (input) => newTeam(input));
