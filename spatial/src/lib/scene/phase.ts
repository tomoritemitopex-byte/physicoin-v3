export function routePhase(path: string): number {
  if (path === "/") return 0;
  if (path.startsWith("/app/roadmap")) return 0.22;
  if (path.startsWith("/app/mining")) return 0.38;
  if (path.startsWith("/app/profile")) return 0.52;
  if (path.startsWith("/app/board")) return 0.66;
  if (path.startsWith("/app/rounds") || path === "/live") return 0.8;
  if (path.startsWith("/app/schedule") || path.startsWith("/app/estate")) return 0.92;
  return 0.12;
}
