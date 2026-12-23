import type { MetadataRoute } from "next";
/** Reports and caretaker pages are left out of search engines. */
export default function robots(): MetadataRoute.Robots { return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/r/", "/*/board", "/*/sign"] } }; }
