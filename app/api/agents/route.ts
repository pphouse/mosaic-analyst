import { NextResponse } from "next/server";
import { getAgentInfo } from "@/lib/prompts";

export async function GET() {
  return NextResponse.json(getAgentInfo());
}
