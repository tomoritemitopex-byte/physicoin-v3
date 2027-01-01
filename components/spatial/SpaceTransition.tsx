"use client";

import { usePathname } from "next/navigation";

const ORDER: Record<string, number> = {
  "/app/roadmap": 0,
  "/app": 1,
  "/app/mining": 2,
  "/app/profile": 3,
};

function placeOf(path: string): string {
  if (path === "/app") return "feed";
  if (path.startsWith("/app/roadmap")) return "road";
  if (path.startsWith("/app/mining")) return "mine";
  if (path.startsWith("/app/profile")) return "profile";
  if (path.startsWith("/join")) return "join";
  if (path === "/") return "home";
  return "feed";
}

/** Camera-flight wrapper. The backdrop stays still; the place moves in. */
export default function SpaceTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const place = placeOf(pathname);
  const fly = ORDER[pathname] ?? (place === "home" ? -1 : place === "join" ? 4 : 1);
  return (
    <div
      key={pathname}
      className="space-place"
      data-place={place}
      style={{ "--fly-x": fly } as React.CSSProperties}
    >
      {children}
    </div>
  );
}
