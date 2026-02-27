import { NextRequest, NextResponse } from "next/server";
import { searchCompanies } from "@/lib/edinet";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q") || "";
  if (!q.trim()) return NextResponse.json([]);

  try {
    const results = await searchCompanies(q.trim(), 20);
    return NextResponse.json(results);
  } catch (e) {
    console.error("Search error:", e);
    return NextResponse.json([], { status: 500 });
  }
}
