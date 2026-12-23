import type { Metadata } from "next";
import { NewCampus } from "@/components/NewCampus";
export const metadata: Metadata = { title: "Start a campus" };
export default function Page() {
  return <main id="main" className="wrap page" style={{ maxWidth: 680 }}><div className="stack"><h1>Start a campus</h1><p className="big">For a university, a school, an office or a hospital. You get a page to share and a caretaker key for the refill list.</p></div><NewCampus /></main>;
}
