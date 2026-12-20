/**
 * Money Manager AI - Dedicated Chatbot API Service
 * Integrates with the existing Money Manager backend using JWT authentication.
 */

class AIApiError extends Error {
    constructor(message, { status = 0, code = 'API_ERROR', details = null } = {}) {
        super(message);
        this.name = 'AIApiError';
        this.status = status;
        this.code = code;
        this.details = details;
    }
}

class MoneyManagerAIService {
    constructor() {
        this.maxMessageLength = 2000;
    }

    getBaseUrl() {
        if (window.MONEY_MANAGER_CONFIG && window.MONEY_MANAGER_CONFIG.API_URL) {
            return window.MONEY_MANAGER_CONFIG.API_URL.replace(/\/+$/, '');
        }
        if (typeof API_URL !== 'undefined' && API_URL) {
            return API_URL.replace(/\/+$/, '');
        }
        return 'https://money-manager-backend-system.onrender.com/api';
    }

    getAuthHeaders() {
        if (typeof authHeaders === 'function') {
            return authHeaders();
        }
        const token = localStorage.getItem('authToken');
        return {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {})
        };
    }

    isAuthenticated() {
        const token = typeof getToken === 'function' ? getToken() : localStorage.getItem('authToken');
        return Boolean(token);
    }

    validateMessage(message) {
        if (typeof message !== 'string') {
            throw new AIApiError('Message must be a text string.', { code: 'INVALID_INPUT' });
        }
        const trimmed = message.trim();
        if (!trimmed) {
            throw new AIApiError('Please enter a message before sending.', { code: 'EMPTY_MESSAGE' });
        }
        if (trimmed.length > this.maxMessageLength) {
            throw new AIApiError(
                `Message exceeds the ${this.maxMessageLength} character limit.`,
                { code: 'MESSAGE_TOO_LONG' }
            );
        }
        return trimmed;
    }

    async request(endpoint, options = {}) {
        const url = `${this.getBaseUrl()}${endpoint}`;
        const config = {
            ...options,
            headers: {
                ...this.getAuthHeaders(),
                ...(options.headers || {})
            }
        };

        let response;
        try {
            response = await fetch(url, config);
        } catch (networkError) {
            throw new AIApiError(
                'Unable to reach the Money Manager server. Please check your connection and try again.',
                { status: 0, code: 'NETWORK_ERROR', details: networkError.message }
            );
        }

        let payload = null;
        const contentType = response.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
            try {
                payload = await response.json();
            } catch (_) {
                payload = null;
            }
        }

        if (!response.ok) {
            if (response.status === 401 || response.status === 403) {
                throw new AIApiError(
                    'Your session has expired or is unauthorized. Please log in again.',
                    { status: response.status, code: 'UNAUTHORIZED', details: payload }
                );
            }
            if (response.status === 404 || response.status === 501) {
                throw new AIApiError(
                    `AI endpoint (${endpoint}) is not available on the backend yet.`,
                    { status: response.status, code: 'ENDPOINT_UNAVAILABLE', details: payload }
                );
            }
            const serverMessage =
                (payload && (payload.message || payload.error)) ||
                `Request failed with status ${response.status}.`;
            throw new AIApiError(serverMessage, {
                status: response.status,
                code: 'SERVER_ERROR',
                details: payload
            });
        }

        return payload;
    }

    /**
     * Send a chat message to the AI assistant.
     * Expected backend endpoint: POST /api/chat
     */
    async sendMessage({ message, conversationId = null, mode = 'auto' }) {
        const cleanMessage = this.validateMessage(message);
        return this.request('/chat', {
            method: 'POST',
            body: JSON.stringify({
                message: cleanMessage,
                conversationId,
                mode
            })
        });
    }

    /**
     * Request a personal financial analysis from the backend.
     * Expected backend endpoint: POST /api/chat/analyse
     */
    async analyseFinances({ query, conversationId = null }) {
        const cleanQuery = this.validateMessage(query);
        return this.request('/chat/analyse', {
            method: 'POST',
            body: JSON.stringify({
                query: cleanQuery,
                conversationId
            })
        });
    }

    /**
     * Fetch all conversations for the authenticated user.
     * Expected backend endpoint: GET /api/chat/history
     */
    async getConversations() {
        return this.request('/chat/history', { method: 'GET' });
    }

    /**
     * Fetch a single conversation and its messages.
     * Expected backend endpoint: GET /api/chat/history/:id
     */
    async getConversation(conversationId) {
        if (!conversationId) {
            throw new AIApiError('Conversation ID is required.', { code: 'INVALID_INPUT' });
        }
        return this.request(`/chat/history/${encodeURIComponent(conversationId)}`, {
            method: 'GET'
        });
    }

    /**
     * Delete a specific conversation.
     * Expected backend endpoint: DELETE /api/chat/history/:id
     */
    async deleteConversation(conversationId) {
        if (!conversationId) {
            throw new AIApiError('Conversation ID is required.', { code: 'INVALID_INPUT' });
        }
        return this.request(`/chat/history/${encodeURIComponent(conversationId)}`, {
            method: 'DELETE'
        });
    }

    /**
     * Clear all conversations for the authenticated user.
     * Expected backend endpoint: DELETE /api/chat/history
     */
    async clearConversations() {
        return this.request('/chat/history', {
            method: 'DELETE'
        });
    }
}

window.AIApiError = AIApiError;
window.moneyManagerAI = new MoneyManagerAIService();
