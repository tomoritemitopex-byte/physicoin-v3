import { NextResponse } from "next/server";
import { getEstate } from "@/lib/domains/estate";
import { toErrorResponse } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ ok: true, estate: await getEstate() });
  } catch (e) {
    return toErrorResponse(e);
  }
}
