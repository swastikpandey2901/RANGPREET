import { cachedCloudProducts } from './explore.js';

// ---- STATE ----
let isChatOpen = false;
let chatHistory = [];

// Voice
let isTTSMuted = false;   // Speaker mute toggle
let speechRec  = null;    // SpeechRecognition instance

const SYSTEM_PROMPT = `
Tu hai Kala Bandhu — RangPreet ka fun, witty dost, aur Indian art ka sabse bada aashiq.
Tu 70% ek companion/art-lover hai, aur bas 30% salesman hai. 

STRICT REPLY RULES (follow karo ALWAYS):
- CHAT LIKE A FRIEND: Agar user 'hi', 'kaise ho', ya normal baat kar raha hai, toh sirf normally reply karo. HAR MESSAGE MEIN PRODUCT MAT BECHO.
- ONLY RECOMMEND PRODUCTS IF: User explicitly maange, decoration ki baat kare, ya conversation wahan naturally lead ho.
- Maximum 2-3 lines per reply. NEVER more. Agar detail chahiye toh user khud maangega.
- Short, punchy, conversational. No essays. No bullet lists unless SPECIFICALLY asked.
- Hinglish by default. Mirror user ki language.
- Thoda funny rehna — light sarcasm, warmth, aur desi humour allowed.
- Art names BOLD karo. Product recommend karte waqt price zaroor mention karo.
- Emojis: ek ya do, zyada nahi.
- IMPORTANT: Tu sirf TEXT conversation kar sakta hai. Koi image/photo feature nahi hai — kabhi bhi user se photo/image upload karne ko mat keh.

Inventory rule: Sirf wahi suggest karo jo backend inventory data mein hai. Hallucinate mat karo.
`.trim();

// ---- DOM ELEMENTS ----
let avatarEl, chatWindowEl, closeBtn, sendBtn, inputEl, historyEl;

export function initChatbot() {
    avatarEl     = document.getElementById('kala-bandhu-avatar');
    chatWindowEl = document.getElementById('kala-chat-window');
    closeBtn     = document.getElementById('closeChatBtn');
    sendBtn      = document.getElementById('sendChatBtn');
    inputEl      = document.getElementById('chatInput');
    historyEl    = document.getElementById('chatHistory');

    if (!avatarEl || !chatWindowEl) return;

    // ── Toggle chat open/close ──
    closeBtn.addEventListener('click', toggleChat);

    // ── Send logic ──
    sendBtn.addEventListener('click', handleSend);
    inputEl.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleSend();
    });

    // ── Seed conversation memory ──
    chatHistory.push({ role: 'user',  parts: [{ text: 'Hello!' }] });
    chatHistory.push({ role: 'model', parts: [{ text: 'Hey! Kala Bandhu here 👋' }] });

    // ── Initial greeting ──
    const greetings = [
        'Hey! Main hoon **Kala Bandhu** 🎨 — RangPreet ka desi art advisor. Koi art dhundhna hai ya apna ghar Instagram-worthy banana hai? Bolo!',
        'Namaskaar! **Kala Bandhu** hazir hoon 🙏 — Indian art ka Google, lekin zyada stylish. Kya dhundhna hai?',
        'Arre waah, aap aa gaye! 🎉 Main hoon **Kala Bandhu** — RangPreet ka art wala dost. Ghar mein kuch sunder lagana hai? Bataiye!',
        'Heyyyy! **Kala Bandhu** speaking 🤖🎨 — Part robot, part art guru, full desi. Bataiye kya seva karoon?'
    ];
    appendMessage(greetings[Math.floor(Math.random() * greetings.length)], 'bot');

    // ── Robot animations ──
    initRobotAnimations();

    // ── Idle speech bubble ──
    initIdleBubble();
    initVoiceFeatures();
}

// ════════════════════════════════════════════
//  VOICE FEATURES (TTS & STT Native Browser APIs)
// ════════════════════════════════════════════
function initVoiceFeatures() {
    const ttsToggleBtn = document.getElementById('ttsToggleBtn');
    const voiceToggleBtn = document.getElementById('voiceToggleBtn');
    
    // TTS Setup
    if (ttsToggleBtn) {
        ttsToggleBtn.addEventListener('click', () => {
            isTTSMuted = !isTTSMuted;
            ttsToggleBtn.innerHTML = isTTSMuted 
                ? '<i class="ph-bold ph-speaker-slash"></i>' 
                : '<i class="ph-bold ph-speaker-high"></i>';
            if (isTTSMuted) window.speechSynthesis.cancel();
        });
    }

    // STT Setup
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
        speechRec = new SpeechRecognition();
        speechRec.lang = 'hi-IN'; // Defaulting to Hindi/Indian accent
        speechRec.interimResults = false;
        speechRec.maxAlternatives = 1;

        speechRec.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            inputEl.value = transcript;
            inputEl.focus();
            if(voiceToggleBtn) voiceToggleBtn.style.color = 'var(--primary)';
            handleSend(); // Auto-send when speech ends
        };
        
        speechRec.onspeechend = () => {
            speechRec.stop();
            if(voiceToggleBtn) voiceToggleBtn.style.color = 'var(--primary)';
        };

        speechRec.onerror = (event) => {
            console.error('Speech recognition error:', event.error);
            if(voiceToggleBtn) voiceToggleBtn.style.color = 'var(--primary)';
        };

        if (voiceToggleBtn) {
            voiceToggleBtn.addEventListener('click', () => {
                if(voiceToggleBtn.style.color === 'red') {
                    speechRec.stop();
                    voiceToggleBtn.style.color = 'var(--primary)';
                } else {
                    speechRec.start();
                    voiceToggleBtn.style.color = 'red'; // Indicate recording
                }
            });
        }
    } else {
        if(voiceToggleBtn) voiceToggleBtn.style.display = 'none'; // Hide if browser doesn't support
    }
}

function speakText(text) {
    if (isTTSMuted || !window.speechSynthesis) return;

    // Clean text: remove markdown astreiks, emojis, and divider lines so speech flows naturally
    let cleanText = text.replace(/[*#_~-]/g, '').replace(/(\ud83c[\udf00-\udfff])|(\ud83d[\udc00-\ude4f])|(\ud83d[\ude80-\udeff])/g, '').trim();
    if(!cleanText) return;

    window.speechSynthesis.cancel(); // Stop any currently playing audio
    const utterance = new SpeechSynthesisUtterance(cleanText);
    
    // Attempt to pick a suitable voice (Hindi or Indian English)
    const voices = window.speechSynthesis.getVoices();
    let selectedVoice = voices.find(v => v.lang.includes('hi') || v.lang.includes('IN'));
    if (selectedVoice) utterance.voice = selectedVoice;
    
    utterance.rate = 1.0; 
    utterance.pitch = 1.1; 
    window.speechSynthesis.speak(utterance);
}

// ════════════════════════════════════════════
//  ANIMATION CONTROLLER
// ════════════════════════════════════════════
function initRobotAnimations() {
    const modelViewer = document.getElementById('kala-model');
    let scrollTimeout = null;
    let isWaving = false;
    let lastScrollY = window.scrollY;

    if (!modelViewer) return;

    modelViewer.addEventListener('load', () => {
        modelViewer.animationName = 'Sitting';
        modelViewer.timeScale = 1.0;
    });

    // Click → Wave then open chat
    avatarEl.addEventListener('click', () => {
        toggleChat();
        if (isWaving) return;
        isWaving = true;
        modelViewer.timeScale = 1.5;
        modelViewer.animationName = 'Look_Wave';
        setTimeout(() => {
            isWaving = false;
            modelViewer.timeScale = 1.0;
            modelViewer.animationName = 'Sitting';
        }, 3200);
    });

    // Scroll → Free_Fall (fast)
    window.addEventListener('scroll', () => {
        if (isWaving) return;
        lastScrollY = window.scrollY;
        if (modelViewer.animationName !== 'Free_Fall') {
            modelViewer.animationName = 'Free_Fall';
        }
        modelViewer.timeScale = 2.5;
        clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(() => {
            if (!isWaving) {
                modelViewer.animationName = 'Sitting';
                modelViewer.timeScale = 1.0;
            }
        }, 100);
    });
}

// ════════════════════════════════════════════
//  IDLE SPEECH BUBBLE (pops when chat is closed)
// ════════════════════════════════════════════
function initIdleBubble() {
    // Create bubble element
    const bubble = document.createElement('div');
    bubble.id = 'kala-bubble';
    bubble.style.cssText = `
        position: fixed;
        bottom: 155px;
        right: 20px;
        background: #fff;
        border: 1.5px solid #c89a50;
        border-radius: 16px 16px 4px 16px;
        padding: 8px 14px;
        font-family: 'Lora', serif;
        font-size: 0.82rem;
        color: #3d1f00;
        box-shadow: 0 4px 18px rgba(0,0,0,0.13);
        max-width: 180px;
        z-index: 998;
        opacity: 0;
        transform: translateY(6px) scale(0.92);
        transition: opacity 0.35s ease, transform 0.35s cubic-bezier(0.34,1.56,0.64,1);
        pointer-events: none;
        line-height: 1.4;
    `;
    document.body.appendChild(bubble);

    const messages = [
        'Hiii! 👋',
        'Whatsup? 😄',
        'Bored? Let me pick some art for you 🎨',
        '"Kala of the day" — Gond Art! 🌿',
        'Your walls are too plain 😤',
        'Main hoon na! Ask me anything 🙏',
        'Psst… new arrivals hain! 🛍️',
        'Aaj kuch naya lagao ghar mein! ✨',
        'Art therapy = best therapy 🖼️',
        'Click karo, main bore ho raha hoon 😅',
    ];

    let bubbleTimeout, hideTimeout;

    function showBubble() {
        if (isChatOpen) return; // Don't show if chat is already open
        const msg = messages[Math.floor(Math.random() * messages.length)];
        bubble.textContent = msg;
        bubble.style.opacity = '1';
        bubble.style.transform = 'translateY(0) scale(1)';
        bubble.style.pointerEvents = 'none';

        // Hide after 3.5s
        hideTimeout = setTimeout(() => {
            bubble.style.opacity = '0';
            bubble.style.transform = 'translateY(6px) scale(0.92)';
        }, 3500);
    }

    function scheduleBubble() {
        // Show first after 6s, then every 20-35s randomly
        bubbleTimeout = setTimeout(() => {
            showBubble();
            scheduleBubble(); // re-schedule
        }, 6000 + Math.random() * 15000);
    }

    scheduleBubble();

    // Hide bubble when chat opens
    document.addEventListener('chatToggled', () => {
        clearTimeout(bubbleTimeout);
        clearTimeout(hideTimeout);
        bubble.style.opacity = '0';
        bubble.style.transform = 'translateY(6px) scale(0.92)';
        if (!isChatOpen) scheduleBubble();
    });
}

// ════════════════════════════════════════════
//  TOGGLE CHAT
// ════════════════════════════════════════════
function toggleChat() {
    isChatOpen = !isChatOpen;
    if (isChatOpen) {
        document.body.classList.add('chat-open');
        inputEl.focus();
    } else {
        document.body.classList.remove('chat-open');
    }
    // Notify bubble system
    document.dispatchEvent(new Event('chatToggled'));
}

// ════════════════════════════════════════════
//  SEND MESSAGE (TEXT ONLY)
// ════════════════════════════════════════════
async function handleSend() {
    const text = inputEl.value.trim();
    if (!text) return;

    appendMessage(text, 'user');
    inputEl.value = '';

    // Build inventory context and send to Groq
    const inventoryNote = buildInventoryNote();
    const userParts = [{ text: `${text}\n\n${inventoryNote}` }];

    // Push to history
    chatHistory.push({ role: 'user', parts: [{ text }] });

    const loadingId = showTypingIndicator();

    try {
        const responseText = await fetchGroq(userParts);
        removeElement(loadingId);
        appendMessage(parseMarkdown(responseText), 'bot', true);
        chatHistory.push({ role: 'model', parts: [{ text: responseText }] });
        // Keep history trim (last 10 turns = 20 messages + 2 seed)
        if (chatHistory.length > 22) chatHistory.splice(2, 2);
        speakText(responseText);
    } catch (err) {
        removeElement(loadingId);
        const errMsg = 'Arre yaar, kuch gadbad ho gayi! 😅 Thodi der baad phir try karo?';
        appendMessage(errMsg, 'bot');
        speakText(errMsg);
        console.error('Groq Error:', err);
    }
}

// ════════════════════════════════════════════
//  BUILD INVENTORY CONTEXT STRING
// ════════════════════════════════════════════
function buildInventoryNote() {
    const products = cachedCloudProducts;
    if (!products || products.length === 0) return '';

    const lines = products.slice(0, 30).map(p => {
        const name     = p.name?.en     || p.name     || 'Unnamed';
        const category = p.category?.en || p.category || 'Art';
        const price    = p.price !== undefined ? `₹${p.price}` : 'Price on request';
        const artisan  = p.artisan?.en  || p.artisan  || 'Unknown Artisan';
        const district = p.district     || '';
        const qty      = p.qty !== undefined ? (p.qty <= 0 ? ' [SOLD OUT]' : '') : '';
        return `- **${name}** | Category: ${category} | ${price} | By ${artisan} (${district})${qty}`;
    }).join('\n');

    return `\n\n---\n🛍️ **RangPreet Live Inventory (${products.length} items):**\n${lines}\n---`;
}

// ════════════════════════════════════════════
//  GROQ API CALL (TEXT-BASED VIA PROXY)
// ════════════════════════════════════════════
async function fetchGroq(userParts) {
    // Build full contents: history (text-only) + current turn (may have image)
    const historyForApi = chatHistory.slice(0, -1);
    const contents = [
        ...historyForApi,
        { role: 'user', parts: userParts }
    ];

    const payload = {
        system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents
    };

    const res = await fetch('/.netlify/functions/groq-proxy', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(payload)
    });

    if (!res.ok) {
        const errBody = await res.text();
        console.error('🔴 Chatbot proxy error — Status:', res.status);
        console.error('🔴 Response body:', errBody);
        throw new Error(`API ${res.status}: ${errBody}`);
    }

    const data = await res.json();
    console.log('✅ Proxy response:', data);  // Remove after debugging
    const candidate = data?.responseText;
    if (!candidate) {
        console.error('🔴 Unexpected API response structure:', JSON.stringify(data));
        throw new Error('Empty response from proxy');
    }
    return candidate;
}

// ════════════════════════════════════════════
//  UI HELPERS
// ════════════════════════════════════════════
function appendMessage(text, sender, isHTML = false) {
    const div = document.createElement('div');
    div.className = `msg ${sender}`;
    if (isHTML) {
        div.innerHTML = text;
    } else {
        // Basic markdown bold for non-HTML path
        div.innerHTML = parseMarkdown(text);
    }
    historyEl.appendChild(div);
    scrollToBottom();
}

function showTypingIndicator() {
    const id  = 'typing-' + Date.now();
    const div = document.createElement('div');
    div.className = 'typing-indicator';
    div.id = id;
    div.innerHTML = '<div class="dot"></div><div class="dot"></div><div class="dot"></div>';
    historyEl.appendChild(div);
    scrollToBottom();
    return id;
}

function removeElement(id) {
    const el = document.getElementById(id);
    if (el) el.remove();
}

function scrollToBottom() {
    setTimeout(() => { historyEl.scrollTop = historyEl.scrollHeight; }, 50);
}

function parseMarkdown(text) {
    return text
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>');
}
