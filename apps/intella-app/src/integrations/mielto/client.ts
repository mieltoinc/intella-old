/**
 * Mielto API Client
 * Handles OpenAI-compatible completions and conversations endpoints
 */

import axios, { AxiosInstance } from "axios";
import {
  MieltoChatCompletionRequest,
  MieltoChatCompletionResponse,
  MieltoCreateConversationRequest,
  MieltoConversation,
  MieltoAddMessageRequest,
  MieltoUpdateConversationRequest,
  MieltoListConversationsResponse,
  MieltoPaginatedMessagesResponse,
  MieltoGetMessagesOptions,
  MieltoMemoryProfileResponse,
  MieltoMemorySearchRequest,
  MieltoMemorySearchResponse,
  BaseIntegration,
  IntegrationsResponse,
  IntegrationFilters,
} from "../../types/mielto.types";
import { MIELTO_API_URL, MIELTO_API_KEY } from "../../config";

class MieltoClient {
  private client: AxiosInstance;
  private apiKey: string | undefined;
  private baseUrl: string;

  constructor() {
    this.apiKey = MIELTO_API_KEY;
    this.baseUrl = MIELTO_API_URL || "https://api.mielto.com/api/v1";

    this.client = axios.create({
      baseURL: this.baseUrl,
      headers: {
        "Content-Type": "application/json",
        ...(this.apiKey && { Authorization: `Bearer ${this.apiKey}` }),
      },
    });

    // Add request interceptor for error handling
    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response) {
          const status = error.response.status;
          const message = error.response.data?.message || error.response.data?.error || "Mielto API error";

          if (status === 401 || status === 403) {
            throw new Error("Mielto API authentication failed. Please check your API key.");
          } else if (status === 404) {
            throw new Error("Mielto API endpoint not found.");
          } else if (status >= 500) {
            throw new Error("Mielto API server error. Please try again later.");
          } else {
            throw new Error(`Mielto API error: ${message}`);
          }
        }
        throw error;
      }
    );
  }

  /**
   * @deprecated Use AI SDK with createMieltoModel instead
   * Create a chat completion (OpenAI-compatible endpoint)
   * POST /chat/completions
   * 
   * This method is kept for backward compatibility but it's recommended
   * to use AI SDK's streamText or generateText with createMieltoModel
   */
  async createChatCompletion(
    request: MieltoChatCompletionRequest
  ): Promise<MieltoChatCompletionResponse> {
    if (!this.apiKey) {
      throw new Error("Mielto API key is not configured. Please set VITE_MIELTO_API_KEY in your environment.");
    }

    try {
      const response = await this.client.post<MieltoChatCompletionResponse>(
        "/chat/completions",
        request
      );
      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to create chat completion: ${error.message}`);
    }
  }

  /**
   * Create a new conversation
   * POST /conversations
   */
  async createConversation(
    request: MieltoCreateConversationRequest
  ): Promise<MieltoConversation> {
    if (!this.apiKey) {
      throw new Error("Mielto API key is not configured. Please set VITE_MIELTO_API_KEY in your environment.");
    }

    try {
      const response = await this.client.post<MieltoConversation>(
        "/conversations",
        request
      );
      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to create conversation: ${error.message}`);
    }
  }

  /**
   * Get a conversation by ID
   * GET /conversations/{conversationId}
   */
  async getConversation(conversationId: string): Promise<MieltoConversation> {
    if (!this.apiKey) {
      throw new Error("Mielto API key is not configured. Please set VITE_MIELTO_API_KEY in your environment.");
    }

    try {
      const response = await this.client.get<MieltoConversation>(
        `/conversations/${conversationId}?include_messages=true`
      );
      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to get conversation: ${error.message}`);
    }
  }

  /**
   * List conversations for a user
   * GET /conversations?userId={userId}
   */
  async listConversations(
    userId: string,
    options?: { page?: number; limit?: number }
  ): Promise<MieltoListConversationsResponse> {
    if (!this.apiKey) {
      throw new Error("Mielto API key is not configured. Please set VITE_MIELTO_API_KEY in your environment.");
    }

    try {
      const params = new URLSearchParams({ userId });
      if (options?.page) params.append("page", options.page.toString());
      if (options?.limit) params.append("limit", options.limit.toString());

      const response = await this.client.get<MieltoListConversationsResponse>(
        `/conversations?${params.toString()}`
      );
      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to list conversations: ${error.message}`);
    }
  }
  

  /**
   * Get messages with filters
   * GET /messages
   */
  async getMessages(
    options: MieltoGetMessagesOptions = {}
  ): Promise<MieltoPaginatedMessagesResponse> {
    if (!this.apiKey) {
      throw new Error("Mielto API key is not configured. Please set VITE_MIELTO_API_KEY in your environment.");
    }

    try {
      const params = new URLSearchParams();
      
      if (options.conversation_id) params.append("conversation_id", options.conversation_id);
      if (options.sender_id) params.append("sender_id", options.sender_id);
      if (options.role) params.append("role", options.role);
      if (options.message_type) params.append("message_type", options.message_type);
      if (options.search) params.append("search", options.search);
      if (options.tags && options.tags.length > 0) params.append("tags", options.tags.join(","));
      if (options.skip !== undefined) params.append("skip", options.skip.toString());
      if (options.limit !== undefined) params.append("limit", options.limit.toString());
      if (options.order_by) params.append("order_by", options.order_by);
      if (options.order_direction) params.append("order_direction", options.order_direction);

      const queryString = params.toString();
      const url = queryString ? `/messages?${queryString}` : "/messages";

      const response = await this.client.get<MieltoPaginatedMessagesResponse>(url);
      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to get messages: ${error.message}`);
    }
  }

  /**
   * Add a message to a conversation
   * POST /conversations/{conversationId}/messages
   */
  async addMessageToConversation(
    conversationId: string,
    message: MieltoAddMessageRequest
  ): Promise<MieltoConversation> {
    if (!this.apiKey) {
      throw new Error("Mielto API key is not configured. Please set VITE_MIELTO_API_KEY in your environment.");
    }

    try {
      const response = await this.client.post<MieltoConversation>(
        `/conversations/${conversationId}/messages`,
        message
      );
      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to add message to conversation: ${error.message}`);
    }
  }

  /**
   * Update a conversation
   * PATCH /conversations/{conversationId}
   */
  async updateConversation(
    conversationId: string,
    updates: MieltoUpdateConversationRequest
  ): Promise<MieltoConversation> {
    if (!this.apiKey) {
      throw new Error("Mielto API key is not configured. Please set VITE_MIELTO_API_KEY in your environment.");
    }

    try {
      const response = await this.client.patch<MieltoConversation>(
        `/conversations/${conversationId}`,
        updates
      );
      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to update conversation: ${error.message}`);
    }
  }

  /**
   * Delete a conversation
   * DELETE /conversations/{conversationId}
   */
  async deleteConversation(conversationId: string): Promise<void> {
    if (!this.apiKey) {
      throw new Error("Mielto API key is not configured. Please set VITE_MIELTO_API_KEY in your environment.");
    }

    try {
      await this.client.delete(`/conversations/${conversationId}`);
    } catch (error: any) {
      throw new Error(`Failed to delete conversation: ${error.message}`);
    }
  }

  /**
   * List integrations with various filters and includes
   * GET /integrations
   * @param filters - Query parameters for filtering integrations
   * @returns Promise with integrations data
   */
  async listIntegrations(
    filters?: IntegrationFilters
  ): Promise<IntegrationsResponse> {
    if (!this.apiKey) {
      throw new Error("Mielto API key is not configured. Please set VITE_MIELTO_API_KEY in your environment.");
    }

    try {
      const params = new URLSearchParams();

      if (filters?.category) params.append("category", filters.category);
      if (filters?.status) params.append("status", filters.status);
      if (filters?.search) params.append("search", filters.search);
      if (filters?.limit) params.append("limit", filters.limit.toString());
      if (filters?.offset) params.append("offset", filters.offset.toString());

      // Handle tags - can be string or array
      if (filters?.tags) {
        if (Array.isArray(filters.tags)) {
          params.append("tags", filters.tags.join(","));
        } else {
          params.append("tags", filters.tags);
        }
      }

      // Handle type - can be string or array
      if (filters?.type) {
        if (Array.isArray(filters.type)) {
          params.append("type", filters.type.join(","));
        } else {
          params.append("type", filters.type);
        }
      }

      const queryString = params.toString();
      const endpoint = queryString ? `/integrations?${queryString}` : "/integrations";

      const response = await this.client.get<IntegrationsResponse>(endpoint);
      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to list integrations: ${error.message}`);
    }
  }

  /**
   * Get a single integration by ID
   * GET /integrations/{id}
   * @param id - Integration ID
   * @returns Promise with integration data
   */
  async getIntegration(id: string): Promise<BaseIntegration> {
    if (!this.apiKey) {
      throw new Error("Mielto API key is not configured. Please set VITE_MIELTO_API_KEY in your environment.");
    }

    try {
      const response = await this.client.get<BaseIntegration>(`/integrations/${id}`);
      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to get integration: ${error.message}`);
    }
  }

  /**
   * Get user profile memory
   * GET /memories/profile?user_id=<user_id>
   * or GET /memories/profile with X-User-Id header
   * @param userId - User ID to fetch profile memory for
   * @returns Promise with profile memory response
   */
  async getProfileMemory(userId: string): Promise<MieltoMemoryProfileResponse> {
    if (!this.apiKey) {
      throw new Error("Mielto API key is not configured. Please set VITE_MIELTO_API_KEY in your environment.");
    }

    try {
      // Use query parameter approach
      const response = await this.client.get<MieltoMemoryProfileResponse>(
        `/memories/profile?user_id=${userId}`
      );
      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to get profile memory: ${error.message}`);
    }
  }

  /**
   * Search memories
   * POST /memories/search
   * @param searchRequest - Memory search request parameters
   * @returns Promise with search results
   */
  async searchMemories(searchRequest: MieltoMemorySearchRequest): Promise<MieltoMemorySearchResponse> {
    if (!this.apiKey) {
      throw new Error("Mielto API key is not configured. Please set VITE_MIELTO_API_KEY in your environment.");
    }

    try {
      const response = await this.client.post<MieltoMemorySearchResponse>(
        "/memories/search",
        searchRequest
      );
      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to search memories: ${error.message}`);
    }
  }

}

// Export singleton instance
export const mieltoClient = new MieltoClient();

