import { NextRequest } from "next/server";
import { AzureOpenAI } from "openai";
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

  // Call Azure OpenAI API with streaming
  const apiKey = process.env.AZURE_OPENAI_API_KEY;
  const endpoint = process.env.AZURE_OPENAI_ENDPOINT;
  const deployment = process.env.AZURE_OPENAI_DEPLOYMENT ?? "azure-gpt-5";

  if (!apiKey || !endpoint) {
    return new Response(
      JSON.stringify({ error: "Azure OpenAI credentials not configured" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  const client = new AzureOpenAI({
    apiKey,
    endpoint,
    apiVersion: "2025-01-01-preview",
  });

  try {
    const stream = await client.chat.completions.create({
      model: deployment,
      messages: [{ role: "user", content: prompt }],
      max_completion_tokens: 16000,
      stream: true,
    });

    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of stream) {
            const delta = chunk.choices[0]?.delta;
            if (delta?.content) {
              controller.enqueue(encoder.encode(delta.content));
            }
          }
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
