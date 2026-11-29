/// <reference types="vite/client" />

export const ASSETS_BASE_URL = (
  import.meta.env.VITE_ASSETS_BASE_URL ||
  "https://pub-236756fea5ed47619ee1adc05dbc0a36.r2.dev/syphon"
).replace(/\/+$/, "");

export function assetUrl(filename: string): string {
  return `${ASSETS_BASE_URL}/${filename.replace(/^\/+/, "")}`;
}
