import EstateCraft from "@/components/estate/EstateCraft";
import { getEstate } from "@/lib/domains/estate";

// The estate is live directory truth: houses rise and rooms light up as
// real schools, departments and events change. Never cached.
export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function EstatePage() {
  let estate = null;
  let error: string | null = null;
  try {
    estate = await getEstate();
  } catch (e) {
    error = e instanceof Error && e.message === "DB_NOT_CONFIGURED"
      ? "The estate grounds are not connected to the ledger yet."
      : "The estate grounds could not be read. Try again.";
  }

  return (
    <div className="mx-auto max-w-[1280px] px-4 pb-24 lg:pb-10">
      <div className="flex flex-wrap items-end justify-between gap-2 py-5">
        <div>
          <p className="kicker text-blue">the estate</p>
          <h1 className="mt-2 text-4xl sm:text-5xl">EVERY HOUSE, DRAWN.</h1>
          <p className="mt-2 max-w-xl text-[15px] text-ink/65">
            One house per school, one room per department. A window lights when that
            department has live events on the road. Nothing stands here that people
            who were there did not confirm.
          </p>
        </div>
      </div>
      <EstateCraft estate={estate} error={error} />
    </div>
  );
}
