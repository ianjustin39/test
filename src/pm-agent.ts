import Anthropic from "@anthropic-ai/sdk";
import { SENIOR_PM_SYSTEM_PROMPT, PRD_GENERATION_PROMPT } from "./system-prompt.js";

export interface PMAgentOptions {
  /** Anthropic API key (defaults to ANTHROPIC_API_KEY env var) */
  apiKey?: string;
  /** Whether to stream output token by token (default: true) */
  stream?: boolean;
  /** Callback invoked with each streamed text chunk */
  onChunk?: (chunk: string) => void;
  /** Callback invoked when PRD generation starts */
  onStart?: () => void;
  /** Callback invoked with final usage stats */
  onComplete?: (stats: UsageStats) => void;
}

export interface UsageStats {
  inputTokens: number;
  outputTokens: number;
}

export interface PRDResult {
  content: string;
  usage: UsageStats;
}

export interface ConversationMessage {
  role: "user" | "assistant";
  content: string;
}

/**
 * Senior Product Manager AI Agent
 *
 * Transforms rough product requirements into comprehensive PRDs
 * with deep business, design, and technical analysis.
 */
export class SeniorPMAgent {
  private client: Anthropic;
  private conversationHistory: ConversationMessage[] = [];

  constructor(private options: PMAgentOptions = {}) {
    this.client = new Anthropic({
      apiKey: options.apiKey,
    });
  }

  /**
   * Generate a comprehensive PRD from a user requirement.
   * Uses adaptive thinking for deep analysis + streaming for real-time output.
   */
  async generatePRD(requirement: string): Promise<PRDResult> {
    const userMessage = PRD_GENERATION_PROMPT(requirement);

    this.conversationHistory.push({
      role: "user",
      content: userMessage,
    });

    const messages: Anthropic.MessageParam[] = this.conversationHistory.map(
      (msg) => ({
        role: msg.role,
        content: msg.content,
      })
    );

    this.options.onStart?.();

    const shouldStream = this.options.stream !== false;

    if (shouldStream) {
      return this.generateWithStreaming(messages, userMessage);
    } else {
      return this.generateWithoutStreaming(messages, userMessage);
    }
  }

  /**
   * Ask follow-up questions or request refinements to the PRD.
   * Maintains conversation context for iterative improvement.
   */
  async refine(followUpQuestion: string): Promise<PRDResult> {
    this.conversationHistory.push({
      role: "user",
      content: followUpQuestion,
    });

    const messages: Anthropic.MessageParam[] = this.conversationHistory.map(
      (msg) => ({
        role: msg.role,
        content: msg.content,
      })
    );

    this.options.onStart?.();

    const shouldStream = this.options.stream !== false;

    if (shouldStream) {
      return this.generateWithStreaming(messages, followUpQuestion);
    } else {
      return this.generateWithoutStreaming(messages, followUpQuestion);
    }
  }

  /** Reset conversation history for a new product session */
  resetConversation(): void {
    this.conversationHistory = [];
  }

  /** Get the current conversation history */
  getHistory(): ConversationMessage[] {
    return [...this.conversationHistory];
  }

  // ─── Private helpers ────────────────────────────────────────────────────────

  private async generateWithStreaming(
    messages: Anthropic.MessageParam[],
    _userMessage: string
  ): Promise<PRDResult> {
    const stream = this.client.messages.stream({
      model: "claude-opus-4-6",
      max_tokens: 64000,
      thinking: { type: "adaptive" },
      system: SENIOR_PM_SYSTEM_PROMPT,
      messages,
    });

    let fullText = "";
    let inThinkingBlock = false;

    for await (const event of stream) {
      switch (event.type) {
        case "content_block_start":
          if (event.content_block.type === "thinking") {
            inThinkingBlock = true;
            process.stderr.write("\n💭 [PM 深度思考中...]\n");
          } else if (event.content_block.type === "text") {
            inThinkingBlock = false;
          }
          break;

        case "content_block_delta":
          if (event.delta.type === "text_delta") {
            const chunk = event.delta.text;
            fullText += chunk;
            if (this.options.onChunk) {
              this.options.onChunk(chunk);
            } else {
              process.stdout.write(chunk);
            }
          } else if (event.delta.type === "thinking_delta" && inThinkingBlock) {
            // Thinking is shown in stderr so it doesn't pollute the PRD output
            process.stderr.write(event.delta.thinking);
          }
          break;

        case "content_block_stop":
          if (inThinkingBlock) {
            process.stderr.write("\n");
            inThinkingBlock = false;
          }
          break;
      }
    }

    const finalMessage = await stream.finalMessage();
    const usage: UsageStats = {
      inputTokens: finalMessage.usage.input_tokens,
      outputTokens: finalMessage.usage.output_tokens,
    };

    this.conversationHistory.push({
      role: "assistant",
      content: fullText,
    });

    this.options.onComplete?.(usage);

    return { content: fullText, usage };
  }

  private async generateWithoutStreaming(
    messages: Anthropic.MessageParam[],
    _userMessage: string
  ): Promise<PRDResult> {
    const response = await this.client.messages.create({
      model: "claude-opus-4-6",
      max_tokens: 64000,
      thinking: { type: "adaptive" },
      system: SENIOR_PM_SYSTEM_PROMPT,
      messages,
    });

    let fullText = "";
    for (const block of response.content) {
      if (block.type === "text") {
        fullText += block.text;
      }
    }

    const usage: UsageStats = {
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
    };

    this.conversationHistory.push({
      role: "assistant",
      content: fullText,
    });

    this.options.onComplete?.(usage);

    return { content: fullText, usage };
  }
}
