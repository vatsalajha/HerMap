"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const LINKS = [["/", "Find"], ["/campus", "Campuses"], ["/guide", "Guide"], ["/calendar", "Calendar"], ["/gap", "The gap"]] as const;
export function Nav() {
  const path = usePathname(), menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => { if (menu.current) menu.current.open = false; }, [path]);
  const links = LINKS.map(([href, name]) => <Link key={href} href={href} aria-current={(href === "/" ? path === "/" : path.startsWith(href)) ? "page" : undefined}>{name}</Link>);
  return <><nav aria-label="Main">{links}</nav><details className="menu" ref={menu}><summary>Menu</summary><div>{links}<Link href="/add">Add a restroom</Link></div></details></>;
}
