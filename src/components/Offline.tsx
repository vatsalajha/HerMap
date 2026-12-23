"use client";
import { useEffect, useState } from "react";
import { flush } from "./queue";

/** Keeps the site usable without signal, and sends reports that were made without it. */
export function Offline() {
  const [sent, setSent] = useState(0);
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    const go = () => void flush().then((n) => { if (n) setSent(n); });
    go();
    window.addEventListener("online", go);
    return () => window.removeEventListener("online", go);
  }, []);
  return sent ? <p className="note wrap" role="status" style={{ marginTop: "1rem" }}>You are back online. {sent === 1 ? "Your report was" : `${sent} reports were`} sent.</p> : null;
}
