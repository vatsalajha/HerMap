"use client";
export default function Failed({ reset }: { reset: () => void }) {
  return <main id="main" className="wrap page"><div className="stack"><h1>This page could not be loaded</h1><p>Something went wrong on our side. Try again in a moment.</p><p><button className="btn main" onClick={reset}>Try again</button></p></div></main>;
}
