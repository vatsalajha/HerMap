/**
 * Small jobs for whoever hosts the site. They work on the same database as the site (LIVE_DB).
 *   node scripts/host.ts campuses              every campus, listed or not
 *   node scripts/host.ts list <campus>         show it in the public list
 *   node scripts/host.ts unlist <campus>
 *   node scripts/host.ts key <campus>          make a new caretaker key; the old one stops working
 *   node scripts/host.ts added                 the latest 50 restrooms visitors added
 *   node scripts/host.ts hide <place>          take a visitor's restroom off the map
 *   node scripts/host.ts forget <place>        hide every report about a place
 */
import { createHash, randomBytes } from "node:crypto";
import { createClient } from "@libsql/client";

const db = createClient({ url: process.env.LIVE_DB || "file:.data/live.db", authToken: process.env.LIVE_DB_TOKEN || undefined });
const [what, id = ""] = process.argv.slice(2);
const run = async (sql: string, ...args: (string | number)[]) => { const r = await db.execute({ sql, args }); console.log(r.rowsAffected ? "Done." : "Nothing has that id."); };
if (what === "campuses") console.table((await db.execute("select id, name, listed, key is not null as has_key from teams order by at")).rows.map((r) => ({ ...r })));
else if (what === "added") console.table((await db.execute("select id, team, doc from added where hidden = 0 order by at desc limit 50")).rows.map((r) => ({ id: r.id, team: r.team, ...(JSON.parse(r.doc as string) as object) })));
else if (what === "list" || what === "unlist") await run("update teams set listed = ? where id = ?", what === "list" ? 1 : 0, id);
else if (what === "hide") await run("update added set hidden = 1 where id = ?", id);
else if (what === "forget") await run("update reports set hidden = 1 where place = ?", id);
else if (what === "key") { const key = randomBytes(18).toString("base64url"); await run("update teams set key = ? where id = ?", createHash("sha256").update(key).digest("hex"), id); console.log(`${process.env.SITE_URL || "http://localhost:3000"}/campus/${id}/board#${key}`); }
else console.log("campuses | list <campus> | unlist <campus> | key <campus> | added | hide <place> | forget <place>");
