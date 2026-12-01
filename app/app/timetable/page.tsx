import { redirect } from "next/navigation";

// /app/timetable is a legacy landing link target. It has no data access of its
// own and simply forwards to the Feed, which is where /app now lives.
export default function TimetablePage() {
  redirect("/app");
}
