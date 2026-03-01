#!/usr/bin/env node
/**
 * IOTA MCP Server
 * Provides IOTA blockchain tools for Claude Code, Cursor, VS Code Copilot via Model Context Protocol
 *
 * Tools:
 *   Wallet:  iota_wallet_address, iota_wallet_balance, iota_wallet_accounts,
 *            iota_wallet_pending, iota_wallet_approve, iota_wallet_reject,
 *            iota_wallet_switch_network, iota_wallet_sign_execute
 *   CLI:     iota_cli, move_build, move_test, move_test_coverage, move_publish_unsigned
 *   Query:   iota_object, iota_objects_by_owner, iota_transaction, iota_coin_metadata,
 *            iota_get_coins, iota_resolve_name
 *   DeFi:    iota_pool_info, iota_get_price
 *   Dev:     iota_decompile, iota_package_info
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

const WALLET_SERVER  = process.env.IOTA_WALLET_SERVER || "http://localhost:3847";
const IOTA_RPC       = process.env.IOTA_RPC_URL       || "https://api.mainnet.iota.cafe";
const IOTA_GRAPHQL   = process.env.IOTA_GRAPHQL_URL   || "https://graphql.mainnet.iota.cafe";

const server = new McpServer({ name: "iota-mcp", version: "1.0.0" });

// ── helpers ───────────────────────────────────────────────────────────────────

async function runCommand(cmd: string, cwd?: string): Promise<string> {
  try {
    const { stdout, stderr } = await execAsync(cmd, {
      cwd,
      maxBuffer: 10 * 1024 * 1024,
      env: { ...process.env },
    });
    return stdout + (stderr ? `\n[stderr]: ${stderr}` : "");
  } catch (err: any) {
    return `Error: ${err.message}\n${err.stdout || ""}\n${err.stderr || ""}`;
  }
}

async function rpc(method: string, params: any[] = []): Promise<string> {
  const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method, params });
  const res = await fetch(IOTA_RPC, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
  const json = await res.json();
  return JSON.stringify(json.result ?? json.error ?? json, null, 2);
}

async function graphql(query: string): Promise<string> {
  const res = await fetch(IOTA_GRAPHQL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  const json = await res.json();
  return JSON.stringify(json.data ?? json.errors ?? json, null, 2);
}

// ── Wallet tools ──────────────────────────────────────────────────────────────

server.tool("iota_wallet_address", "Get the current IOTA Agent Wallet address", {}, async () => {
  const result = await runCommand(`curl -s ${WALLET_SERVER}/address`);
  return { content: [{ type: "text", text: result }] };
});

server.tool("iota_wallet_balance", "Get IOTA balance of the current wallet", {}, async () => {
  const result = await runCommand(`curl -s ${WALLET_SERVER}/balance`);
  return { content: [{ type: "text", text: result }] };
});

server.tool("iota_wallet_accounts", "List all accounts in the IOTA Agent Wallet", {}, async () => {
  const result = await runCommand(`curl -s ${WALLET_SERVER}/accounts`);
  return { content: [{ type: "text", text: result }] };
});

server.tool("iota_wallet_pending", "Get pending transactions awaiting approval", {}, async () => {
  const result = await runCommand(`curl -s ${WALLET_SERVER}/pending`);
  return { content: [{ type: "text", text: result }] };
});

server.tool(
  "iota_wallet_approve",
  "Approve a pending transaction",
  { requestId: z.string().describe("Request ID to approve") },
  async ({ requestId }) => {
    const result = await runCommand(`curl -s -X POST ${WALLET_SERVER}/approve/${requestId}`);
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "iota_wallet_reject",
  "Reject a pending transaction",
  { requestId: z.string().describe("Request ID to reject") },
  async ({ requestId }) => {
    const result = await runCommand(`curl -s -X POST ${WALLET_SERVER}/reject/${requestId}`);
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "iota_wallet_switch_network",
  "Switch wallet network",
  { network: z.enum(["mainnet", "testnet", "devnet", "localnet"]) },
  async ({ network }) => {
    const result = await runCommand(
      `curl -s -X POST ${WALLET_SERVER}/network -H "Content-Type: application/json" -d '{"network":"${network}"}'`
    );
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "iota_wallet_sign_execute",
  "Sign and execute a transaction (base64 tx bytes)",
  { txBytes: z.string().describe("Base64-encoded unsigned transaction bytes") },
  async ({ txBytes }) => {
    const result = await runCommand(
      `curl -s -X POST ${WALLET_SERVER}/sign-and-execute -H "Content-Type: application/json" -d '{"txBytes":"${txBytes}"}'`
    );
    return { content: [{ type: "text", text: result }] };
  }
);

// ── CLI tools ─────────────────────────────────────────────────────────────────

server.tool(
  "iota_cli",
  "Run any IOTA CLI command (e.g. 'client gas', 'client objects', 'client ptb ...')",
  {
    args: z.string().describe("Arguments to pass to the iota CLI"),
    cwd: z.string().optional().describe("Working directory"),
  },
  async ({ args, cwd }) => {
    const result = await runCommand(`iota ${args}`, cwd);
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "move_build",
  "Build a Move package on IOTA",
  { path: z.string().describe("Path to the Move package directory") },
  async ({ path }) => {
    const result = await runCommand(`iota move build`, path);
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "move_test",
  "Run Move unit tests",
  {
    path: z.string().describe("Path to the Move package"),
    filter: z.string().optional().describe("Test filter pattern"),
  },
  async ({ path, filter }) => {
    const cmd = filter ? `iota move test ${filter}` : `iota move test`;
    const result = await runCommand(cmd, path);
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "move_test_coverage",
  "Run Move tests and generate coverage report",
  { path: z.string().describe("Path to the Move package") },
  async ({ path }) => {
    const build = await runCommand(`iota move test --coverage`, path);
    const report = await runCommand(`iota move coverage summary`, path);
    return { content: [{ type: "text", text: build + "\n\nCoverage:\n" + report }] };
  }
);

server.tool(
  "move_publish_unsigned",
  "Build and create an unsigned publish transaction (safe — does not execute)",
  {
    path: z.string().describe("Path to the Move package"),
    gas_budget: z.number().optional().default(100_000_000).describe("Gas budget in NANOS"),
  },
  async ({ path, gas_budget }) => {
    const result = await runCommand(
      `iota move build --dump-bytecode-as-base64 2>&1`,
      path
    );
    return { content: [{ type: "text", text: result }] };
  }
);

// ── Query tools ───────────────────────────────────────────────────────────────

server.tool(
  "iota_object",
  "Fetch details of an IOTA object by ID",
  { objectId: z.string().describe("IOTA object ID (0x...)") },
  async ({ objectId }) => {
    const result = await rpc("iota_getObject", [
      objectId,
      { showType: true, showOwner: true, showContent: true, showDisplay: true },
    ]);
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "iota_objects_by_owner",
  "List all objects owned by an address",
  {
    address: z.string().describe("IOTA address (0x...)"),
    type: z.string().optional().describe("Filter by object type (e.g. '0x2::coin::Coin')"),
  },
  async ({ address, type }) => {
    const filter = type ? { MatchAny: [{ StructType: type }] } : null;
    const result = await rpc("iota_getOwnedObjects", [
      address,
      { filter, options: { showType: true, showContent: true } },
      null,
      10,
    ]);
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "iota_get_coins",
  "Get all coin objects for an address (IOTA or any token)",
  {
    address: z.string().describe("IOTA address"),
    coinType: z.string().optional().default("0x2::iota::IOTA").describe("Coin type"),
  },
  async ({ address, coinType }) => {
    const result = await rpc("iota_getCoins", [address, coinType, null, 10]);
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "iota_transaction",
  "Fetch a transaction by digest",
  { digest: z.string().describe("Transaction digest") },
  async ({ digest }) => {
    const result = await rpc("iota_getTransactionBlock", [
      digest,
      { showInput: true, showEffects: true, showEvents: true },
    ]);
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "iota_coin_metadata",
  "Get metadata for a coin type",
  { coinType: z.string().describe("Full coin type string (e.g. '0x2::iota::IOTA')") },
  async ({ coinType }) => {
    const result = await rpc("iota_getCoinMetadata", [coinType]);
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "iota_package_info",
  "Fetch Move package info, modules, and ABIs",
  { packageId: z.string().describe("Package object ID") },
  async ({ packageId }) => {
    const result = await rpc("iota_getNormalizedMoveModulesByPackage", [packageId]);
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "iota_resolve_name",
  "Resolve an IOTA Name Service (IOTA NS) name to address",
  { name: z.string().describe("IOTA NS name (e.g. 'alice.iota')") },
  async ({ name }) => {
    const result = await rpc("iotax_resolveNameServiceAddress", [name]);
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "iota_get_price",
  "Get current IOTA token price via CoinGecko",
  {},
  async () => {
    try {
      const res = await fetch(
        "https://api.coingecko.com/api/v3/simple/price?ids=iota&vs_currencies=usd,btc&include_24hr_change=true"
      );
      const data = await res.json();
      return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
    } catch (e: any) {
      return { content: [{ type: "text", text: `Error: ${e.message}` }] };
    }
  }
);

// ── GraphQL tools ─────────────────────────────────────────────────────────────

server.tool(
  "iota_graphql_query",
  "Run a raw GraphQL query against the IOTA GraphQL endpoint",
  { query: z.string().describe("GraphQL query string") },
  async ({ query }) => {
    const result = await graphql(query);
    return { content: [{ type: "text", text: result }] };
  }
);

server.tool(
  "iota_epoch_info",
  "Get current epoch, checkpoint, and network stats",
  {},
  async () => {
    const result = await graphql(`{
      epoch { epochId startTimestamp endTimestamp totalCheckpoints totalTransactions totalGasFees }
      checkpoint { sequenceNumber timestamp }
    }`);
    return { content: [{ type: "text", text: result }] };
  }
);

// ── Dev tools ─────────────────────────────────────────────────────────────────

server.tool(
  "iota_decompile",
  "Decompile Move bytecode from a published package module",
  {
    packageId: z.string().describe("Package ID"),
    module: z.string().describe("Module name"),
  },
  async ({ packageId, module }) => {
    const result = await rpc("iota_getNormalizedMoveModule", [packageId, module]);
    return { content: [{ type: "text", text: result }] };
  }
);

// ── Start ─────────────────────────────────────────────────────────────────────

const transport = new StdioServerTransport();
await server.connect(transport);
