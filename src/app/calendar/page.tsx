import type { Metadata } from "next";
import { Calendar } from "@/components/Calendar";
export const metadata: Metadata = { title: "Private calendar", description: "A cycle calendar that never leaves your device." };
export default function Page() { return <main id="main" className="wrap page"><div className="stack"><h1>A calendar only you can see</h1><p className="big measure">Tap the days you bleed. Everything stays on this device: no account, no upload, nothing for anyone to ask us for.</p></div><Calendar /></main>; }
