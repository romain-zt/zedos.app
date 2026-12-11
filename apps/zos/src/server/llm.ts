import { buildHookPrompt, parseModelOutput, type HookStyle } from '@/lib/zos/hooks';

export interface HookModel {
  readonly configured: boolean;
  generate(input: string, style: HookStyle): Promise<{ accroche: string; chapeau: string } | null>;
}

/** Client OpenAI-compatible (LLM local Dedibox derrière HTTPS authentifié, ou tout serveur /v1/chat/completions). */
export class OpenAiCompatibleModel implements HookModel {
  readonly configured = true;
  constructor(
    private readonly opts: { baseUrl: string; apiKey?: string | undefined; model: string; timeoutMs: number },
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async generate(input: string, style: HookStyle) {
    const { system, user } = buildHookPrompt(input, style);
    const url = `${this.opts.baseUrl.replace(/\/+$/, '')}/chat/completions`;
    const res = await this.fetchImpl(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(this.opts.apiKey ? { authorization: `Bearer ${this.opts.apiKey}` } : {}) },
      body: JSON.stringify({
        model: this.opts.model,
        temperature: 0.7,
        max_tokens: 400,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
      signal: AbortSignal.timeout(this.opts.timeoutMs),
    });
    if (!res.ok) throw new Error(`LLM HTTP ${res.status}`);
    const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const content = json.choices?.[0]?.message?.content;
    return typeof content === 'string' ? parseModelOutput(content) : null;
  }
}

export const unconfiguredModel: HookModel = {
  configured: false,
  async generate() {
    return null;
  },
};
