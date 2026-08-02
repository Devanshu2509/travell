import { apiRequest } from './client';
import type { ConversationDetail, ConversationSummary, Message } from './types';

/**
 * Conversations are opened by the backend when a booking is paid for — there is
 * deliberately no create call.
 */
export const conversationsApi = {
  list(): Promise<ConversationSummary[]> {
    return apiRequest('/conversations', { auth: true });
  },

  getById(id: string): Promise<ConversationDetail> {
    return apiRequest(`/conversations/${id}`, { auth: true });
  },

  /** A page of messages, oldest-first. `before` pages backwards through history. */
  listMessages(id: string, before?: number): Promise<Message[]> {
    const query = before === undefined ? '' : `?before=${before}`;
    return apiRequest(`/conversations/${id}/messages${query}`, { auth: true });
  },

  sendMessage(id: string, content: string): Promise<Message> {
    return apiRequest(`/conversations/${id}/messages`, {
      method: 'POST',
      body: { content },
      auth: true,
    });
  },

  editMessage(messageId: string, content: string): Promise<Message> {
    return apiRequest(`/messages/${messageId}`, {
      method: 'PATCH',
      body: { content },
      auth: true,
    });
  },

  deleteMessage(messageId: string): Promise<Message> {
    return apiRequest(`/messages/${messageId}`, { method: 'DELETE', auth: true });
  },
};
