import { AppState, openModal, closeModal } from './main.js';
import { db, storage, doc, setDoc, addDoc, collection, ref, uploadBytes, getDownloadURL, query, where, getDocs, deleteDoc } from './firebase.js';

export function initDashboard() {
    document.addEventListener('authChanged', (e) => {
        const user = e.detail.user;
        if(user) {
            const nameEl = document.getElementById('dashName');
            nameEl.textContent = user.name + (user.isPremium ? ' ⭐' : '');
            nameEl.setAttribute('data-en', user.name);
            nameEl.setAttribute('data-hi', user.name);
            
            const pBtn = document.getElementById('btnGoPremium');
            if(pBtn) pBtn.style.display = (user.type === 'Artisan' && !user.isPremium) ? 'inline-flex' : 'none';
            
            const isArtisan = user.type === 'Artisan';
            
            // Bio & Role
            const roleLabel = isArtisan ? (user.bio || 'Authentic Artisan') : 'Art Enthusiast';
            document.getElementById('dashBio').innerHTML = `<i class="ph-fill ${isArtisan ? 'ph-palette' : 'ph-heart'}"></i> ${roleLabel}`;
            
            if(user.avatar) {
                document.getElementById('dashAvatar').src = user.avatar;
            }

            const stateMapEl = document.getElementById('dashStateMap');
            if (stateMapEl) {
                let mapImg = 'map/india.png';
                if (user.state && window.STATE_DATA) {
                    const stateKey = Object.keys(window.STATE_DATA).find(k => window.STATE_DATA[k].name === user.state);
                    if (stateKey && window.STATE_DATA[stateKey].image) {
                        mapImg = window.STATE_DATA[stateKey].image;
                    }
                }
                stateMapEl.src = mapImg;
            }

            // UI Elements
            const addProductBtn = document.getElementById('dashAddProdBtn');
            const panelTitle = document.querySelector('.dashboard-panel .panel-title');
            const myListingsEl = document.getElementById('dashMyListings');

            if (!isArtisan) {
                // ---- BUYER VIEW ----
                if(addProductBtn) addProductBtn.style.display = 'none';
                
                // Stat Cards
                document.getElementById('dashStat1Lbl').textContent = 'Orders Placed';
                document.getElementById('dashStat2Lbl').textContent = 'Total Spent';
                document.getElementById('dashStat3Lbl').textContent = 'Active Bids';
                document.getElementById('dashStat2Icon').innerHTML = '<i class="ph-fill ph-wallet"></i>';
                
                // Tab Buttons
                document.getElementById('tabBtn1').innerHTML = '<i class="ph-fill ph-shopping-bag"></i> My Orders';
                document.getElementById('tabBtn3').innerHTML = '<i class="ph-fill ph-gavel"></i> Live Bids';
                
                // Panels
                const panel1Title = document.querySelector('#dash-tab-listings .panel-header h3');
                if(panel1Title) panel1Title.textContent = 'My Orders';
                const panel3Title = document.querySelector('#dash-tab-orders .panel-header h3');
                if(panel3Title) panel3Title.textContent = 'My Live Bids';

                if(window.fetchBuyerDashboardStats) window.fetchBuyerDashboardStats(user);
            } else {
                // ---- ARTISAN VIEW ----
                if(addProductBtn) addProductBtn.style.display = 'inline-flex';
                
                // Stat Cards
                document.getElementById('dashStat1Lbl').textContent = 'Active Listings';
                document.getElementById('dashStat2Lbl').textContent = 'Est. Revenue';
                document.getElementById('dashStat3Lbl').textContent = 'Live Bids';
                document.getElementById('dashStat2Icon').innerHTML = '<i class="ph-fill ph-currency-inr"></i>';
                
                // Tab Buttons
                document.getElementById('tabBtn1').innerHTML = '<i class="ph-fill ph-storefront"></i> My Catalog';
                document.getElementById('tabBtn3').innerHTML = '<i class="ph-fill ph-paint-brush"></i> Custom Orders';

                // Panels
                const panel1Title = document.querySelector('#dash-tab-listings .panel-header h3');
                if(panel1Title) panel1Title.textContent = 'Manage Catalog';
                const panel3Title = document.querySelector('#dash-tab-orders .panel-header h3');
                if(panel3Title) panel3Title.textContent = 'Zid-e-Dil (Commissions)';

                if(window.fetchArtisanDashboardStats) window.fetchArtisanDashboardStats(user);
            }

            // ── Load follower count + my posts (all user types) ──
            loadDashboardSocial(user);
        }
    });

    const saved = JSON.parse(localStorage.getItem('rangpreet_user'));
    if(saved) document.dispatchEvent(new CustomEvent('authChanged', { detail: { user: saved } }));
}

// ── Social stats: followers + my posts ──
async function loadDashboardSocial(user) {
    try {
        // Follower count
        const folQ = query(collection(db, 'follows'), where('followeeId', '==', user.uid));
        const folSnap = await getDocs(folQ);
        const followerCount = folSnap.size;
        // My posts in Diwar
        const postsQ = query(collection(db, 'diwar'), where('authorId', '==', user.uid));
        const postsSnap = await getDocs(postsQ);
        const postCount = postsSnap.size;
        
        if (window.animateDashNumber) {
            window.animateDashNumber('dashFollowers', followerCount);
            window.animateDashNumber('dashPostCount', postCount);
            window.animateDashNumber('dashMicroPosts', postCount);
        }

        // Render my posts list
        const postsEl = document.getElementById('dashMyPosts');
        if (!postsEl) return;

        if (postCount === 0) {
            postsEl.innerHTML = `
                <div style="text-align:center;padding:30px;color:var(--text-muted);">
                    <i class="ph ph-article" style="font-size:2rem;color:#ccc;margin-bottom:10px;display:block;"></i>
                    <p>You haven't written any stories yet.</p>
                    <button class="primary-btn" style="margin-top:12px;" onclick="window.showAddDiwarModal()">
                        <i class="ph-bold ph-pencil-line"></i> Write First Story
                    </button>
                </div>`;
            return;
        }

        let html = '';
        postsSnap.forEach(d => {
            const p = d.data();
            const imgs = (p.images && p.images.length > 0) ? p.images : (p.image ? [p.image] : []);
            const ago = (() => {
                const diff = Date.now() - (typeof p.timestamp === 'number' ? p.timestamp : new Date(p.timestamp).getTime());
                const m = Math.floor(diff / 60000);
                if (m < 60) return `${m}m ago`;
                const h = Math.floor(m / 60);
                if (h < 24) return `${h}h ago`;
                return `${Math.floor(h / 24)}d ago`;
            })();
            html += `
                <div class="order-item" style="cursor:pointer;" onclick="window.openDiwarPost?.('${d.id}')">
                    <div class="order-product">
                        ${imgs.length > 0 ? `<img src="${imgs[0]}" class="order-img" style="border-radius:8px;object-fit:cover;">` :
                          `<div style="width:48px;height:48px;border-radius:8px;background:var(--primary-dim);display:flex;align-items:center;justify-content:center;"><i class="ph ph-article" style="font-size:1.4rem;color:var(--primary);"></i></div>`}
                        <div>
                            <h4 style="margin-bottom:3px;">${p.title}</h4>
                            <div style="font-size:0.8rem;color:var(--text-muted);">
                                ${(p.likes||[]).length} likes · ${(p.comments||[]).length} comments · ${ago}
                            </div>
                        </div>
                    </div>
                    <div style="text-align:right;">
                        <button onclick="event.stopPropagation(); window.deleteDiwarPost?.('${d.id}')"
                                style="background:none;border:none;color:#D32F2F;font-size:0.8rem;cursor:pointer;display:flex;align-items:center;gap:4px;margin-left:auto;">
                            <i class="ph ph-trash"></i> Remove
                        </button>
                    </div>
                </div>`;
        });
        postsEl.innerHTML = html;

    } catch(e) {
        console.warn('loadDashboardSocial error:', e.message);
    }
}


window.showAddProductModal = function() {
    const lang = AppState.lang;
    const isHi = lang === 'hi';
    const user = JSON.parse(localStorage.getItem('rangpreet_user')) || {};
    
    // Aggregate Categories
    let allCategories = new Set();
    if (window.STATE_DATA) {
        Object.values(window.STATE_DATA).forEach(state => {
            if (state.artForms) state.artForms.forEach(a => allCategories.add(a));
        });
    }
    const sortedCategories = Array.from(allCategories).sort((a,b) => a.localeCompare(b));
    let catOptions = sortedCategories.map(c => `<option value="${c}">${c}</option>`).join('');
    if (!catOptions) catOptions = `<option value="Other">Other Category</option>`;

    const lockBadge = (user.state && user.district) 
        ? `<div style="background:rgba(46,90,62,0.1); color:#2E5A3E; padding:10px; border-radius:6px; font-size:0.85rem; font-weight:600; display:flex; align-items:center; gap:6px;">
             <i class="ph-fill ph-map-pin"></i> locked to your profile: ${user.state}, ${user.district}
           </div>`
        : `<div style="color:#D32F2F; font-size:0.85rem; font-weight:600;"><i class="ph-bold ph-warning"></i> Profile State & District not set. Please Edit Profile first!</div>`;

    const modalHtml = `
        <div class="modal-card" style="max-width: 500px;">
            <button class="close-modal" aria-label="Close" onclick="window.closeModal()"><i class="ph ph-x"></i></button>
            <h2 style="font-family: var(--font-heading-en); margin-bottom: 20px; color: var(--primary);" 
                data-en="Add New Product" data-hi="नया उत्पाद जोड़ें">
                ${isHi ? 'नया उत्पाद जोड़ें' : 'Add New Product'}
            </h2>
            <div id="dashError" style="color:red; margin-bottom:10px;"></div>
            
            <div style="margin-bottom:15px;">${lockBadge}</div>

            <div class="input-group">
                <label>Product Images (Multiple allowed)</label>
                <input type="file" id="newProductImage" accept="image/*" multiple class="auth-input" style="padding: 10px;">
            </div>
            <div class="input-group">
                <label>Product Name</label>
                <input type="text" id="newProductName" class="auth-input" placeholder="e.g. Handmade Terracotta Pot">
            </div>
            <div class="input-group">
                <label>Category/Craft</label>
                <select id="newProductCategory" class="auth-input">
                    ${catOptions}
                </select>
            </div>
            <div class="input-group">
                <label>Price (₹)</label>
                <input type="number" id="newProductPrice" class="auth-input" placeholder="e.g. 1500">
            </div>
            <div class="input-group">
                <label>Available Quantity</label>
                <input type="number" id="newProductQty" class="auth-input" value="1" min="1">
            </div>
            <div style="display:flex; gap: 10px; margin-bottom: 20px; align-items:center;">
                <input type="checkbox" id="newProductLive" style="width: 18px; height: 18px;">
                <label for="newProductLive" style="margin:0; font-weight:600;">Enable Live Bidding <span style="color:#2E5A3E; font-size: 0.8rem;">(Trial Unlocked)</span></label>
            </div>
            <button class="primary-btn" id="saveProdBtn" style="width: 100%;" onclick="window.saveNewProduct()">
                Save to Cloud
            </button>
        </div>
    `;
    openModal(modalHtml);
};

window.saveNewProduct = async function() {
    const fileInput = document.getElementById('newProductImage');
    const name = document.getElementById('newProductName').value;
    const category = document.getElementById('newProductCategory').value;
    const price = document.getElementById('newProductPrice').value;
    const qtyInput = document.getElementById('newProductQty');
    const qty = qtyInput ? parseInt(qtyInput.value) : 1;
    const isLive = document.getElementById('newProductLive').checked;
    const err = document.getElementById('dashError');
    const btn = document.getElementById('saveProdBtn');

    const user = JSON.parse(localStorage.getItem('rangpreet_user'));
    if (!user || !user.state || !user.district) {
         err.textContent = "Please set your State and District by editing your profile first.";
         return;
    }

    if (!name || !price || !fileInput.files || fileInput.files.length === 0) {
        err.textContent = "Please provide a name, price, and at least one image file.";
        return;
    }

    try {
        btn.textContent = "Uploading Images...";
        btn.disabled = true;

        const uploadPromises = Array.from(fileInput.files).map(async (file) => {
            const storageRef = ref(storage, 'products/' + Date.now() + '_' + file.name);
            await uploadBytes(storageRef, file, { contentType: file.type });
            return await getDownloadURL(storageRef);
        });

        const timeoutPromise = new Promise((_, reject) => 
            setTimeout(() => reject(new Error("Storage Timeout! Check Firebase Storage settings.")), 25000)
        );
        
        const imageUrls = await Promise.race([Promise.all(uploadPromises), timeoutPromise]);

        btn.textContent = "Saving to Database...";

        const artisanName = user.name || 'Unknown Artisan';
        const exp = user.experience || 'New';

        const newProd = {
            name: { en: name, hi: name }, 
            category: { en: category, hi: category },
            artisan: { en: artisanName, hi: artisanName },
            artisanExp: exp,
            artisanId: user.uid,
            isPremium: user.isPremium || false,
            paymentQr: user.paymentQr || null,
            price: price.toString(),
            qty: qty,
            image: imageUrls[0],     // Primary image
            images: imageUrls,       // Full images array
            live: isLive,
            district: user.district,
            state: user.state,
            isCustom: true,
            createdAt: new Date().toISOString()
        };

        if (isLive) {
            newProd.bids = [];
            // Generating exact 24-hour Auction End boundary
            newProd.auctionEndTime = Date.now() + (24 * 60 * 60 * 1000); 
        }

        await addDoc(collection(db, 'products'), newProd);
        
        closeModal();
        alert('Product added to Cloud successfully!');
        
        // Let explore grid know it should refresh
        document.dispatchEvent(new CustomEvent('cloudProductsUpdated'));

    } catch (error) {
        err.textContent = "Error saving product: " + error.message + " (Check Firestore permissions!)";
        btn.textContent = "Save to Cloud";
        btn.disabled = false;
    }
};

// ---------------- Diwar-e-Kala Logic ----------------
window.showAddDiwarModal = function() {
    const user = JSON.parse(localStorage.getItem('rangpreet_user'));
    if (!user) {
        document.getElementById('loginBtn')?.click();
        return;
    }

    const lang = AppState.lang;
    const isHi = lang === 'hi';

    const modalHtml = `
        <div class="modal-card" style="max-width:600px;">
            <button class="close-modal" aria-label="Close" onclick="window.closeModal()"><i class="ph ph-x"></i></button>
            <h2 style="font-family:var(--font-heading-hi);margin-bottom:20px;color:var(--primary);">
                ${isHi ? 'दीवार-ए-कला में लिखें' : 'Write for Diwar-e-Kala'}
            </h2>
            <div id="diwarError" style="color:red;margin-bottom:10px;"></div>

            <div class="input-group">
                <label>${isHi ? 'कहानी का शीर्षक' : 'Story Title'}</label>
                <input type="text" id="diwarTitleInput" class="auth-input" placeholder="${isHi ? 'शीर्षक...' : 'Give your story a title...'}">
            </div>

            <div class="input-group">
                <label>${isHi ? 'अपनी कहानी लिखें' : 'Write your story'}</label>
                <textarea id="diwarTextInput" class="auth-input" rows="6"
                    placeholder="${isHi ? 'अपनी सांस्कृतिक विरासत साझा करें...' : 'Share your cultural heritage, art journey...'}"
                    style="resize:vertical;"></textarea>
            </div>

            <div class="input-group">
                <label>${isHi ? 'तस्वीरें अपलोड करें (एक या अधिक)' : 'Upload Images (one or more)'}</label>
                <input type="file" id="diwarImgInput" accept="image/*" multiple class="auth-input" style="padding:10px;">
                <div id="diwarImgPreview" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;"></div>
            </div>

            <button class="primary-btn" id="saveDiwarBtn" style="width:100%;margin-top:10px;" onclick="window.saveDiwarPost()">
                <i class="ph-bold ph-paper-plane-tilt"></i> ${isHi ? 'प्रकाशित करें' : 'Publish Story'}
            </button>
        </div>
    `;
    openModal(modalHtml);

    // Preview selected images
    setTimeout(() => {
        const inp = document.getElementById('diwarImgInput');
        if (inp) inp.addEventListener('change', () => {
            const preview = document.getElementById('diwarImgPreview');
            if (!preview) return;
            preview.innerHTML = '';
            Array.from(inp.files).forEach(f => {
                const url = URL.createObjectURL(f);
                preview.innerHTML += `<img src="${url}" style="width:70px;height:70px;object-fit:cover;border-radius:8px;border:2px solid var(--border-light);">`;
            });
        });
    }, 100);
};

window.saveDiwarPost = async function() {
    const title     = document.getElementById('diwarTitleInput').value.trim();
    const text      = document.getElementById('diwarTextInput').value.trim();
    const fileInput = document.getElementById('diwarImgInput');
    const err       = document.getElementById('diwarError');
    const btn       = document.getElementById('saveDiwarBtn');

    if (!title || !text) {
        err.textContent = 'Please provide a title and story text.';
        return;
    }

    const user = JSON.parse(localStorage.getItem('rangpreet_user'));
    if (!user) { err.textContent = 'Please log in first.'; return; }

    try {
        btn.innerHTML = '<i class="ph-fill ph-spinner-gap"></i> Publishing...';
        btn.disabled = true;

        let imageUrls = [];

        if (fileInput.files && fileInput.files.length > 0) {
            btn.innerHTML = '<i class="ph-fill ph-spinner-gap"></i> Uploading images...';
            const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('Storage Timeout')), 30000));
            const uploads = Array.from(fileInput.files).map(async file => {
                const storageRef = ref(storage, `diwar/${Date.now()}_${file.name}`);
                await uploadBytes(storageRef, file, { contentType: file.type });
                return await getDownloadURL(storageRef);
            });
            imageUrls = await Promise.race([Promise.all(uploads), timeout]);
        }

        btn.innerHTML = '<i class="ph-fill ph-spinner-gap"></i> Saving...';

        const newPost = {
            title,
            text,
            authorId:   user.uid,
            authorName: user.name || 'Anonymous',
            authorAvatar: user.avatar || '',
            district:   user.district || '',
            userType:   user.type || 'User',
            images:     imageUrls,             // Multiple images array
            image:      imageUrls[0] || '',    // Back-compat single image
            timestamp:  Date.now(),
            likes:      [],                    // Array of UIDs who liked
            comments:   [],                    // Array of {uid, name, text, ts}
        };

        await addDoc(collection(db, 'diwar'), newPost);

        closeModal();
        document.dispatchEvent(new CustomEvent('diwarUpdated'));

    } catch (e) {
        err.innerHTML = `<b>Upload Failed!</b><br>${e.message}<br><small>Check Firebase Storage Rules.</small>`;
        btn.innerHTML = 'Publish Story';
        btn.disabled = false;
    }
};

// ---------------- Edit Profile Logic ----------------
window.editProfileModal = function() {
    const lang = AppState.lang;
    const isHi = lang === 'hi';
    const user = JSON.parse(localStorage.getItem('rangpreet_user')) || { name: 'Smt. Geeta Bai', bio: 'Patangarh, Dindori', state: 'Madhya Pradesh', district: 'Dindori' };

    let stateOptions = '<option value="">Select State</option>';
    if (window.STATE_DATA) {
        // Sort states alphabetically by name
        const stateList = Object.values(window.STATE_DATA).sort((a, b) => a.name.localeCompare(b.name));
        stateList.forEach(stateObj => {
            stateOptions += `<option value="${stateObj.name}" ${user.state === stateObj.name ? 'selected' : ''}>${stateObj.name}</option>`;
        });
    }

    let initialDistricts = '<option value="">Select State First</option>';
    if (window.STATE_DATA && user.state) {
        const matchingKey = Object.keys(window.STATE_DATA).find(k => window.STATE_DATA[k].name === user.state);
        if (matchingKey && window.STATE_DATA[matchingKey].districts) {
            initialDistricts = window.STATE_DATA[matchingKey].districts.map(d => `<option value="${d}" ${user.district === d ? 'selected' : ''}>${d}</option>`).join('');
        }
    }

    const modalHtml = `
        <div class="modal-card" style="max-width: 500px;">
            <button class="close-modal" aria-label="Close" onclick="window.closeModal()"><i class="ph ph-x"></i></button>
            <h2 style="font-family: var(--font-heading-en); margin-bottom: 20px; color: var(--primary);">
                ${isHi ? 'प्रोफ़ाइल संपादित करें' : 'Edit Profile'}
            </h2>
            <div id="profError" style="color:red; margin-bottom:10px;"></div>
            
            <div style="display:flex; gap:16px; margin-bottom: 20px; align-items:center;">
                <img src="${document.getElementById('dashAvatar').src}" style="width:60px; height:60px; border-radius:50%; object-fit:cover;">
                <div>
                    <label style="font-size: 0.85rem; font-weight:600; display:block; margin-bottom:4px;">Upload New Avatar (Cloud)</label>
                    <input type="file" id="editAvatarInput" accept="image/*" style="font-size: 0.85rem;">
                </div>
            </div>

            <div class="input-group">
                <label>Full Name</label>
                <input type="text" id="editNameInput" class="auth-input" value="${user.name}">
            </div>

            <div class="input-group">
                <label>State (Map Location)</label>
                <select id="editStateInput" class="auth-input" onchange="if(window.updateEditDistricts) window.updateEditDistricts(this.value)">
                    ${stateOptions}
                </select>
            </div>
            <div class="input-group">
                <label>District</label>
                <select id="editDistrictInput" class="auth-input">
                    ${initialDistricts}
                </select>
            </div>
            
            ${user.type === 'Artisan' ? `
            <div class="input-group">
                <label>Years of Experience</label>
                <input type="number" id="editExpInput" class="auth-input" value="${user.experience || ''}" placeholder="e.g. 15">
            </div>

            <div class="input-group" style="border: 1px dashed var(--primary); padding: 10px; border-radius: 6px; background: rgba(0,0,0,0.02)">
                <label style="color:var(--primary); font-weight:700;"><i class="ph-fill ph-qr-code"></i> Direct Payment QR Code (Fixed Price Only)</label>
                <p style="font-size:0.75rem; color:var(--text-muted); margin-bottom:8px;">Upload your personal UPI/Bank QR. Buyers purchasing your standard products will scan this directly. 0% Commission.</p>
                <input type="file" id="editQrInput" accept="image/*" class="auth-input" style="padding: 10px; background:white;">
                ${user.paymentQr ? `<div style="margin-top:5px; font-size:0.8rem; color:#2E5A3E; font-weight:700;"><i class="ph-fill ph-check-circle"></i> Active QR Code exists in cloud</div>` : ''}
            </div>

            <div class="input-group">
                <label>Bio (Short Story)</label>
                <input type="text" id="editBioInput" class="auth-input" value="${user.bio ? user.bio.replace(/<[^>]*>?/gm, '') : ''}">
            </div>
            ` : ''}

            <button class="primary-btn" id="saveProfBtn" style="width: 100%;" onclick="window.saveProfile()">
                Save to Cloud
            </button>
        </div>
    `;
    openModal(modalHtml);
};

window.updateEditDistricts = function(stateName) {
    const distSelect = document.getElementById('editDistrictInput');
    if (!distSelect) return;
    if (!stateName || !window.STATE_DATA) {
        distSelect.innerHTML = '<option value="">Select State First</option>';
        return;
    }
    const matchingKey = Object.keys(window.STATE_DATA).find(k => window.STATE_DATA[k].name === stateName);
    if (matchingKey && window.STATE_DATA[matchingKey].districts) {
        distSelect.innerHTML = window.STATE_DATA[matchingKey].districts.map(d => `<option value="${d}">${d}</option>`).join('');
    } else {
        distSelect.innerHTML = '<option value="">No districts found</option>';
    }
};

window.saveProfile = async function() {
    const name = document.getElementById('editNameInput').value;
    const state = document.getElementById('editStateInput').value;
    const district = document.getElementById('editDistrictInput').value;
    const fileInput = document.getElementById('editAvatarInput');
    const btn = document.getElementById('saveProfBtn');
    const err = document.getElementById('profError');

    let user = JSON.parse(localStorage.getItem('rangpreet_user')) || {};
    user.name = name;
    user.state = state;
    user.district = district;
    
    if (user.type === 'Artisan') {
        user.bio = document.getElementById('editBioInput').value;
        user.experience = document.getElementById('editExpInput').value;
    }

    try {
        btn.textContent = "Uploading assets...";
        btn.disabled = true;

        const promises = [];

        if (fileInput.files && fileInput.files[0]) {
            const file = fileInput.files[0];
            const storageRef = ref(storage, 'users/' + user.uid + '_avatar');
            promises.push(uploadBytes(storageRef, file, { contentType: file.type }).then(() => getDownloadURL(storageRef)).then(url => user.avatar = url));
        }
        
        if (user.type === 'Artisan') {
            const qrInput = document.getElementById('editQrInput');
            if (qrInput && qrInput.files && qrInput.files[0]) {
                const file = qrInput.files[0];
                const storageRef = ref(storage, 'users/' + user.uid + '_qr');
                promises.push(uploadBytes(storageRef, file, { contentType: file.type }).then(() => getDownloadURL(storageRef)).then(url => user.paymentQr = url));
            }
        }

        const timeoutPromise = new Promise((_, reject) => 
            setTimeout(() => reject(new Error("Storage Timeout! Are you running on localhost instead of C:/ path?")), 10000)
        );
        
        await Promise.race([Promise.all(promises), timeoutPromise]);

        btn.textContent = "Updating Database...";
        await setDoc(doc(db, 'users', user.uid), user, { merge: true });

        localStorage.setItem('rangpreet_user', JSON.stringify(user));
        document.dispatchEvent(new CustomEvent('authChanged', { detail: { user } }));
        closeModal();
        alert('Profile cloud sync successful!');

    } catch (error) {
        err.textContent = "Error: " + error.message;
        btn.textContent = "Save to Cloud";
        btn.disabled = false;
    }
};

window.fetchArtisanDashboardStats = async function(user) {
    try {
        const q = query(collection(db, "products"), where("artisan.en", "==", user.name));
        const querySnapshot = await getDocs(q);
        
        let count = 0;
        let html = '';
        
        querySnapshot.forEach((doc) => {
            count++;
            const p = doc.data();
            html += `
                <div class="order-item">
                    <div class="order-product">
                        <img src="${p.image}" class="order-img" style="border-radius:8px; object-fit:cover;">
                        <div>
                            <h4 style="margin-bottom: 4px;">${p.name.en}</h4>
                            <div style="font-size: 0.85rem; color: var(--text-muted);">₹${p.price}</div>
                        </div>
                    </div>
                    <div style="text-align: right;">
                        <div class="status-badge ${p.live ? 'status-pending' : 'status-delivered'}" style="margin-bottom: 4px;">${p.live ? 'Auction' : 'Fixed Price'}</div>
                        <button onclick="window.deleteProduct('${doc.id}')" style="background:none; border:none; color: #D32F2F; font-size: 0.8rem; cursor: pointer; display: flex; align-items: center; gap: 4px; margin-left: auto; margin-top: 6px;"><i class="ph ph-trash"></i> Remove</button>
                    </div>
                </div>
            `;
        });

        if (window.animateDashNumber) {
            window.animateDashNumber('dashActiveListings', count);
            window.animateDashNumber('dashMicroListings', count);
        }

        const myListingsEl = document.getElementById('dashMyListings');
        if(myListingsEl) {
            if(count > 0) {
                myListingsEl.innerHTML = html;
            } else {
                myListingsEl.innerHTML = `
                    <div style="text-align: center; padding: 30px; color: var(--text-muted);">
                        <i class="ph ph-package" style="font-size: 2rem; color: #ccc; margin-bottom: 10px;"></i>
                        <p data-en="You haven't uploaded any products yet." data-hi="आपने अभी तक कोई उत्पाद अपलोड नहीं किया है।">You haven't uploaded any products yet.</p>
                    </div>
                `;
            }
        }
    } catch(e) {
        console.error("Failed to load artisan stats", e);
    }
};

window.fetchBuyerDashboardStats = async function(user) {
    try {
        // 1. Fetch User's Orders
        const qOrders = query(collection(db, "orders"), where("buyerId", "==", user.uid));
        const ordersSnap = await getDocs(qOrders);
        
        let ordersCount = 0;
        let totalSpent = 0;
        let htmlOrders = '';
        
        ordersSnap.forEach((doc) => {
            ordersCount++;
            const o = doc.data();
            totalSpent += parseFloat(o.totalAmount || 0);
            
            htmlOrders += `
                <div class="order-item">
                    <div class="order-product">
                        <div style="width:48px;height:48px;border-radius:8px;background:var(--primary-dim);display:flex;align-items:center;justify-content:center;"><i class="ph ph-shopping-bag" style="font-size:1.4rem;color:var(--primary);"></i></div>
                        <div>
                            <h4 style="margin-bottom: 4px;">Order #${doc.id.substring(0,6).toUpperCase()}</h4>
                            <div style="font-size: 0.85rem; color: var(--text-muted);">₹${o.totalAmount || '0'} • ${new Date(o.createdAt).toLocaleDateString()}</div>
                        </div>
                    </div>
                    <div style="text-align: right;">
                        <div class="status-badge status-delivered">${o.status || 'Processing'}</div>
                    </div>
                </div>
            `;
        });

        if (window.animateDashNumber) {
            window.animateDashNumber('dashStat1Val', ordersCount);
            window.animateDashNumber('dashStat2Val', totalSpent);
        }

        const myListingsEl = document.getElementById('dashMyListings');
        if(myListingsEl) {
            if(ordersCount > 0) {
                myListingsEl.innerHTML = htmlOrders;
            } else {
                myListingsEl.innerHTML = `
                    <div style="text-align: center; padding: 30px; color: var(--text-muted);">
                        <i class="ph ph-shopping-bag" style="font-size: 2rem; color: #ccc; margin-bottom: 10px;"></i>
                        <p>You haven't ordered anything yet.</p>
                        <button class="primary-btn" onclick="window.switchView('view-explore')" style="margin-top:10px;">Explore Art</button>
                    </div>
                `;
            }
        }

        // 2. Fetch User's Bids
        // We fetch products where the user has placed a bid
        const qBids = query(collection(db, "products"));
        const productsSnap = await getDocs(qBids);
        
        let bidsCount = 0;
        let htmlBids = '';
        
        productsSnap.forEach((doc) => {
            const p = doc.data();
            if(!p.bids) return;
            
            // Check if user bid on this product
            const userBid = p.bids.find(b => b.userId === user.uid);
            if(userBid) {
                bidsCount++;
                
                let statusHtml = '';
                let isLost = false;
                
                if (p.live === true) {
                    statusHtml = `<div class="status-badge status-pending">Active Auction</div>
                                  <div style="font-size:0.8rem; margin-top:4px; font-weight:700;">Your Bid: ₹${userBid.amount}</div>`;
                } else {
                    // Auction ended
                    if (p.winnerId === user.uid) {
                        statusHtml = `<div class="status-badge status-delivered" style="background:#d4af37; color:#000;">You Won!</div>
                                      <button class="primary-btn" style="padding:4px 8px; font-size:0.75rem; margin-top:6px;" onclick="window.checkoutProduct('${doc.id}', ${userBid.amount})">Pay & Checkout</button>`;
                    } else {
                        isLost = true;
                        statusHtml = `<div class="status-badge" style="background:#eee; color:#666;">Auction Ended</div>
                                      <div style="font-size:0.75rem; color:#D32F2F; margin-top:4px;">Item bought by another user.<br>Better luck next time!</div>`;
                    }
                }
                
                htmlBids += `
                    <div class="order-item" style="${isLost ? 'opacity:0.7;' : ''}">
                        <div class="order-product">
                            <img src="${p.image}" class="order-img" style="border-radius:8px; object-fit:cover;">
                            <div>
                                <h4 style="margin-bottom: 4px;">${p.name.en || p.name}</h4>
                                <div style="font-size: 0.85rem; color: var(--text-muted);">Current Highest: ₹${p.price}</div>
                            </div>
                        </div>
                        <div style="text-align: right;">
                            ${statusHtml}
                        </div>
                    </div>
                `;
            }
        });

        if (window.animateDashNumber) {
            window.animateDashNumber('dashStat3Val', bidsCount);
        }

        const myZidList = document.getElementById('dashMyZidList');
        if(myZidList) {
            if(bidsCount > 0) {
                myZidList.innerHTML = htmlBids;
            } else {
                myZidList.innerHTML = `
                    <div style="text-align: center; padding: 30px; color: var(--text-muted);">
                        <i class="ph ph-gavel" style="font-size: 2rem; color: #ccc; margin-bottom: 10px;"></i>
                        <p>You haven't participated in any live auctions yet.</p>
                        <button class="primary-btn glass-btn-blue" onclick="window.switchView('view-live')" style="margin-top:10px;">Join Kala Mandi</button>
                    </div>
                `;
            }
        }
        
    } catch(e) {
        console.error("Failed to load buyer stats", e);
    }
};

window.deleteProduct = async function(productId) {
    if(!confirm("Are you sure you want to permanently remove this listing?")) return;
    
    try {
        await deleteDoc(doc(db, "products", productId));
        
        // Refresh dashboard and notify explore map
        const user = JSON.parse(localStorage.getItem('rangpreet_user'));
        if(user) window.fetchArtisanDashboardStats(user);
        document.dispatchEvent(new CustomEvent('cloudProductsUpdated'));
    } catch(e) {
        alert("Failed to delete listing: " + e.message);
    }
};
window.showPremiumUpgradeModal = function() {
    const html = `
        <div class="auth-box" style="text-align: center; max-width: 650px; margin: 0 auto; background: linear-gradient(to bottom right, #ffffff, #fffdf2); padding: 30px;">
            <div style="font-size: 3rem; color: #d4af37; margin-bottom: 5px;"><i class="ph-fill ph-crown"></i></div>
            <h2 style="font-family: var(--font-heading-hi); margin-bottom: 10px; color: #000;">Choose Your Legacy</h2>
            <p style="color: var(--text-muted); font-size: 0.95rem; margin-bottom: 25px;">Unlock exclusive access to Kala Mandi live auctions and secure the official Golden Tick across your Masterpieces globally!</p>
            
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 25px; text-align: left;">
                
                <!-- Kalakar Plan -->
                <div style="background: #fff; border: 2px solid #eee; border-radius: 12px; padding: 20px; position: relative; display: flex; flex-direction: column;">
                    <div style="font-weight: 800; font-size: 1.2rem; color: #000; margin-bottom: 5px;">Kalakar</div>
                    <div style="color: var(--text-muted); font-size: 0.8rem; margin-bottom: 15px;">For Individual Artisans</div>
                    <div style="font-size: 1.8rem; font-weight: 900; color: #d4af37; margin-bottom: 15px;">₹999<span style="font-size:0.9rem; color:var(--text-muted); font-weight:500;">/yr</span></div>
                    <ul style="list-style:none; padding:0; margin:0 0 20px 0; font-size:0.85rem; flex-grow: 1;">
                        <li style="margin-bottom:8px;"><i class="ph-bold ph-check" style="color:green; margin-right:5px;"></i> Golden Tick Verification</li>
                        <li style="margin-bottom:8px;"><i class="ph-bold ph-check" style="color:green; margin-right:5px;"></i> Host Live Auctions</li>
                        <li style="margin-bottom:8px;"><i class="ph-bold ph-check" style="color:green; margin-right:5px;"></i> Priority Buyer Support</li>
                    </ul>
                    <button class="primary-btn" id="btnBuyKalakar" style="width: 100%; border: 1px solid #d4af37; background: #fff; color: #000; font-weight:700;" onclick="window.processPremiumUpgrade('kalakar', 999)">Select Kalakar</button>
                </div>

                <!-- Vishwakarma Plan -->
                <div style="background: linear-gradient(135deg, #111, #222); border: 2px solid #d4af37; border-radius: 12px; padding: 20px; color: white; position: relative; display: flex; flex-direction: column;">
                    <div style="position:absolute; top:-10px; right:15px; background:#d4af37; color:black; font-size:0.65rem; font-weight:800; padding:4px 10px; border-radius:15px;">RECOMMENDED</div>
                    <div style="font-weight: 800; font-size: 1.2rem; margin-bottom: 5px; color:#fff;">Vishwakarma</div>
                    <div style="color: #aaa; font-size: 0.8rem; margin-bottom: 15px;">For Artisan Groups/Families</div>
                    <div style="font-size: 1.8rem; font-weight: 900; color: #d4af37; margin-bottom: 15px;">₹1999<span style="font-size:0.9rem; color:#aaa; font-weight:500;">/yr</span></div>
                    <ul style="list-style:none; padding:0; margin:0 0 20px 0; font-size:0.85rem; flex-grow: 1; color:#ddd;">
                        <li style="margin-bottom:8px;"><i class="ph-bold ph-check" style="color:#d4af37; margin-right:5px;"></i> Everything in Kalakar</li>
                        <li style="margin-bottom:8px;"><i class="ph-bold ph-check" style="color:#d4af37; margin-right:5px;"></i> Up to 5 Linked Accounts</li>
                        <li style="margin-bottom:8px;"><i class="ph-bold ph-check" style="color:#d4af37; margin-right:5px;"></i> Homepage Featuring</li>
                    </ul>
                    <button class="primary-btn" id="btnBuyVishwakarma" style="width: 100%; background: linear-gradient(45deg, #d4af37, #f3e5ab); color: #000; font-weight: 800;" onclick="window.processPremiumUpgrade('vishwakarma', 1999)">Select Vishwakarma</button>
                </div>
                
            </div>
            
            <div style="font-size: 0.75rem; color: #aaa;">Payments are securely vaulted via Razorpay Gateway.</div>
        </div>
    `;
    openModal(html);
};

window.processPremiumUpgrade = async function(planId, amount) {
    const btnData = planId === 'kalakar' ? { id: 'btnBuyKalakar', original: 'Select Kalakar' } : { id: 'btnBuyVishwakarma', original: 'Select Vishwakarma' };
    const btn = document.getElementById(btnData.id);
    
    btn.innerHTML = '<i class="ph-fill ph-spinner-gap ph-spin"></i> Processing...';
    btn.disabled = true;
    
    setTimeout(async () => {
        try {
            const user = JSON.parse(localStorage.getItem('rangpreet_user'));
            const docRef = doc(db, 'users', user.uid);
            await setDoc(docRef, { isPremium: true, premiumPlan: planId }, { merge: true });
            
            user.isPremium = true;
            user.premiumPlan = planId;
            localStorage.setItem('rangpreet_user', JSON.stringify(user));
            
            closeModal();
            alert(`Payment of ₹${amount} successful! Welcome to the ${planId.charAt(0).toUpperCase() + planId.slice(1)} Tier. You can now host Kala Mandi auctions.`);
            document.dispatchEvent(new CustomEvent('authChanged', { detail: { user } }));
        } catch(e) {
            btn.textContent = btnData.original;
            btn.disabled = false;
            alert("Upgrade failed: " + e.message);
        }
    }, 1500); 
};

// ── NEW DASHBOARD TAB & ANIMATION LOGIC ──

window.switchDashTab = function(tabId) {
    // Buttons state
    document.querySelectorAll('.dash-tab').forEach(b => b.classList.remove('active'));
    // we use event.currentTarget if available
    if(event && event.currentTarget) {
        event.currentTarget.classList.add('active');
    } else {
        const btn = document.querySelector(`.dash-tab[data-id="${tabId}"]`);
        if(btn) btn.classList.add('active');
    }

    // Content state
    document.querySelectorAll('.dash-tab-content').forEach(c => c.classList.remove('active'));
    const target = document.getElementById(tabId);
    if (target) target.classList.add('active');
};

window.animateDashNumber = function(elementId, endValue, duration = 1500) {
    const el = document.getElementById(elementId);
    if (!el) return;
    const start = 0;
    const end = parseFloat(endValue) || 0;
    if (end === 0) { el.textContent = '0'; return; }
    
    const increment = end / (duration / 16);
    let current = start;

    const animate = () => {
        current += increment;
        if (current >= end) {
            el.textContent = end;
        } else {
            el.textContent = Math.ceil(current);
            requestAnimationFrame(animate);
        }
    };
    requestAnimationFrame(animate);
};

setTimeout(initDashboard, 300);
