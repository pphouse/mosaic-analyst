import { NextRequest, NextResponse } from "next/server";
import { fetchLatestReport, downloadReportText } from "@/lib/edinet";

export async function POST(req: NextRequest) {
  const { edinet_code } = await req.json();
  if (!edinet_code) {
    return NextResponse.json({ error: "edinet_code required" }, { status: 400 });
  }

  try {
    const doc = await fetchLatestReport(edinet_code);
    if (!doc) {
      return NextResponse.json({ doc: null, sections: null, note: "有報が見つかりません" });
    }

    const sections = await downloadReportText(doc.docID);
    return NextResponse.json({
      doc,
      sections,
      sectionNames: sections ? Object.keys(sections) : [],
    });
  } catch (e) {
    console.error("EDINET error:", e);
    return NextResponse.json({ doc: null, sections: null, note: `取得エラー: ${e}` });
  }
}
