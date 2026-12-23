import Link from "next/link";
export default function NotFound() {
  return <main id="main" className="wrap page"><div className="stack"><h1>There is nothing at this address</h1><p className="measure">The link may be mistyped, or the place may have been taken off the map.</p><p><Link className="btn main" href="/">Find a restroom near you</Link></p></div></main>;
}
