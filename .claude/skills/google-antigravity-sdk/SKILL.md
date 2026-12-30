---
name: google-antigravity-sdk
description: "Build AI agents with the Google Antigravity Python SDK. Not used by the Gradewise app itself."
---

# Google Antigravity SDK

Confirm the project suits this Python SDK, that `google-antigravity` is installed, and that `GEMINI_API_KEY` is set. If the key is missing, send the user to https://aistudio.google.com/app/api-keys. Check current API details in the official docs rather than from memory.

## Design

- Separate **Agent** (loop, tools, skills), **Conversation** (memory, system instructions) and **Connection** (local resources, configuration, MCP servers).
- Use full model IDs. Use a capable model for planning and a fast one for routing or summaries. Set a `thinking_budget` on reasoning models.
- Register MCP servers over Stdio or SSE. Python tools need type annotations and docstrings.
- Prefer idempotent tools; anything else needs a sandbox and user confirmation.

## Safety

- Restrict file tools to the workspace and block system paths.
- Reads: validate the path prefix. Writes: approval or a sandbox folder. Execution and network: explicit confirmation.

## Reliability and cost

- Hooks: `pre_turn` (log input size), `post_turn` (track tokens), `on_tool_call` (validate), `on_error` (retry with exponential backoff and jitter).
- One API failure must never crash a long-running agent.
- Log each turn, track prompt, completion and thinking tokens, and stop at a session cost limit.
