#!/usr/bin/env node
/**
 * Senior PM Agent — Interactive CLI
 *
 * Usage:
 *   npx ts-node --esm src/index.ts
 *   node dist/index.js
 *
 * Set your API key:
 *   export ANTHROPIC_API_KEY=sk-ant-...
 */

import * as readline from "readline";
import { SeniorPMAgent } from "./pm-agent.js";

// ─── ANSI color helpers ──────────────────────────────────────────────────────
const c = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  cyan: "\x1b[36m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  magenta: "\x1b[35m",
  red: "\x1b[31m",
  white: "\x1b[37m",
  bgBlue: "\x1b[44m",
};

function print(text: string): void {
  process.stdout.write(text);
}

function println(text: string = ""): void {
  process.stdout.write(text + "\n");
}

function printBanner(): void {
  println();
  println(`${c.bgBlue}${c.bold}${c.white}                                                              ${c.reset}`);
  println(`${c.bgBlue}${c.bold}${c.white}    🚀  Senior Product Manager AI Agent                      ${c.reset}`);
  println(`${c.bgBlue}${c.bold}${c.white}    Powered by Claude Opus 4.6 + Adaptive Thinking           ${c.reset}`);
  println(`${c.bgBlue}${c.bold}${c.white}                                                              ${c.reset}`);
  println();
  println(`${c.dim}  靈感來自 Meta、Google、Airbnb 等頂尖科技公司的 PM 方法論${c.reset}`);
  println(`${c.dim}  涵蓋商業思維 × 設計思維 × 技術理解，生成完整企劃書${c.reset}`);
  println();
}

function printSeparator(): void {
  println(`${c.dim}${"─".repeat(70)}${c.reset}`);
}

function printHelp(): void {
  println();
  println(`${c.cyan}${c.bold}可用指令：${c.reset}`);
  println(`  ${c.green}新需求${c.reset}    — 輸入任何產品想法，PM 將生成完整 PRD`);
  println(`  ${c.green}/refine${c.reset}   — 對當前 PRD 提出修改意見或追問`);
  println(`  ${c.green}/new${c.reset}      — 開始全新產品討論（清除對話記錄）`);
  println(`  ${c.green}/history${c.reset}  — 查看對話記錄摘要`);
  println(`  ${c.green}/help${c.reset}     — 顯示此說明`);
  println(`  ${c.green}/exit${c.reset}     — 離開`);
  println();
}

function printUsageStats(
  inputTokens: number,
  outputTokens: number,
  sessionTotal: { input: number; output: number }
): void {
  println();
  printSeparator();
  println(
    `${c.dim}📊 本次用量：輸入 ${inputTokens.toLocaleString()} tokens，` +
      `輸出 ${outputTokens.toLocaleString()} tokens${c.reset}`
  );
  println(
    `${c.dim}   累計用量：輸入 ${sessionTotal.input.toLocaleString()} tokens，` +
      `輸出 ${sessionTotal.output.toLocaleString()} tokens${c.reset}`
  );
  printSeparator();
}

async function getUserInput(rl: readline.Interface, prompt: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(prompt, (answer) => {
      resolve(answer.trim());
    });
  });
}

async function main(): Promise<void> {
  // Check API key
  if (!process.env.ANTHROPIC_API_KEY) {
    println(
      `${c.red}❌ 錯誤：請設定環境變數 ANTHROPIC_API_KEY${c.reset}`
    );
    println(`   export ANTHROPIC_API_KEY=sk-ant-...`);
    process.exit(1);
  }

  printBanner();
  printHelp();

  const agent = new SeniorPMAgent({
    stream: true,
    onStart: () => {
      println();
      println(`${c.magenta}${c.bold}📝 Senior PM 正在分析您的需求並生成企劃書...${c.reset}`);
      println(`${c.dim}   （自適應思考模式已啟用，PM 正在深度推理）${c.reset}`);
      println();
      printSeparator();
      println();
    },
    onComplete: (stats) => {
      // Stats are printed after generation in the main loop
    },
  });

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  // Handle Ctrl+C gracefully
  rl.on("close", () => {
    println();
    println(`${c.yellow}👋 感謝使用 Senior PM Agent！${c.reset}`);
    process.exit(0);
  });

  let sessionTokens = { input: 0, output: 0 };
  let hasActivePRD = false;
  let messageCount = 0;

  // ─── Main interaction loop ─────────────────────────────────────────────────
  while (true) {
    const prompt = hasActivePRD
      ? `\n${c.cyan}${c.bold}您>${c.reset} `
      : `\n${c.cyan}${c.bold}請輸入您的產品需求>${c.reset} `;

    const input = await getUserInput(rl, prompt);

    if (!input) continue;

    // ── Commands ──
    if (input === "/exit" || input === "/quit" || input === "exit" || input === "quit") {
      rl.close();
      break;
    }

    if (input === "/help") {
      printHelp();
      continue;
    }

    if (input === "/new") {
      agent.resetConversation();
      hasActivePRD = false;
      messageCount = 0;
      sessionTokens = { input: 0, output: 0 };
      println();
      println(`${c.green}✅ 對話已重置，請輸入新的產品需求。${c.reset}`);
      continue;
    }

    if (input === "/history") {
      const history = agent.getHistory();
      if (history.length === 0) {
        println(`\n${c.dim}（尚無對話記錄）${c.reset}`);
      } else {
        println();
        println(`${c.cyan}${c.bold}對話記錄（共 ${history.length} 則）：${c.reset}`);
        history.forEach((msg, i) => {
          const role = msg.role === "user" ? "👤 您" : "🤖 PM";
          const preview = msg.content.slice(0, 100).replace(/\n/g, " ");
          println(
            `  ${c.dim}${i + 1}. ${role}：${preview}${msg.content.length > 100 ? "..." : ""}${c.reset}`
          );
        });
      }
      continue;
    }

    // ── PRD generation or refinement ──
    try {
      let result;

      if (!hasActivePRD || !input.startsWith("/refine")) {
        // Generate new PRD (or treat non-command input as new requirement if no active PRD)
        const requirement = input.startsWith("/refine")
          ? input.replace(/^\/refine\s*/, "")
          : input;

        if (hasActivePRD && !input.startsWith("/refine")) {
          // Treat as refinement if there's an active PRD
          result = await agent.refine(requirement);
        } else {
          result = await agent.generatePRD(requirement);
        }
      } else {
        const refinement = input.replace(/^\/refine\s*/, "");
        if (!refinement) {
          println(`${c.yellow}請在 /refine 後輸入您的修改意見。${c.reset}`);
          println(`例如：/refine 請加強技術架構的部分，並考慮 AI 功能整合`);
          continue;
        }
        result = await agent.refine(refinement);
      }

      messageCount++;
      hasActivePRD = true;
      sessionTokens.input += result.usage.inputTokens;
      sessionTokens.output += result.usage.outputTokens;

      printUsageStats(result.usage.inputTokens, result.usage.outputTokens, sessionTokens);

      println();
      println(
        `${c.green}✅ PRD 已生成完畢（第 ${messageCount} 輪）。` +
          `輸入追問問題或 /new 開始新討論。${c.reset}`
      );
    } catch (error) {
      if (error instanceof Error) {
        println();
        println(`${c.red}❌ 發生錯誤：${error.message}${c.reset}`);

        if (error.message.includes("authentication")) {
          println(`${c.yellow}   請確認您的 ANTHROPIC_API_KEY 是否正確。${c.reset}`);
        } else if (error.message.includes("rate_limit") || error.message.includes("rate limit")) {
          println(`${c.yellow}   已達速率限制，請稍後再試。${c.reset}`);
        } else if (error.message.includes("overloaded")) {
          println(`${c.yellow}   API 目前負載過高，請稍後再試。${c.reset}`);
        }
      }
    }
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
