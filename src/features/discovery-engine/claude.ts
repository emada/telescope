// Claude, streamed: yields the text of the answer as it arrives.
// Reads ANTHROPIC_API_KEY from the environment; never logs it.
import Anthropic from "@anthropic-ai/sdk";

export const CLAUDE_MODEL = "claude-opus-5-5";

export type TextStreamer = (input: { system: string; user: string; signal?: AbortSignal }) => AsyncIterable<string>;

export class ClaudeRefusalError extends Error {
  constructor() {
    super("Claude declined to answer this request.");
    this.name = "ClaudeRefusalError";
  }
}

export function createClaudeStreamer(client: Anthropic = new Anthropic()): TextStreamer {
  return async function* streamText({ system, user, signal }) {
    const stream = await client.messages.create(
      {
        model: CLAUDE_MODEL,
        max_tokens: 2000,
        output_config: { effort: "low" },
        system,
        messages: [{ role: "user", content: user }],
        stream: true,
      },
      { signal },
    );
    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        yield event.delta.text;
      } else if (event.type === "message_delta" && event.delta.stop_reason === "refusal") {
        throw new ClaudeRefusalError();
      }
    }
  };
}
