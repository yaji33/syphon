interface R2ObjectMetaLike {
  httpEtag?: string;
  size?: number;
  httpMetadata?: {
    contentType?: string;
  };
}

interface R2ObjectBodyLike extends R2ObjectMetaLike {
  body: ReadableStream;
}

interface R2BucketLike {
  head(key: string): Promise<R2ObjectMetaLike | null>;
  get(key: string): Promise<R2ObjectBodyLike | null>;
}

interface AssetsFetcherLike {
  fetch(request: Request): Promise<Response>;
}

interface WorkerEnv {
  ASSETS: AssetsFetcherLike;
  ASSETS_BUCKET: R2BucketLike;
}

const ALLOWED_FILES = new Set([
  "props-sheet.jpg",
  "extras-sheet.jpg",
  "world-details-sheet.jpg",
  "characters-sheet.jpg",
  "rogue-turnaround.jpg",
  "nature-details-sheet.jpg",
  "grand-buildings-1.jpg",
  "grand-buildings-2.jpg",
  "grand-buildings-3.jpg",
  "grand-buildings-4.jpg",
  "flora-mountains-sheet.jpg",
  "rogue-portrait.jpg",
]);

const MIME_MAP: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

/**
 * Cloudflare Worker: /media/:file
 * Proxies sprite sheets from the private R2 bucket (game-dev -> ASSETS_BUCKET)
 * while strictly blocking direct tab navigation, headerless scraping, and cross-origin hotlinking.
 */
export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);

    if (!url.pathname.startsWith("/media/")) {
      return env.ASSETS.fetch(request);
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405 });
    }

    const file = url.pathname.slice("/media/".length);
    if (!ALLOWED_FILES.has(file)) {
      return new Response("Not Found", { status: 404 });
    }

    const fetchMode = request.headers.get("Sec-Fetch-Mode");
    const fetchDest = request.headers.get("Sec-Fetch-Dest");
    const fetchSite = request.headers.get("Sec-Fetch-Site");
    const origin = request.headers.get("Origin");
    const referer = request.headers.get("Referer");

    // 1. Block opening raw sprite URLs directly in a browser tab or non-image context
    if (fetchMode === "navigate" || fetchDest === "document") {
      return new Response("Forbidden", { status: 403, headers: { "Cache-Control": "no-store" } });
    }
    if (fetchSite && fetchSite !== "same-origin") {
      return new Response("Forbidden", { status: 403, headers: { "Cache-Control": "no-store" } });
    }
    if (fetchDest && fetchDest !== "image") {
      return new Response("Forbidden", { status: 403, headers: { "Cache-Control": "no-store" } });
    }

    // 2. Enforce exact same-origin Origin / Referer (no http downgrade, no headerless bypass)
    if (origin && origin !== url.origin) {
      return new Response("Forbidden", { status: 403, headers: { "Cache-Control": "no-store" } });
    }
    let hasSameOriginReferer = false;
    if (referer) {
      try {
        const refUrl = new URL(referer);
        if (refUrl.origin !== url.origin) {
          return new Response("Forbidden", { status: 403, headers: { "Cache-Control": "no-store" } });
        }
        hasSameOriginReferer = true;
      } catch {
        return new Response("Forbidden", { status: 403, headers: { "Cache-Control": "no-store" } });
      }
    }
    if (fetchSite !== "same-origin" && !hasSameOriginReferer) {
      return new Response("Forbidden", { status: 403, headers: { "Cache-Control": "no-store" } });
    }

    const key = `syphon/${file}`;
    const ext = file.split(".").pop()?.toLowerCase() ?? "jpg";

    const buildHeaders = (meta: R2ObjectMetaLike) => {
      const headers = new Headers();
      headers.set("Content-Type", meta.httpMetadata?.contentType || MIME_MAP[ext] || "image/jpeg");
      // Private browser cache prevents shared CDN caches from bypassing Worker 403 checks
      headers.set("Cache-Control", "private, max-age=31536000, immutable");
      headers.set("Vary", "Origin, Referer, Sec-Fetch-Site, Sec-Fetch-Mode, Sec-Fetch-Dest");
      headers.set("Content-Disposition", "inline");
      headers.set("X-Content-Type-Options", "nosniff");
      headers.set("Cross-Origin-Resource-Policy", "same-origin");
      if (meta.httpEtag) {
        headers.set("ETag", meta.httpEtag);
      }
      return headers;
    };

    if (request.method === "HEAD") {
      const meta = await env.ASSETS_BUCKET.head(key);
      if (!meta) return new Response("Not Found", { status: 404 });
      return new Response(null, { status: 200, headers: buildHeaders(meta) });
    }

    const object = await env.ASSETS_BUCKET.get(key);
    if (!object) {
      return new Response("Not Found", { status: 404 });
    }

    const headers = buildHeaders(object);
    const ifNoneMatch = request.headers.get("If-None-Match");
    if (ifNoneMatch && object.httpEtag && ifNoneMatch === object.httpEtag) {
      await object.body.cancel();
      return new Response(null, { status: 304, headers });
    }

    return new Response(object.body, { status: 200, headers });
  },
};
