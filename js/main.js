/*
    RANGप्रीत Main Logic
    Handles state, translation toggle, and common UI interactions.
*/
import './auth.js';
import './checkout.js';
import './products.js';
import './explore.js';
import './dashboard.js';
import './diwar_feed.js';
import './zid.js';
import { initMap } from './map.js';
import { initChatbot } from './chatbot.js';
import { initProductModal } from './product-modal.js';
import './admin.js';
import { db, doc, getDoc, collection, getDocs, updateDoc, addDoc, query, where, onSnapshot, orderBy, writeBatch } from './firebase.js';

initChatbot();      // Kala Bandhu AI
initProductModal(); // Cart drawer + Product modal + AR

// --- Boot Routine: Fetch Map Overrides ---
async function fetchMapOverrides() {
    try {
        const ref = doc(db, 'app_settings', 'state_overrides');
        const snap = await getDoc(ref);
        if (snap.exists() && window.STATE_DATA) {
            const data = snap.data();
            Object.keys(data).forEach(stateCode => {
                if (window.STATE_DATA[stateCode]) {
                    window.STATE_DATA[stateCode].image = data[stateCode];
                }
            });
        }
    } catch(e) {
        console.warn("Could not load dynamic map overrides", e);
    }
}
fetchMapOverrides();

// --- State Management ---
const AppState = {
    lang: 'en', // 'en' or 'hi'
    cart: [],
    drawerOpen: false,
    modalOpen: false
};

// --- DOM Elements ---
const DOM = {
    body: document.body,
    langToggleBtn: document.getElementById('langToggle'),
    langEnText: document.querySelector('.lang-en-text'),
    langHiText: document.querySelector('.lang-hi-text'),
    overlay: document.getElementById('globalOverlay'),
    sideDrawer: document.getElementById('sideDrawer'),
    closeDrawerBtn: document.getElementById('closeDrawerBtn'),
    drawerContent: document.getElementById('drawerContent'),
    modalContainer: document.getElementById('modalContainer'),
    cartBtn: document.getElementById('cartBtn'),
    loginBtn: document.getElementById('loginBtn')
};

// --- Localization Engine ---
function toggleLanguage() {
    AppState.lang = AppState.lang === 'en' ? 'hi' : 'en';
    
    // Update body class for fonts
    DOM.body.className = `lang-${AppState.lang}`;
    
    // Update Toggle UI
    if (AppState.lang === 'en') {
        DOM.langEnText.classList.add('active');
        DOM.langHiText.classList.remove('active');
    } else {
        DOM.langEnText.classList.remove('active');
        DOM.langHiText.classList.add('active');
    }

    // Translate all elements with data-en and data-hi attributes
    const translatableElements = document.querySelectorAll('[data-en][data-hi]');
    translatableElements.forEach(el => {
        // If it's an input placeholder
        if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
            el.placeholder = el.getAttribute(`data-${AppState.lang}`);
        } else {
            // For text content
            el.textContent = el.getAttribute(`data-${AppState.lang}`);
        }
    });

    // Re-render components that are dynamically generated
    document.dispatchEvent(new CustomEvent('langChanged', { detail: { lang: AppState.lang } }));
}

// --- Drawer & Modal Management ---
function openDrawer(htmlContent) {
    DOM.drawerContent.innerHTML = htmlContent;
    DOM.sideDrawer.classList.add('active');
    DOM.overlay.classList.add('active');
    AppState.drawerOpen = true;
    
    // Ensure translations apply to new content
    const translatableElements = DOM.drawerContent.querySelectorAll('[data-en][data-hi]');
    translatableElements.forEach(el => {
        if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
            el.placeholder = el.getAttribute(`data-${AppState.lang}`);
        } else {
            el.textContent = el.getAttribute(`data-${AppState.lang}`);
        }
    });
}

function closeDrawer() {
    DOM.sideDrawer.classList.remove('active');
    if (!AppState.modalOpen) {
        DOM.overlay.classList.remove('active');
    }
    AppState.drawerOpen = false;
    setTimeout(() => {
        if(!AppState.drawerOpen) DOM.drawerContent.innerHTML = '';
    }, 300);
}

function openModal(htmlContent) {
    DOM.modalContainer.innerHTML = htmlContent;
    DOM.modalContainer.classList.add('active');
    DOM.overlay.classList.add('active');
    AppState.modalOpen = true;

    // Apply translations
    const translatableElements = DOM.modalContainer.querySelectorAll('[data-en][data-hi]');
    translatableElements.forEach(el => {
        if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
            el.placeholder = el.getAttribute(`data-${AppState.lang}`);
        } else {
            el.textContent = el.getAttribute(`data-${AppState.lang}`);
        }
    });
}

function closeModal() {
    DOM.modalContainer.classList.remove('active');
    if (!AppState.drawerOpen) {
        DOM.overlay.classList.remove('active');
    }
    AppState.modalOpen = false;
    setTimeout(() => {
        if(!AppState.modalOpen) DOM.modalContainer.innerHTML = '';
    }, 300);
}

// --- Event Listeners ---
DOM.langToggleBtn.addEventListener('click', toggleLanguage);
DOM.closeDrawerBtn.addEventListener('click', closeDrawer);
DOM.overlay.addEventListener('click', () => {
    closeDrawer();
    closeModal();
});

// Close modal when dynamically added close button is clicked
document.addEventListener('click', (e) => {
    if(e.target.closest('.close-modal')) {
        closeModal();
    }
});

// --- Tab Routing logic ---
window.switchView = function(viewId) {
    let focusMap = false;
    if (viewId === 'view-map') {
        viewId = 'view-home';
        focusMap = true;
    } else {
        window.scrollTo({ top: 0, behavior: 'instant' });
    }

    if(document.getElementById('view-home')) document.getElementById('view-home').classList.remove('active');
    if(document.getElementById('view-explore')) document.getElementById('view-explore').classList.remove('active');
    if(document.getElementById('view-live')) document.getElementById('view-live').classList.remove('active');
    if(document.getElementById('view-diwar')) document.getElementById('view-diwar').classList.remove('active');
    if(document.getElementById('view-zid')) document.getElementById('view-zid').classList.remove('active');
    if(document.getElementById('view-dashboard')) document.getElementById('view-dashboard').classList.remove('active');
    if(document.getElementById('view-admin')) document.getElementById('view-admin').classList.remove('active');
    
    if(document.getElementById(viewId)) document.getElementById(viewId).classList.add('active');

    if (focusMap) {
        setTimeout(() => {
            const mapAnchor = document.getElementById('safar-map-anchor');
            if(mapAnchor) mapAnchor.scrollIntoView({ behavior: 'smooth' });
        }, 50);
    }

    // Update active state on nav links
    if(document.getElementById('navHome')) document.getElementById('navHome').classList.remove('active');
    if(document.getElementById('navExplore')) document.getElementById('navExplore').classList.remove('active');
    if(document.getElementById('navLive')) document.getElementById('navLive').classList.remove('active');
    if(document.getElementById('navDiwar')) document.getElementById('navDiwar').classList.remove('active');
    if(document.getElementById('navZid')) document.getElementById('navZid').classList.remove('active');
    
    if(viewId === 'view-home' && document.getElementById('navHome')) document.getElementById('navHome').classList.add('active');
    if(viewId === 'view-explore' && document.getElementById('navExplore')) document.getElementById('navExplore').classList.add('active');
    if(viewId === 'view-live' && document.getElementById('navLive')) document.getElementById('navLive').classList.add('active');
    if(viewId === 'view-diwar' && document.getElementById('navDiwar')) document.getElementById('navDiwar').classList.add('active');
    if(viewId === 'view-zid' && document.getElementById('navZid')) document.getElementById('navZid').classList.add('active');
};

if(document.getElementById('navHome')) document.getElementById('navHome').addEventListener('click', () => window.switchView('view-home'));
if(document.getElementById('navExplore')) document.getElementById('navExplore').addEventListener('click', () => window.switchView('view-explore'));
if(document.getElementById('navLive')) document.getElementById('navLive').addEventListener('click', () => window.switchView('view-live'));
if(document.getElementById('navDiwar')) document.getElementById('navDiwar').addEventListener('click', () => window.switchView('view-diwar'));
if(document.getElementById('navZid')) document.getElementById('navZid').addEventListener('click', () => window.switchView('view-zid'));
if(document.getElementById('navLogo')) document.getElementById('navLogo').addEventListener('click', () => window.switchView('view-home'));

// Hero actions
if(document.getElementById('heroMapBtn')) document.getElementById('heroMapBtn').addEventListener('click', () => window.switchView('view-map'));
if(document.getElementById('heroLiveBtn')) document.getElementById('heroLiveBtn').addEventListener('click', () => window.switchView('view-explore'));
if(document.getElementById('heroScrollDown')) document.getElementById('heroScrollDown').addEventListener('click', () => window.switchView('view-map'));

// End Tab Routing logic


window.toggleNotifications = function() {
    const dropdown = document.getElementById('notifDropdown');
    if(dropdown) {
        dropdown.classList.toggle('active');
    }
};

window.markAllNotifRead = async function() {
    const user = JSON.parse(localStorage.getItem('rangpreet_user'));
    if(!user) return;
    try {
        const q = query(collection(db, 'notifications'), where('uid', '==', user.uid), where('read', '==', false));
        const snap = await getDocs(q);
        const batch = writeBatch(db);
        snap.forEach(d => {
            batch.update(d.ref, { read: true });
        });
        await batch.commit();
    } catch(e) { console.error(e); }
};

let notifUnsubscribe = null;

document.addEventListener('authChanged', (e) => {
    const user = e.detail.user;
    if (notifUnsubscribe) notifUnsubscribe();
    const notifBody = document.getElementById('notifBody');
    const notifBadge = document.getElementById('notifBadge');
    
    if (user && notifBody) {
        const q = query(collection(db, 'notifications'), where('uid', '==', user.uid), orderBy('timestamp', 'desc'));
        notifUnsubscribe = onSnapshot(q, (snapshot) => {
            let html = '';
            let unread = 0;
            if(snapshot.empty) {
                html = `<div style="padding:20px; text-align:center; color:var(--text-muted); font-size:0.85rem;">No new notifications</div>`;
            } else {
                snapshot.forEach(docSnap => {
                    const n = docSnap.data();
                    if(!n.read) unread++;
                    html += `
                        <div class="notif-item ${!n.read ? 'unread' : ''}" onclick="window.markNotifRead('${docSnap.id}')">
                            <div class="notif-icon"><i class="ph-fill ph-bell-ringing"></i></div>
                            <div class="notif-content">
                                <h4>${n.title}</h4>
                                <p>${n.message}</p>
                                <div class="notif-time">Just now</div>
                            </div>
                        </div>
                    `;
                });
            }
            notifBody.innerHTML = html;
            if(unread > 0) {
                notifBadge.textContent = unread;
                notifBadge.style.display = 'flex';
            } else {
                notifBadge.style.display = 'none';
            }
        });
    } else {
        if(notifBadge) notifBadge.style.display = 'none';
        if(notifBody) notifBody.innerHTML = `<div style="padding:20px; text-align:center; color:var(--text-muted); font-size:0.85rem;">Log in to see notifications</div>`;
    }
});

window.markNotifRead = async function(id) {
    try {
        await updateDoc(doc(db, 'notifications', id), { read: true });
    } catch(e) {}
};

async function resolveEndedAuctions() {
    try {
        const q = query(collection(db, 'products'), where('live', '==', true));
        const snap = await getDocs(q);
        const now = Date.now();
        
        for (const docRef of snap.docs) {
            const p = docRef.data();
            if (p.auctionEndTime && now > p.auctionEndTime && !p.resolved) {
                let topBidder = null;
                if (p.bids && p.bids.length > 0) {
                    p.bids.sort((a, b) => b.amount - a.amount);
                    topBidder = p.bids[0];
                }
                
                await updateDoc(doc(db, 'products', docRef.id), { resolved: true });
                
                if (topBidder) {
                    const prodName = typeof p.name === 'object' ? p.name.en : p.name;
                    await addDoc(collection(db, 'notifications'), {
                        uid: topBidder.uid,
                        title: '🎉 You won the Auction!',
                        message: `Congratulations! You had the highest bid (₹${topBidder.amount.toLocaleString('en-IN')}) for ${prodName}.`,
                        timestamp: now,
                        read: false,
                        productId: docRef.id
                    });
                    
                    console.log(`[Mock SMS 📱 -> ${topBidder.name}]: You won the Kala Mandi auction for ${prodName}! Amount: ₹${topBidder.amount}`);
                    console.log(`[Mock Email 📧 -> ${topBidder.name}]: Subject: Action required - Claim your winning auction! Body: You won ${prodName}. Proceed to your dashboard to claim.`);
                    
                    const localUser = JSON.parse(localStorage.getItem('rangpreet_user'));
                    if(localUser && localUser.uid === topBidder.uid) {
                        setTimeout(() => {
                            let customMsg = document.createElement('div');
                            customMsg.innerHTML = `<div style="position:fixed; bottom:20px; right:20px; background:#111; color:white; padding:15px; border-radius:12px; z-index:9999; box-shadow:0 10px 30px rgba(0,0,0,0.5); font-family:var(--font-body); display:flex; align-items:center; gap:10px; animation:slideUp 0.3s ease;"><i class="ph-fill ph-device-mobile" style="color:var(--primary); font-size:1.5rem;"></i> <div><strong style="color:var(--primary);">SMS Alert</strong><div style="font-size:0.8rem;">You won the auction: ${prodName}</div></div><button onclick="this.parentElement.remove()" style="background:transparent; border:none; color:white; font-size:1.2rem; cursor:pointer; margin-left:10px;">&times;</button></div>`;
                            document.body.appendChild(customMsg);
                            setTimeout(() => customMsg.remove(), 7000);
                        }, 2000);
                    }
                }
            }
        }
    } catch(e) { console.error('Resolved Auction Error:', e); }
}

setTimeout(resolveEndedAuctions, 2000);

// Export functions for other scripts to use
export { AppState, toggleLanguage, openDrawer, closeDrawer, openModal, closeModal };

// --- Global Lightbox Logic ---
window.openLightbox = function(src) {
    const lightbox = document.getElementById('globalLightbox');
    const img = document.getElementById('lightboxImg');
    if (lightbox && img && src) {
        img.src = src;
        lightbox.classList.add('active');
    }
};

window.closeLightbox = function() {
    const lightbox = document.getElementById('globalLightbox');
    if (lightbox) {
        lightbox.classList.remove('active');
        setTimeout(() => {
            document.getElementById('lightboxImg').src = '';
        }, 300);
    }
};

// Global listener to capture image clicks inside ANY modal
document.addEventListener('click', (e) => {
    // Check if clicked element is an image inside a modal-card
    if (e.target.tagName === 'IMG' && e.target.closest('.modal-card')) {
        // Exclude specific UI images like small avatars if needed, otherwise open
        if (!e.target.closest('.dw-author-avatar') && !e.target.classList.contains('product-img-thumb')) {
            window.openLightbox(e.target.src);
        }
    }
});

