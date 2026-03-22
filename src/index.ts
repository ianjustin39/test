#!/usr/bin/env node
/**
 * Senior PM Agent — Interactive CLI (Agent SDK)
 *
 * Usage:
 *   node dist/index.js
 *
 * Set your API key:
 *   export ANTHROPIC_API_KEY=sk-ant-...
 *
 * Commands:
 *   /pm <requirement>  — Launch PM subagent to generate a PRD
 *   /help              — Show help
 *   /exit              — Quit
 */

import * as readline from "readline";
import { query } from "@anthropic-ai/claude-agent-sdk";
import { SENIOR_PM_SYSTEM_PROMPT } from "./system-prompt.js";

// ─── ANSI color helpers ──────────────────────────────────────────────────────
const c = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  cyan: "\x1b[36m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  magenta: "\x1b[35m",
  red: "\x1b[31m",
  white: "\x1b[37m",
  bgBlue: "\x1b[44m",
};

function println(text: string = ""): void {
  process.stdout.write(text + "\n");
}

function printBanner(): void {
  println();
  println(`${c.bgBlue}${c.bold}${c.white}                                                              ${c.reset}`);
  println(`${c.bgBlue}${c.bold}${c.white}    🚀  Senior Product Manager AI Agent (Agent SDK)           ${c.reset}`);
  println(`${c.bgBlue}${c.bold}${c.white}    PM Subagent 由 /pm 指令啟動                               ${c.reset}`);
  println(`${c.bgBlue}${c.bold}${c.white}                                                              ${c.reset}`);
  println();
}

function printHelp(): void {
  println();
  println(`${c.cyan}${c.bold}可用指令：${c.reset}`);
  println(`  ${c.green}/pm <需求>${c.reset}   — 啟動 PM subagent，根據需求生成完整 PRD`);
  println(`  ${c.green}/help${c.reset}        — 顯示此說明`);
  println(`  ${c.green}/exit${c.reset}        — 離開`);
  println();
  println(`${c.dim}範例：/pm 我想開發一個 AI 驅動的個人財務管理 App${c.reset}`);
  println();
}

async function getUserInput(rl: readline.Interface, prompt: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(prompt, (answer) => resolve(answer.trim()));
  });
}

async function runPMSubagent(requirement: string): Promise<void> {
  println();
  println(`${c.magenta}${c.bold}▶ 正在啟動 PM subagent...${c.reset}`);
  println(`${c.dim}  需求：${requirement}${c.reset}`);
  println();

  for await (const message of query({
    prompt: `請使用 product-manager subagent，根據以下產品需求，生成一份完整的 Product Requirements Document (PRD)：\n\n${requirement}`,
    options: {
      allowedTools: ["Agent"],
      agents: {
        "product-manager": {
          description: "資深 Product Manager，擁有 10 年以上產品開發經驗，專門根據用戶需求生成詳盡的 PRD 文件，涵蓋商業思維、設計思維與技術架構三大維度。",
          prompt: SENIOR_PM_SYSTEM_PROMPT,
          tools: [],
        },
      },
    },
  })) {
    if ("result" in message) {
      println(message.result);
    }
  }

  println();
  println(`${c.green}✅ PM subagent 已完成。輸入 /pm <新需求> 繼續，或 /exit 離開。${c.reset}`);
}

async function main(): Promise<void> {
  if (!process.env.ANTHROPIC_API_KEY) {
    println(`${c.red}❌ 錯誤：請設定環境變數 ANTHROPIC_API_KEY${c.reset}`);
    println(`   export ANTHROPIC_API_KEY=sk-ant-...`);
    process.exit(1);
  }

  printBanner();
  printHelp();

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  rl.on("close", () => {
    println();
    println(`${c.yellow}👋 感謝使用 Senior PM Agent！${c.reset}`);
    process.exit(0);
  });

  // ─── Main interaction loop ──────────────────────────────────────────────────
  while (true) {
    const input = await getUserInput(rl, `\n${c.cyan}${c.bold}> ${c.reset}`);

    if (!input) continue;

    if (input === "/exit" || input === "/quit" || input === "exit" || input === "quit") {
      rl.close();
      break;
    }

    if (input === "/help") {
      printHelp();
      continue;
    }

    if (input.startsWith("/pm ") || input === "/pm") {
      const requirement = input.replace(/^\/pm\s*/, "").trim();
      if (!requirement) {
        println(`${c.yellow}請在 /pm 後輸入產品需求。${c.reset}`);
        println(`${c.dim}範例：/pm 我想做一個外賣配送追蹤 App${c.reset}`);
        continue;
      }
      try {
        await runPMSubagent(requirement);
      } catch (error) {
        if (error instanceof Error) {
          println(`${c.red}❌ 發生錯誤：${error.message}${c.reset}`);
        }
      }
      continue;
    }

    println(`${c.yellow}未知指令。輸入 /help 查看可用指令，或使用 /pm <需求> 啟動 PM subagent。${c.reset}`);
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
