/**
 * diwar_feed.js — Diwar-e-Kala Social Feed Engine
 *
 * Features:
 *  - Masonry grid of posts (click to open full detail modal)
 *  - Image carousel with arrow navigation (multiple photos per post)
 *  - Like / Unlike (heart button, real-time count)
 *  - Follow / Unfollow publisher (Firestore 'follows' collection)
 *  - Comments (submit, display with name + relative time)
 *  - Author card in post modal with follower count
 *  - All users can write posts (not just artisans)
 *  - "Write Story" button always visible at top of section when logged in
 */

import {
    db,
    collection, addDoc, getDocs, getDoc, updateDoc, deleteDoc,
    doc as firestoreDoc, query, orderBy,
    where, setDoc,
    arrayUnion, arrayRemove
} from './firebase.js';

/* ═══════════════════════════════════════════════════
   HELPERS
═══════════════════════════════════════════════════ */
function getCurrentUser() {
    try { return JSON.parse(localStorage.getItem('rangpreet_user')); }
    catch { return null; }
}

function timeAgo(ts) {
    const diff = Date.now() - (typeof ts === 'number' ? ts : new Date(ts).getTime());
    const m = Math.floor(diff / 60000);
    if (m < 1)  return 'just now';
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    const d = Math.floor(h / 24);
    return `${d}d ago`;
}

function escHtml(s) {
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

/* ═══════════════════════════════════════════════════
   WRITE STORY BUTTON — inject into section header
═══════════════════════════════════════════════════ */
function injectWriteButton() {
    const header = document.querySelector('#view-diwar .explore-header');
    if (!header || document.getElementById('diwarWriteBtn')) return;

    const btn = document.createElement('button');
    btn.id = 'diwarWriteBtn';
    btn.className = 'primary-btn';
    btn.style.cssText = 'margin-top:16px; display:inline-flex; align-items:center; gap:8px;';
    btn.innerHTML = '<i class="ph-bold ph-pencil-line"></i> Write a Story';
    btn.onclick = () => window.showAddDiwarModal?.();
    header.appendChild(btn);

    // Show/hide based on login state
    document.addEventListener('authChanged', (e) => {
        btn.style.display = e.detail?.user ? 'inline-flex' : 'none';
    });
    btn.style.display = getCurrentUser() ? 'inline-flex' : 'none';
}

/* ═══════════════════════════════════════════════════
   FOLLOW SYSTEM
═══════════════════════════════════════════════════ */
async function getFollowerCount(uid) {
    try {
        const q = query(collection(db, 'follows'), where('followeeId', '==', uid));
        const snap = await getDocs(q);
        return snap.size;
    } catch { return 0; }
}

async function isFollowing(followeeId) {
    const me = getCurrentUser();
    if (!me) return false;
    const docRef = firestoreDoc(db, 'follows', `${me.uid}_${followeeId}`);
    const snap = await getDoc(docRef);
    return snap.exists();
}

window.toggleFollow = async function(followeeId, followeeName, btnEl) {
    const me = getCurrentUser();
    if (!me) { document.getElementById('loginBtn')?.click(); return; }
    if (me.uid === followeeId) return;

    const docId  = `${me.uid}_${followeeId}`;
    const docRef = firestoreDoc(db, 'follows', docId);

    try {
        const existing = await getDoc(docRef);
        if (existing.exists()) {
            await deleteDoc(docRef);
            if (btnEl) {
                btnEl.innerHTML = '<i class="ph-bold ph-user-plus"></i> Follow';
                btnEl.classList.remove('following');
            }
        } else {
            await setDoc(docRef, { followerId: me.uid, followeeId, timestamp: Date.now() });
            if (btnEl) {
                btnEl.innerHTML = '<i class="ph-bold ph-user-check"></i> Following';
                btnEl.classList.add('following');
            }
        }
        // Refresh follower count on modal if open
        const countEl = document.getElementById(`follower-count-${followeeId}`);
        if (countEl) {
            const count = await getFollowerCount(followeeId);
            countEl.textContent = count;
        }
    } catch (e) {
        alert('Follow action failed: ' + e.message);
    }
};

/* ═══════════════════════════════════════════════════
   LIKE SYSTEM
═══════════════════════════════════════════════════ */
window.toggleLike = async function(docId, btnEl) {
    const me = getCurrentUser();
    if (!me) { document.getElementById('loginBtn')?.click(); return; }

    const ref     = firestoreDoc(db, 'diwar', docId);
    const snap    = await getDoc(ref);
    if (!snap.exists()) return;

    const likes   = snap.data().likes || [];
    const liked   = likes.includes(me.uid);

    await updateDoc(ref, { likes: liked ? arrayRemove(me.uid) : arrayUnion(me.uid) });

    const newCount = liked ? likes.length - 1 : likes.length + 1;
    if (btnEl) {
        const icon = btnEl.querySelector('i');
        const span = btnEl.querySelector('span');
        if (icon) icon.className = liked ? 'ph-bold ph-heart' : 'ph-fill ph-heart';
        if (span) span.textContent = newCount;
        btnEl.classList.toggle('liked', !liked);
    }
};

/* ═══════════════════════════════════════════════════
   COMMENT SYSTEM
═══════════════════════════════════════════════════ */
window.submitComment = async function(docId) {
    const me    = getCurrentUser();
    if (!me) { document.getElementById('loginBtn')?.click(); return; }

    const inp   = document.getElementById(`commentInput-${docId}`);
    const text  = inp?.value?.trim();
    if (!text) return;

    const comment = { uid: me.uid, name: me.name || 'User', text, ts: Date.now() };

    try {
        await updateDoc(firestoreDoc(db, 'diwar', docId), { comments: arrayUnion(comment) });
        inp.value = '';

        // Append comment to DOM immediately
        appendCommentToDOM(docId, comment);

        // Update comment count on the feed card
        const countEl = document.getElementById(`comment-count-${docId}`);
        if (countEl) countEl.textContent = parseInt(countEl.textContent || 0) + 1;
    } catch(e) {
        alert('Comment failed: ' + e.message);
    }
};

function appendCommentToDOM(docId, c) {
    const list = document.getElementById(`comment-list-${docId}`);
    if (!list) return;
    const div = document.createElement('div');
    div.className = 'dw-comment';
    div.innerHTML = `
        <span class="dw-comment-name">${escHtml(c.name)}</span>
        <span class="dw-comment-text">${escHtml(c.text)}</span>
        <span class="dw-comment-time">${timeAgo(c.ts)}</span>
    `;
    list.appendChild(div);
    list.scrollTop = list.scrollHeight;
}

/* ═══════════════════════════════════════════════════
   IMAGE CAROUSEL (inside post modal)
═══════════════════════════════════════════════════ */
window._carouselState = {};

window.carouselNav = function(postId, dir) {
    const state  = window._carouselState[postId];
    if (!state) return;
    state.idx = (state.idx + dir + state.images.length) % state.images.length;
    const img = document.getElementById(`carousel-img-${postId}`);
    if (img) img.src = state.images[state.idx];

    // Update dots
    document.querySelectorAll(`.carousel-dot-${postId}`).forEach((d, i) => {
        d.classList.toggle('active', i === state.idx);
    });
};

/* ═══════════════════════════════════════════════════
   POST DETAIL MODAL
═══════════════════════════════════════════════════ */
window.openDiwarPost = async function(docId) {
    const me   = getCurrentUser();
    const snap = await getDoc(firestoreDoc(db, 'diwar', docId));
    if (!snap.exists()) return;

    const p          = { id: snap.id, ...snap.data() };
    const images     = (p.images && p.images.length > 0) ? p.images : (p.image ? [p.image] : []);
    const likes      = p.likes || [];
    const comments   = p.comments || [];
    const isLiked    = me && likes.includes(me.uid);
    const isOwner    = me && p.authorId === me.uid;

    // Initialise carousel state
    window._carouselState[docId] = { idx: 0, images };

    // Follower count (async; fill placeholder after render)
    const followerCount = await getFollowerCount(p.authorId);
    const following     = me ? await isFollowing(p.authorId) : false;

    // Carousel HTML
    let carouselHtml = '';
    if (images.length > 0) {
        const dotsHtml = images.length > 1
            ? `<div class="dw-carousel-dots">${images.map((_, i) =>
                `<span class="carousel-dot carousel-dot-${docId} ${i === 0 ? 'active' : ''}"
                       onclick="window.carouselNav('${docId}',0); window._carouselState['${docId}'].idx=${i}; this.closest('.dw-carousel').querySelectorAll('.carousel-dot-${docId}').forEach((d,j)=>d.classList.toggle('active',j==${i})); document.getElementById('carousel-img-${docId}').src='${images[i]}';"></span>`
              ).join('')}</div>`
            : '';

        const arrowsHtml = images.length > 1 ? `
            <button class="dw-carousel-btn dw-carousel-prev" onclick="window.carouselNav('${docId}',-1)">
                <i class="ph-bold ph-caret-left"></i>
            </button>
            <button class="dw-carousel-btn dw-carousel-next" onclick="window.carouselNav('${docId}',1)">
                <i class="ph-bold ph-caret-right"></i>
            </button>` : '';

        carouselHtml = `
            <div class="dw-carousel">
                <img id="carousel-img-${docId}" src="${images[0]}" alt="Post image" class="dw-carousel-img">
                ${arrowsHtml}
                ${dotsHtml}
            </div>`;
    }

    // Comments HTML
    const commentsHtml = comments.length > 0
        ? comments.map(c => `
            <div class="dw-comment">
                <span class="dw-comment-name">${escHtml(c.name)}</span>
                <span class="dw-comment-text">${escHtml(c.text)}</span>
                <span class="dw-comment-time">${timeAgo(c.ts)}</span>
            </div>`).join('')
        : `<div class="dw-no-comments">Be the first to comment...</div>`;

    const deleteBtn = isOwner
        ? `<button class="dw-delete-btn" onclick="window.deleteDiwarPost('${docId}')">
               <i class="ph-bold ph-trash"></i> Delete
           </button>` : '';

    const followBtnHtml = (me && me.uid !== p.authorId) ? `
        <button class="dw-follow-btn ${following ? 'following' : ''}" id="follow-btn-${docId}"
                onclick="window.toggleFollow('${p.authorId}','${escHtml(p.authorName)}',this)">
            <i class="ph-bold ${following ? 'ph-user-check' : 'ph-user-plus'}"></i>
            ${following ? 'Following' : 'Follow'}
        </button>` : '';

    const html = `
        <div class="modal-card dw-post-modal">
            <button class="close-modal" onclick="window.closeModal()"><i class="ph ph-x"></i></button>

            ${carouselHtml}

            <div class="dw-post-body">

                <!-- Author row -->
                <div class="dw-author-row">
                    <div class="dw-author-avatar">
                        ${p.authorAvatar
                            ? `<img src="${p.authorAvatar}" alt="${escHtml(p.authorName)}">`
                            : `<div class="dw-avatar-placeholder">${(p.authorName||'?')[0].toUpperCase()}</div>`}
                    </div>
                    <div class="dw-author-meta">
                        <div class="dw-author-name">${escHtml(p.authorName)}</div>
                        <div class="dw-author-detail">
                            ${p.district ? escHtml(p.district) + ' · ' : ''}
                            <span id="follower-count-${p.authorId}">${followerCount}</span> followers
                            · ${timeAgo(p.timestamp)}
                        </div>
                    </div>
                    <div style="margin-left:auto;display:flex;align-items:center;gap:8px;">
                        ${followBtnHtml}
                        ${deleteBtn}
                    </div>
                </div>

                <!-- Content -->
                <h2 class="dw-post-title">${escHtml(p.title)}</h2>
                <p class="dw-post-text">${escHtml(p.text).replace(/\n/g,'<br>')}</p>

                <!-- Like row -->
                <div class="dw-actions-row">
                    <button class="dw-like-btn ${isLiked ? 'liked' : ''}"
                            id="like-btn-${docId}"
                            onclick="window.toggleLike('${docId}', this)">
                        <i class="${isLiked ? 'ph-fill' : 'ph-bold'} ph-heart"></i>
                        <span>${likes.length}</span>
                    </button>
                    <span class="dw-comment-count-label">
                        <i class="ph-bold ph-chat-circle"></i>
                        <span id="comment-count-${docId}">${comments.length}</span> comments
                    </span>
                </div>

                <!-- Comments -->
                <div class="dw-comments-section">
                    <div class="dw-comment-list" id="comment-list-${docId}">
                        ${commentsHtml}
                    </div>
                    ${me ? `
                    <div class="dw-comment-input-row">
                        <input type="text" id="commentInput-${docId}"
                               class="dw-comment-input"
                               placeholder="Write a comment..."
                               onkeydown="if(event.key==='Enter') window.submitComment('${docId}')">
                        <button class="dw-comment-submit" onclick="window.submitComment('${docId}')">
                            <i class="ph-bold ph-paper-plane-tilt"></i>
                        </button>
                    </div>` : `<div class="dw-no-comments">Log in to comment</div>`}
                </div>

            </div>
        </div>
    `;

    // Open using existing modal system
    if (window.openModal) {
        window.openModal(html);
    } else {
        // Fallback: simple overlay
        let overlay = document.getElementById('diwar-post-overlay');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'diwar-post-overlay';
            overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.7);z-index:9000;display:flex;align-items:center;justify-content:center;padding:20px;overflow-y:auto;';
            overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
            document.body.appendChild(overlay);
        }
        overlay.innerHTML = html;
        overlay.style.display = 'flex';
    }
};

/* ═══════════════════════════════════════════════════
   DELETE POST
═══════════════════════════════════════════════════ */
window.deleteDiwarPost = async function(docId) {
    if (!confirm('Are you sure you want to delete this post?')) return;
    try {
        await deleteDoc(firestoreDoc(db, 'diwar', docId));
        window.closeModal?.();
        window.fetchDiwarPosts();
    } catch(e) {
        alert('Delete failed: ' + e.message);
    }
};

/* ═══════════════════════════════════════════════════
   FEED CARD RENDERER
═══════════════════════════════════════════════════ */
function renderCard(data, docId, currentUid) {
    const images   = (data.images && data.images.length > 0) ? data.images : (data.image ? [data.image] : []);
    const likes    = data.likes || [];
    const comments = data.comments || [];
    const isLiked  = currentUid && likes.includes(currentUid);
    const isOwner  = currentUid && data.authorId === currentUid;

    const imgHtml = images.length > 0
        ? `<div class="diwar-img-thumb" onclick="window.openDiwarPost('${docId}')">
               <img src="${images[0]}" class="diwar-img" alt="Post image" loading="lazy">
               ${images.length > 1 ? `<span class="diwar-img-count"><i class="ph-bold ph-images"></i> ${images.length}</span>` : ''}
           </div>` : '';

    return `
        <div class="diwar-card" data-post-id="${docId}">
            ${imgHtml}
            <div class="diwar-content" onclick="window.openDiwarPost('${docId}')">
                <h2 class="diwar-title">${escHtml(data.title)}</h2>
                <div class="diwar-author">
                    <i class="ph-fill ph-feather"></i>
                    ${escHtml(data.authorName)}
                    ${data.district ? `· <span>${escHtml(data.district)}</span>` : ''}
                    <span style="margin-left:auto;font-weight:400;color:var(--text-muted);">${timeAgo(data.timestamp)}</span>
                </div>
                <p class="diwar-text">${escHtml(data.text).substring(0, 160)}${data.text.length > 160 ? '…' : ''}</p>
            </div>
            <div class="diwar-card-actions" onclick="event.stopPropagation()">
                <button class="dw-card-like ${isLiked ? 'liked' : ''}"
                        onclick="window.toggleLike('${docId}',this)">
                    <i class="${isLiked ? 'ph-fill' : 'ph-bold'} ph-heart"></i>
                    <span id="comment-count-like-${docId}">${likes.length}</span>
                </button>
                <button class="dw-card-comment" onclick="window.openDiwarPost('${docId}')">
                    <i class="ph-bold ph-chat-circle"></i>
                    <span id="comment-count-${docId}">${comments.length}</span>
                </button>
                ${isOwner ? `<button class="dw-card-delete" onclick="window.deleteDiwarPost('${docId}')">
                    <i class="ph-bold ph-trash"></i>
                </button>` : ''}
            </div>
        </div>`;
}

/* ═══════════════════════════════════════════════════
   MAIN FETCH FUNCTION
═══════════════════════════════════════════════════ */
window.fetchDiwarPosts = async function() {
    const grid = document.getElementById('diwarGrid');
    if (!grid) return;

    grid.innerHTML = '<div style="text-align:center;padding:60px;column-span:all;"><div class="spinner"></div></div>';

    try {
        const q    = query(collection(db, 'diwar'), orderBy('timestamp', 'desc'));
        const snap = await getDocs(q);
        const me   = getCurrentUser();
        const uid  = me?.uid || null;

        if (snap.empty) {
            grid.innerHTML = `
                <div style="text-align:center;padding:80px;column-span:all;color:var(--text-muted);">
                    <i class="ph ph-scroll" style="font-size:3rem;color:#ccc;margin-bottom:12px;display:block;"></i>
                    <p>The wall is empty. Be the first to share your story!</p>
                    ${me ? `<button class="primary-btn" style="margin-top:16px;" onclick="window.showAddDiwarModal?.()">
                        <i class="ph-bold ph-pencil-line"></i> Write First Story
                    </button>` : ''}
                </div>`;
            return;
        }

        let html = '';
        snap.forEach(doc => {
            html += renderCard(doc.data(), doc.id, uid);
        });
        grid.innerHTML = html;

    } catch(e) {
        console.error('DIWAR FETCH ERROR:', e);
        grid.innerHTML = `
            <div style="column-span:all;text-align:center;color:red;font-weight:bold;padding:40px;">
                Fetch Error: ${e.message}<br>
                <span style="font-size:0.9rem;font-weight:normal;color:#333;">
                    Check Firestore Rules: <code>allow read, write: if true;</code>
                </span>
            </div>`;
    }
};

/* ═══════════════════════════════════════════════════
   INIT
═══════════════════════════════════════════════════ */
injectWriteButton();
setTimeout(window.fetchDiwarPosts, 800);
document.addEventListener('diwarUpdated', window.fetchDiwarPosts);
