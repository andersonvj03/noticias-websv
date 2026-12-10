import { LiveIndicator, type LiveStatus } from "./LiveIndicator";
import { SalvadorClock } from "./SalvadorClock";
import { ThemeToggle } from "./ThemeToggle";

export function SiteHeader({ liveStatus = "idle" }: { liveStatus?: LiveStatus }) {
  return (
    <header className="relative border-b border-line bg-bg">
      {/* Flag-blue rule: the only decorative flourish in the header. */}
      <div aria-hidden="true" className="h-1 bg-flag" />
      <div className="flex items-center justify-between gap-4 px-4 py-3 md:px-6">
        <div className="flex min-w-0 items-baseline gap-3">
          <h1 className="font-display text-xl leading-none font-semibold tracking-tight whitespace-nowrap md:text-2xl">
            Noticias <span className="italic font-normal">Interactivas</span>
          </h1>
          <span className="rounded-sm bg-flag px-1.5 py-0.5 font-mono text-[0.65rem] font-medium tracking-widest text-white">
            SV
          </span>
        </div>
        <div className="flex items-center gap-4">
          <div className="hidden flex-col items-end gap-0.5 sm:flex">
            <LiveIndicator status={liveStatus} />
            <SalvadorClock />
          </div>
          <div className="sm:hidden">
            <LiveIndicator status={liveStatus} compact />
          </div>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
