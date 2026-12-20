/**
 * Money Manager AI - Chat Controller & Financial Insight Renderer
 */

(function () {
    const state = {
        conversations: [],
        activeConversationId: null,
        messagesByConv: new Map(),
        isLoading: false,
        mode: 'auto',
        searchQuery: '',
        charts: []
    };

    const el = {};

    function cacheElements() {
        el.navBtn = document.querySelector('.nav-item[data-page="ai-assistant"]');
        el.sidebar = document.getElementById('aiSidebar');
        el.sidebarBackdrop = document.getElementById('aiSidebarBackdrop');
        el.sidebarToggle = document.getElementById('aiSidebarToggle');
        el.sidebarClose = document.getElementById('aiSidebarClose');
        el.newChatBtn = document.getElementById('aiNewChatBtn');
        el.searchInput = document.getElementById('aiSearchInput');
        el.historyList = document.getElementById('aiHistoryList');
        el.clearHistoryBtn = document.getElementById('aiClearHistoryBtn');
        el.settingsBtn = document.getElementById('aiSettingsBtn');
        el.settingsModal = document.getElementById('aiSettingsModal');
        el.closeSettingsBtn = document.getElementById('closeAiSettingsBtn');
        el.saveSettingsBtn = document.getElementById('saveAiSettingsBtn');
        el.modeSelect = document.getElementById('aiModeSelect');
        el.endpointDisplay = document.getElementById('aiEndpointDisplay');
        el.statusPill = document.getElementById('aiStatusPill');
        el.errorBanner = document.getElementById('aiErrorBanner');
        el.errorText = document.getElementById('aiErrorText');
        el.errorDismiss = document.getElementById('aiErrorDismiss');
        el.viewport = document.getElementById('aiMessagesViewport');
        el.welcomeScreen = document.getElementById('aiWelcomeScreen');
        el.messagesList = document.getElementById('aiMessagesList');
        el.chatForm = document.getElementById('aiChatForm');
        el.messageInput = document.getElementById('aiMessageInput');
        el.charCount = document.getElementById('aiCharCount');
        el.sendBtn = document.getElementById('aiSendBtn');
    }

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function formatTime(isoOrDate) {
        const d = isoOrDate ? new Date(isoOrDate) : new Date();
        if (Number.isNaN(d.getTime())) return '';
        return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    function formatInline(text) {
        let safe = escapeHtml(text);
        safe = safe.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
        safe = safe.replace(
            /((?:[$₹€£¥]\s?\d[\d,]*(?:\.\d{1,2})?)|(?:\d[\d,]*(?:\.\d{1,2})?\s?%))/g,
            '<span class="ai-highlight-fig">$1</span>'
        );
        return safe;
    }

    function renderMarkdown(mdText) {
        const lines = String(mdText || '').split(/\r?\n/);
        const html = [];
        let inUl = false;
        let inOl = false;
        let tableRows = [];

        const closeLists = () => {
            if (inUl) { html.push('</ul>'); inUl = false; }
            if (inOl) { html.push('</ol>'); inOl = false; }
        };

        const flushTable = () => {
            if (!tableRows.length) return;
            html.push('<table><thead><tr>');
            tableRows[0].forEach(cell => html.push(`<th>${formatInline(cell)}</th>`));
            html.push('</tr></thead><tbody>');
            for (let i = 1; i < tableRows.length; i++) {
                html.push('<tr>');
                tableRows[i].forEach(cell => html.push(`<td>${formatInline(cell)}</td>`));
                html.push('</tr>');
            }
            html.push('</tbody></table>');
            tableRows = [];
        };

        for (const rawLine of lines) {
            const line = rawLine.trim();

            if (line.startsWith('|') && line.endsWith('|')) {
                closeLists();
                const cells = line.slice(1, -1).split('|').map(c => c.trim());
                if (cells.every(c => /^[-:]+$/.test(c))) continue;
                tableRows.push(cells);
                continue;
            } else {
                flushTable();
            }

            if (!line) {
                closeLists();
                continue;
            }

            if (line.startsWith('### ')) {
                closeLists();
                html.push(`<h4>${formatInline(line.slice(4))}</h4>`);
            } else if (line.startsWith('## ') || line.startsWith('# ')) {
                closeLists();
                html.push(`<h3>${formatInline(line.replace(/^#+\s*/, ''))}</h3>`);
            } else if (/^[-*]\s+/.test(line)) {
                if (inOl) { html.push('</ol>'); inOl = false; }
                if (!inUl) { html.push('<ul>'); inUl = true; }
                html.push(`<li>${formatInline(line.replace(/^[-*]\s+/, ''))}</li>`);
            } else if (/^\d+\.\s+/.test(line)) {
                if (inUl) { html.push('</ul>'); inUl = false; }
                if (!inOl) { html.push('<ol>'); inOl = true; }
                html.push(`<li>${formatInline(line.replace(/^\d+\.\s+/, ''))}</li>`);
            } else {
                closeLists();
                html.push(`<p>${formatInline(line)}</p>`);
            }
        }

        closeLists();
        flushTable();
        return `<div class="ai-rich-content">${html.join('')}</div>`;
    }

    function renderInsights(insights) {
        if (!insights || typeof insights !== 'object') return null;
        const container = document.createElement('div');

        const metrics = [];
        if (insights.income !== undefined) metrics.push({ label: 'Income', value: insights.income, cls: 'positive' });
        if (insights.expenses !== undefined) metrics.push({ label: 'Expenses', value: insights.expenses, cls: 'negative' });
        if (insights.savings !== undefined) metrics.push({ label: 'Savings', value: insights.savings, cls: 'positive' });
        if (insights.healthScore !== undefined) metrics.push({ label: 'Financial Health', value: insights.healthScore, cls: '' });

        if (metrics.length) {
            const grid = document.createElement('div');
            grid.className = 'ai-insights-grid';
            metrics.forEach(m => {
                const card = document.createElement('div');
                card.className = 'ai-metric-card';
                card.innerHTML = `
                    <div class="ai-metric-label">${escapeHtml(m.label)}</div>
                    <div class="ai-metric-value ${m.cls}">${escapeHtml(String(m.value))}</div>
                `;
                grid.appendChild(card);
            });
            container.appendChild(grid);
        }

        if (Array.isArray(insights.categories) && insights.categories.length && typeof Chart !== 'undefined') {
            const chartWrap = document.createElement('div');
            chartWrap.className = 'ai-chart-card';
            const canvas = document.createElement('canvas');
            chartWrap.appendChild(canvas);
            container.appendChild(chartWrap);

            const labels = insights.categories.map(c => c.name || c.category || 'Other');
            const values = insights.categories.map(c => Number(c.amount ?? c.value ?? 0));
            const chart = new Chart(canvas.getContext('2d'), {
                type: 'doughnut',
                data: {
                    labels,
                    datasets: [{
                        data: values,
                        backgroundColor: ['#6366f1', '#ec4899', '#10b981', '#f59e0b', '#3b82f6', '#8b5cf6']
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { position: 'right' } }
                }
            });
            state.charts.push(chart);
        }

        if (insights.recommendation) {
            const reco = document.createElement('div');
            reco.className = 'ai-reco-box';
            reco.innerHTML = `<strong>AI Recommendation:</strong> ${formatInline(insights.recommendation)}`;
            container.appendChild(reco);
        }

        return container.childNodes.length ? container : null;
    }

    function showError(message) {
        el.errorText.textContent = message;
        el.errorBanner.classList.remove('hidden');
    }

    function clearError() {
        el.errorBanner.classList.add('hidden');
        el.errorText.textContent = '';
    }

    function setLoading(loading) {
        state.isLoading = loading;
        el.sendBtn.disabled = loading || !el.messageInput.value.trim();
        el.messageInput.disabled = loading;
        el.statusPill.textContent = loading ? 'Thinking...' : 'Ready';
        el.statusPill.classList.toggle('loading', loading);
    }

    function toggleSidebar(forceOpen) {
        const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : !el.sidebar.classList.contains('open');
        el.sidebar.classList.toggle('open', shouldOpen);
        el.sidebarBackdrop.classList.toggle('active', shouldOpen);
    }

    function destroyCharts() {
        state.charts.forEach(c => c.destroy());
        state.charts = [];
    }

    function scrollToBottom() {
        el.viewport.scrollTop = el.viewport.scrollHeight;
    }

    function renderHistoryList() {
        const query = state.searchQuery.trim().toLowerCase();
        const filtered = state.conversations.filter(c =>
            (c.title || 'New Conversation').toLowerCase().includes(query)
        );

        el.historyList.innerHTML = '';
        if (!filtered.length) {
            el.historyList.innerHTML = '<div class="ai-history-empty">No conversations yet.</div>';
            return;
        }

        filtered.forEach(conv => {
            const item = document.createElement('div');
            item.className = `ai-history-item ${conv.id === state.activeConversationId ? 'active' : ''}`;
            item.innerHTML = `
                <span class="ai-history-title">${escapeHtml(conv.title || 'New Conversation')}</span>
                <button type="button" class="ai-history-del" title="Delete conversation">✕</button>
            `;
            item.addEventListener('click', (e) => {
                if (e.target.closest('.ai-history-del')) {
                    handleDeleteConversation(conv.id);
                    return;
                }
                selectConversation(conv.id);
                toggleSidebar(false);
            });
            el.historyList.appendChild(item);
        });
    }

    function renderMessages() {
        destroyCharts();
        const messages = state.messagesByConv.get(state.activeConversationId) || [];

        if (!messages.length) {
            el.welcomeScreen.classList.remove('hidden');
            el.messagesList.classList.add('hidden');
            el.messagesList.innerHTML = '';
            return;
        }

        el.welcomeScreen.classList.add('hidden');
        el.messagesList.classList.remove('hidden');
        el.messagesList.innerHTML = '';

        messages.forEach(msg => {
            const row = document.createElement('div');
            row.className = `ai-msg-row ${msg.role}`;

            if (msg.role === 'assistant') {
                const avatar = document.createElement('div');
                avatar.className = 'ai-msg-avatar';
                avatar.textContent = '🤖';
                row.appendChild(avatar);
            }

            const bubble = document.createElement('div');
            bubble.className = 'ai-msg-bubble';

            if (msg.role === 'user') {
                bubble.innerHTML = `<div>${escapeHtml(msg.content)}</div>`;
            } else {
                bubble.innerHTML = renderMarkdown(msg.content);
                const insightsNode = renderInsights(msg.insights);
                if (insightsNode) bubble.appendChild(insightsNode);
            }

            const time = document.createElement('div');
            time.className = 'ai-msg-time';
            time.textContent = formatTime(msg.createdAt);
            bubble.appendChild(time);

            row.appendChild(bubble);
            el.messagesList.appendChild(row);
        });

        scrollToBottom();
    }

    function appendTypingIndicator() {
        el.welcomeScreen.classList.add('hidden');
        el.messagesList.classList.remove('hidden');
        const row = document.createElement('div');
        row.className = 'ai-msg-row assistant';
        row.id = 'aiTypingRow';
        row.innerHTML = `
            <div class="ai-msg-avatar">🤖</div>
            <div class="ai-msg-bubble">
                <div class="ai-typing-dots"><span></span><span></span><span></span></div>
            </div>
        `;
        el.messagesList.appendChild(row);
        scrollToBottom();
    }

    function removeTypingIndicator() {
        const row = document.getElementById('aiTypingRow');
        if (row) row.remove();
    }

    function startNewChat() {
        state.activeConversationId = null;
        renderHistoryList();
        renderMessages();
        el.messageInput.focus();
        toggleSidebar(false);
    }

    async function loadHistory() {
        if (!window.moneyManagerAI.isAuthenticated()) return;
        try {
            const data = await window.moneyManagerAI.getConversations();
            const list = Array.isArray(data) ? data : (data && data.conversations) || [];
            state.conversations = list.map(c => ({
                id: c.id || c._id,
                title: c.title || 'Conversation',
                updatedAt: c.updatedAt || c.createdAt
            }));
            renderHistoryList();
        } catch (err) {
            if (err.code !== 'ENDPOINT_UNAVAILABLE') {
                showError(err.message);
            }
        }
    }

    async function selectConversation(conversationId) {
        state.activeConversationId = conversationId;
        renderHistoryList();

        if (!state.messagesByConv.has(conversationId)) {
            try {
                const data = await window.moneyManagerAI.getConversation(conversationId);
                const msgs = Array.isArray(data) ? data : (data && data.messages) || [];
                state.messagesByConv.set(conversationId, msgs);
            } catch (err) {
                showError(err.message);
            }
        }
        renderMessages();
    }

    async function handleDeleteConversation(conversationId) {
        try {
            await window.moneyManagerAI.deleteConversation(conversationId);
            state.conversations = state.conversations.filter(c => c.id !== conversationId);
            state.messagesByConv.delete(conversationId);
            if (state.activeConversationId === conversationId) {
                state.activeConversationId = null;
            }
            renderHistoryList();
            renderMessages();
        } catch (err) {
            showError(err.message);
        }
    }

    async function handleClearHistory() {
        if (!state.conversations.length) return;
        try {
            await window.moneyManagerAI.clearConversations();
            state.conversations = [];
            state.messagesByConv.clear();
            state.activeConversationId = null;
            renderHistoryList();
            renderMessages();
        } catch (err) {
            showError(err.message);
        }
    }

    async function sendPrompt(text, explicitMode = null) {
        clearError();
        let trimmed;
        try {
            trimmed = window.moneyManagerAI.validateMessage(text);
        } catch (err) {
            showError(err.message);
            return;
        }

        if (!state.activeConversationId) {
            const tempId = `conv_${Date.now()}`;
            state.activeConversationId = tempId;
            state.conversations.unshift({
                id: tempId,
                title: trimmed.slice(0, 42) + (trimmed.length > 42 ? '...' : ''),
                updatedAt: new Date().toISOString()
            });
            state.messagesByConv.set(tempId, []);
            renderHistoryList();
        }

        const currentMsgs = state.messagesByConv.get(state.activeConversationId) || [];
        currentMsgs.push({ role: 'user', content: trimmed, createdAt: new Date().toISOString() });
        state.messagesByConv.set(state.activeConversationId, currentMsgs);

        el.messageInput.value = '';
        el.messageInput.style.height = 'auto';
        el.charCount.textContent = '0 / 2000';
        renderMessages();
        setLoading(true);
        appendTypingIndicator();

        try {
            const mode = explicitMode || state.mode;
            const res = mode === 'analyse'
                ? await window.moneyManagerAI.analyseFinances({
                    query: trimmed,
                    conversationId: state.activeConversationId
                })
                : await window.moneyManagerAI.sendMessage({
                    message: trimmed,
                    conversationId: state.activeConversationId,
                    mode
                });

            removeTypingIndicator();

            if (res && res.conversationId && res.conversationId !== state.activeConversationId) {
                const oldId = state.activeConversationId;
                state.activeConversationId = res.conversationId;
                state.messagesByConv.set(res.conversationId, currentMsgs);
                state.messagesByConv.delete(oldId);
                const conv = state.conversations.find(c => c.id === oldId);
                if (conv) conv.id = res.conversationId;
                renderHistoryList();
            }

            currentMsgs.push({
                role: 'assistant',
                content: (res && (res.reply || res.message || res.response)) || 'No response received.',
                insights: res && res.insights ? res.insights : null,
                createdAt: new Date().toISOString()
            });
            renderMessages();
        } catch (err) {
            removeTypingIndicator();
            showError(err.message);
        } finally {
            setLoading(false);
        }
    }

    function bindEvents() {
        if (el.navBtn) {
            el.navBtn.addEventListener('click', () => {
                const titleEl = document.getElementById('pageTitle');
                if (titleEl) titleEl.textContent = 'Money Manager AI';
                loadHistory();
            });
        }

        el.sidebarToggle.addEventListener('click', () => toggleSidebar(true));
        el.sidebarClose.addEventListener('click', () => toggleSidebar(false));
        el.sidebarBackdrop.addEventListener('click', () => toggleSidebar(false));
        el.newChatBtn.addEventListener('click', startNewChat);
        el.clearHistoryBtn.addEventListener('click', handleClearHistory);
        el.errorDismiss.addEventListener('click', clearError);

        el.searchInput.addEventListener('input', (e) => {
            state.searchQuery = e.target.value;
            renderHistoryList();
        });

        el.settingsBtn.addEventListener('click', () => {
            el.modeSelect.value = state.mode;
            el.endpointDisplay.value = window.moneyManagerAI.getBaseUrl();
            el.settingsModal.classList.add('active');
        });

        el.closeSettingsBtn.addEventListener('click', () => el.settingsModal.classList.remove('active'));
        el.saveSettingsBtn.addEventListener('click', () => {
            state.mode = el.modeSelect.value;
            el.settingsModal.classList.remove('active');
        });

        document.querySelectorAll('.ai-suggestion-card').forEach(card => {
            card.addEventListener('click', () => {
                sendPrompt(card.dataset.prompt, card.dataset.mode || 'analyse');
            });
        });

        el.messageInput.addEventListener('input', () => {
            const len = el.messageInput.value.length;
            el.charCount.textContent = `${len} / 2000`;
            el.sendBtn.disabled = state.isLoading || !el.messageInput.value.trim();
            el.messageInput.style.height = 'auto';
            el.messageInput.style.height = `${Math.min(el.messageInput.scrollHeight, 140)}px`;
        });

        el.messageInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (!state.isLoading && el.messageInput.value.trim()) {
                    sendPrompt(el.messageInput.value);
                }
            }
        });

        el.chatForm.addEventListener('submit', (e) => {
            e.preventDefault();
            if (!state.isLoading) {
                sendPrompt(el.messageInput.value);
            }
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
        cacheElements();
        if (!el.chatForm) return;
        bindEvents();
        renderHistoryList();
        renderMessages();
    });
})();
