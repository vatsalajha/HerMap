import type { Metadata } from "next";
import { LetterForm } from "@/components/LetterForm";
export const metadata: Metadata = { title: "Ask for a dispenser", description: "A letter to a school, college or workplace, with the cost and the law in it." };
export default function Page() { return <main id="main" className="wrap page"><div className="stack"><h1>Ask for a dispenser</h1><p className="big measure">Fill in what you know and the letter writes itself. It is put together in your browser, and nothing you type is sent to us.</p></div><LetterForm /></main>; }
