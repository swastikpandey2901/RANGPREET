/**
 * product-modal.js
 * Handles: Product detail modal, cart drawer, AR try-on
 */

// Removed circular import from explore.js
// We use window._cachedProducts which is populated asyncly by explore.js

/* ══════════════════════════════════════════════
   CART STATE
══════════════════════════════════════════════ */
let cart = [];
try {
    const stored = localStorage.getItem('rangpreet_cart');
    cart = stored ? JSON.parse(stored) : [];
    if (!Array.isArray(cart)) cart = [];
} catch (e) {
    console.warn("Cleared corrupted cart data.");
    cart = [];
}

function saveCart() {
    localStorage.setItem('rangpreet_cart', JSON.stringify(cart));
}

function updateBadge() {
    const badge = document.querySelector('.cart-badge');
    if (badge) badge.textContent = cart.length;
}

/* ══════════════════════════════════════════════
   ADD TO CART (global, called from product cards)
══════════════════════════════════════════════ */
window.addToCart = function(productId) {
    const products = window._cachedProducts || [];
    const p = products.find(x => x.id === productId);
    if (!p) return;

    // Avoid duplicates — bump qty instead
    const existing = cart.find(c => c.id === productId);
    if (existing) {
        existing.qty = (existing.qty || 1) + 1;
    } else {
        cart.push({
            id: p.id,
            name: p.name?.en || p.name || 'Item',
            artisan: p.artisan?.en || p.artisan || '',
            price: p.price,
            image: p.isCustom ? p.image : `assets/${p.image}`,
            qty: 1
        });
    }
    saveCart();
    updateBadge();
    showCartToast(p.name?.en || p.name || 'Item', p.price);
};

function showCartToast(name, price) {
    let toast = document.getElementById('cart-toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'cart-toast';
        toast.style.cssText = `
            position:fixed; bottom:90px; left:50%; transform:translateX(-50%);
            background:#2E5A3E; color:#fff; padding:10px 20px; border-radius:30px;
            font-size:0.85rem; font-weight:700; z-index:9999;
            display:flex; align-items:center; gap:8px;
            box-shadow:0 6px 20px rgba(0,0,0,0.2);
            opacity:0; transition:opacity 0.25s ease; white-space:nowrap;
        `;
        document.body.appendChild(toast);
    }
    const priceStr = price ? ` • ₹${price}` : '';
    toast.innerHTML = `<i class="ph-bold ph-check-circle"></i> Added: ${name}${priceStr}`;
    toast.style.opacity = '1';
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { toast.style.opacity = '0'; }, 2800);
}

/* ══════════════════════════════════════════════
   CART DRAWER
══════════════════════════════════════════════ */
function buildCartDrawer() {
    // Backdrop
    const backdrop = document.createElement('div');
    backdrop.id = 'cart-drawer-backdrop';
    backdrop.addEventListener('click', () => window.closeCartDrawer());
    document.body.appendChild(backdrop);

    // Drawer
    const drawer = document.createElement('div');
    drawer.id = 'cart-drawer';
    drawer.innerHTML = `
        <div class="cd-header">
            <h3><i class="ph-bold ph-shopping-cart"></i> Your Cart</h3>
            <button class="cd-close" onclick="window.closeCartDrawer()"><i class="ph ph-x"></i></button>
        </div>
        <div class="cd-items" id="cd-items-list"></div>
        <div class="cd-footer" id="cd-footer"></div>
    `;
    document.body.appendChild(drawer);
}

window.openCartDrawer = function() {
    renderCartDrawer();
    document.getElementById('cart-drawer').classList.add('open');
    document.getElementById('cart-drawer-backdrop').classList.add('open');
};

window.closeCartDrawer = function() {
    document.getElementById('cart-drawer')?.classList.remove('open');
    document.getElementById('cart-drawer-backdrop')?.classList.remove('open');
};

function renderCartDrawer() {
    const list   = document.getElementById('cd-items-list');
    const footer = document.getElementById('cd-footer');
    if (!list) return;

    if (cart.length === 0) {
        list.innerHTML = `
            <div class="cd-empty">
                <i class="ph ph-shopping-bag-open"></i>
                <h3>Cart is empty</h3>
                <p style="font-size:0.85rem;">Discover unique crafts in Khoj-e-Kala</p>
            </div>
        `;
        footer.innerHTML = '';
        return;
    }

    list.innerHTML = cart.map((item, i) => `
        <div class="cd-item">
            <img class="cd-item-img" src="${item.image}" alt="${item.name}" onerror="this.src='assets/placeholder.jpg'">
            <div class="cd-item-info">
                <div class="cd-item-name">${item.name}</div>
                <div class="cd-item-sub">${item.artisan} • Qty: ${item.qty || 1}</div>
                <div class="cd-item-price">₹${item.price}</div>
            </div>
            <button class="cd-item-remove" onclick="window.removeFromCart(${i})">
                <i class="ph ph-trash"></i>
            </button>
        </div>
    `).join('');

    const total = cart.reduce((sum, item) => sum + (parseInt(item.price) || 0) * (item.qty || 1), 0);
    footer.innerHTML = `
        <div class="cd-total">
            <span>Total</span>
            <span>₹${total.toLocaleString('en-IN')}</span>
        </div>
        <button class="cd-checkout-btn" onclick="if(window.initiateGenericCheckout) window.initiateGenericCheckout();">
            <i class="ph-bold ph-lock-key"></i> Proceed to Secure Checkout
        </button>
    `;
}

window.removeFromCart = function(index) {
    cart.splice(index, 1);
    saveCart();
    updateBadge();
    renderCartDrawer();
};

/* ══════════════════════════════════════════════
   PRODUCT DETAIL MODAL (click on card)
══════════════════════════════════════════════ */
function buildProductModal() {
    const overlay = document.createElement('div');
    overlay.id = 'product-modal-overlay';
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) window.closeProductModal();
    });
    overlay.innerHTML = `
        <div id="product-modal-card">
            <button class="pm-close" onclick="window.closeProductModal()">
                <i class="ph ph-x"></i>
            </button>
            <div class="pm-gallery">
                <img id="pm-main-img" class="pm-main-img" src="" alt="">
            </div>
            <div class="pm-thumbs" id="pm-thumbs"></div>
            <div class="pm-body" id="pm-body"></div>
        </div>
    `;
    document.body.appendChild(overlay);
}

window.openProductModal = function(productId) {
    // Try window global set by explore.js
    const pool = window._cachedProducts || [];

    const p = pool.find(x => x.id === productId);
    if (!p) {
        console.warn('[ProductModal] Product not found in cache:', productId, 'Pool size:', pool.length);
        return;
    }

    const lang = document.documentElement.lang || 'en';
    const name     = p.name?.en || p.name || 'Artwork';
    const artisan  = p.artisan?.en || p.artisan || '';
    const category = p.category?.en || p.category || '';
    const desc     = p.description?.en || p.description || p.desc?.en || p.desc
                     || `A beautiful piece of traditional Indian art crafted with love by ${artisan}.`;
    const price    = p.price || 0;
    const district = p.district || '';

    const AR_CATEGORIES = ['Gond Painting', 'Dhokra Art', 'Clay Art', 'Sculpture', 'Painting', 'Wall Decor', 'Pattachitra', 'Warli Painting', 'Thangka Painting', 'Madhubani (Mithila)', 'Kangra Miniature Painting', 'Phad Painting', 'Pichwai', 'Pithora Painting', 'Tanjore Painting', 'Cheriyal Scroll Painting'];
    const isARSupported = AR_CATEGORIES.some(cat => category.includes(cat)) || category.toLowerCase().includes('painting') || category.toLowerCase().includes('art') || category.toLowerCase().includes('decor');


    // Build images array (support multiple photos)
    const primaryImg = p.isCustom ? p.image : `assets/${p.image}`;
    const extraImgs  = Array.isArray(p.images) ? p.images.map(img => p.isCustom ? img : `assets/${img}`) : [];
    const allImages  = [primaryImg, ...extraImgs];

    // Main image
    const mainImg = document.getElementById('pm-main-img');
    mainImg.src = allImages[0];
    mainImg.alt = name;

    // Thumbnails (only if > 1 image)
    const thumbsEl = document.getElementById('pm-thumbs');
    if (allImages.length > 1) {
        thumbsEl.style.display = 'flex';
        thumbsEl.innerHTML = allImages.map((src, i) => `
            <img class="pm-thumb ${i === 0 ? 'active' : ''}" 
                 src="${src}" 
                 onclick="window.switchModalImg(this,'${src}')"
                 alt="Photo ${i+1}">
        `).join('');
    } else {
        thumbsEl.style.display = 'none';
    }

    // Body content
    const isSoldOut = p.qty !== undefined && p.qty <= 0;
    document.getElementById('pm-body').innerHTML = `
        <div class="pm-category">${category}</div>
        <div class="pm-name">${name}</div>
        <div class="pm-artisan-row">
            <i class="ph-fill ph-map-pin"></i>
            <span>${artisan}</span>
            ${district ? `<span>• ${district}${p.state ? ', ' + p.state : ''}</span>` : ''}
            ${p.artisanExp && p.artisanExp !== 'New' ? `<span>• ${p.artisanExp} yrs exp.</span>` : ''}
            ${p.isPremium ? `<i class="ph-fill ph-seal-check" style="color:#d4af37;" title="Premium Artisan"></i>` : ''}
        </div>
        <div class="pm-price-row">
            <div class="pm-price">₹${parseInt(price).toLocaleString('en-IN')} <span>incl. all taxes</span></div>
        </div>
        <div class="pm-desc-label">Artisan's Note</div>
        <div class="pm-desc">"${desc}"</div>
        <div class="pm-details-grid">
            ${p.material   ? `<div class="pm-detail-chip"><i class="ph ph-palette"></i> ${p.material}</div>` : ''}
            ${p.technique  ? `<div class="pm-detail-chip"><i class="ph ph-paint-brush"></i> ${p.technique}</div>` : ''}
            ${p.dimensions ? `<div class="pm-detail-chip"><i class="ph ph-ruler"></i> ${p.dimensions}</div>` : ''}
            ${p.weight     ? `<div class="pm-detail-chip"><i class="ph ph-scales"></i> ${p.weight}</div>` : ''}
            <div class="pm-detail-chip"><i class="ph ph-truck"></i> Free Delivery</div>
            <div class="pm-detail-chip"><i class="ph ph-arrow-counter-clockwise"></i> Easy Returns</div>
        </div>
        <div class="pm-actions">
            ${p.live
                ? (() => {
                    // Live auction — show Place Bid only if still active
                    const bids = Array.isArray(p.bids) ? p.bids : [];
                    const currentMaxBid = bids.length > 0
                        ? Math.max(...bids.map(b => parseInt(b.amount) || 0))
                        : (parseInt(p.price) || 0);
                    const isExpired = p.auctionEndTime && Date.now() > p.auctionEndTime;
                    const localUser = JSON.parse(localStorage.getItem('rangpreet_user'));
                    const ownerUid = p.artisanUid || p.uid || p.createdBy;
                    const isOwner = localUser && ownerUid && localUser.uid === ownerUid;
                    if (isExpired) {
                        return `<button class="pm-btn-cart" disabled style="opacity:0.55;cursor:not-allowed;background:#888;"><i class="ph-bold ph-gavel"></i> Auction Ended</button>`;
                    } else if (isOwner) {
                        return `<button class="pm-btn-cart" disabled style="opacity:0.55;cursor:not-allowed;background:#888;"><i class="ph-bold ph-prohibit"></i> Cannot Bid Own Listing</button>`;
                    }
                    return `<button class="pm-btn-cart" style="background:var(--primary);"
                                onclick="window.closeProductModal(); window.openBiddingModal('${p.id}', ${currentMaxBid});">
                                <i class="ph-bold ph-gavel"></i> Place Bid
                            </button>`;
                  })()
                : isSoldOut
                    ? `<button class="pm-btn-cart" disabled style="opacity:0.5;cursor:not-allowed;">Sold Out</button>`
                    : `<button class="pm-btn-cart" onclick="window.addToCart('${p.id}'); window.closeProductModal();">
                           <i class="ph-bold ph-shopping-cart"></i> Add to Cart
                       </button>`
            }
        </div>
    `;


    document.getElementById('product-modal-overlay').classList.add('open');
    document.body.style.overflow = 'hidden';
};

window.closeProductModal = function() {
    document.getElementById('product-modal-overlay')?.classList.remove('open');
    document.body.style.overflow = '';
};

window.switchModalImg = function(thumb, src) {
    document.getElementById('pm-main-img').src = src;
    document.querySelectorAll('.pm-thumb').forEach(t => t.classList.remove('active'));
    thumb.classList.add('active');
};

/* ══════════════════════════════════════════════
   AR FEATURE — Camera + Draggable Art Overlay
══════════════════════════════════════════════ */
let arStream = null;

function buildARModal() {
    const modal = document.createElement('div');
    modal.id = 'ar-modal';
    modal.innerHTML = `
        <div class="ar-hint" id="ar-hint">📍 Drag the artwork to place it on your wall</div>
        <video id="ar-video" autoplay playsinline muted></video>
        <img id="ar-art-overlay" src="" alt="Art">
        <div class="ar-controls">
            <button class="ar-ctrl-btn ar-size-btn" onclick="window.arResize(-20)">
                <i class="ph-bold ph-minus-circle"></i> Smaller
            </button>
            <button class="ar-ctrl-btn ar-size-btn" onclick="window.arResize(20)">
                <i class="ph-bold ph-plus-circle"></i> Larger
            </button>
            <button class="ar-ctrl-btn ar-close-btn" onclick="window.closeAR()">
                <i class="ph-bold ph-x"></i> Close
            </button>
        </div>
    `;
    document.body.appendChild(modal);
    makeDraggable(document.getElementById('ar-art-overlay'));
}

window.openAR = async function(imgSrc, artName) {
    // Close product modal if open
    window.closeProductModal();

    const modal   = document.getElementById('ar-modal');
    const overlay = document.getElementById('ar-art-overlay');
    const video   = document.getElementById('ar-video');

    overlay.src = imgSrc;

    try {
        arStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'environment', width:{ideal:1280}, height:{ideal:720} }
        });
        video.srcObject = arStream;
        modal.classList.add('open');
        document.body.style.overflow = 'hidden';

        // Hide hint after 4s
        setTimeout(() => {
            const hint = document.getElementById('ar-hint');
            if (hint) hint.style.opacity = '0';
        }, 4000);
    } catch(err) {
        // Camera not available — fallback
        const errMsg = err.name === 'NotAllowedError'
            ? 'Camera access was denied. Please allow camera in your browser settings.'
            : 'Camera not available on this device.';
        alert(errMsg);
    }
};

window.closeAR = function() {
    if (arStream) {
        arStream.getTracks().forEach(t => t.stop());
        arStream = null;
    }
    const video = document.getElementById('ar-video');
    if (video) video.srcObject = null;
    document.getElementById('ar-modal')?.classList.remove('open');
    document.body.style.overflow = '';
};

let arSize = 220;
window.arResize = function(delta) {
    arSize = Math.min(Math.max(arSize + delta, 80), 520);
    const el = document.getElementById('ar-art-overlay');
    if (el) { el.style.width = arSize + 'px'; el.style.height = arSize + 'px'; }
};

function makeDraggable(el) {
    if (!el) return;
    let startX, startY, startLeft, startTop, dragging = false;

    // Reset to viewport-relative position
    el.style.position = 'absolute';
    el.style.left = '50%'; el.style.top = '40%';
    el.style.transform = 'translate(-50%,-50%)';

    const start = (cx, cy) => {
        dragging = true;
        const rect = el.getBoundingClientRect();
        startX    = cx; startY = cy;
        startLeft = rect.left; startTop = rect.top;
        el.style.transform = 'none'; // switch from % to px
        el.style.left = startLeft + 'px';
        el.style.top  = startTop  + 'px';
        el.style.cursor = 'grabbing';
    };
    const move = (cx, cy) => {
        if (!dragging) return;
        el.style.left = (startLeft + cx - startX) + 'px';
        el.style.top  = (startTop  + cy - startY) + 'px';
    };
    const end = () => { dragging = false; el.style.cursor = 'move'; };

    // Mouse
    el.addEventListener('mousedown',  e => { e.preventDefault(); start(e.clientX, e.clientY); });
    window.addEventListener('mousemove', e => move(e.clientX, e.clientY));
    window.addEventListener('mouseup',   end);

    // Touch
    el.addEventListener('touchstart', e => { e.preventDefault(); const t=e.touches[0]; start(t.clientX, t.clientY); }, {passive:false});
    window.addEventListener('touchmove', e => { const t=e.touches[0]; move(t.clientX, t.clientY); }, {passive:true});
    window.addEventListener('touchend', end);
}

/* ══════════════════════════════════════════════
   MAKE PRODUCT CARDS CLICKABLE
══════════════════════════════════════════════ */
function attachCardClickListeners() {
    // Use event delegation on the grid
    document.addEventListener('click', (e) => {
        const card = e.target.closest('.product-card');
        if (!card) return;

        // Ignore clicks on buttons inside the card
        if (e.target.closest('button') || e.target.closest('.primary-btn') || e.target.closest('.secondary-btn')) return;

        const productId = card.getAttribute('data-product-id');
        if (productId) window.openProductModal(productId);
    });
}

/* ══════════════════════════════════════════════
   WIRE CART BUTTON
══════════════════════════════════════════════ */
function wireCartButton() {
    // Wait 350ms so checkout.js's setTimeout(200ms) fires first,
    // then we clone+replace to wipe all previous listeners cleanly
    setTimeout(() => {
        const cartBtn = document.getElementById('cartBtn');
        if (!cartBtn) return;
        const newBtn = cartBtn.cloneNode(true);
        cartBtn.parentNode.replaceChild(newBtn, cartBtn); // replaces OLD button in DOM
        // Now newBtn is in the DOM — add our listener
        document.getElementById('cartBtn').addEventListener('click', (e) => {
            e.stopPropagation();
            window.openCartDrawer();
        });
    }, 350);
}

/* ══════════════════════════════════════════════
   INIT
══════════════════════════════════════════════ */
export function initProductModal() {
    buildCartDrawer();
    buildProductModal();
    buildARModal();
    wireCartButton();
    attachCardClickListeners();
    updateBadge();
}
