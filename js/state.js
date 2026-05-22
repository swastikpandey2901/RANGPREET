import { db, collection, query, where, getDocs } from './firebase.js';

window.closeDistrictModal = function() {
    const overlay = document.getElementById('district-modal-overlay');
    if(overlay) overlay.remove();
}

window.showDistrictArtists = async function(district, stateName) {
    const overlay = document.createElement('div');
    overlay.id = 'district-modal-overlay';
    overlay.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.6);z-index:9999;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(6px);';
    overlay.onclick = (e) => { if (e.target === overlay) window.closeDistrictModal(); };
    
    const card = document.createElement('div');
    card.style.cssText = 'background:white;padding:24px;border-radius:16px;max-width:600px;width:92%;max-height:85vh;overflow-y:auto;position:relative;font-family:var(--font-body-en);box-shadow:0 24px 60px rgba(0,0,0,0.25);';
    card.innerHTML = `
        <button onclick="window.closeDistrictModal()" style="position:absolute;top:14px;right:14px;background:none;border:none;font-size:1.3rem;cursor:pointer;color:#888;"><i class="ph ph-x"></i></button>
        <h2 style="margin-bottom:6px;color:var(--primary,#8c2a1c);display:flex;align-items:center;gap:8px;"><i class="ph-fill ph-map-pin"></i> ${district}, ${stateName}</h2>
        <p style="color:var(--text-muted,#888);margin-bottom:20px;font-size:0.88rem;">Fetching artisans & their creations...</p>`;
    
    overlay.appendChild(card);
    document.body.appendChild(overlay);

    try {
        // Fetch artisans in this district
        const q = query(collection(db, "users"), where("type", "==", "Artisan"), where("district", "==", district), where("state", "==", stateName));
        const snap = await getDocs(q);
        
        if (snap.empty) {
            card.innerHTML = `
                <button onclick="window.closeDistrictModal()" style="position:absolute;top:14px;right:14px;background:none;border:none;font-size:1.3rem;cursor:pointer;"><i class="ph ph-x"></i></button>
                <h2 style="margin-bottom:10px;color:var(--primary,#8c2a1c);"><i class="ph-fill ph-map-pin"></i> ${district}, ${stateName}</h2>
                <div style="text-align:center; padding:30px;">
                    <i class="ph ph-users" style="font-size:3rem;color:#ccc;"></i>
                    <p style="margin-top:10px;color:var(--text-muted,#888);">No artisans registered from this district yet.</p>
                    <button class="primary-btn" style="margin-top:20px;padding:8px 16px;" onclick="window.closeDistrictModal()">Close</button>
                </div>`;
            return;
        }

        // Collect artisan UIDs
        const artisans = [];
        snap.forEach(doc => artisans.push({ uid: doc.id, ...doc.data() }));

        // Fetch products for all artisans in this district
        const artisanUids = artisans.map(a => a.uid);
        let products = [];
        try {
            const pSnap = await getDocs(collection(db, "products"));
            pSnap.forEach(pDoc => {
                const p = { id: pDoc.id, ...pDoc.data() };
                if (artisanUids.includes(p.artisanUid) || p.district === district) {
                    products.push(p);
                }
            });
        } catch(e) { /* products stay empty if Firestore blocked */ }

        let html = `
            <button onclick="window.closeDistrictModal()" style="position:absolute;top:14px;right:14px;background:none;border:none;font-size:1.3rem;cursor:pointer;color:#888;"><i class="ph ph-x"></i></button>
            <h2 style="margin-bottom:6px;color:var(--primary,#8c2a1c);display:flex;align-items:center;gap:8px;"><i class="ph-fill ph-map-pin"></i> ${district}, ${stateName}</h2>
            <p style="color:var(--text-muted,#888);margin-bottom:20px;font-size:0.88rem;">${snap.size} artisan(s) • ${products.length} artwork(s) from this region</p>

            <!-- Artists Section -->
            <div style="margin-bottom:24px;">
                <div style="font-size:0.75rem;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:var(--text-muted,#888);margin-bottom:12px;">Artisans</div>
                <div style="display:flex;flex-direction:column;gap:12px;">
        `;
        
        artisans.forEach(u => {
            html += `
                <div style="background:#fdf8f2;border:1px solid #f0e8dc;border-radius:12px;padding:14px;display:flex;gap:14px;align-items:center;">
                    <img src="${u.avatar || 'assets/artist_portrait.png'}" style="width:54px;height:54px;border-radius:50%;object-fit:cover;border:2px solid var(--primary,#8c2a1c);flex-shrink:0;">
                    <div>
                        <h3 style="margin:0 0 4px;font-size:1rem;">${u.name} ${u.isPremium ? '<span style="color:#d4af37;font-size:0.8rem;">&#9733; Premium</span>' : ''}</h3>
                        <p style="font-size:0.82rem;color:var(--text-muted,#888);margin:0;"><i class="ph ph-briefcase"></i> ${u.experience || 'New'} • ${u.craft || u.bio || 'Artisan'}</p>
                    </div>
                </div>`;
        });

        html += `</div></div>`;

        // Arts / Products Section
        if (products.length > 0) {
            html += `
                <div>
                    <div style="font-size:0.75rem;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:var(--text-muted,#888);margin-bottom:12px;">Their Artworks</div>
                    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;">`;

            products.forEach(p => {
                const imgSrc = p.isCustom ? p.image : (p.image ? `assets/${p.image}` : 'assets/artist_portrait.png');
                const name   = p.name?.en || p.name || 'Artwork';
                const price  = p.price ? `₹${parseInt(p.price).toLocaleString('en-IN')}` : '';
                const tag    = p.live ? '<span style="background:#D32F2F;color:#fff;font-size:0.65rem;font-weight:700;padding:2px 7px;border-radius:20px;margin-left:6px;">LIVE</span>' : '';
                html += `
                    <div style="border:1px solid #f0e8dc;border-radius:10px;overflow:hidden;background:white;cursor:pointer;transition:transform 0.2s;" onclick="window.location.href='index.html'" onmouseover="this.style.transform='translateY(-3px)'" onmouseout="this.style.transform=''">
                        <div style="height:110px;background:url('${imgSrc}') center/cover;position:relative;">
                            ${p.live ? '<div style="position:absolute;top:6px;left:6px;width:8px;height:8px;background:#D32F2F;border-radius:50;animation:pulse 1s infinite"></div>' : ''}
                        </div>
                        <div style="padding:8px;">
                            <div style="font-size:0.8rem;font-weight:600;color:var(--text-main,#2a1a0e);margin-bottom:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${name}${tag}</div>
                            <div style="font-size:0.82rem;color:var(--primary,#8c2a1c);font-weight:700;">${price}</div>
                        </div>
                    </div>`;
            });

            html += `</div></div>`;
        } else {
            html += `<p style="text-align:center;color:var(--text-muted,#888);font-size:0.85rem;padding:10px 0;">No products listed from this district yet.</p>`;
        }

        html += `
            <a href="index.html" style="display:block;margin-top:20px;text-align:center;background:var(--primary,#8c2a1c);color:white;padding:12px;border-radius:8px;text-decoration:none;font-weight:600;">
                <i class="ph ph-storefront"></i> Explore All Arts on RANGप्रीत
            </a>`;

        card.innerHTML = html;
        
    } catch(e) {
        card.innerHTML = `<p style="color:red;">Error: ${e.message}</p>
                          <button style="margin-top:10px;padding:8px;background:#eee;border:none;border-radius:6px;cursor:pointer;" onclick="window.closeDistrictModal()">Close</button>`;
    }
};

document.addEventListener('DOMContentLoaded', () => {
    // Read the '?id=' query parameter from URL
    const urlParams = new URLSearchParams(window.location.search);
    const stateId = urlParams.get('id');

    // Check if valid state ID was provided
    if (!stateId || !window.STATE_DATA || !window.STATE_DATA[stateId]) {
        console.error("State data not found! Returning to Map.");
        window.location.href = "index.html#map-section";
        return;
    }

    const state = window.STATE_DATA[stateId];

    // Populate Title dynamically
    const titleObj = document.getElementById('state-title');
    titleObj.innerHTML = `Safar-e-<span class="highlight">${state.name}</span>`;
    document.title = `Safar-e-${state.name} | RangPreet`;

    // Populate Map Image
    const mapImg = document.getElementById('state-image');
    mapImg.src = state.image;
    mapImg.alt = `Detailed Map of ${state.name}`;

    // Helper func to add a tiny delay for staggered animation effects
    let staggerDelay = 0.05;

    // Populate Art Forms
    const artFormsList = document.getElementById('art-forms-list');
    if (state.artForms && state.artForms.length > 0) {
        artFormsList.innerHTML = state.artForms.map((art, idx) => {
            let delay = (idx * staggerDelay).toFixed(2);
            return `<li style="animation: fadeInUp 0.4s ease forwards ${delay}s; opacity: 0;">${art}</li>`;
        }).join('');
    } else {
        artFormsList.innerHTML = `<li><span style="color:#888;">No traditional art forms documented yet.</span></li>`;
    }

    // Populate Districts
    const districtsGrid = document.getElementById('districts-grid');
    if (state.districts && state.districts.length > 0) {
        districtsGrid.innerHTML = state.districts.map((d, idx) => {
            let delay = (idx * staggerDelay).toFixed(2);
            return `<div class="district-card" onclick="window.showDistrictArtists('${d}', '${state.name}')" style="animation: fadeInUp 0.4s ease forwards ${delay}s; opacity: 0; cursor: pointer;">${d}</div>`;
        }).join('');
    } else {
        districtsGrid.innerHTML = `<div class="district-card" style="grid-column: 1/-1;">Districts list unavailable.</div>`;
    }
});

// Simple CSS keyframes injected for staggered list loading
const style = document.createElement('style');
style.innerHTML = `
@keyframes fadeInUp {
    from { opacity: 0; transform: translateY(15px); }
    to { opacity: 1; transform: translateY(0); }
}
`;
document.head.appendChild(style);
