import { totals } from "@/server/db";
import { tally } from "@/server/live";
export const dynamic = "force-dynamic";
/** Both databases answer, or the host should restart this copy. */
export async function GET() { try { totals(); await tally(); return Response.json({ ok: true }); } catch (e) { console.error("[health]", e); return Response.json({ ok: false }, { status: 503 }); } }
