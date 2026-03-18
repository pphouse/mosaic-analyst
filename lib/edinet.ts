/** EDINET API v2 client for Next.js */

const EDINET_API_BASE = "https://api.edinet-fsa.go.jp/api/v2";
const EDINET_CODE_LIST_URL = "https://disclosure2dl.edinet-fsa.go.jp/searchdocument/codelist/Edinetcode.zip";

// In-memory cache for company list
let companyCache: Array<{ edinetCode: string; name: string; secCode: string }> | null = null;
let cacheTimestamp: number = 0;
const CACHE_TTL_MS = 3600 * 1000; // 1 hour

function getApiKey(): string {
  return process.env.EDINET_API_KEY || "";
}

export async function fetchCompanyList(): Promise<Array<{ edinetCode: string; name: string; secCode: string }>> {
  if (companyCache && Date.now() - cacheTimestamp < CACHE_TTL_MS) {
    return companyCache;
  }

  const resp = await fetch(EDINET_CODE_LIST_URL, { next: { revalidate: 86400 } });
  if (!resp.ok) throw new Error(`EDINET code list fetch failed: ${resp.status}`);

  const buffer = await resp.arrayBuffer();

  // Parse ZIP in Node.js
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(buffer);

  const companies: Array<{ edinetCode: string; name: string; secCode: string }> = [];

  for (const [filename, file] of Object.entries(zip.files)) {
    if (!filename.endsWith(".csv")) continue;
    const rawBuffer = await file.async("uint8array");
    const csvText = new TextDecoder("shift_jis").decode(rawBuffer);
    const lines = csvText.split("\n");
    // Skip meta line (0) and header line (1)
    for (let i = 2; i < lines.length; i++) {
      const row = parseCSVLine(lines[i]);
      if (row.length < 12) continue;
      const edinetCode = row[0].trim().replace(/"/g, "");
      const corpName = (row[6] || "").trim().replace(/"/g, "");
      const secCode = (row[11] || "").trim().replace(/"/g, "");
      if (!corpName || !edinetCode) continue;
      companies.push({ edinetCode, name: corpName, secCode });
    }
  }

  companyCache = companies;
  cacheTimestamp = Date.now();
  return companies;
}

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (const ch of line) {
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

export async function searchCompanies(query: string, limit = 20) {
  if (!query || query.length < 1) return [];

  const companies = await fetchCompanyList();
  const q = query.toLowerCase();
  const results: typeof companies = [];

  for (const c of companies) {
    if (c.name.toLowerCase().includes(q) || (c.secCode && c.secCode.includes(q))) {
      results.push(c);
      if (results.length >= limit) break;
    }
  }

  return results;
}

// EDINET section mapping
const SECTION_MAP: Record<string, string> = {
  "0101010": "企業概況・主要経営指標",
  "0102010": "経営方針・戦略・リスク",
  "0103010": "設備投資",
  "0104010": "株式状況",
  "0105010": "財務諸表（連結）",
  "0105020": "財務諸表（個別）",
};

export async function fetchLatestReport(
  edinetCode: string
): Promise<{ docID: string; filerName: string; docDescription: string } | null> {
  const apiKey = getApiKey();
  const today = new Date();

  // Search in parallel batches of 30 days for speed
  const BATCH_SIZE = 30;
  for (let batchStart = 0; batchStart < 365; batchStart += BATCH_SIZE) {
    const promises: Promise<{ docID: string; filerName: string; docDescription: string } | null>[] = [];

    for (let i = batchStart; i < Math.min(batchStart + BATCH_SIZE, 365); i++) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().slice(0, 10);

      promises.push(
        fetch(
          `${EDINET_API_BASE}/documents.json?date=${dateStr}&type=2&Subscription-Key=${apiKey}`,
          { cache: "no-store" }
        )
          .then(async (resp) => {
            if (!resp.ok) return null;
            const data = await resp.json();
            const results = data.results || [];
            for (const doc of results) {
              if (doc.edinetCode === edinetCode && doc.docTypeCode === "120") {
                return {
                  docID: doc.docID as string,
                  filerName: (doc.filerName || "") as string,
                  docDescription: (doc.docDescription || "") as string,
                };
              }
            }
            return null;
          })
          .catch(() => null)
      );
    }

    const results = await Promise.all(promises);
    const found = results.find((r) => r !== null);
    if (found) return found;
  }
  return null;
}

function stripHtmlTags(html: string): string {
  // Simple HTML tag stripper
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function downloadReportText(
  docId: string,
  maxCharsPerSection = 8000
): Promise<Record<string, string> | null> {
  const apiKey = getApiKey();

  const resp = await fetch(
    `${EDINET_API_BASE}/documents/${docId}?type=1&Subscription-Key=${apiKey}`
  );
  if (!resp.ok) return null;

  const buffer = await resp.arrayBuffer();
  const JSZip = (await import("jszip")).default;

  let zip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    return null;
  }

  const sections: Record<string, string> = {};

  for (const [filename, file] of Object.entries(zip.files)) {
    if (!filename.startsWith("XBRL/PublicDoc/")) continue;
    if (!filename.endsWith(".htm")) continue;

    const basename = filename.split("/").pop() || "";
    let sectionKey: string | null = null;
    for (const key of Object.keys(SECTION_MAP)) {
      if (basename.includes(key)) {
        sectionKey = key;
        break;
      }
    }
    if (!sectionKey) continue;

    try {
      const htmlText = await file.async("string");
      let text = stripHtmlTags(htmlText);
      if (text.length > maxCharsPerSection) {
        text = text.slice(0, maxCharsPerSection) + "\n...（以下省略）";
      }
      if (text.trim()) {
        sections[SECTION_MAP[sectionKey]] = text;
      }
    } catch {
      continue;
    }
  }

  return Object.keys(sections).length > 0 ? sections : null;
}

export function buildEdinetData(
  agentEdinetSections: string[],
  reportSections: Record<string, string> | null
): string {
  if (!reportSections) {
    return "## 参考: 有価証券報告書データ\n有報データなし（Web検索で補完してください）";
  }

  const parts: string[] = [];
  for (const key of agentEdinetSections) {
    if (key in reportSections) {
      parts.push(`### ${key}\n${reportSections[key]}`);
    }
  }

  if (parts.length === 0) {
    return "## 参考: 有価証券報告書データ\n該当セクションなし（Web検索で補完してください）";
  }

  return (
    "## 参考: 有価証券報告書データ（EDINET公式）\n以下は有報から抽出した公式データです。\n\n" +
    parts.join("\n\n")
  );
}
