import type { ReactNode } from "react";
import Navbar from "@/components/layout/Navbar";

export default function WatchLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh w-full flex-col bg-[#0a0f1a]">
      <div className="relative z-50 w-full shrink-0 bg-[#0a0f1a] [&>header]:!static [&>nav]:!static">
        <Navbar />
      </div>
      <div className="flex min-h-0 w-full flex-1 flex-col">{children}</div>
    </div>
  );
}