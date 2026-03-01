---
name: iota-dev
description: >
  IOTA blockchain development skill. Use when working with IOTA smart contracts (Move),
  querying on-chain data, managing an IOTA wallet, building/testing/publishing Move packages,
  or interacting with IOTA DeFi. Triggers on: "iota", "move contract", "iota wallet",
  "iota balance", "publish move", "iota object", "iota transaction", "IOTA blockchain".
---

# IOTA Dev Skill

Full-stack IOTA development via the iota-agent-mcp MCP server.

## Setup

```bash
npm install -g iota-agent-mcp
```

Add to Claude/Cursor MCP config (`~/.cursor/mcp.json` or `~/Library/Application Support/Claude/claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "iota": {
      "command": "iota-mcp",
      "env": {
        "IOTA_RPC_URL": "https://api.mainnet.iota.cafe"
      }
    }
  }
}
```

## Available Tools

### Wallet
- `iota_wallet_address` — get current address
- `iota_wallet_balance` — check IOTA balance
- `iota_wallet_sign_execute` — sign and execute transactions
- `iota_wallet_switch_network` — mainnet / testnet / devnet

### Move Development
- `move_build` — build Move package
- `move_test` — run unit tests
- `move_test_coverage` — coverage report
- `move_publish_unsigned` — create publish transaction

### On-chain Queries
- `iota_object` — fetch any object by ID
- `iota_objects_by_owner` — list owned objects
- `iota_get_coins` — get coin balances
- `iota_transaction` — fetch transaction by digest
- `iota_package_info` — Move package ABIs
- `iota_epoch_info` — network stats

## Example Prompts

- "Check my IOTA wallet balance"
- "Build and test my Move package at ./contracts"
- "Fetch object 0x1234..."
- "What's the current IOTA price?"
- "Show epoch and checkpoint info"
- "Publish my Move contract to testnet"
