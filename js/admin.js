import { db, storage, collection, getDocs, deleteDoc, doc, setDoc, ref, uploadBytes, getDownloadURL, query, where } from './firebase.js';

const ADMIN_EMAIL = 'rangpreett@gmail.com';
let _rendered = false;

export async function initAdmin() {
    const viewEl = document.getElementById('view-admin');
    if (!viewEl) return;
    const observer = new MutationObserver(() => {
        if (viewEl.classList.contains('active') && !_rendered) {
            _rendered = true;
            renderAdminDashboard();
        }
    });
    observer.observe(viewEl, { attributes: true, attributeFilter: ['class'] });
    
    // Also expose as a global fallback in case observer timing is off
    window.openAdminPanel = () => {
        if (!_rendered) { _rendered = true; renderAdminDashboard(); }
    };
}

/* ═══════════════════════════════════════
   RENDER SHELL
═══════════════════════════════════════ */
function renderAdminDashboard() {
    const container = document.getElementById('adminContainer');
    container.innerHTML = `
    <div style="min-height:100vh; padding:40px 24px; background:var(--bg-color, #f4ede0);">

        <!-- Header -->
        <div style="text-align:center; margin-bottom:44px;">
            <div style="display:inline-flex; align-items:center; gap:14px; background:linear-gradient(135deg,#6b1a1a,#8c2a1c); color:#fff; padding:14px 36px; border-radius:40px; box-shadow:0 8px 30px rgba(140,42,28,0.35);">
                <i class="ph-fill ph-crown" style="font-size:2rem;"></i>
                <span style="font-family:var(--font-heading-en,'Georgia'); font-size:1.8rem; letter-spacing:1px;">God Panel</span>
            </div>
            <p style="margin-top:12px; color:var(--text-muted,#888); font-size:0.9rem;">Full Control. Only You.</p>
            <button onclick="window.logout()" style="margin-top:14px; display:inline-flex; align-items:center; gap:8px; background:transparent; border:2px solid rgba(140,42,28,0.3); color:#8c2a1c; padding:8px 20px; border-radius:40px; font-size:0.85rem; font-weight:700; cursor:pointer; transition:all 0.2s;" onmouseover="this.style.background='rgba(140,42,28,0.1)'" onmouseout="this.style.background='transparent'">
                <i class="ph ph-sign-out"></i> Sign Out
            </button>
        </div>

        <!-- ── STAT CARDS ── -->
        <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:20px; margin-bottom:40px;">

            <div class="admin-stat-card">
                <div class="admin-stat-icon" style="background:rgba(93,59,18,0.12);">
                    <i class="ph-duotone ph-users-three" style="color:#5d3b12;"></i>
                </div>
                <div>
                    <p class="admin-stat-label">TOTAL ACTIVE USERS</p>
                    <p class="admin-stat-val" id="statTotalUsers">—</p>
                </div>
            </div>

            <div class="admin-stat-card">
                <div class="admin-stat-icon" style="background:rgba(46,90,62,0.12);">
                    <i class="ph-duotone ph-shopping-bag" style="color:#2E5A3E;"></i>
                </div>
                <div>
                    <p class="admin-stat-label">ACTIVE BUYERS</p>
                    <p class="admin-stat-val" id="statBuyers">—</p>
                </div>
            </div>

            <div class="admin-stat-card">
                <div class="admin-stat-icon" style="background:rgba(140,42,28,0.12);">
                    <i class="ph-duotone ph-palette" style="color:#8c2a1c;"></i>
                </div>
                <div>
                    <p class="admin-stat-label">ACTIVE ARTISTS</p>
                    <p class="admin-stat-val" id="statArtisans">—</p>
                </div>
            </div>

            <div class="admin-stat-card">
                <div class="admin-stat-icon" style="background:rgba(180,133,40,0.12);">
                    <i class="ph-duotone ph-package" style="color:#b48528;"></i>
                </div>
                <div>
                    <p class="admin-stat-label">LIVE PRODUCTS</p>
                    <p class="admin-stat-val" id="statProducts">—</p>
                </div>
            </div>

        </div>

        <!-- ── MAP EDITOR ── -->
        <div class="admin-section" style="margin-bottom:32px;">
            <div class="admin-section-title">
                <i class="ph-fill ph-map-trifold" style="color:#8c2a1c;"></i>
                Safar-e-Hindustan — Map Control
            </div>

            <div style="display:grid; grid-template-columns:1fr 1fr; gap:24px; align-items:start;">
                <div>
                    <label class="admin-label">Choose State to Update</label>
                    <select id="adminStateSelect" class="admin-select">
                        <option value="">— Select a State —</option>
                    </select>
                    <div id="adminStatePreviewWrap" style="margin-top:12px; border-radius:12px; overflow:hidden; height:180px; background:#e8ddd0; display:none;">
                        <img id="adminStatePreviewImg" src="" alt="Current" style="width:100%; height:100%; object-fit:cover;">
                        <p style="text-align:center; font-size:0.78rem; color:#888; padding:4px 0;">Current Image</p>
                    </div>
                </div>
                <div>
                    <label class="admin-label">Upload New State Image</label>
                    <div class="admin-upload-zone" id="adminDropZone">
                        <i class="ph-duotone ph-cloud-arrow-up" style="font-size:2.5rem; color:#c89a50;"></i>
                        <p style="margin:8px 0 4px; font-weight:600;">Drag & Drop or Click to Browse</p>
                        <p style="font-size:0.8rem; color:#999;">JPG, WEBP, PNG recommended</p>
                        <input type="file" id="adminStateImage" accept="image/*" style="position:absolute;inset:0;opacity:0;cursor:pointer;">
                    </div>
                    <div id="adminUploadPreview" style="display:none; margin-top:12px; border-radius:10px; overflow:hidden; height:120px;">
                        <img id="adminUploadThumb" style="width:100%; height:100%; object-fit:cover;">
                    </div>
                    <button id="adminSaveStateBtn" class="admin-primary-btn" style="width:100%; margin-top:14px;">
                        <i class="ph-bold ph-upload-simple"></i> Push to Live Map
                    </button>
                    <p id="adminMapStatus" style="margin-top:8px; font-size:0.85rem; font-weight:600; min-height:20px;"></p>
                </div>
            </div>
        </div>

        <!-- ── MODERATION ── -->
        <div class="admin-section">
            <div class="admin-section-title">
                <i class="ph-fill ph-shield-warning" style="color:#8c2a1c;"></i>
                Content Moderation — God's Eye View
            </div>

            <div style="display:flex; gap:10px; flex-wrap:wrap; margin-bottom:22px;">
                <button class="admin-tab active" id="modTab-products"      onclick="window.adminLoadModeration('products')">
                    <i class="ph-bold ph-package"></i> Products
                </button>
                <button class="admin-tab" id="modTab-zid_requests" onclick="window.adminLoadModeration('zid_requests')">
                    <i class="ph-bold ph-paint-brush"></i> Zid-e-Dil
                </button>
                <button class="admin-tab" id="modTab-diwar"        onclick="window.adminLoadModeration('diwar')">
                    <i class="ph-bold ph-image-square"></i> Diwar-e-Kala
                </button>
                <button class="admin-tab" id="modTab-auctions"        onclick="window.adminLoadModeration('auctions')">
                    <i class="ph-bold ph-gavel"></i> Auctions (Kala Mandi)
                </button>
            </div>

            <div id="adminModerationGrid" style="display:grid; grid-template-columns:repeat(auto-fill,minmax(260px,1fr)); gap:20px;">
                <div style="grid-column:1/-1; text-align:center; padding:60px 20px; color:#aaa;">
                    <i class="ph-duotone ph-hand-pointing-up" style="font-size:2.5rem;"></i>
                    <p style="margin-top:10px;">Select a category above</p>
                </div>
            </div>
        </div>

    </div>`;

    // State dropdown
    const ss = document.getElementById('adminStateSelect');
    if (window.STATE_DATA) {
        Object.entries(window.STATE_DATA)
            .sort((a,b) => a[1].name.localeCompare(b[1].name))
            .forEach(([k, v]) => {
                const o = document.createElement('option');
                o.value = k; o.textContent = v.name; ss.appendChild(o);
            });
    }

    // State dropdown preview
    ss.addEventListener('change', () => {
        const wrap = document.getElementById('adminStatePreviewWrap');
        const img  = document.getElementById('adminStatePreviewImg');
        if (ss.value && window.STATE_DATA?.[ss.value]?.image) {
            img.src = window.STATE_DATA[ss.value].image;
            wrap.style.display = 'block';
        } else {
            wrap.style.display = 'none';
        }
    });

    // File input live preview
    document.getElementById('adminStateImage').addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = r => {
            document.getElementById('adminUploadThumb').src = r.target.result;
            document.getElementById('adminUploadPreview').style.display = 'block';
        };
        reader.readAsDataURL(file);
    });

    document.getElementById('adminSaveStateBtn').addEventListener('click', uploadStateOverride);

    fetchAnalytics();
    window.adminLoadModeration('products');
}

/* ═══════════════════════════════════════
   ANALYTICS
═══════════════════════════════════════ */
async function fetchAnalytics() {
    try {
        const snap = await getDocs(collection(db, 'users'));
        let buyers = 0, artisans = 0;
        snap.forEach(d => {
            if (d.data().type === 'Artisan') artisans++;
            else buyers++;
        });
        const pSnap = await getDocs(collection(db, 'products'));

        document.getElementById('statTotalUsers').textContent  = snap.size;
        document.getElementById('statBuyers').textContent      = buyers;
        document.getElementById('statArtisans').textContent    = artisans;
        document.getElementById('statProducts').textContent    = pSnap.size;
    } catch(e) { console.error('Admin analytics error:', e); }
}

/* ═══════════════════════════════════════
   MODERATION
═══════════════════════════════════════ */
window.adminLoadModeration = async function(colName) {
    document.querySelectorAll('.admin-tab').forEach(el => el.classList.remove('active'));
    document.getElementById('modTab-' + colName)?.classList.add('active');

    const grid = document.getElementById('adminModerationGrid');
    grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:60px 20px;">
        <i class="ph-duotone ph-circle-notch" style="font-size:2.5rem; color:var(--primary,#8c2a1c); animation:spin 1s linear infinite;"></i>
        <p style="margin-top:12px; color:#888;">Fetching listings...</p>
    </div>`;

    try {
        // For auctions, filter products collection where live==true
        let snap;
        if (colName === 'auctions') {
            const q = query(collection(db, 'products'), where('live', '==', true));
            snap = await getDocs(q);
        } else {
            snap = await getDocs(collection(db, colName));
        }

        grid.innerHTML = '';
        if (snap.empty) {
            grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:60px 20px; color:#aaa;">
                <i class="ph-duotone ph-smiley" style="font-size:2.5rem;"></i><p>No listings found.</p></div>`;
            return;
        }

        snap.forEach(docSnap => {
            const data = docSnap.data();
            const id   = docSnap.id;
            let title, img, meta, badge;

            // Helper: pick best available image from product data
            const pickImg = (d) => d.images?.[0] || d.image || d.mediaUrls?.[0] || d.imageUrl || null;

            if (colName === 'products') {
                title = data.name?.en || data.name || 'Product';
                img   = pickImg(data);
                meta  = `₹${data.price || '—'} · ${data.artisan?.en || data.artisan || '—'}`;
                badge = 'Product';
            } else if (colName === 'zid_requests') {
                title = data.artForm || data.title || 'Commission';
                img   = pickImg(data) || (data.referenceImages?.[0]);
                meta  = `Budget: ₹${data.budget || '—'} · ${data.postedByName || data.buyerName || '—'}`;
                badge = 'Zid-e-Dil';
            } else if (colName === 'diwar') {
                title = (data.text || data.caption || '').substring(0, 40) + '…' || 'Post';
                img   = pickImg(data);
                meta  = data.authorName || data.displayName || '—';
                badge = 'Diwar';
            } else if (colName === 'auctions') {
                title = data.name?.en || data.name || 'Live Auction';
                img   = pickImg(data);
                const endMs = data.auctionEndTime || (data.endTime?.seconds * 1000);
                const endsIn = endMs ? new Date(endMs).toLocaleString() : '—';
                meta  = `Base: ₹${data.price || data.basePrice || '—'} · Ends: ${endsIn}`;
                badge = 'Auction';
            }

            const imgSrc = img || 'map/india.png';

            const card = document.createElement('div');
            card.className = 'admin-mod-card';
            card.innerHTML = `
                <div class="admin-mod-img">
                    <img src="${imgSrc}" alt="${title}" style="width:100%; height:100%; object-fit:cover;" onerror="this.src='map/india.png'">
                    <div class="admin-mod-collection-badge">${badge}</div>
                </div>
                <div class="admin-mod-body">
                    <h4 class="admin-mod-title">${title}</h4>
                    <p class="admin-mod-meta">${meta}</p>
                    <p class="admin-mod-id">ID: ${id.substring(0,12)}…</p>
                    <button class="admin-delete-btn" onclick="window.adminDeleteListing('${colName === 'auctions' ? 'products' : colName}','${id}')">
                        <i class="ph-bold ph-trash"></i> Force Delete
                    </button>
                </div>`;
            grid.appendChild(card);
        });
    } catch(e) {
        console.error('Moderation error:', e);
        grid.innerHTML = `<div style="grid-column:1/-1; color:#ff4d4d; text-align:center; padding:40px;">Error: ${e.message}</div>`;
    }
};

window.adminDeleteListing = async function(colName, docId) {
    if (!confirm(`⚠️ Permanently delete this from "${colName}"?\nThis CANNOT be undone.`)) return;
    try {
        await deleteDoc(doc(db, colName, docId));
        window.adminLoadModeration(colName);
    } catch(e) {
        alert('Delete failed: ' + e.message);
    }
};

/* ═══════════════════════════════════════
   MAP OVERRIDE UPLOAD
═══════════════════════════════════════ */
async function uploadStateOverride() {
    const sel    = document.getElementById('adminStateSelect');
    const fInput = document.getElementById('adminStateImage');
    const status = document.getElementById('adminMapStatus');
    const btn    = document.getElementById('adminSaveStateBtn');

    status.style.color = 'red';
    if (!sel.value)           { status.textContent = 'Please select a state.'; return; }
    if (!fInput.files.length) { status.textContent = 'Please choose an image.'; return; }

    btn.disabled = true;
    btn.innerHTML = '<i class="ph-bold ph-circle-notch"></i> Uploading…';
    status.style.color = 'var(--primary,#8c2a1c)';
    status.textContent = 'Uploading image to cloud…';

    const file    = fInput.files[0];
    const fileRef = ref(storage, `map_overrides/${sel.value}_${Date.now()}`);

    try {
        await uploadBytes(fileRef, file);
        const url = await getDownloadURL(fileRef);
        status.textContent = 'Writing to live database…';
        await setDoc(doc(db, 'app_settings', 'state_overrides'), { [sel.value]: url }, { merge: true });

        // Update local memory immediately
        if (window.STATE_DATA?.[sel.value]) window.STATE_DATA[sel.value].image = url;

        // Refresh preview
        document.getElementById('adminStatePreviewImg').src = url;

        status.style.color = '#2E5A3E';
        status.textContent = '✅ Live! The map will now show the new image globally.';
    } catch(e) {
        status.textContent = 'Error: ' + e.message;
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="ph-bold ph-upload-simple"></i> Push to Live Map';
    }
}

// Kick off
initAdmin();
