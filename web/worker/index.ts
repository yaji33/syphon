interface R2ObjectBodyLike {
  body: ReadableStream;
  httpEtag?: string;
  httpMetadata?: {
    contentType?: string;
  };
}

interface R2BucketLike {
  get(key: string): Promise<R2ObjectBodyLike | null>;
}

interface AssetsFetcherLike {
  fetch(request: Request): Promise<Response>;
}

interface WorkerEnv {
  ASSETS: AssetsFetcherLike;
  ASSETS_BUCKET: R2BucketLike;
}

const ALLOWED_FILE = /^[a-z0-9-]+\.(jpg|jpeg|png|webp)$/i;

const MIME_MAP: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

/**
 * Cloudflare Worker: /media/:file
 * Proxies sprite sheets from the private R2 bucket (game-dev -> ASSETS_BUCKET)
 * while blocking direct tab navigation and cross-origin hotlinking.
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
    if (!ALLOWED_FILE.test(file)) {
      return new Response("Not Found", { status: 404 });
    }

    const fetchMode = request.headers.get("Sec-Fetch-Mode");
    const fetchDest = request.headers.get("Sec-Fetch-Dest");
    if (fetchMode === "navigate" || fetchDest === "document") {
      return new Response("Forbidden", { status: 403 });
    }

    const origin = request.headers.get("Origin");
    const referer = request.headers.get("Referer");
    if (origin && origin !== url.origin) {
      return new Response("Forbidden", { status: 403 });
    }
    if (referer) {
      try {
        const refUrl = new URL(referer);
        if (refUrl.host !== url.host) {
          return new Response("Forbidden", { status: 403 });
        }
      } catch {
        return new Response("Forbidden", { status: 403 });
      }
    }

    const object = await env.ASSETS_BUCKET.get(`syphon/${file}`);
    if (!object) {
      return new Response("Not Found", { status: 404 });
    }

    const ext = file.split(".").pop()?.toLowerCase() ?? "jpg";
    const headers = new Headers();
    headers.set("Content-Type", object.httpMetadata?.contentType || MIME_MAP[ext] || "image/jpeg");
    headers.set("Cache-Control", "public, max-age=31536000, immutable");
    headers.set("Content-Disposition", "inline");
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Cross-Origin-Resource-Policy", "same-origin");
    if (object.httpEtag) {
      headers.set("ETag", object.httpEtag);
    }

    return new Response(request.method === "HEAD" ? null : object.body, {
      status: 200,
      headers,
    });
  },
};
