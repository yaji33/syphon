/// <reference types="vite/client" />

// In production on Cloudflare Workers, sprites are served via the private R2 proxy at /media/*
// (keeps Vite's own /assets/* JS/CSS/WASM bundles separate).
// For local Vite dev, override with VITE_ASSETS_BASE_URL in web/.env.local (gitignored).
export const ASSETS_BASE_URL = (import.meta.env.VITE_ASSETS_BASE_URL || "/media").replace(
  /\/+$/,
  ""
);

export function assetUrl(filename: string): string {
  return `${ASSETS_BASE_URL}/${filename.replace(/^\/+/, "")}`;
}
