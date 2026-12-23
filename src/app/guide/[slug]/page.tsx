import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TOPICS } from "@/core/guide";
import { CHECKED } from "@/core/rights";
type Props = { params: Promise<{ slug: string }> };
const topic = async (p: Props["params"]) => { const { slug } = await p; return TOPICS.find((t) => t.slug === slug); };
export const generateStaticParams = () => TOPICS.map((t) => ({ slug: t.slug }));
export async function generateMetadata({ params }: Props): Promise<Metadata> { const t = await topic(params); return t ? { title: t.title, description: t.short } : {}; }
export default async function Answer({ params }: Props) {
  const t = await topic(params);
  if (!t) notFound();
  return (
    <main id="main" className="wrap page"><article className="prose">
      <p><Link href="/guide">Guide</Link></p><h1>{t.title}</h1><p className="big">{t.short}</p>
      {t.parts.map((x, i) => { const body = <>{x.h && <h2>{x.h}</h2>}{x.p && <p>{x.p}</p>}{x.list && <ul>{x.list.map((l) => <li key={l}>{l}</li>)}</ul>}</>; return x.urgent ? <div key={i} className="note bad stack">{body}</div> : <div key={i} className="stack">{body}</div>; })}
      {t.slug !== "when-to-get-help" && <p><Link href="/guide/when-to-get-help">When to get medical help</Link></p>}
      {t.from.length > 0 && <><h3>Sources</h3><ul>{t.from.map((s) => <li key={s.url}><a href={s.url} rel="noreferrer">{s.name}</a></li>)}</ul></>}
      <p className="small soft">Last checked on {CHECKED}.</p>
    </article></main>
  );
}
