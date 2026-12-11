"use client";

import { useNewsLive } from "./use-news-live";

/** Starts the live news connection for the page (renders nothing). */
export function NewsLive() {
  useNewsLive();
  return null;
}
