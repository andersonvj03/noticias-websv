import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { tryGetPublicEnv } from "@/lib/env";

export type ChannelStatus = "live" | "reconnecting";

let client: SupabaseClient | null | undefined;
let channelSeq = 0;

/** Browser Supabase client with the publishable key (RLS: read-only). `null` if not configured. */
export function getBrowserSupabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  const env = tryGetPublicEnv();
  client = env
    ? createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;
  return client;
}

/**
 * Listens to INSERTs on `public.news` (feature 006). One channel per tab; the caller closes
 * it when the tab is hidden. Returns the function that removes the channel.
 */
export function subscribeToNews(
  supabase: SupabaseClient,
  handlers: { onInsert: (row: unknown) => void; onStatus: (status: ChannelStatus) => void },
): () => void {
  // A fresh topic each time: removing a channel is async, and reusing the topic right after
  // (tab shown again, React Strict Mode) would hand back the closing channel.
  channelSeq += 1;
  const channel = supabase
    // `wait`: report SUBSCRIBED only once the server confirms the postgres_changes stream.
    .channel(`news-live-${channelSeq}`, { config: { postgres_changes_options: { wait: true } } })
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "news" }, (payload) =>
      handlers.onInsert(payload.new),
    )
    .subscribe((status) => handlers.onStatus(status === "SUBSCRIBED" ? "live" : "reconnecting"));
  return () => {
    void supabase.removeChannel(channel);
  };
}
