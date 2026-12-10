import { FeedSlot } from "@/components/layout/FeedSlot";
import { MapSlot } from "@/components/layout/MapSlot";
import { SiteHeader } from "@/components/layout/SiteHeader";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="flex flex-1 flex-col lg:grid lg:min-h-0 lg:grid-cols-[minmax(0,65fr)_minmax(20rem,35fr)] lg:grid-rows-[minmax(0,1fr)]">
        <MapSlot />
        <FeedSlot />
      </main>
    </>
  );
}
