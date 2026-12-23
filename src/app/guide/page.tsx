import type { Metadata } from "next";
import { GuideSearch } from "@/components/GuideSearch";
export const metadata: Metadata = { title: "Guide", description: "Short answers about periods, each with its medical source." };
export default function Guide() { return <main id="main" className="wrap page"><div className="stack"><h1>Short answers, with their sources</h1><p className="big measure">Facts from health services and doctors&apos; associations, put into plain words. This is general information. It does not replace a doctor who knows you.</p></div><GuideSearch /></main>; }
