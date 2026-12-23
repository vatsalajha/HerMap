import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReportPad } from "@/components/ReportPad";
import { placeName } from "@/core/place";
import { isLang, langFrom, WORDS, type Words } from "@/core/words";
import { find, isSign } from "@/server/live";
export const metadata: Metadata = { title: "Tell the next person", robots: { index: false } };
/** What a wall sign opens. It has to work one-handed, in a hurry, in ten languages. */
export default async function Scan({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ s?: string; lang?: string }> }) {
  const { id } = await params, { s, lang: asked } = await searchParams, p = await find(id);
  if (!p || p.kind === "building") notFound();
  const lang = isLang(asked) ? asked : langFrom((await headers()).get("accept-language")), good = typeof s === "string" && (await isSign(p.id, s)), w: Words = WORDS[lang];
  return (
    <main id="main" className="wrap page" style={{ maxWidth: 520, gap: "1.4rem", paddingTop: "1.2rem" }}>
      <h1 style={{ fontSize: "1.5rem" }}><Link href={`/p/${p.id}`} dir={w.dir}>{placeName(p)}</Link></h1>
      <ReportPad key={lang} place={p.id} sign={good ? s : undefined} lang={lang} at={{ lat: p.lat, lon: p.lon }} />
      <nav aria-label="Language"><ul className="row links">{Object.entries(WORDS).map(([k, x]) => <li key={k}><Link href={`/r/${p.id}?${new URLSearchParams({ ...(good ? { s } : {}), lang: k })}`} lang={k} aria-current={k === lang ? "true" : undefined} replace>{x.name}</Link></li>)}</ul></nav>
    </main>
  );
}
