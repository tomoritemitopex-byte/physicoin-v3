"use client";

import { usePathname } from "next/navigation";

function placeOf(path: string): string {
  if (path === "/app") return "feed";
  if (path.startsWith("/app/roadmap")) return "road";
  if (path.startsWith("/app/mining")) return "mine";
  if (path.startsWith("/app/profile")) return "profile";
  if (path.startsWith("/join")) return "join";
  if (path === "/") return "home";
  return "feed";
}

/** One persistent world: far plane, key light, grid floor and horizon. */
export default function SpaceBackdrop() {
  const place = placeOf(usePathname() || "/");
  return (
    <div className="space-world" data-place={place} aria-hidden="true">
      <div className="space-nebula" />
      <div className="space-stars" />
      <div className="space-keylight" />
      <div className="space-horizon" />
      <div className="space-floor">
        <div className="space-grid" />
      </div>
    </div>
  );
}
