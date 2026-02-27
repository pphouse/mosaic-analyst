import { NextRequest } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { buildPrompt, AGENTS, MNA_AGENTS, PERSON_AGENTS } from "@/lib/prompts";
import { buildEdinetData } from "@/lib/edinet";

export const maxDuration = 300;

const allAgentConfigs = { ...AGENTS, ...MNA_AGENTS, ...PERSON_AGENTS };

export async function POST(req: NextRequest) {
  const body = await req.json();
  const {
    agent,
    company_name,
    sec_code,
    edinet_sections,
    person_name,
    institution_name,
    results, // for cross/startup/approach
  } = body;

  if (!agent) {
    return new Response(JSON.stringify({ error: "agent is required" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Build edinet data if applicable
  let edinetData: string | undefined;
  const config = allAgentConfigs[agent];
  if (config && edinet_sections) {
    edinetData = buildEdinetData(config.edinetSections, edinet_sections);
  }

  // Build prompt
  let prompt: string;
  try {
    prompt = buildPrompt(agent, {
      company_name,
      sec_code,
      edinet_data: edinetData,
      person_name,
      institution_name,
      results,
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: `Prompt error: ${e}` }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Call Anthropic API with streaming
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey || apiKey === "your-api-key-here") {
    return new Response(JSON.stringify({ error: "ANTHROPIC_API_KEY not configured" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  const anthropic = new Anthropic({ apiKey });

  try {
    const stream = anthropic.messages.stream({
      model: "claude-sonnet-4-20250514",
      max_tokens: 16000,
      tools: [{ type: "web_search_20250305" } as any],
      messages: [{ role: "user", content: prompt }],
    });

    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        try {
          stream.on("text", (text) => {
            controller.enqueue(encoder.encode(text));
          });

          await stream.finalMessage();
          controller.close();
        } catch (err) {
          controller.enqueue(
            encoder.encode(`\n\n---\nエラーが発生しました: ${err}`)
          );
          controller.close();
        }
      },
    });

    return new Response(readable, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache",
        "Transfer-Encoding": "chunked",
      },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: `API error: ${e}` }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
