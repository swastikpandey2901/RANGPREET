// ══════════════════════════════════════════════════════════════
//  KALA MANDI — 3D Auction Room Experience
//  Replaces the standard grid with an immersive single-product
//  display: arrow navigation + click-to-bid modal
// ══════════════════════════════════════════════════════════════

import { db, doc, updateDoc, arrayUnion, getDoc } from './firebase.js';
import { openModal, closeModal, AppState } from './main.js';

let roomProducts  = [];   // live auction products
let currentIndex  = 0;    // which product is on stage
let auctionTimers = {};    // countdown interval refs per product id

// ── Entry: called from explore.js when liveProducts are ready
export function renderKalaMandi(liveProducts) {
    roomProducts = liveProducts;
    buildRoom();
}

// ── Build the entire room DOM ──────────────────────────────────
function buildRoom() {
    const container = document.getElementById('view-live');
    if (!container) return;

    if (roomProducts.length === 0) {
        container.innerHTML = `
            <div class="kala-room">
                <div class="kala-room-header">
                    <div class="kala-room-title">
                        <span class="kala-room-live-dot"></span>
                        कला मंडी &mdash; Live Auction Room
                    </div>
                    <div class="kala-room-counter">NO LIVE LOTS</div>
                </div>
                <div class="kala-room-floor"></div>
                <div class="kala-empty">
                    <i class="ph ph-storefront"></i>
                    <h3>Auction Floor Empty</h3>
                    <p>No live lots right now. Artisans will drop new pieces soon — check back!</p>
                </div>
            </div>`;
        return;
    }

    container.innerHTML = `
        <div class="kala-room" id="kalaRoom">
            <!-- Room top header bar -->
            <div class="kala-room-header">
                <div class="kala-room-title">
                    <span class="kala-room-live-dot"></span>
                    कला मंडी &mdash; Live Auction
                </div>
                <div class="kala-room-counter" id="kalaCounter">
                    LOT 1 OF ${roomProducts.length}
                </div>
            </div>

            <!-- Floor boards -->
            <div class="kala-room-floor"></div>

            <!-- Left arrow -->
            <button class="kala-nav-btn kala-nav-prev" id="kalaPrev" onclick="window.kalaNavigate(-1)" title="Previous">
                <i class="ph-bold ph-caret-left"></i>
            </button>

            <!-- Right arrow -->
            <button class="kala-nav-btn kala-nav-next" id="kalaNext" onclick="window.kalaNavigate(1)" title="Next">
                <i class="ph-bold ph-caret-right"></i>
            </button>

            <!-- Stage (artwork + pedestal) -->
            <div class="kala-stage" id="kalaStage">
                <!-- content injected by renderStage() -->
            </div>

            <!-- Dot nav -->
            <div class="kala-dots" id="kalaDots"></div>
        </div>`;

    renderStage(0, null);
    renderDots();
    updateNavButtons();

    // Keyboard support
    document.addEventListener('keydown', handleKeyNav);
}

// ── Render current product on the stage ──────────────────────
function renderStage(index, direction) {
    const stage  = document.getElementById('kalaStage');
    if (!stage) return;

    const p      = roomProducts[index];
    const lang   = AppState.lang;
    const name   = (p.name?.en || p.name || 'Artwork');
    const price  = p.price || '0';
    const bids   = p.bids || [];
    const topBid = bids.length ? Math.max(...bids.map(b => parseFloat(b.amount))) : parseFloat(price);
    const bidCount = bids.length;

    // Direction-aware slide classes
    if (direction === 'left') {
        stage.classList.add('slide-out-left');
    } else if (direction === 'right') {
        stage.classList.add('slide-out-right');
    }

    const doRender = () => {
        stage.classList.remove('slide-out-left', 'slide-out-right', 'slide-in-left', 'slide-in-right');

        stage.innerHTML = `
            <!-- Artwork Frame -->
            <div class="kala-artwork-frame" onclick="window.kalaOpenBidModal(${index})" title="Click to Bid">
                <img src="${p.image}" alt="${name}" loading="lazy">
                <div class="kala-bid-badge">
                    <i class="ph-bold ph-gavel"></i> ${bidCount} BID${bidCount !== 1 ? 'S' : ''}
                </div>
                <div class="kala-click-hint">TAP TO BID</div>
            </div>

            <!-- Pedestal -->
            <div class="kala-pedestal">
                <div class="kala-pedestal-top"></div>
                <div class="kala-pedestal-plate">
                    <div class="kala-pedestal-name">${name}</div>
                    <div class="kala-pedestal-price">₹${Number(topBid).toLocaleString('en-IN')} current</div>
                </div>
                <div class="kala-pedestal-stem"></div>
                <div class="kala-pedestal-base"></div>
            </div>`;

        // Slide in from opposite side
        if (direction === 'left') {
            stage.classList.add('slide-in-left');
        } else if (direction === 'right') {
            stage.classList.add('slide-in-right');
        }

        // Update counter
        const counter = document.getElementById('kalaCounter');
        if (counter) counter.textContent = `LOT ${index + 1} OF ${roomProducts.length}`;

        // Update dots
        document.querySelectorAll('.kala-dot').forEach((d, i) => {
            d.classList.toggle('active', i === index);
        });
    };

    // Wait for slide-out then render
    if (direction) {
        setTimeout(doRender, 300);
    } else {
        doRender();
    }
}

// ── Dot indicators ────────────────────────────────────────────
function renderDots() {
    const dotsEl = document.getElementById('kalaDots');
    if (!dotsEl) return;
    dotsEl.innerHTML = roomProducts.map((_, i) =>
        `<div class="kala-dot ${i === 0 ? 'active' : ''}" onclick="window.kalaGoTo(${i})" title="Lot ${i+1}"></div>`
    ).join('');
}

// ── Navigation ────────────────────────────────────────────────
window.kalaNavigate = function(dir) {
    const newIndex = currentIndex + dir;
    if (newIndex < 0 || newIndex >= roomProducts.length) return;

    const direction = dir > 0 ? 'left' : 'right';
    currentIndex = newIndex;
    renderStage(currentIndex, direction);
    updateNavButtons();
};

window.kalaGoTo = function(index) {
    if (index === currentIndex) return;
    const direction = index > currentIndex ? 'left' : 'right';
    currentIndex = index;
    renderStage(currentIndex, direction);
    updateNavButtons();
};

function updateNavButtons() {
    const prev = document.getElementById('kalaPrev');
    const next = document.getElementById('kalaNext');
    if (prev) prev.disabled = currentIndex === 0;
    if (next) next.disabled = currentIndex === roomProducts.length - 1;
}

function handleKeyNav(e) {
    const liveView = document.getElementById('view-live');
    if (!liveView || !liveView.classList.contains('active')) return;
    if (e.key === 'ArrowLeft')  window.kalaNavigate(-1);
    if (e.key === 'ArrowRight') window.kalaNavigate(1);
}

// ══════════════════════════════════════════════════════════════
//  BID MODAL — Full details + live countdown + place bid
// ══════════════════════════════════════════════════════════════
window.kalaOpenBidModal = async function(index) {
    const p     = roomProducts[index];
    const pId   = p.id;
    const bids  = p.bids || [];
    const lang  = AppState.lang;
    const name  = p.name?.en || p.name || 'Artwork';
    const price = parseFloat(p.price || 0);
    const topBid = bids.length ? Math.max(...bids.map(b => parseFloat(b.amount))) : price;
    const minNext = Math.ceil(topBid * 1.05); // 5% increment

    // Sort bids descending
    const sortedBids = [...bids].sort((a, b) => parseFloat(b.amount) - parseFloat(a.amount));

    // Timer calc
    const endTime     = p.auctionEndTime || (Date.now() + 24 * 3600000);
    const timeLeftStr = getTimeLeft(endTime);
    const isEnded     = Date.now() > endTime;

    // Winner check
    const user       = JSON.parse(localStorage.getItem('rangpreet_user'));
    const isWinner   = !isEnded && false; // will re-check on end
    const isAuctionWon = isEnded && p.winnerId && user && p.winnerId === user.uid;

    // Bid history HTML
    const bidHistoryHtml = sortedBids.length
        ? sortedBids.slice(0, 8).map((b, i) => `
            <div class="bid-history-row ${i === 0 ? 'top-bid' : ''}">
                <span>${b.bidderName || 'Anonymous'}</span>
                <span>₹${Number(b.amount).toLocaleString('en-IN')}</span>
            </div>`).join('')
        : `<div class="bid-history-row"><span>No bids yet — be the first!</span></div>`;

    const modalHtml = `
        <div class="bid-detail-card">

            <!-- Hero Image -->
            <div class="bid-detail-hero">
                <img src="${p.image}" alt="${name}">
                <div class="bid-detail-hero-overlay"></div>
                <div class="bid-detail-badge"><i class="ph-bold ph-gavel"></i> LIVE AUCTION</div>
                <button class="bid-detail-close" onclick="window.closeModal()">
                    <i class="ph-bold ph-x"></i>
                </button>
            </div>

            <!-- Body -->
            <div class="bid-detail-body">
                <div class="bid-detail-title">${name}</div>
                <div class="bid-detail-meta">
                    <span><i class="ph ph-user-circle"></i> ${p.artisan?.en || p.artisan || 'Artisan'}</span>
                    <span><i class="ph ph-map-pin"></i> ${p.state || ''}</span>
                    <span><i class="ph ph-palette"></i> ${p.category?.en || p.category || ''}</span>
                </div>

                <!-- Price + Timer -->
                <div class="bid-price-row">
                    <div>
                        <div class="bid-current-price-label">Current Bid</div>
                        <div class="bid-current-price-value" id="bidLivePrice">₹${Number(topBid).toLocaleString('en-IN')}</div>
                    </div>
                    <div class="bid-timer">
                        <div class="bid-timer-label">Ends In</div>
                        <div class="bid-timer-value" id="bidCountdown">${isEnded ? 'ENDED' : timeLeftStr}</div>
                    </div>
                </div>

                <!-- Bid History -->
                <div class="bid-history-title">Bid History</div>
                <div class="bid-history-list" id="bidHistoryList">
                    ${bidHistoryHtml}
                </div>

                <!-- Winner / Place Bid -->
                ${isAuctionWon ? `
                    <div class="bid-winner-banner">
                        🏆 Congratulations! You won this auction!
                    </div>
                    <button class="bid-submit-btn" style="width:100%;" onclick="window.checkoutWonItem('${pId}', ${topBid})">
                        <i class="ph-bold ph-credit-card"></i> Pay & Checkout — ₹${Number(topBid).toLocaleString('en-IN')}
                    </button>
                ` : isEnded ? `
                    <div style="text-align:center; color:rgba(212,175,55,0.5); padding:14px; font-size:0.85rem;">
                        This auction has ended.
                    </div>
                ` : user ? `
                    <div class="bid-input-row">
                        <input type="number"
                            id="bidAmountInput"
                            class="bid-input"
                            placeholder="Min ₹${minNext.toLocaleString('en-IN')}"
                            min="${minNext}"
                            step="50">
                        <button class="bid-submit-btn" id="placeBidBtn"
                            onclick="window.kalaPlaceBid('${pId}', ${index}, ${minNext})">
                            <i class="ph-bold ph-gavel"></i> Place Bid
                        </button>
                    </div>
                    <div id="bidMsg" style="font-size:0.78rem; margin-top:8px; min-height:18px; text-align:center;"></div>
                ` : `
                    <div style="text-align:center; padding:14px;">
                        <p style="color:rgba(212,175,55,0.6); margin-bottom:10px;">Login to place a bid</p>
                        <button class="bid-submit-btn" onclick="window.showAuthModal(); window.closeModal();">Login / Register</button>
                    </div>
                `}
            </div>
        </div>`;

    openModal(modalHtml);

    // Live countdown timer
    if (!isEnded) {
        if (auctionTimers[pId]) clearInterval(auctionTimers[pId]);
        auctionTimers[pId] = setInterval(() => {
            const el = document.getElementById('bidCountdown');
            if (!el) { clearInterval(auctionTimers[pId]); return; }
            const remaining = getTimeLeft(endTime);
            if (remaining === 'ENDED') {
                el.textContent = 'ENDED';
                el.style.color = '#D32F2F';
                clearInterval(auctionTimers[pId]);
            } else {
                el.textContent = remaining;
            }
        }, 1000);
    }
};

// ── Place Bid ─────────────────────────────────────────────────
window.kalaPlaceBid = async function(productId, index, minBid) {
    const user    = JSON.parse(localStorage.getItem('rangpreet_user'));
    const input   = document.getElementById('bidAmountInput');
    const msg     = document.getElementById('bidMsg');
    const btn     = document.getElementById('placeBidBtn');
    const amount  = parseFloat(input?.value);

    if (!user) { if(msg) msg.textContent = 'Please login first.'; return; }
    if (!amount || amount < minBid) {
        if(msg) { msg.style.color = '#ff8c42'; msg.textContent = `Minimum bid is ₹${minBid.toLocaleString('en-IN')}`; }
        return;
    }

    try {
        btn.disabled = true;
        btn.innerHTML = '<i class="ph-fill ph-spinner-gap ph-spin"></i> Placing...';

        const newBid = {
            userId:     user.uid,
            bidderName: user.name || 'Anonymous',
            amount:     amount,
            timestamp:  Date.now()
        };

        await updateDoc(doc(db, 'products', productId), {
            bids:  arrayUnion(newBid),
            price: String(amount)   // update displayed price to current top
        });

        // Update local cache
        if (!roomProducts[index].bids) roomProducts[index].bids = [];
        roomProducts[index].bids.push(newBid);
        roomProducts[index].price = String(amount);

        if(msg) { msg.style.color = '#4caf50'; msg.textContent = `✅ Bid of ₹${amount.toLocaleString('en-IN')} placed!`; }

        // Refresh bid list in modal
        const histList = document.getElementById('bidHistoryList');
        const livePriceEl = document.getElementById('bidLivePrice');
        if (livePriceEl) livePriceEl.textContent = `₹${Number(amount).toLocaleString('en-IN')}`;
        if (histList) {
            histList.insertAdjacentHTML('afterbegin', `
                <div class="bid-history-row top-bid">
                    <span>${user.name || 'You'}</span>
                    <span>₹${Number(amount).toLocaleString('en-IN')}</span>
                </div>`);
        }

        // Refresh pedestal price on stage
        const pedestalPrice = document.querySelector('.kala-pedestal-price');
        if (pedestalPrice) pedestalPrice.textContent = `₹${Number(amount).toLocaleString('en-IN')} current`;

        btn.disabled = false;
        btn.innerHTML = '<i class="ph-bold ph-gavel"></i> Bid Again';
        input.value = '';

    } catch(e) {
        if(msg) { msg.style.color = '#D32F2F'; msg.textContent = 'Error: ' + e.message; }
        btn.disabled = false;
        btn.innerHTML = '<i class="ph-bold ph-gavel"></i> Place Bid';
    }
};

// ── Checkout won item ──────────────────────────────────────────
window.checkoutWonItem = function(productId, amount) {
    closeModal();
    const p = roomProducts.find(x => x.id === productId);
    if (p && window.showCheckoutDrawer) window.showCheckoutDrawer(p, amount);
};

// ── Helpers ────────────────────────────────────────────────────
function getTimeLeft(endTime) {
    const diff = endTime - Date.now();
    if (diff <= 0) return 'ENDED';
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
}

// ── Expose for explore.js ─────────────────────────────────────
window.renderKalaMandi = renderKalaMandi;
