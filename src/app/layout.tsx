import "@fontsource-variable/atkinson-hyperlegible-next/index.css";
import "@/styles/app.css";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Nav } from "@/components/Nav";
import { Offline } from "@/components/Offline";
import { Mark } from "@/components/parts";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || "http://localhost:3000"),
  title: { default: "HerMap: find a pad or tampon near you", template: "%s · HerMap" },
  description: "Public restrooms near you, which of them have period products, and what the last visitor found.",
  openGraph: { siteName: "HerMap", type: "website" }, 
  appleWebApp: { capable: true, title: "HerMap", statusBarStyle: "default" },
};
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffd100" }, { media: "(prefers-color-scheme: dark)", color: "#000000" }] };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <header className="bar"><div className="wrap"><Link className="logo" href="/"><Mark />HerMap</Link><Nav /></div></header>
        <Offline />
        {children}
        <footer className="foot"><div className="wrap">
          <div className="stack tight"><p className="measure">Reports come from visitors, so a dispenser can be empty by the time you get there. HerMap has no accounts and keeps nothing about who you are.</p><p className="soft small">Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a></p></div>
          <ul><li><Link href="/add">Add a restroom</Link></li><li><Link href="/campus/new">Start a campus</Link></li><li><Link href="/gap/letter">Ask for a dispenser</Link></li></ul>
          <ul><li><Link href="/about">Sources and privacy</Link></li><li><Link href="/developers">Open data</Link></li><li><Link href="/rights">Your rights</Link></li></ul>
        </div></footer>
      </body>
    </html>
  );
}
