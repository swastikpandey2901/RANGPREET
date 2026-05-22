import { AppState, openModal, closeModal } from './main.js';
import { db, collection, getDocs, doc, updateDoc, getDoc } from './firebase.js';
import { renderKalaMandi } from './kala-mandi.js';

const staticProducts = [];

export let cachedCloudProducts = [];

// ── Semantic alias map for smart search ──
const SEMANTIC_ALIASES = {
    decor:    ['Wall Decor', 'Painting', 'Sculpture', 'Gond Art', 'Madhubani', 'Warli', 'Tanjore', 'Pichwai', 'Pattachitra'],
    decorate: ['Wall Decor', 'Painting', 'Sculpture', 'Gond Art', 'Madhubani', 'Warli', 'Tanjore', 'Pichwai', 'Pattachitra'],
    room:     ['Wall Decor', 'Painting', 'Sculpture', 'Gond Art', 'Madhubani', 'Warli', 'Tanjore', 'Pichwai', 'Pattachitra'],
    home:     ['Wall Decor', 'Painting', 'Sculpture', 'Gond Art', 'Madhubani'],
    gift:     ['Dhokra Art', 'Jewelry', 'Sculpture', 'Terracotta', 'Bamboo'],
    fabric:   ['Chanderi Silk', 'Bagh Print', 'Zari Zardozi', 'Maheshwari', 'Batik'],
    tribal:   ['Gond Art', 'Warli', 'Dhokra Art', 'Pattachitra'],
    mp:       ['Madhya Pradesh'],
    rajasthan:['Rajasthan'],
};

let currentQuery = '';
let searchDebounceTimer = null;

export async function initExplore() {
    renderProducts('');
    fetchCloudProducts();

    // ── Universal search input ──
    const searchInput  = document.getElementById('globalProductSearch');
    const clearBtn     = document.getElementById('searchClearBtn');
    const chipsContainer = document.getElementById('searchChips');

    if (searchInput) {
        searchInput.addEventListener('input', () => {
            clearTimeout(searchDebounceTimer);
            searchDebounceTimer = setTimeout(() => {
                currentQuery = searchInput.value.trim();
                syncChips(currentQuery);
                toggleClearBtn(clearBtn, currentQuery);
                renderProducts(currentQuery);
            }, 220);
        });

        searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                clearSearch(searchInput, clearBtn, chipsContainer);
            }
        });
    }

    if (clearBtn) {
        clearBtn.addEventListener('click', () => clearSearch(searchInput, clearBtn, chipsContainer));
    }

    // ── Quick-search chips ──
    if (chipsContainer) {
        chipsContainer.addEventListener('click', (e) => {
            const chip = e.target.closest('.search-chip');
            if (!chip) return;
            const query = chip.dataset.query || '';
            currentQuery = query;
            if (searchInput) searchInput.value = query;
            syncChips(query);
            toggleClearBtn(clearBtn, query);
            renderProducts(query);
        });
    }

    document.addEventListener('langChanged', () => renderProducts(currentQuery));
    document.addEventListener('cloudProductsUpdated', fetchCloudProducts);
}

function clearSearch(input, clearBtn, chipsContainer) {
    currentQuery = '';
    if (input) input.value = '';
    toggleClearBtn(clearBtn, '');
    syncChips('');
    renderProducts('');
    if (input) input.focus();
}

function toggleClearBtn(btn, query) {
    if (!btn) return;
    btn.classList.toggle('visible', query.length > 0);
}

function syncChips(query) {
    const chips = document.querySelectorAll('.search-chip');
    chips.forEach(c => {
        c.classList.toggle('active', c.dataset.query === query);
    });
}

window.purchaseProduct = async function(id, currentQty) {
    if(!id) {
        alert("Cannot purchase static demo products directly. Please browse custom artisan goods!");
        return;
    }
    const isHi = AppState.lang === 'hi';
    if(confirm(isHi ? "क्या आप पक्का इस उत्पाद को खरीदना चाहते हैं? (यह इन्वेंट्री स्टॉक 1 कम कर देगा)" : "Confirm purchase? (This will decrement inventory stock by 1)")) {
        try {
            const prodRef = doc(db, 'products', id);
            await updateDoc(prodRef, {
                qty: currentQty - 1
            });
            alert(isHi ? "खरीदारी सिम्युलेशन सफल! इन्वेंट्री कम हो गई है।" : "Purchase simulation successful! Inventory decremented.");
            document.dispatchEvent(new CustomEvent('cloudProductsUpdated'));
        } catch(e) {
            console.error(e);
            alert("Error purchasing: " + e.message);
        }
    }
};

async function fetchCloudProducts() {
    try {
        const querySnapshot = await getDocs(collection(db, "products"));
        cachedCloudProducts = [];
        querySnapshot.forEach((doc) => {
            cachedCloudProducts.push({ id: doc.id, ...doc.data() });
        });
        // Expose globally so other modules can always access latest products
        window._cachedProducts = cachedCloudProducts;

        renderProducts(currentQuery);
    } catch (e) {
        console.warn("Could not fetch cloud products right now.", e.message);
    }
}

function renderProducts(query) {
    const grid = document.getElementById('exploreGrid');
    const liveGrid = document.getElementById('liveAuctionGrid');
    const lang = AppState.lang;

    if (grid) grid.innerHTML = '';

    const allProducts = [...staticProducts, ...cachedCloudProducts];
    const exploreProducts = allProducts.filter(p => !p.live);
    const liveProducts    = allProducts.filter(p => p.live);

    // ── Universal search engine ──
    const filteredExplore = searchProducts(exploreProducts, query, lang);

    if (filteredExplore.length === 0 && query.length > 0) {
        if (grid) grid.innerHTML = `
            <div class="search-empty-state">
                <div class="empty-icon">🔍</div>
                <h3>No results for "${escapeHtml(query)}"</h3>
                <p>Try searching by art style, artisan name, state, or material — or try <strong>"decorate my room"</strong>!</p>
            </div>`;
    } else {
        filteredExplore.forEach(p => {
            if (grid) grid.insertAdjacentHTML('beforeend', generateProductCardHtml(p, lang));
        });
    }

    // ── Kala Mandi 3D Room ──
    renderKalaMandi(liveProducts);
}

// ════════════════════════════════════════════
//  SEARCH ENGINE
// ════════════════════════════════════════════
function searchProducts(products, query, lang) {
    if (!query || query.trim() === '') return products;

    const terms = query.toLowerCase().trim().split(/\s+/);

    // Expand semantic aliases
    const expandedTerms = [];
    terms.forEach(t => {
        expandedTerms.push(t);
        if (SEMANTIC_ALIASES[t]) {
            SEMANTIC_ALIASES[t].forEach(alias => expandedTerms.push(alias.toLowerCase()));
        }
    });

    return products.filter(p => {
        const haystack = [
            p.name?.en        || '',
            p.name?.hi        || '',
            p.category?.en    || '',
            p.category?.hi    || '',
            p.artisan?.en     || '',
            p.artisan?.hi     || '',
            p.district        || '',
            p.state           || '',
            p.description?.en || '',
            p.description?.hi || '',
            p.material        || '',
        ].join(' ').toLowerCase();

        // Product matches if EVERY original term (or one of its aliases) appears
        return terms.every(term => {
            const aliases = SEMANTIC_ALIASES[term]
                ? [term, ...SEMANTIC_ALIASES[term].map(a => a.toLowerCase())]
                : [term];
            return aliases.some(a => haystack.includes(a));
        });
    });
}

function escapeHtml(str) {
    return str.replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
}

function generateProductCardHtml(p, lang) {
    const isSoldOut = p.qty !== undefined && p.qty <= 0;
    
    const liveBadge = p.live ? `
        <div class="live-badge" style="background:var(--primary); color:white;">
            <i class="ph-fill ph-storefront"></i> ${lang === 'hi' ? 'कला मंडी' : 'Kala Mandi'}
        </div>` : '';

    const soldOutOverlay = isSoldOut ? `
        <div style="position:absolute; top:0; left:0; width:100%; height:100%; background:rgba(255,255,255,0.7); z-index:2; display:flex; align-items:center; justify-content:center; backdrop-filter:grayscale(1);">
            <div style="background:var(--primary); color:white; padding:8px 20px; font-weight:800; font-size:1.2rem; transform:rotate(-15deg); border: 2px solid white; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">SOLD OUT</div>
        </div>
    ` : '';

    const imgSrc = p.isCustom ? p.image : `assets/${p.image}`;
    
    // Parse Highest Bid array
    let highestBid = parseInt(p.price);
    let topBidderId = null;
    let topBidderName = null;
    if (p.live && p.bids && p.bids.length > 0) {
        p.bids.forEach(b => {
             if (parseInt(b.amount) >= highestBid) {
                 highestBid = parseInt(b.amount);
                 topBidderId = b.uid;
                 topBidderName = b.name;
             }
        });
    }

    // Temporal auction 24hr constraints
    let isActiveAuction = false;
    if (p.live) {
         if (!p.auctionEndTime || Date.now() < p.auctionEndTime) {
             isActiveAuction = true;
         }
    }

    const priceHtml = p.live ? 
        `<div style="font-size: 0.85rem; color: var(--text-muted); font-weight:600;"><i class="ph-bold ph-gavel"></i> ${lang === 'hi'?'वर्तमान बोली':'Highest Bid'}</div>
         <div class="product-price" style="color:#2E5A3E;">₹${highestBid}</div>` 
        : `<div class="product-price">₹${p.price}</div>`;

    let actionBtn;
    const user = JSON.parse(localStorage.getItem('rangpreet_user'));
    
    if (isSoldOut) {
        actionBtn = `<button class="secondary-btn" disabled style="opacity:0.5; cursor:not-allowed;">Sold Out</button>`;
    } else if (p.live) {
        if (isActiveAuction) {
            actionBtn = `<button class="primary-btn" onclick="window.openBiddingModal('${p.id}', ${highestBid})" style="background:#2E5A3E; color:white;">${lang === 'hi' ? 'बोली लगाएं' : 'Place Bid'}</button>`;
        } else {
            if (user && topBidderId === user.uid) {
                 actionBtn = `<button class="primary-btn" style="background:#d4af37; color:black; font-weight:800;" onclick="window.initiateEscrowCheckout('${p.id}', ${highestBid})">Claim Item (Escrow)</button>`;
            } else if (!topBidderId) {
                 actionBtn = `<button class="secondary-btn" disabled style="opacity:0.6; cursor:not-allowed;">Auction Ended (No Bids)</button>`;
            } else {
                 actionBtn = `<button class="secondary-btn" disabled style="opacity:0.6; cursor:not-allowed;">Sold to ${topBidderName}</button>`;
            }
        }
    } else {
        actionBtn = `<button class="primary-btn" onclick="event.stopPropagation(); window.addToCart('${p.id}');" style="padding:10px 20px;display:flex;align-items:center;gap:6px;"><i class="ph-bold ph-shopping-cart" style="font-size:1.1rem;"></i> ${lang === 'hi' ? 'कार्ट में जोड़ें' : 'Add to Cart'}</button>`;
    }

    return `
        <div class="product-card" data-product-id="${p.id || ''}" style="position:relative; cursor:pointer; ${isSoldOut ? 'opacity:0.8;' : ''}">
            ${soldOutOverlay}
            <div class="product-img-container">
                <div class="badge-container">
                    ${liveBadge}
                </div>
                <img src="${imgSrc}" class="product-img" alt="Product">
            </div>
            <div class="product-info">
                <div class="product-category">${p.category[lang]}</div>
                <div class="product-name" title="${p.name[lang]}">${p.name[lang]}</div>
                <div class="product-artisan">
                    <i class="ph-fill ph-map-pin" style="color:var(--primary)"></i>
                    ${p.artisan[lang]}
                    ${p.isPremium ? '<i class="ph-fill ph-seal-check" style="color:#d4af37;" title="Premium Artisan"></i>' : ''}
                    (${p.district}${p.state ? ', ' + p.state : ''})
                    ${p.artisanExp && p.artisanExp !== 'New' ? `<span style="font-size:0.75rem;color:#6A869C;margin-left:4px">• ${p.artisanExp} Years Exp.</span>` : ''}
                </div>
                <div class="product-footer">
                    <div>${priceHtml}</div>
                    ${actionBtn}
                </div>
            </div>
        </div>
    `;
}

window.openBiddingModal = async function(productId, currentMaxBid) {
    const user = JSON.parse(localStorage.getItem('rangpreet_user'));
    if (!user) {
        document.getElementById('loginBtn').click();
        return;
    }

    // Fetch product temporal data for live countdown
    const snap = await getDoc(doc(db, 'products', productId));
    const p = snap.data();
    const endTime = p.auctionEndTime || (Date.now() + 86400000); // fallback 24h

    const lang = AppState.lang;
    const isHi = lang === 'hi';
    const minBid = currentMaxBid + 100;

    // ── Build top-10 leaderboard ──
    const allBids = Array.isArray(p.bids) ? [...p.bids] : [];
    allBids.sort((a, b) => parseInt(b.amount) - parseInt(a.amount));
    const top10 = allBids.slice(0, 10);

    function maskName(name = '') {
        if (!name) return 'Anonymous';
        return name.trim().split(' ').map((part, i) =>
            i === 0 ? part[0].toUpperCase() + '*'.repeat(Math.max(1, part.length - 1))
                    : part[0].toUpperCase() + '***'
        ).join(' ');
    }

    const leaderboardHtml = top10.length > 0 ? `
        <div style="margin-bottom:20px;">
            <div style="font-size:0.78rem;font-weight:700;color:var(--text-muted);letter-spacing:0.1em;text-transform:uppercase;margin-bottom:8px;">
                🏆 ${isHi ? 'शीर्ष बोलीदाता' : 'Top Bidders'}
            </div>
            <div style="border:1px solid var(--border-light);border-radius:12px;overflow:hidden;">
                ${top10.map((bid, i) => {
                    const isMe = bid.uid === user.uid;
                    const rank = ['🥇','🥈','🥉'][i] || `#${i+1}`;
                    return `<div style="display:flex;align-items:center;justify-content:space-between;padding:9px 14px;
                        background:${isMe ? 'rgba(192,90,53,0.08)' : i%2===0 ? 'var(--bg-color)' : 'transparent'};
                        border-bottom:${i < top10.length-1 ? '1px solid var(--border-light)' : 'none'};">
                        <div style="display:flex;align-items:center;gap:10px;">
                            <span style="font-size:1rem;min-width:26px;">${rank}</span>
                            <span style="font-size:0.87rem;font-weight:${isMe?'700':'500'};color:${isMe?'var(--primary)':'var(--text-main)'};">
                                ${maskName(bid.name)}${isMe ? ' <span style="font-size:0.75rem;opacity:0.7;">('+( isHi?'आप':'You')+')</span>' : ''}
                            </span>
                        </div>
                        <span style="font-size:0.93rem;font-weight:700;color:${i===0?'#2E5A3E':'var(--text-main)'};">
                            ₹${parseInt(bid.amount).toLocaleString('en-IN')}
                        </span>
                    </div>`;
                }).join('')}
            </div>
        </div>` : '';

    const bidHtml = `
        <div class="modal-card" style="max-height:88vh;overflow-y:auto;">
            <button class="close-modal" aria-label="Close" onclick="window.closeModal()"><i class="ph ph-x"></i></button>
            <div style="text-align:center;margin-bottom:18px;">
                <div style="display:inline-flex;align-items:center;gap:6px;background:rgba(211,47,47,0.1);color:#D32F2F;padding:6px 12px;border-radius:100px;font-weight:600;font-size:0.85rem;margin-bottom:12px;">
                    <span style="width:8px;height:8px;background:#D32F2F;border-radius:50%;animation:pulse 1s infinite;"></span>
                    ${isHi ? 'लाइव नीलामी' : 'Live Auction'}
                </div>
                <h2 style="font-family:${isHi?'var(--font-heading-hi)':'var(--font-heading-en)'};color:var(--primary);font-size:1.8rem;margin-bottom:14px;">
                    ${isHi ? 'अपनी बोली लगाएं' : 'Place Your Bid'}
                </h2>
                <!-- Timer: Days : Hrs : Min : Sec -->
                <div style="display:flex;justify-content:center;align-items:flex-end;gap:8px;font-family:var(--font-heading-en);">
                    <div style="display:flex;flex-direction:column;align-items:center;">
                        <span id="auctionDays" style="font-size:1.8rem;font-weight:700;color:var(--text-main);">0</span>
                        <span style="font-size:0.62rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.07em;">Days</span>
                    </div>
                    <span style="font-size:1.6rem;font-weight:300;color:var(--text-muted);padding-bottom:18px;">:</span>
                    <div style="display:flex;flex-direction:column;align-items:center;">
                        <span id="auctionHrs" style="font-size:1.8rem;font-weight:700;color:var(--text-main);">00</span>
                        <span style="font-size:0.62rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.07em;">Hrs</span>
                    </div>
                    <span style="font-size:1.6rem;font-weight:300;color:var(--text-muted);padding-bottom:18px;">:</span>
                    <div style="display:flex;flex-direction:column;align-items:center;">
                        <span id="auctionMin" style="font-size:1.8rem;font-weight:700;color:var(--text-main);">00</span>
                        <span style="font-size:0.62rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.07em;">Min</span>
                    </div>
                    <span style="font-size:1.6rem;font-weight:300;color:var(--text-muted);padding-bottom:18px;">:</span>
                    <div style="display:flex;flex-direction:column;align-items:center;">
                        <span id="auctionSec" style="font-size:1.8rem;font-weight:700;color:var(--primary);">00</span>
                        <span style="font-size:0.62rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.07em;">Sec</span>
                    </div>
                </div>
            </div>

            <div style="background:var(--bg-color);border:1px solid var(--border-light);border-radius:12px;padding:16px;margin-bottom:18px;display:flex;justify-content:space-between;align-items:center;">
                <div>
                    <div style="font-size:0.85rem;color:var(--text-muted);">${isHi ? 'वर्तमान उच्चतम बोली' : 'Current Highest Bid'}</div>
                    <div style="font-size:1.5rem;font-weight:700;color:var(--primary);">₹${parseInt(currentMaxBid).toLocaleString('en-IN')}</div>
                </div>
                <div style="text-align:right;">
                    <div style="font-size:0.85rem;color:var(--text-muted);">${isHi ? 'न्यूनतम वृद्धि' : 'Minimum Increment'}</div>
                    <div style="font-weight:600;">₹100</div>
                </div>
            </div>

            ${leaderboardHtml}

            <div class="input-group" style="margin-bottom:18px;">
                <label>${isHi ? 'आपकी बोली राशि (₹)' : 'Your Bid Amount (₹)'}</label>
                <input type="number" class="auth-input" id="bidInput" placeholder="Min. ₹${minBid}" value="${minBid}" min="${minBid}">
            </div>
            <button class="primary-btn" style="width:100%;" onclick="window.submitBid('${productId}',${currentMaxBid})">
                ${isHi ? 'बोली की पुष्टि करें' : 'Confirm Bid'}
            </button>
        </div>
    `;
    openModal(bidHtml);

    // ── Countdown: fires every 1 second ──
    const updateCountdown = () => {
        const rem = endTime - Date.now();
        const daysEl = document.getElementById('auctionDays');
        if (!daysEl) return;
        if (rem <= 0) {
            ['auctionDays','auctionHrs','auctionMin','auctionSec'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.textContent = id === 'auctionDays' ? '0' : '00';
            });
            return;
        }
        const d = Math.floor(rem / 86400000);
        const h = Math.floor((rem / 3600000) % 24);
        const m = Math.floor((rem / 60000) % 60);
        const s = Math.floor((rem / 1000) % 60);
        daysEl.textContent = d;
        document.getElementById('auctionHrs').textContent = String(h).padStart(2,'0');
        document.getElementById('auctionMin').textContent = String(m).padStart(2,'0');
        document.getElementById('auctionSec').textContent = String(s).padStart(2,'0');
    };
    updateCountdown();
    const interval = setInterval(() => {
        if (!document.getElementById('auctionDays')) { clearInterval(interval); return; }
        updateCountdown();
    }, 1000); // ✅ every second — was 60000
};



window.submitBid = async function(productId, currentMaxBid) {
    const amtInput = document.getElementById('bidInput').value;
    const amount = parseInt(amtInput);
    if (!amount || amount < currentMaxBid + 100) {
        alert("Your bid must be at least \u20b9100 incrementally higher than the top bid.");
        return;
    }
    
    const user = JSON.parse(localStorage.getItem('rangpreet_user'));
    if (!user) {
        alert('Please login to place a bid.');
        return;
    }

    try {
        const productRef = doc(db, 'products', productId);
        const snap = await getDoc(productRef);
        if (!snap.exists()) throw new Error("Product not found");
        const p = snap.data();

        // ── Block if auction has expired ──
        if (p.auctionEndTime && Date.now() > p.auctionEndTime) {
            closeModal();
            alert('\u23f0 This auction has already ended. Bidding is closed.');
            return;
        }

        // ── Block the owner from bidding on their own listing ──
        const ownerUid = p.artisanUid || p.uid || p.createdBy;
        if (ownerUid && user.uid === ownerUid) {
            alert('\u26d4 You cannot bid on your own listing.');
            return;
        }
        
        const bids = p.bids || [];
        bids.push({
            uid: user.uid,
            name: user.name,
            amount: amount,
            timestamp: Date.now()
        });
        
        await updateDoc(productRef, { bids: bids });
        closeModal();
        alert(AppState.lang === 'hi' ? `\u20b9${amount} \u0915\u0940 \u092c\u094b\u0932\u0940 \u0938\u092b\u0932\u0924\u093e\u092a\u0942\u0930\u094d\u0935\u0915 \u0926\u0930\u094d\u091c \u0915\u0940 \u0917\u0908!` : `Bid of \u20b9${amount} placed successfully!`);
        fetchCloudProducts(); 
    } catch(e) {
        alert("Failed to place bid: " + e.message);
    }
};

setTimeout(initExplore, 300);
