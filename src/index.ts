/**
 * pi-subagent — Task delegation extension for pi.
 *
 * Provides:
 *   - subagent tool — spawn isolated pi subprocesses (single/parallel/chain)
 *   - Orchestrator mode — hierarchical agent trees with inter-agent messaging
 *   - Pool management — long-lived RPC agents with persistent context
 *   - Agent discovery from ~/.pi/agent/agents/*.md and .pi/agents/*.md
 *   - One-shot tracking with event bus integration
 *
 * Configuration (settings.json under "pi-subagent"):
 *   {
 *     "pi-subagent": {
 *       "maxConcurrent": 4,
 *       "maxTotal": 8,
 *       "timeoutMs": 600000,
 *       "model": null,
 *       "maxPoolSize": 20,
 *       "maxDepth": 4
 *     }
 *   }
 *
 * Events emitted:
 *   - subagent:start    { agent, task, trackingId }
 *   - subagent:complete { agent, trackingId, status, tokens, cost, durationMs }
 */

import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";
import { registerSubagentTool, disposePool } from "./tool.ts";
import { resolveSettings } from "./settings.ts";
import { discoverAgents } from "./agents.ts";
import { createLogger } from "./logger.ts";

export { runIsolatedAgent } from "./runner.ts";
export { discoverAgents } from "./agents.ts";
export { oneShotTracker } from "./tracker.ts";
export { AgentPool } from "./pool.ts";
export { RpcAgent } from "./rpc-agent.ts";
export type {
	AgentConfig,
	AgentScope,
	RunnerResult,
	SingleResult,
	SubagentSettings,
	OneShotEntry,
	OneShotStatus,
	PoolAgentNode,
	PoolEntry,
	PoolDetails,
} from "./types.ts";

export default function (pi: ExtensionAPI) {
	const log = createLogger(pi);

	// Register tool synchronously — tools registered in session_start are not visible to the model.
	// Settings are resolved lazily per-invocation using ctx.cwd so project-level settings
	// (.pi/settings.json) are read from the correct directory, not process.cwd() at load time.
	registerSubagentTool(pi, resolveSettings, log);

	pi.on("session_shutdown", async () => {
		// Pool cleanup — kill all long-lived agents
		await disposePool();
		// Tracker cleanup
		const { oneShotTracker } = await import("./tracker.ts");
		oneShotTracker.dispose();
	});
}
