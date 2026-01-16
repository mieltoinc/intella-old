/**
 * Agent Context
 * React context for managing agent selection UI in the Header
 * This is a simplified version that only handles selection state, not agent instances
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";

export interface AgentConfig {
  id: string;
  name: string;
  description?: string;
  enabled: boolean;
  requiresAuth?: boolean;
}

// Simple agent registry - just for UI selection
const agentRegistry: Record<string, AgentConfig> = {
  "intella": {
    id: "intella",
    name: "Intella",
    description: "Default Intella agent powered by Mielto",
    enabled: true,
    requiresAuth: true,
  },
  "claude-code": {
    id: "claude-code",
    name: "Claude Code",
    description: "Claude agent powered by Anthropic",
    enabled: true,
    requiresAuth: true,
  },
  "codex": {
    id: "codex",
    name: "Codex",
    description: "Codex agent powered by OpenAI",
    enabled: true,
    requiresAuth: true,
  },
  "clawdbot": {
    id: "clawdbot",
    name: "ClawdBot",
    description: "ClawdBot agent powered by ClawdBot",
    enabled: true,
    requiresAuth: true,
  },
};

interface AgentContextType {
  selectedAgentId: string;
  availableAgents: AgentConfig[];
  setSelectedAgent: (agentId: string) => void;
  isAgentConfigured: (agentId?: string) => boolean;
}

const AgentContext = createContext<AgentContextType | undefined>(undefined);

const DEFAULT_AGENT_ID = "intella";
const STORAGE_KEY = "intella_selected_agent";

export function AgentProvider({ children }: { children: React.ReactNode }) {
  const [selectedAgentId, setSelectedAgentId] = useState<string>(() => {
    // Load from localStorage or use default
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored && agentRegistry[stored]?.enabled) {
        return stored;
      }
    }
    return DEFAULT_AGENT_ID;
  });

  const availableAgents = Object.values(agentRegistry).filter((agent) => agent.enabled);

  const setSelectedAgent = useCallback((agentId: string) => {
    const config = agentRegistry[agentId];
    if (!config || !config.enabled) {
      console.warn(`Agent ${agentId} is not available or not enabled`);
      return;
    }

    setSelectedAgentId(agentId);
    // Save to localStorage
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEY, agentId);
    }
  }, []);

  const isAgentConfigured = useCallback(
    (agentId?: string) => {
      const id = agentId || selectedAgentId;
      const config = agentRegistry[id];
      
      if (!config || !config.enabled) {
        return false;
      }

      // For now, all enabled agents are considered configured
      // This can be extended to check for API keys or other configuration
      if (config.requiresAuth) {
        // Add checks here if needed (e.g., check for API keys in env vars)
        return true; // Assuming configured for now
      }

      return true;
    },
    [selectedAgentId]
  );

  return (
    <AgentContext.Provider
      value={{
        selectedAgentId,
        availableAgents,
        setSelectedAgent,
        isAgentConfigured,
      }}
    >
      {children}
    </AgentContext.Provider>
  );
}

export function useAgent() {
  const context = useContext(AgentContext);
  if (context === undefined) {
    throw new Error("useAgent must be used within an AgentProvider");
  }
  return context;
}

