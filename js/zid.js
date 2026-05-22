/**
 * zid.js — Zid-e-Dil Commission Marketplace
 *
 * Flow:
 *  ANY logged-in user can raise a custom order (buyer/artisan/everyone)
 *  ANY artisan can apply with price + timeline + message
 *  Buyer reviews masked applications ("Artisan #1", "Artisan #2")
 *  Private in-platform chat between buyer ↔ applicant (no names/numbers)
 *  Buyer accepts → order locked → platform takes cut → status: in_progress
 */

import {
    db, storage,
    collection, addDoc, getDocs, getDoc, doc, updateDoc, deleteDoc,
    query, orderBy, where,
    ref, uploadBytes, getDownloadURL,
    arrayUnion, onSnapshot
} from './firebase.js';
import { openModal, closeModal } from './main.js';

let currentZidView = 'global'; // 'global' | 'my'
const PLATFORM_CUT_PCT = 10;   // 10% platform commission

/* ════════════════════════════════════════════
   HELPERS
════════════════════════════════════════════ */
function getUser() {
    try { return JSON.parse(localStorage.getItem('rangpreet_user')); }
    catch { return null; }
}
function esc(s) {
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
function timeAgo(ts) {
    const diff = Date.now() - (typeof ts === 'number' ? ts : new Date(ts).getTime());
    const m = Math.floor(diff / 60000);
    if (m < 1)  return 'just now';
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    return `${Math.floor(h / 24)}d ago`;
}

/* ════════════════════════════════════════════
   VIEW TOGGLE
════════════════════════════════════════════ */
window.toggleZidView = function() {
    currentZidView = currentZidView === 'global' ? 'my' : 'global';
    updateZidUI();
};

window.openMyZidView = function() {
    if(currentZidView !== 'my') {
        currentZidView = 'my';
        updateZidUI();
    }
};

function updateZidUI() {
    const myBtn   = document.getElementById('btnMyZid');
    const title   = document.getElementById('zidBoardTitle');
    if (myBtn)  myBtn.innerHTML = currentZidView === 'global'
        ? '<i class="ph ph-user"></i> My Items'
        : '<i class="ph ph-globe"></i> Global Board';
    if (title)  title.textContent = currentZidView === 'global'
        ? 'Global Commission Board'
        : 'My Commissions & Applications';
    fetchZidRequests();
}

/* ════════════════════════════════════════════
   FETCH & RENDER BOARD
════════════════════════════════════════════ */
export async function fetchZidRequests() {
    const grid = document.getElementById('zidGrid');
    if (!grid) return;
    grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:40px;"><div class="spinner"></div></div>';

    try {
        const q    = query(collection(db, 'zid_requests'), orderBy('timestamp', 'desc'));
        const snap = await getDocs(q);
        const user = getUser();
        const uid  = user?.uid || null;

        let html = '';
        snap.forEach(docSnap => {
            const data = docSnap.data();

            if (currentZidView === 'global') {
                if (data.status !== 'open') return;
            } else {
                if (!uid) return;
                const hasApp = (data.applications || []).some(a => a.artisanId === uid);
                if (data.buyerId !== uid && !hasApp) return;
            }

            html += renderZidCard(docSnap.id, data, user);
        });

        if (!html) {
            html = `<div style="grid-column:1/-1;text-align:center;padding:60px;color:var(--text-muted);">
                <i class="ph ph-hand-heart" style="font-size:3rem;color:#ccc;margin-bottom:12px;display:block;"></i>
                <p>${currentZidView === 'global'
                    ? 'No open commissions yet. Be the first to raise a custom order!'
                    : 'You have no active commissions or applications yet.'}</p>
                ${user ? `<button class="primary-btn" style="margin-top:16px;" onclick="window.showRaiseZidModal()">
                    <i class="ph-bold ph-plus"></i> Raise a Custom Order
                </button>` : ''}
            </div>`;
        }

        grid.innerHTML = html;
    } catch (e) {
        console.error('Zid fetch error:', e);
        grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;color:red;padding:20px;">
            Failed to load: ${e.message}
        </div>`;
    }
}

function renderZidCard(id, data, currentUser) {
    const uid     = currentUser?.uid;
    const isMine  = uid && data.buyerId === uid;
    const images  = data.images?.length ? data.images : (data.referenceImage ? [data.referenceImage] : []);
    const appCount = (data.applications || []).length;

    // Mask buyer identity on global board
    const byLine = currentZidView === 'global'
        ? `From ${esc(data.district || 'India')}`
        : `By ${esc(isMine ? 'You' : data.buyerName)}`;

    const pillClass = { open: 'open', in_progress: 'in-progress', completed: 'completed' }[data.status] || 'open';
    const pillLabel = { open: 'Open', in_progress: 'In Progress', completed: 'Completed' }[data.status] || data.status;

    // Application button for non-owners
    let actionHtml = '';
    if (data.status === 'open') {
        if (!uid) {
            actionHtml = `<button class="primary-btn" style="width:100%;margin-top:12px;" onclick="document.getElementById('loginBtn').click()">
                <i class="ph-bold ph-sign-in"></i> Login to Apply
            </button>`;
        } else if (!isMine) {
            const myApp = (data.applications || []).find(a => a.artisanId === uid);
            if (myApp) {
                actionHtml = `<button class="secondary-btn" disabled style="width:100%;margin-top:12px;opacity:0.7;">
                    <i class="ph-bold ph-check"></i> Application Submitted
                </button>`;
            } else {
                actionHtml = `<button class="primary-btn" style="width:100%;margin-top:12px;background:var(--primary);" onclick="window.openZidDetail('${id}')">
                    <i class="ph-bold ph-paper-plane-tilt"></i> View & Apply
                </button>`;
            }
        }
    }

    return `
        <div class="zid-card" id="zid-card-${id}" onclick="window.openZidDetail('${id}')">
            <span class="zid-pill ${pillClass}">${pillLabel}</span>

            ${images.length > 0 ? `
            <div class="zid-img-thumb">
                <img src="${images[0]}" class="zid-img" alt="Reference" loading="lazy">
                ${images.length > 1 ? `<span class="zid-img-count"><i class="ph-bold ph-images"></i> ${images.length}</span>` : ''}
            </div>` : ''}

            <h3 class="zid-title">${esc(data.title)}</h3>

            <p class="zid-meta">
                <i class="ph-fill ph-map-pin"></i> ${byLine}
                <span style="margin-left:auto;">${timeAgo(data.timestamp)}</span>
            </p>

            <p class="zid-desc">${esc(data.details).substring(0, 140)}${(data.details || '').length > 140 ? '…' : ''}</p>

            <div class="zid-footer">
                <div class="zid-budget">
                    <i class="ph-bold ph-currency-inr"></i> Budget: ₹${parseInt(data.budget || data.expectedPrice || 0).toLocaleString('en-IN')}
                </div>
                ${data.deadline ? `<div class="zid-deadline"><i class="ph-bold ph-clock"></i> ${esc(data.deadline)}</div>` : ''}
                <div class="zid-apps-count">
                    <i class="ph-bold ph-users"></i> ${appCount} ${appCount === 1 ? 'applicant' : 'applicants'}
                </div>
            </div>

            <div onclick="event.stopPropagation()">
                ${actionHtml}
            </div>
        </div>`;
}

/* ════════════════════════════════════════════
   FULL DETAIL MODAL
════════════════════════════════════════════ */
window.openZidDetail = async function(reqId) {
    const user = getUser();
    const snap = await getDoc(doc(db, 'zid_requests', reqId));
    if (!snap.exists()) return;

    const data     = snap.data();
    const uid      = user?.uid;
    const isMine   = uid && data.buyerId === uid;
    const images   = data.images?.length ? data.images : (data.referenceImage ? [data.referenceImage] : []);
    const apps     = data.applications || [];
    const myApp    = apps.find(a => a.artisanId === uid);

    // Image carousel
    window._zidCarousel = { idx: 0, images, reqId };
    const carouselHtml = images.length > 0 ? `
        <div class="zid-detail-carousel">
            <img id="zid-detail-img" src="${images[0]}" alt="Reference image">
            ${images.length > 1 ? `
            <button class="dw-carousel-btn dw-carousel-prev" onclick="window.zidCarouselNav(-1)"><i class="ph-bold ph-caret-left"></i></button>
            <button class="dw-carousel-btn dw-carousel-next" onclick="window.zidCarouselNav(1)"><i class="ph-bold ph-caret-right"></i></button>
            <div class="dw-carousel-dots">
                ${images.map((_, i) => `<span class="carousel-dot zid-dot ${i===0?'active':''}" onclick="window.zidCarouselGo(${i})"></span>`).join('')}
            </div>` : ''}
        </div>` : '';

    // Applications section (buyer sees masked; artisan sees their own)
    let appsHtml = '';
    if (isMine && apps.length > 0) {
        appsHtml = `
            <div class="zid-section-label">Applications (${apps.length})</div>
            ${apps.map((app, i) => {
                const alias = app.artisanAlias || `Artisan #${i+1}`;
                const isAccepted = data.acceptedAppId === app.appId;
                return `
                <div class="zid-app-card ${isAccepted ? 'accepted' : ''}">
                    <div class="zid-app-header">
                        <div class="zid-app-alias">
                            <i class="ph-fill ph-user-circle"></i> ${esc(alias)}
                            ${isAccepted ? '<span class="zid-winner-badge"><i class="ph-fill ph-check-circle"></i> Accepted</span>' : ''}
                        </div>
                        <div class="zid-app-price">₹${parseInt(app.price).toLocaleString('en-IN')}</div>
                    </div>
                    <div class="zid-app-timeline"><i class="ph-bold ph-clock"></i> Timeline: ${esc(app.timeline)}</div>
                    <p class="zid-app-msg">"${esc(app.message)}"</p>
                    ${app.questions ? `<div class="zid-app-questions"><b>Questions:</b> ${esc(app.questions)}</div>` : ''}
                    <div class="zid-app-actions">
                        <button class="zid-chat-btn" onclick="window.openZidChat('${reqId}','${app.appId}','${alias}',${isMine})">
                            <i class="ph-bold ph-chat-dots"></i> Private Chat
                        </button>
                        ${!isAccepted && data.status === 'open' ? `
                        <button class="zid-accept-btn" onclick="window.acceptZidApplication('${reqId}','${app.appId}')">
                            <i class="ph-bold ph-check-circle"></i> Accept & Lock Deal
                        </button>` : ''}
                    </div>
                </div>`;
            }).join('')}`;
    } else if (myApp) {
        appsHtml = `
            <div class="zid-section-label">Your Application</div>
            <div class="zid-app-card ${data.acceptedAppId === myApp.appId ? 'accepted' : ''}">
                <div class="zid-app-header">
                    <div class="zid-app-alias">Your Offer</div>
                    <div class="zid-app-price">₹${parseInt(myApp.price).toLocaleString('en-IN')}</div>
                </div>
                <div class="zid-app-timeline"><i class="ph-bold ph-clock"></i> ${esc(myApp.timeline)}</div>
                <p class="zid-app-msg">"${esc(myApp.message)}"</p>
                <div class="zid-app-actions">
                    <button class="zid-chat-btn" onclick="window.openZidChat('${reqId}','${myApp.appId}','Buyer',false)">
                        <i class="ph-bold ph-chat-dots"></i> Chat with Buyer
                    </button>
                </div>
                ${data.acceptedAppId === myApp.appId ? '<div class="zid-winner-badge" style="margin-top:10px;"><i class="ph-fill ph-check-circle"></i> Your application was accepted! ✨</div>' : ''}
            </div>`;
    } else if (!isMine && data.status === 'open') {
        // Show apply form inline
        appsHtml = `
            <div class="zid-section-label">Submit Your Application</div>
            <div id="zidApplyArea">
                ${uid ? renderApplyForm(reqId) : `<p style="color:var(--text-muted); text-align:center; padding:20px;">
                    <a href="#" onclick="document.getElementById('loginBtn').click()" style="color:var(--primary); font-weight:700;">Login</a> to apply for this commission.
                </p>`}
            </div>`;
    }

    const platformNote = data.status === 'open' ? `
        <div class="zid-platform-note">
            <i class="ph-fill ph-shield-check"></i>
            Platform-mediated order · ${PLATFORM_CUT_PCT}% service fee applies on deal value · No direct contact sharing
        </div>` : '';

    const html = `
        <div class="modal-card zid-detail-modal">
            <button class="close-modal" onclick="window.closeModal()"><i class="ph ph-x"></i></button>

            ${carouselHtml}

            <div class="zid-detail-body">
                <div style="display:flex;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
                    <span class="zid-pill ${data.status === 'open' ? 'open' : 'in-progress'}" style="position:static;">
                        ${data.status === 'open' ? 'Open' : data.status === 'in_progress' ? 'In Progress' : 'Completed'}
                    </span>
                    ${isMine ? `<button class="dw-delete-btn" onclick="window.deleteZidRequest('${reqId}')"><i class="ph-bold ph-trash"></i> Remove</button>` : ''}
                </div>

                <h2 class="zid-detail-title">${esc(data.title)}</h2>

                <div class="zid-detail-meta-row">
                    ${data.category ? `<span><i class="ph-bold ph-palette"></i> ${esc(data.category)}</span>` : ''}
                    ${data.quantity ? `<span><i class="ph-bold ph-stack"></i> Qty: ${esc(data.quantity)}</span>` : ''}
                    ${data.deadline ? `<span><i class="ph-bold ph-clock"></i> ${esc(data.deadline)}</span>` : ''}
                    <span><i class="ph-bold ph-users"></i> ${(apps.length)} applicant${apps.length !== 1 ? 's' : ''}</span>
                </div>

                <div class="zid-section-label">Description</div>
                <p class="zid-detail-desc">${esc(data.details).replace(/\n/g,'<br>')}</p>

                ${data.extraDetails ? `
                <div class="zid-section-label">Additional Details</div>
                <p class="zid-detail-desc">${esc(data.extraDetails).replace(/\n/g,'<br>')}</p>` : ''}

                <div class="zid-detail-budget-row">
                    <div class="zid-budget-big">
                        <i class="ph-bold ph-currency-inr"></i>
                        Budget: ₹${parseInt(data.budget || data.expectedPrice || 0).toLocaleString('en-IN')}
                    </div>
                </div>

                ${platformNote}
                ${appsHtml}
            </div>
        </div>
    `;

    openModal(html);
};

window.zidCarouselNav = function(dir) {
    const s = window._zidCarousel;
    if (!s?.images?.length) return;
    s.idx = (s.idx + dir + s.images.length) % s.images.length;
    const img = document.getElementById('zid-detail-img');
    if (img) img.src = s.images[s.idx];
    document.querySelectorAll('.zid-dot').forEach((d, i) => d.classList.toggle('active', i === s.idx));
};
window.zidCarouselGo = function(i) {
    const s = window._zidCarousel;
    if (!s) return;
    s.idx = i;
    const img = document.getElementById('zid-detail-img');
    if (img) img.src = s.images[i];
    document.querySelectorAll('.zid-dot').forEach((d, j) => d.classList.toggle('active', j === i));
};

/* ════════════════════════════════════════════
   APPLY FORM (inline inside detail modal)
════════════════════════════════════════════ */
function renderApplyForm(reqId) {
    return `
        <div id="zidApplyForm" style="display:flex;flex-direction:column;gap:12px;">
            <div class="input-group" style="margin:0;">
                <label>Your Offered Price (₹)</label>
                <input type="number" id="appPrice" class="auth-input" placeholder="e.g. 4500">
            </div>
            <div class="input-group" style="margin:0;">
                <label>Estimated Timeline</label>
                <input type="text" id="appTimeline" class="auth-input" placeholder="e.g. 10-14 days">
            </div>
            <div class="input-group" style="margin:0;">
                <label>Why are you the right artist for this?</label>
                <textarea id="appMessage" class="auth-input" rows="3" placeholder="Describe your experience, style, similar past work..."></textarea>
            </div>
            <div class="input-group" style="margin:0;">
                <label>Questions for the buyer (optional)</label>
                <textarea id="appQuestions" class="auth-input" rows="2" placeholder="Any clarifications you need before starting?"></textarea>
            </div>
            <div id="appError" style="color:red;font-size:0.85rem;"></div>
            <button class="primary-btn" id="btnSubmitApp" style="width:100%;" onclick="window.submitZidApplication('${reqId}')">
                <i class="ph-bold ph-paper-plane-tilt"></i> Submit Application
            </button>
        </div>`;
}

/* ════════════════════════════════════════════
   SUBMIT APPLICATION
════════════════════════════════════════════ */
window.submitZidApplication = async function(reqId) {
    const price     = document.getElementById('appPrice')?.value?.trim();
    const timeline  = document.getElementById('appTimeline')?.value?.trim();
    const message   = document.getElementById('appMessage')?.value?.trim();
    const questions = document.getElementById('appQuestions')?.value?.trim();
    const err       = document.getElementById('appError');
    const btn       = document.getElementById('btnSubmitApp');
    const user      = getUser();

    if (!user) { err.textContent = 'Please log in.'; return; }
    if (!price || !timeline || !message) {
        err.textContent = 'Please fill price, timeline, and message.';
        return;
    }

    try {
        btn.disabled = true;
        btn.innerHTML = '<i class="ph-fill ph-spinner-gap"></i> Submitting...';

        // Fetch current doc to assign alias
        const snap = await getDoc(doc(db, 'zid_requests', reqId));
        const data = snap.data();
        const existing = data.applications || [];
        const aliasNum  = existing.length + 1;

        const newApp = {
            appId:         `app_${Date.now()}`,
            artisanId:     user.uid,
            artisanAlias:  `Artisan #${aliasNum}`,
            price:         parseInt(price),
            timeline,
            message,
            questions:     questions || '',
            timestamp:     Date.now(),
            chatMessages:  []
        };

        await updateDoc(doc(db, 'zid_requests', reqId), {
            applications: arrayUnion(newApp)
        });

        // Show success inline
        const applyArea = document.getElementById('zidApplyArea');
        if (applyArea) applyArea.innerHTML = `
            <div style="text-align:center;padding:24px;color:#2E5A3E;">
                <i class="ph-fill ph-check-circle" style="font-size:2.5rem;margin-bottom:8px;display:block;"></i>
                <b>Application submitted!</b><br>
                <span style="font-size:0.88rem;color:var(--text-muted);">The buyer will review your proposal anonymously and may reach out via private chat.</span>
            </div>`;
        fetchZidRequests();

    } catch (e) {
        if (err) err.textContent = 'Failed: ' + e.message;
        if (btn) { btn.disabled = false; btn.innerHTML = '<i class="ph-bold ph-paper-plane-tilt"></i> Submit Application'; }
    }
};

/* ════════════════════════════════════════════
   ACCEPT APPLICATION → ORDER LOCKED
════════════════════════════════════════════ */
window.acceptZidApplication = async function(reqId, appId) {
    const user = getUser();
    if (!confirm(`Accept this application? A ${PLATFORM_CUT_PCT}% platform service fee applies on the agreed deal value. This will lock the commission.`)) return;

    try {
        const snap    = await getDoc(doc(db, 'zid_requests', reqId));
        const data    = snap.data();
        const app     = (data.applications || []).find(a => a.appId === appId);
        if (!app) { alert('Application not found.'); return; }

        const dealValue   = app.price;
        const platformCut = Math.round(dealValue * PLATFORM_CUT_PCT / 100);
        const artisanPay  = dealValue - platformCut;

        await updateDoc(doc(db, 'zid_requests', reqId), {
            status:           'in_progress',
            acceptedAppId:    appId,
            dealValue,
            platformCut,
            artisanReceives:  artisanPay
        });

        closeModal();
        alert(`✅ Deal locked!\n\nDeal Value: ₹${dealValue.toLocaleString('en-IN')}\nPlatform Fee (${PLATFORM_CUT_PCT}%): ₹${platformCut.toLocaleString('en-IN')}\nArtisan Receives: ₹${artisanPay.toLocaleString('en-IN')}\n\nYou can now chat with the artisan via Private Chat to finalize details.`);
        fetchZidRequests();
    } catch (e) {
        alert('Failed to accept: ' + e.message);
    }
};

/* ════════════════════════════════════════════
   PRIVATE CHAT MODAL
════════════════════════════════════════════ */
window.openZidChat = async function(reqId, appId, otherAlias, isBuyer) {
    const user = getUser();
    if (!user) { document.getElementById('loginBtn')?.click(); return; }

    // Initial check
    const snap = await getDoc(doc(db, 'zid_requests', reqId));
    if (!snap.exists()) return;
    const data   = snap.data();
    const app    = (data.applications || []).find(a => a.appId === appId);
    if (!app) { alert('Application not found.'); return; }

    const theirAlias = isBuyer ? esc(otherAlias) : 'Buyer';

    const html = `
        <div class="modal-card zid-chat-modal">
            <button class="close-modal" onclick="window.closeZidChatModal()"><i class="ph ph-x"></i></button>
            <div class="zid-chat-header">
                <i class="ph-bold ph-lock-simple"></i>
                Private Chat — ${theirAlias}
                <span class="zid-chat-privacy">Anonymous · Real-Time</span>
            </div>

            <div class="zid-chat-messages" id="zidChatMessages">
                <div class="zid-no-msgs"><i class="ph-fill ph-spinner-gap ph-spin"></i> Loading...</div>
            </div>

            <div class="zid-chat-input-row">
                <input type="text" id="zidChatInput"
                       class="dw-comment-input"
                       placeholder="Type your message... (no phone numbers or emails)"
                       onkeydown="if(event.key==='Enter') window.sendZidMessage('${reqId}','${appId}')">
                <button class="dw-comment-submit" onclick="window.sendZidMessage('${reqId}','${appId}')">
                    <i class="ph-bold ph-paper-plane-tilt"></i>
                </button>
            </div>
            <div class="zid-platform-note" style="margin-top:8px;border-radius:0 0 12px 12px;">
                <i class="ph-fill ph-shield-check"></i>
                Platform-mediated chat. Sharing personal contact info is against our policy.
            </div>
        </div>`;

    openModal(html);

    // Setup Real-time listener
    if (window._zidChatUnsub) {
        window._zidChatUnsub();
    }

    let isFirstLoad = true;
    window._zidChatUnsub = onSnapshot(doc(db, 'zid_requests', reqId), (docSnap) => {
        if (!docSnap.exists()) return;
        const liveData = docSnap.data();
        const liveApp = (liveData.applications || []).find(a => a.appId === appId);
        if (!liveApp) return;

        const messages = liveApp.chatMessages || [];
        const msgsHtml = messages.length > 0
            ? messages.map(m => {
                const isMe = m.from === user.uid;
                return `<div class="zid-bubble ${isMe ? 'mine' : 'theirs'}">
                    <div class="zid-bubble-name">${isMe ? 'You' : theirAlias}</div>
                    <div class="zid-bubble-text">${esc(m.text)}</div>
                    <div class="zid-bubble-time">${timeAgo(m.ts)}</div>
                </div>`;
              }).join('')
            : `<div class="zid-no-msgs">No messages yet. Start the conversation!</div>`;

        const msgsContainer = document.getElementById('zidChatMessages');
        if (msgsContainer) {
            msgsContainer.innerHTML = msgsHtml;
            // Only auto-scroll on first load or if the user is already near the bottom
            if (isFirstLoad || msgsContainer.scrollTop + msgsContainer.clientHeight >= msgsContainer.scrollHeight - 100) {
                msgsContainer.scrollTop = msgsContainer.scrollHeight;
            }
        }
        isFirstLoad = false;
    });
};

window.closeZidChatModal = function() {
    if (window._zidChatUnsub) {
        window._zidChatUnsub();
        window._zidChatUnsub = null;
    }
    window.closeModal();
};

window.sendZidMessage = async function(reqId, appId) {
    const user  = getUser();
    const input = document.getElementById('zidChatInput');
    const text  = input?.value?.trim();
    if (!text || !user) return;

    // Basic guard — block phone numbers / emails
    if (/(\d[\s\-]?){9,}|@|\bwhatsapp\b|\btelegram\b/i.test(text)) {
        alert('Sharing personal contact info (numbers/emails) is not allowed in this chat.');
        return;
    }

    const msg = { from: user.uid, text, ts: Date.now() };

    try {
        input.value = '';
        // Fetch current applications, update the right one's chatMessages
        const snap = await getDoc(doc(db, 'zid_requests', reqId));
        const data = snap.data();
        const apps = (data.applications || []).map(a =>
            a.appId === appId
                ? { ...a, chatMessages: [...(a.chatMessages || []), msg] }
                : a
        );
        await updateDoc(doc(db, 'zid_requests', reqId), { applications: apps });

    } catch (e) {
        alert('Failed to send: ' + e.message);
    }
};

/* ════════════════════════════════════════════
   RAISE ZID REQUEST MODAL (all users)
════════════════════════════════════════════ */
window.showRaiseZidModal = function() {
    const user = getUser();
    if (!user) { document.getElementById('loginBtn')?.click(); return; }

    const html = `
        <div class="modal-card" style="max-width:580px;">
            <button class="close-modal" onclick="window.closeModal()"><i class="ph ph-x"></i></button>
            <h2 style="font-family:var(--font-heading-hi);color:var(--primary);margin-bottom:20px;">
                Raise a Custom Order
            </h2>
            <div id="zidError" style="color:red;margin-bottom:10px;font-size:0.85rem;"></div>

            <div class="input-group">
                <label>What do you want made? (Title)</label>
                <input type="text" id="zidTitle" class="auth-input" placeholder="e.g. Custom Madhubani Painting, 2x3 ft">
            </div>
            <div class="input-group">
                <label>Category / Art Form</label>
                <input type="text" id="zidCategory" class="auth-input" placeholder="e.g. Gond Art, Warli, Pottery, Embroidery...">
            </div>
            <div class="input-group">
                <label>Detailed Description</label>
                <textarea id="zidDesc" class="auth-input" rows="4"
                    placeholder="Describe exactly what you want — colors, size, theme, occasion, style..."></textarea>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
                <div class="input-group" style="margin:0;">
                    <label>Your Budget (₹)</label>
                    <input type="number" id="zidPrice" class="auth-input" placeholder="e.g. 5000">
                </div>
                <div class="input-group" style="margin:0;">
                    <label>Quantity</label>
                    <input type="number" id="zidQty" class="auth-input" value="1" min="1">
                </div>
            </div>
            <div class="input-group">
                <label>Your Deadline / Preferred Timeline</label>
                <input type="text" id="zidDeadline" class="auth-input" placeholder="e.g. Within 3 weeks, Before Diwali">
            </div>
            <div class="input-group">
                <label>Additional Details / Special Requests (optional)</label>
                <textarea id="zidExtra" class="auth-input" rows="2"
                    placeholder="Any other requirements, packaging needs, gifting instructions..."></textarea>
            </div>
            <div class="input-group">
                <label>Reference Images (optional, multiple allowed)</label>
                <input type="file" id="zidImgs" accept="image/*" multiple class="auth-input" style="padding:10px;">
                <div id="zidImgPreview" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;"></div>
            </div>

            <div class="zid-platform-note" style="position:static;margin-bottom:16px;">
                <i class="ph-fill ph-shield-check"></i>
                Your name is not shown publicly. Artisans apply anonymously. ${PLATFORM_CUT_PCT}% platform fee applies only when you accept a deal.
            </div>

            <button class="primary-btn" id="btnSubmitZid" style="width:100%;" onclick="window.submitZidRequest()">
                <i class="ph-bold ph-megaphone"></i> Post Commission Request
            </button>
        </div>`;

    openModal(html);

    setTimeout(() => {
        const inp = document.getElementById('zidImgs');
        if (inp) inp.addEventListener('change', () => {
            const preview = document.getElementById('zidImgPreview');
            if (!preview) return;
            preview.innerHTML = '';
            Array.from(inp.files).forEach(f => {
                const url = URL.createObjectURL(f);
                preview.innerHTML += `<img src="${url}" style="width:70px;height:70px;object-fit:cover;border-radius:8px;border:2px solid var(--border-light);">`;
            });
        });
    }, 100);
};

/* ════════════════════════════════════════════
   SUBMIT ZID REQUEST
════════════════════════════════════════════ */
window.submitZidRequest = async function() {
    const title    = document.getElementById('zidTitle')?.value?.trim();
    const category = document.getElementById('zidCategory')?.value?.trim();
    const desc     = document.getElementById('zidDesc')?.value?.trim();
    const price    = document.getElementById('zidPrice')?.value?.trim();
    const qty      = document.getElementById('zidQty')?.value || '1';
    const deadline = document.getElementById('zidDeadline')?.value?.trim();
    const extra    = document.getElementById('zidExtra')?.value?.trim();
    const fileInput = document.getElementById('zidImgs');
    const btn      = document.getElementById('btnSubmitZid');
    const err      = document.getElementById('zidError');
    const user     = getUser();

    if (!title || !desc || !price) {
        err.textContent = 'Please fill title, description, and budget.';
        return;
    }
    if (!user) { err.textContent = 'Please log in.'; return; }

    try {
        btn.disabled = true;
        btn.innerHTML = '<i class="ph-fill ph-spinner-gap"></i> Uploading...';

        let imageUrls = [];
        if (fileInput?.files?.length > 0) {
            const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('Storage timeout')), 30000));
            const uploads = Array.from(fileInput.files).map(async f => {
                const sRef = ref(storage, `zid/${Date.now()}_${f.name}`);
                await uploadBytes(sRef, f);
                return await getDownloadURL(sRef);
            });
            imageUrls = await Promise.race([Promise.all(uploads), timeout]);
        }

        btn.innerHTML = '<i class="ph-fill ph-spinner-gap"></i> Publishing...';

        const newReq = {
            buyerId:       user.uid,
            buyerName:     user.name,
            district:      user.district || '',
            title, category: category || '',
            details:       desc,
            extraDetails:  extra || '',
            budget:        parseInt(price),
            expectedPrice: parseInt(price), // back-compat
            quantity:      parseInt(qty),
            deadline:      deadline || '',
            images:        imageUrls,
            referenceImage: imageUrls[0] || '', // back-compat
            status:        'open',
            applications:  [],
            timestamp:     Date.now()
        };

        await addDoc(collection(db, 'zid_requests'), newReq);
        closeModal();

        if (currentZidView !== 'my') window.toggleZidView();
        else fetchZidRequests();

    } catch (e) {
        err.textContent = 'Error: ' + e.message;
        btn.disabled = false;
        btn.innerHTML = '<i class="ph-bold ph-megaphone"></i> Post Commission Request';
    }
};

/* ════════════════════════════════════════════
   DELETE ZID REQUEST
════════════════════════════════════════════ */
window.deleteZidRequest = async function(reqId) {
    if (!confirm('Remove this commission request? This cannot be undone.')) return;
    try {
        await deleteDoc(doc(db, 'zid_requests', reqId));
        closeModal();
        fetchZidRequests();
    } catch (e) {
        alert('Failed to delete: ' + e.message);
    }
};

/* ════════════════════════════════════════════
   AUTH HOOK — show buttons for all logged-in users
════════════════════════════════════════════ */
document.addEventListener('authChanged', (e) => {
    const user     = e.detail?.user;
    const raiseBtn = document.getElementById('btnRaiseZid');
    const myBtn    = document.getElementById('btnMyZid');

    if (user) {
        if (raiseBtn) raiseBtn.style.display = 'inline-flex';
        if (myBtn)    myBtn.style.display    = 'inline-flex';
        fetchZidRequests();
    } else {
        if (raiseBtn) raiseBtn.style.display = 'none';
        if (myBtn)    myBtn.style.display    = 'none';
    }
});

setTimeout(() => { if (window.fetchZidRequests) fetchZidRequests(); }, 800);
