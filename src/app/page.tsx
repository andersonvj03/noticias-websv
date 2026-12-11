import { BreakingTicker } from "@/components/feed/BreakingTicker";
import { LiveAnnouncer } from "@/components/feed/LiveAnnouncer";
import { FeedSlot } from "@/components/layout/FeedSlot";
import { MapSlot } from "@/components/layout/MapSlot";
import { SiteHeader } from "@/components/layout/SiteHeader";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <>
      <SiteHeader />
      <BreakingTicker />
      <LiveAnnouncer />
      <main className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,65fr)_minmax(20rem,35fr)] lg:grid-rows-[minmax(0,1fr)]">
        <MapSlot />
        <FeedSlot searchParams={searchParams} />
      </main>
    </>
  );
}
