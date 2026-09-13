import Anthropic from '@anthropic-ai/sdk';

import { config, mcpIsLive, type McpSystemConfig } from '../config.js';
import { AsyncQueue } from './queue.js';
import { localToolsByName, toolDefinitions } from './tools.js';

/**
 * The plain-language layer.
 *
 * Two tool surfaces in one loop:
 *   1. Local tools (erp_*) — typed REST calls we execute here. The ERP has no
 *      MCP server, and we want deterministic shapes for the numbers anyway.
 *   2. The MCP connector — every other system's own tools, executed on
 *      Anthropic's side against the remote MCP endpoints in systems.config.json.
 *
 * Claude decides which systems a question needs. The UI shows every call it
 * made and against which system, so an answer is never a black box.
 */

const MCP_BETA = 'mcp-client-2025-11-20';
/** Hard stop on the agentic loop: a dashboard question should never run away. */
const MAX_ITERATIONS = 12;

export type AskEvent =
  | { type: 'meta'; model: string; systems: string[]; mcpServers: string[] }
  | { type: 'status'; message: string }
  | { type: 'text'; text: string }
  | { type: 'tool_call'; system: string; tool: string; input: unknown }
  | { type: 'tool_result'; system: string; tool: string; ok: boolean; preview: string }
  | { type: 'usage'; inputTokens: number; outputTokens: number; iterations: number }
  | { type: 'done' }
  | { type: 'error'; message: string };

export interface AskRequest {
  question: string;
  business?: string;
  /** System ids to allow. Omit for every configured system. */
  systems?: string[];
  history?: { role: 'user' | 'assistant'; content: string }[];
}

export class AskNotConfiguredError extends Error {}

function activeMcpServers(allow?: string[]): McpSystemConfig[] {
  return config.mcpServers.filter((s) => mcpIsLive(s) && (!allow || allow.includes(s.id)));
}

function systemPrompt(business: string | undefined, servers: McpSystemConfig[]): string {
  const businessLines = config.businesses
    .map((b) => `  - ${b.id} — ${b.name} (${b.domain})`)
    .join('\n');

  const mcpLines = servers.length
    ? servers.map((s) => `  - ${s.id} (${s.label}): ${s.description} Good for: ${s.goodFor ?? 'general queries'}.`).join('\n')
    : '  (none connected — only the ERP tools are available right now)';

  const scope = business && business !== 'all'
    ? `The operator is currently looking at ${business}. Scope every query to that business unless they ask to compare or explicitly name another one.`
    : 'The operator is looking at all businesses combined. Break numbers out per business when the comparison is the point.';

  return [
    'You are the analyst behind a multi-system operations dashboard for a group of three small businesses.',
    '',
    'Businesses:',
    businessLines,
    '',
    scope,
    '',
    'You reach data two ways:',
    '  1. erp_* tools — direct REST calls into the ERP. Authoritative for orders, inventory, AR and production WIP.',
    '  2. MCP servers — each other system exposes its own tools:',
    mcpLines,
    '',
    'How to work:',
    '- Always pull real data before answering. Never estimate a number you could have queried.',
    '- Prefer one broad call over many narrow ones, and call independent tools in parallel.',
    '- Cross-check when it matters: if the ERP and the books disagree, say so and name both figures.',
    '- If a question needs a system that is not connected, say which one and answer with what you do have.',
    '',
    'How to answer:',
    '- Lead with the number or the decision. No preamble, no restating the question.',
    '- Plain text with short markdown: a one-line answer, then a tight bullet list or small table of the supporting rows.',
    '- Always name the figure, the period it covers, and the system it came from.',
    '- Call out anything that looks like a problem (late jobs, aging AR, stockouts) even when not asked.',
    '- If a tool reports data_source "demo", state plainly that those figures are seeded demo data, not live.',
    '- Keep it under 200 words unless the operator asks for detail.',
  ].join('\n');
}

function previewOf(value: unknown, limit = 220): string {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  if (!text) return '';
  return text.length > limit ? `${text.slice(0, limit)}…` : text;
}

/** Content blocks we build by hand; the SDK's beta param types accept these shapes. */
type Blocks = Anthropic.Beta.Messages.BetaContentBlockParam[];
type Messages = Anthropic.Beta.Messages.BetaMessageParam[];

export async function* ask(request: AskRequest): AsyncGenerator<AskEvent> {
  if (!config.anthropic.apiKey) {
    throw new AskNotConfiguredError(
      'ANTHROPIC_API_KEY is not set. Add it to dashboard/.env to enable plain-language queries. The ERP panels work without it.',
    );
  }

  const client = new Anthropic({ apiKey: config.anthropic.apiKey });
  const servers = activeMcpServers(request.systems);

  const mcpServers = servers.map((server) => ({
    type: 'url' as const,
    url: server.url,
    name: server.id,
    ...(server.authorizationToken ? { authorization_token: server.authorizationToken } : {}),
  }));

  // The MCP connector needs both halves: the server list AND a toolset entry
  // per server. Passing mcp_servers alone is rejected as a validation error.
  const tools = [
    ...toolDefinitions(),
    ...servers.map((server) => ({ type: 'mcp_toolset' as const, mcp_server_name: server.id })),
  ];

  yield {
    type: 'meta',
    model: config.anthropic.model,
    systems: ['erp', ...servers.map((s) => s.id)],
    mcpServers: servers.map((s) => s.id),
  };

  const messages: Messages = [
    ...(request.history ?? []).map((turn) => ({ role: turn.role, content: turn.content })),
    { role: 'user' as const, content: request.question },
  ];

  let inputTokens = 0;
  let outputTokens = 0;

  for (let iteration = 1; iteration <= MAX_ITERATIONS; iteration += 1) {
    const stream = client.beta.messages.stream({
      model: config.anthropic.model,
      max_tokens: 8000,
      betas: [MCP_BETA],
      system: systemPrompt(request.business, servers),
      output_config: { effort: config.anthropic.effort },
      // The tool list and system prompt are byte-identical every round, so the
      // growing prefix gets cached across iterations of this loop.
      cache_control: { type: 'ephemeral' },
      tools,
      ...(mcpServers.length ? { mcp_servers: mcpServers } : {}),
      messages,
    });

    // Forward text deltas as they arrive, then settle on the complete message.
    const deltas = new AsyncQueue<AskEvent>();
    stream.on('text', (delta) => deltas.push({ type: 'text', text: delta }));
    const settled = stream
      .finalMessage()
      .then((message) => ({ ok: true as const, message }))
      .catch((error: unknown) => ({ ok: false as const, error }))
      .finally(() => deltas.close());

    yield* deltas;

    const outcome = await settled;
    if (!outcome.ok) throw outcome.error;
    const message = outcome.message;

    inputTokens += message.usage.input_tokens;
    outputTokens += message.usage.output_tokens;

    // Surface MCP calls the server executed on our behalf. Results reference
    // the call by id, so resolve them back to a server + tool name first —
    // otherwise the UI would show an opaque id instead of what actually ran.
    const mcpCalls = new Map<string, { server: string; tool: string }>();
    for (const block of message.content) {
      if (block.type === 'mcp_tool_use') {
        mcpCalls.set(block.id, { server: block.server_name, tool: block.name });
      }
    }

    for (const block of message.content) {
      if (block.type === 'mcp_tool_use') {
        yield { type: 'tool_call', system: block.server_name, tool: block.name, input: block.input };
      } else if (block.type === 'mcp_tool_result') {
        const origin = mcpCalls.get(block.tool_use_id);
        yield {
          type: 'tool_result',
          system: origin?.server ?? 'mcp',
          tool: origin?.tool ?? block.tool_use_id,
          ok: !block.is_error,
          preview: previewOf(block.content),
        };
      }
    }

    if (message.stop_reason === 'refusal') {
      yield { type: 'error', message: 'Claude declined this request. Rephrase it or narrow the scope.' };
      yield { type: 'usage', inputTokens, outputTokens, iterations: iteration };
      return;
    }

    // A server-side tool (an MCP call) hit its own iteration limit: append the
    // turn and re-send to let it continue.
    if (message.stop_reason === 'pause_turn') {
      messages.push({ role: 'assistant', content: message.content as Blocks });
      continue;
    }

    const toolUses = message.content.filter(
      (block): block is Anthropic.Beta.Messages.BetaToolUseBlock => block.type === 'tool_use',
    );

    if (toolUses.length === 0) {
      yield { type: 'usage', inputTokens, outputTokens, iterations: iteration };
      yield { type: 'done' };
      return;
    }

    messages.push({ role: 'assistant', content: message.content as Blocks });

    for (const call of toolUses) {
      yield { type: 'tool_call', system: 'erp', tool: call.name, input: call.input };
    }

    // Local tools are independent reads — run them together.
    const results = await Promise.all(
      toolUses.map(async (call) => {
        const tool = localToolsByName.get(call.name);
        if (!tool) {
          return { call, ok: false, payload: `Unknown tool: ${call.name}` };
        }
        try {
          const output = await tool.run((call.input ?? {}) as Record<string, unknown>);
          return { call, ok: true, payload: JSON.stringify(output) };
        } catch (err) {
          return { call, ok: false, payload: `Tool failed: ${err instanceof Error ? err.message : String(err)}` };
        }
      }),
    );

    const toolResults: Blocks = [];
    for (const { call, ok, payload } of results) {
      yield { type: 'tool_result', system: 'erp', tool: call.name, ok, preview: previewOf(payload) };
      toolResults.push({
        type: 'tool_result',
        tool_use_id: call.id,
        content: payload,
        ...(ok ? {} : { is_error: true }),
      });
    }

    // All results for one assistant turn go back in a single user message.
    messages.push({ role: 'user', content: toolResults });
  }

  yield {
    type: 'error',
    message: `Stopped after ${MAX_ITERATIONS} tool rounds without a final answer. Try a narrower question.`,
  };
  yield { type: 'usage', inputTokens, outputTokens, iterations: MAX_ITERATIONS };
}
