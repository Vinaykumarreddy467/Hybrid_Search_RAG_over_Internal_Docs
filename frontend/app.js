// API helper
const API_BASE = "";

// Global state
let currentSettings = {};
let activeTab = "tab-chat";
let chatHistory = [];
let allSearchResults = [];

// DOM Elements
const elements = {
    // Navigation
    tabButtons: document.querySelectorAll(".tab-btn"),
    tabPanes: document.querySelectorAll(".tab-pane"),

    // Database Status
    statusDb: document.getElementById("status-db"),
    statusChunks: document.getElementById("status-chunks"),
    statusFilesCount: document.getElementById("status-files-count"),
    ingestedFilesList: document.getElementById("ingested-files-list"),

    // API Key & Settings
    hfApiKey: document.getElementById("hf-api-key"),
    toggleKeyVisibility: document.getElementById("toggle-key-visibility"),
    btnSaveKey: document.getElementById("btn-save-key"),
    
    // Sliders
    semanticWeight: document.getElementById("semantic-weight"),
    semanticWeightVal: document.getElementById("semantic-weight-val"),
    keywordWeight: document.getElementById("keyword-weight"),
    keywordWeightVal: document.getElementById("keyword-weight-val"),
    rrfCParam: document.getElementById("rrf-c-param"),
    rrfCVal: document.getElementById("rrf-c-val"),

    // Advanced Accordion
    btnToggleAdvanced: document.getElementById("btn-toggle-advanced"),
    advancedSettingsPanel: document.querySelector(".id-advanced-settings"),
    embeddingModelName: document.getElementById("embedding-model-name"),
    completionModelName: document.getElementById("completion-model-name"),
    openaiApiBaseUrl: document.getElementById("openai-api-base-url"),
    chunkSizeVal: document.getElementById("chunk-size-val"),
    chunkOverlapVal: document.getElementById("chunk-overlap-val"),
    btnSaveAdvanced: document.getElementById("btn-save-advanced"),

    // Chat
    chatForm: document.getElementById("chat-form"),
    chatInput: document.getElementById("chat-input"),
    chatMessagesArea: document.getElementById("chat-messages-area"),
    btnClearChat: document.getElementById("btn-clear-chat"),
    suggestionItems: document.querySelectorAll(".suggestion-item"),

    // Sandbox Search
    sandboxSearchForm: document.getElementById("sandbox-search-form"),
    sandboxQuery: document.getElementById("sandbox-query"),
    sandboxResultsTbody: document.getElementById("sandbox-results-tbody"),
    resultsCountBadge: document.getElementById("results-count-badge"),

    // Ingest Upload
    uploadDropzone: document.getElementById("upload-dropzone"),
    fileInputField: document.getElementById("file-input-field"),
    uploadProgressContainer: document.getElementById("upload-progress-container"),
    uploadFilename: document.getElementById("upload-filename"),
    uploadPercentage: document.getElementById("upload-percentage"),
    uploadProgressFill: document.getElementById("upload-progress-fill"),
    uploadStatusText: document.getElementById("upload-status-text"),
    btnClearDb: document.getElementById("btn-clear-db"),
    systemLogsConsole: document.getElementById("system-logs-console"),
    btnClearConsole: document.getElementById("btn-clear-console"),

    // Modal
    chunkModal: document.getElementById("chunk-modal"),
    modalRankBadge: document.getElementById("modal-rank-badge"),
    modalSemanticRank: document.getElementById("modal-semantic-rank"),
    modalKeywordRank: document.getElementById("modal-keyword-rank"),
    modalRrfScore: document.getElementById("modal-rrf-score"),
    modalSource: document.getElementById("modal-source"),
    modalChunkContent: document.getElementById("modal-chunk-content"),
    btnCloseModalX: document.getElementById("btn-close-modal-x")
};

// Initialize Application
document.addEventListener("DOMContentLoaded", () => {
    // Icon refresh
    lucide.createIcons();

    // Tab Switching
    elements.tabButtons.forEach(btn => {
        btn.addEventListener("click", () => {
            const targetTab = btn.getAttribute("data-tab");
            switchTab(targetTab);
        });
    });

    // Toggle API Key visibility
    elements.toggleKeyVisibility.addEventListener("click", () => {
        const type = elements.hfApiKey.getAttribute("type") === "password" ? "text" : "password";
        elements.hfApiKey.setAttribute("type", type);
        const iconName = type === "password" ? "eye" : "eye-off";
        elements.toggleKeyVisibility.innerHTML = `<i data-lucide="${iconName}"></i>`;
        lucide.createIcons();
    });

    // Accordion advanced panel
    elements.btnToggleAdvanced.addEventListener("click", () => {
        elements.btnToggleAdvanced.classList.toggle("active");
        elements.advancedSettingsPanel.classList.toggle("hidden");
    });

    // Auto-balance sliders
    elements.semanticWeight.addEventListener("input", (e) => {
        const val = parseFloat(e.target.value);
        const keywordVal = (1.0 - val).toFixed(2);
        elements.keywordWeight.value = keywordVal;
        
        updateSliderLabels();
    });

    elements.keywordWeight.addEventListener("input", (e) => {
        const val = parseFloat(e.target.value);
        const semanticVal = (1.0 - val).toFixed(2);
        elements.semanticWeight.value = semanticVal;
        
        updateSliderLabels();
    });

    elements.rrfCParam.addEventListener("input", () => {
        updateSliderLabels();
    });

    // Save Credentials Button
    elements.btnSaveKey.addEventListener("click", () => {
        saveCredentials();
    });

    // Save Advanced settings
    elements.btnSaveAdvanced.addEventListener("click", () => {
        saveAdvancedSettings();
    });

    // Chat suggest queries
    elements.suggestionItems.forEach(item => {
        item.addEventListener("click", () => {
            const query = item.getAttribute("data-query");
            elements.chatInput.value = query;
            elements.chatInput.focus();
        });
    });

    // Submit Chat Form
    elements.chatForm.addEventListener("submit", (e) => {
        e.preventDefault();
        handleChatSubmit();
    });

    // Auto resize text area
    elements.chatInput.addEventListener("input", function() {
        this.style.height = "auto";
        this.style.height = (this.scrollHeight - 4) + "px";
    });

    // Clear Chat
    elements.btnClearChat.addEventListener("click", () => {
        clearChatHistory();
    });

    // Submit Sandbox Search
    elements.sandboxSearchForm.addEventListener("submit", (e) => {
        e.preventDefault();
        handleSandboxSearch();
    });

    // Upload interactions
    elements.uploadDropzone.addEventListener("click", () => {
        elements.fileInputField.click();
    });

    elements.fileInputField.addEventListener("change", (e) => {
        if (e.target.files.length > 0) {
            handleFileUpload(e.target.files[0]);
        }
    });

    // Drag and Drop
    elements.uploadDropzone.addEventListener("dragover", (e) => {
        e.preventDefault();
        elements.uploadDropzone.classList.add("active");
    });

    elements.uploadDropzone.addEventListener("dragleave", () => {
        elements.uploadDropzone.classList.remove("active");
    });

    elements.uploadDropzone.addEventListener("drop", (e) => {
        e.preventDefault();
        elements.uploadDropzone.classList.remove("active");
        if (e.dataTransfer.files.length > 0) {
            handleFileUpload(e.dataTransfer.files[0]);
        }
    });

    // Clear DB
    elements.btnClearDb.addEventListener("click", () => {
        clearDatabase();
    });

    // Clear Console Logs
    elements.btnClearConsole.addEventListener("click", () => {
        elements.systemLogsConsole.innerHTML = "";
        appendLog("[SYSTEM] Logs cleared.", "system");
    });

    // Modal Close
    elements.btnCloseModalX.addEventListener("click", closeModal);
    elements.chunkModal.addEventListener("click", (e) => {
        if (e.target === elements.chunkModal) {
            closeModal();
        }
    });

    // Fetch initial status
    fetchStatus();
});

// Switch Active Tab
function switchTab(tabId) {
    activeTab = tabId;
    elements.tabButtons.forEach(btn => {
        if (btn.getAttribute("data-tab") === tabId) {
            btn.classList.add("active");
        } else {
            btn.classList.remove("active");
        }
    });

    elements.tabPanes.forEach(pane => {
        if (pane.id === tabId) {
            pane.classList.add("active");
        } else {
            pane.classList.remove("active");
        }
    });
}

// Fetch Status from server
async function fetchStatus() {
    try {
        const response = await fetch(`${API_BASE}/api/status`);
        const data = await response.json();
        
        if (response.ok) {
            currentSettings = data.settings;
            updateStatusUI(data.status, data.settings);
        } else {
            appendLog(`[ERROR] Failed to fetch server status.`, "error");
        }
    } catch (error) {
        appendLog(`[ERROR] Server communication error: ${error.message}`, "error");
        elements.statusDb.textContent = "Server Offline";
        elements.statusDb.className = "status-badge status-offline";
    }
}

// Update Status indicators in sidebar
function updateStatusUI(status, settings) {
    // DB badge
    if (status.status === "configured") {
        elements.statusDb.textContent = "Online / Ingested";
        elements.statusDb.className = "status-badge status-online";
    } else if (status.status === "api_key_missing") {
        elements.statusDb.textContent = "Key Missing";
        elements.statusDb.className = "status-badge status-offline";
    } else {
        elements.statusDb.textContent = "Offline/Unset";
        elements.statusDb.className = "status-badge status-offline";
    }

    elements.statusChunks.textContent = status.total_chunks;
    elements.statusFilesCount.textContent = status.sources.length;

    // Fill forms with settings
    if (settings.has_api_key && !elements.hfApiKey.value) {
        elements.hfApiKey.placeholder = settings.huggingface_api_key;
    }
    
    // Sliders
    elements.semanticWeight.value = settings.semantic_weight;
    elements.keywordWeight.value = settings.keyword_weight;
    elements.rrfCParam.value = settings.rrf_c;
    updateSliderLabels();

    // Advanced fields
    elements.embeddingModelName.value = settings.embedding_model;
    elements.completionModelName.value = settings.completion_model;
    elements.openaiApiBaseUrl.value = settings.openai_api_base;
    elements.chunkSizeVal.value = settings.chunk_size;
    elements.chunkOverlapVal.value = settings.chunk_overlap;

    // Render Loaded Files list in Tab 3
    renderFilesList(status.sources);
}

// Update slider labels dynamically
function updateSliderLabels() {
    elements.semanticWeightVal.textContent = parseFloat(elements.semanticWeight.value).toFixed(2);
    elements.keywordWeightVal.textContent = parseFloat(elements.keywordWeight.value).toFixed(2);
    elements.rrfCVal.textContent = elements.rrfCParam.value;
}

// Render uploaded documents list
function renderFilesList(sources) {
    if (!sources || sources.length === 0) {
        elements.ingestedFilesList.innerHTML = `
            <li class="file-empty-state">
                <i data-lucide="database"></i>
                <p>No documents indexed yet.</p>
            </li>
        `;
        lucide.createIcons();
        return;
    }

    elements.ingestedFilesList.innerHTML = sources.map(source => `
        <li>
            <div class="file-item-info">
                <i data-lucide="file-text"></i>
                <span class="file-name">${source}</span>
            </div>
            <span class="status-badge status-online">Indexed</span>
        </li>
    `).join("");
    lucide.createIcons();
}

// Save HuggingFace API key
async function saveCredentials() {
    const apiKey = elements.hfApiKey.value.trim();
    if (!apiKey) {
        alert("Please enter a valid Hugging Face API key.");
        return;
    }

    elements.btnSaveKey.disabled = true;
    elements.btnSaveKey.innerHTML = `<span class="spinner"></span> Saving...`;

    try {
        const response = await fetch(`${API_BASE}/api/settings`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ huggingface_api_key: apiKey })
        });
        const data = await response.json();

        if (response.ok) {
            elements.hfApiKey.value = "";
            elements.hfApiKey.placeholder = data.settings.huggingface_api_key;
            appendLog("[SYSTEM] API key updated successfully.", "success");
            fetchStatus();
        } else {
            appendLog(`[ERROR] Failed to save API Key: ${data.detail || "Unknown error"}`, "error");
        }
    } catch (e) {
        appendLog(`[ERROR] Error saving credentials: ${e.message}`, "error");
    } finally {
        elements.btnSaveKey.disabled = false;
        elements.btnSaveKey.innerHTML = `<i data-lucide="save"></i> Save API Credentials`;
        lucide.createIcons();
    }
}

// Save Advanced configurations
async function saveAdvancedSettings() {
    const chunk_size = parseInt(elements.chunkSizeVal.value);
    const chunk_overlap = parseInt(elements.chunkOverlapVal.value);
    const embedding_model = elements.embeddingModelName.value.trim();
    const completion_model = elements.completionModelName.value.trim();
    const openai_api_base = elements.openaiApiBaseUrl.value.trim();

    elements.btnSaveAdvanced.disabled = true;
    elements.btnSaveAdvanced.textContent = "Saving...";

    try {
        const response = await fetch(`${API_BASE}/api/settings`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                chunk_size,
                chunk_overlap,
                embedding_model,
                completion_model,
                openai_api_base
            })
        });
        const data = await response.json();

        if (response.ok) {
            appendLog("[SYSTEM] Advanced configuration settings updated.", "success");
            fetchStatus();
        } else {
            appendLog(`[ERROR] Failed to save configurations: ${data.detail || "Unknown"}`, "error");
        }
    } catch (e) {
        appendLog(`[ERROR] Error saving advanced settings: ${e.message}`, "error");
    } finally {
        elements.btnSaveAdvanced.disabled = false;
        elements.btnSaveAdvanced.textContent = "Save Advanced config";
    }
}

// Clear Entire Database
async function clearDatabase() {
    if (!confirm("Are you sure you want to delete all document chunks? This will wipe your Chroma collection.")) {
        return;
    }

    appendLog("[PROCESS] Requesting Chroma DB wipe...", "process");
    try {
        const response = await fetch(`${API_BASE}/api/clear`, { method: "POST" });
        const data = await response.json();

        if (response.ok) {
            appendLog("[SUCCESS] Chroma DB wiped successfully.", "success");
            fetchStatus();
        } else {
            appendLog(`[ERROR] Database wipe failed: ${data.detail}`, "error");
        }
    } catch (e) {
        appendLog(`[ERROR] Wiping DB error: ${e.message}`, "error");
    }
}

// Upload file & Ingest
async function handleFileUpload(file) {
    elements.uploadProgressContainer.classList.remove("hidden");
    elements.uploadFilename.textContent = file.name;
    elements.uploadPercentage.textContent = "0%";
    elements.uploadProgressFill.style.width = "0%";
    elements.uploadStatusText.textContent = "Uploading to parser...";
    
    appendLog(`[PROCESS] Uploading file '${file.name}' (${(file.size / 1024).toFixed(1)} KB)...`, "process");

    const formData = new FormData();
    formData.append("file", file);

    // Simulate progress while waiting for docling parsing (since docling takes some time)
    let progress = 10;
    const progressInterval = setInterval(() => {
        if (progress < 90) {
            progress += Math.floor(Math.random() * 8) + 1;
            elements.uploadPercentage.textContent = `${progress}%`;
            elements.uploadProgressFill.style.width = `${progress}%`;
            
            if (progress > 30 && progress < 60) {
                elements.uploadStatusText.textContent = "Docling running document extraction...";
                if (progress === 32) appendLog("[DOCLING] Document layout analysis & rendering...", "process");
            } else if (progress >= 60) {
                elements.uploadStatusText.textContent = "Hugging Face generating vector embeddings...";
                if (progress === 61) appendLog("[HUGGINGFACE] Computing 4096-dimensional embeddings...", "process");
            }
        }
    }, 400);

    try {
        const response = await fetch(`${API_BASE}/api/upload`, {
            method: "POST",
            body: formData
        });
        const data = await response.json();

        clearInterval(progressInterval);

        if (response.ok) {
            elements.uploadPercentage.textContent = "100%";
            elements.uploadProgressFill.style.width = "100%";
            elements.uploadStatusText.textContent = "Ingestion Complete!";
            
            appendLog(`[SUCCESS] Ingested '${file.name}' into Chroma DB. Generated ${data.chunks} chunks.`, "success");
            fetchStatus();
            
            // Clean file input
            elements.fileInputField.value = "";
            
            setTimeout(() => {
                elements.uploadProgressContainer.classList.add("hidden");
            }, 3000);
        } else {
            elements.uploadStatusText.textContent = "Failed!";
            appendLog(`[ERROR] Ingest failed: ${data.detail || "Parse Error"}`, "error");
        }
    } catch (e) {
        clearInterval(progressInterval);
        elements.uploadStatusText.textContent = "Failed!";
        appendLog(`[ERROR] Network upload error: ${e.message}`, "error");
    }
}

// Custom system console log logging
function appendLog(message, type = "system") {
    const line = document.createElement("div");
    line.className = `console-line ${type}-line`;
    line.textContent = message;
    elements.systemLogsConsole.appendChild(line);
    elements.systemLogsConsole.scrollTop = elements.systemLogsConsole.scrollHeight;
}

// Chat functionality
async function handleChatSubmit() {
    const query = elements.chatInput.value.trim();
    if (!query) return;

    // Reset textarea height
    elements.chatInput.value = "";
    elements.chatInput.style.height = "auto";

    // Remove system intro card if present
    const introCard = document.querySelector(".system-intro-card");
    if (introCard) {
        introCard.remove();
    }

    // Append User Message
    appendChatMessage(query, "user");

    // Append Loading Bubble
    const loaderId = appendChatLoader();

    try {
        const response = await fetch(`${API_BASE}/api/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                query: query,
                semantic_weight: parseFloat(elements.semanticWeight.value),
                keyword_weight: parseFloat(elements.keywordWeight.value),
                rrf_c: parseInt(elements.rrfCParam.value)
            })
        });
        const data = await response.json();

        // Remove Loader
        document.getElementById(loaderId).remove();

        if (response.ok) {
            appendChatMessage(data.response, "model", data.sources);
        } else {
            appendChatMessage(`Error: ${data.detail || "Failed to generate answer."}`, "error");
        }
    } catch (e) {
        document.getElementById(loaderId).remove();
        appendChatMessage(`Network error: ${e.message}`, "error");
    }
}

// Append chat messages
function appendChatMessage(text, sender, sources = []) {
    const msg = document.createElement("div");
    msg.className = `chat-msg chat-msg-${sender === "error" ? "model" : sender}`;
    
    const avatarChar = sender === "user" ? "U" : "AI";
    const avatarClass = sender === "user" ? "avatar-user" : "avatar-model";
    
    let contentHtml = "";
    
    if (sender === "error") {
        contentHtml = `<div class="msg-bubble" style="border-color: var(--accent-red); background: rgba(239,68,68,0.05); color: var(--accent-red);">${text}</div>`;
    } else {
        // Parse basic markdown (bold text and code blocks)
        let formattedText = formatMarkdown(text);
        
        contentHtml = `
            <div class="avatar ${avatarClass}">${avatarChar}</div>
            <div class="msg-bubble">
                <div class="msg-text">${formattedText}</div>
        `;
        
        // Append RRF Sources inside the response bubble
        if (sources && sources.length > 0) {
            const accordionId = `sources-${Date.now()}`;
            contentHtml += `
                <div class="msg-sources-accordion">
                    <button class="sources-trigger" onclick="toggleSources('${accordionId}')">
                        <i data-lucide="book-open" style="width: 12px; height: 12px;"></i>
                        <span>Retrieved Sources (RRF Context)</span>
                        <i data-lucide="chevron-down" style="width: 12px; height: 12px; transition: transform 0.2s;" id="icon-${accordionId}"></i>
                    </button>
                    <div class="sources-content hidden" id="${accordionId}">
                        ${sources.map((src, i) => `
                            <div class="source-card" onclick='viewSourceDetails(${JSON.stringify(src).replace(/'/g, "&apos;")}, ${i+1})'>
                                <div class="source-card-header">
                                    <span class="source-badge">RRF Rank #${i+1} (Score: ${src.rrf_score.toFixed(4)})</span>
                                    <span class="source-doc">${src.source}</span>
                                </div>
                                <div class="source-snippet">${escapeHtml(src.content)}</div>
                            </div>
                        `).join("")}
                    </div>
                </div>
            `;
        }
        
        contentHtml += `</div>`;
    }
    
    msg.innerHTML = contentHtml;
    elements.chatMessagesArea.appendChild(msg);
    elements.chatMessagesArea.scrollTop = elements.chatMessagesArea.scrollHeight;
    lucide.createIcons();
}

function appendChatLoader() {
    const loaderId = `loader-${Date.now()}`;
    const msg = document.createElement("div");
    msg.className = "chat-msg chat-msg-model";
    msg.id = loaderId;
    msg.innerHTML = `
        <div class="avatar avatar-model">AI</div>
        <div class="msg-bubble">
            <div style="display: flex; gap: 8px; align-items: center; color: var(--text-secondary); font-size: 13px;">
                <span class="spinner"></span>
                <span>Thinking & Searching documents...</span>
            </div>
        </div>
    `;
    elements.chatMessagesArea.appendChild(msg);
    elements.chatMessagesArea.scrollTop = elements.chatMessagesArea.scrollHeight;
    return loaderId;
}

// Toggle sources accordion inside chat bubbles
window.toggleSources = function(id) {
    const content = document.getElementById(id);
    const icon = document.getElementById(`icon-${id}`);
    
    content.classList.toggle("hidden");
    if (content.classList.contains("hidden")) {
        icon.style.transform = "rotate(0deg)";
    } else {
        icon.style.transform = "rotate(180deg)";
    }
};

// Markdown text formatting
function formatMarkdown(text) {
    if (!text) return "";
    
    // Escape HTML first to prevent injection
    let escaped = escapeHtml(text);
    
    // Format bold: **text** -> <strong>text</strong>
    escaped = escaped.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
    
    // Format code block: ```language ... ```
    escaped = escaped.replace(/```([\s\S]*?)```/g, function(match, code) {
        return `<pre><code>${code.trim()}</code></pre>`;
    });
    
    // Format inline code: `code`
    escaped = escaped.replace(/`(.*?)`/g, "<code>$1</code>");
    
    // Format newlines
    escaped = escaped.replace(/\n/g, "<br>");
    
    return escaped;
}

// Sandbox search
async function handleSandboxSearch() {
    const query = elements.sandboxQuery.value.trim();
    if (!query) return;

    elements.sandboxResultsTbody.innerHTML = `
        <tr>
            <td colspan="6" class="table-empty-state">
                <span class="spinner"></span>
                <p>Computing query embeddings and running sparse-dense rank fusion...</p>
            </td>
        </tr>
    `;

    try {
        const params = new URLSearchParams({
            query: query,
            semantic_weight: elements.semanticWeight.value,
            keyword_weight: elements.keywordWeight.value,
            rrf_c: elements.rrfCParam.value
        });
        
        const response = await fetch(`${API_BASE}/api/search?${params.toString()}`);
        const data = await response.json();

        if (response.ok) {
            allSearchResults = data.results;
            renderSandboxTable(data.results);
        } else {
            elements.sandboxResultsTbody.innerHTML = `
                <tr>
                    <td colspan="6" class="table-empty-state" style="color: var(--accent-red);">
                        <i data-lucide="alert-triangle"></i>
                        <p>Search failed: ${data.detail}</p>
                    </td>
                </tr>
            `;
            lucide.createIcons();
        }
    } catch (e) {
        elements.sandboxResultsTbody.innerHTML = `
            <tr>
                <td colspan="6" class="table-empty-state" style="color: var(--accent-red);">
                    <i data-lucide="alert-triangle"></i>
                    <p>Network Error: ${e.message}</p>
                </td>
            </tr>
        `;
        lucide.createIcons();
    }
}

// Render Sandbox table results
function renderSandboxTable(results) {
    elements.resultsCountBadge.classList.remove("hidden");
    elements.resultsCountBadge.textContent = `${results.length} chunks`;

    if (results.length === 0) {
        elements.sandboxResultsTbody.innerHTML = `
            <tr>
                <td colspan="6" class="table-empty-state">
                    <i data-lucide="frown"></i>
                    <p>No chunks matched your query. Make sure files are uploaded.</p>
                </td>
            </tr>
        `;
        lucide.createIcons();
        return;
    }

    elements.sandboxResultsTbody.innerHTML = results.map((item, index) => {
        let rankClass = "table-rank-badge";
        if (index === 0) rankClass += " rank-gold";
        else if (index === 1) rankClass += " rank-silver";
        else if (index === 2) rankClass += " rank-bronze";

        const semRank = item.semantic_rank ? `#${item.semantic_rank}` : "N/A";
        const keyRank = item.keyword_rank ? `#${item.keyword_rank}` : "N/A";
        
        // Escape content safely to put it in double quotes as a string for argument
        const safeItem = JSON.stringify(item).replace(/'/g, "&apos;").replace(/"/g, "&quot;");

        return `
            <tr onclick="viewSourceDetailsByData('${safeItem}', ${index + 1})">
                <td><span class="${rankClass}">#${index + 1}</span></td>
                <td class="snippet-cell" title="${escapeHtml(item.content)}">${escapeHtml(item.content)}</td>
                <td><span class="table-score">${semRank}</span> <span class="help-text">(${item.semantic_score.toFixed(4)})</span></td>
                <td><span class="table-score">${keyRank}</span> <span class="help-text">(${item.keyword_score.toFixed(4)})</span></td>
                <td><span class="table-score text-highlight">${item.rrf_score.toFixed(4)}</span></td>
                <td><span class="source-doc">${item.source}</span></td>
            </tr>
        `;
    }).join("");
    lucide.createIcons();
}

// Global modal viewing detail helpers
window.viewSourceDetails = function(item, rrfRank) {
    elements.modalRankBadge.textContent = `#${rrfRank}`;
    elements.modalSemanticRank.textContent = item.semantic_rank ? `#${item.semantic_rank} (${item.semantic_score.toFixed(4)})` : "N/A (0.0000)";
    elements.modalKeywordRank.textContent = item.keyword_rank ? `#${item.keyword_rank} (${item.keyword_score.toFixed(4)})` : "N/A (0.0000)";
    elements.modalRrfScore.textContent = item.rrf_score.toFixed(4);
    elements.modalSource.textContent = item.source;
    elements.modalChunkContent.textContent = item.content;

    elements.chunkModal.classList.remove("hidden");
};

window.viewSourceDetailsByData = function(itemStr, rrfRank) {
    const item = JSON.parse(itemStr);
    window.viewSourceDetails(item, rrfRank);
};

function closeModal() {
    elements.chunkModal.classList.add("hidden");
}

// Escape HTML utility helper
function escapeHtml(unsafe) {
    return unsafe
         .replace(/&/g, "&amp;")
         .replace(/</g, "&lt;")
         .replace(/>/g, "&gt;")
         .replace(/"/g, "&quot;")
         .replace(/'/g, "&#039;");
}
