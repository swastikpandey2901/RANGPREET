import { AppState, openDrawer } from './main.js';
import { db, collection, getDocs, query, where } from './firebase.js';
import { IndiaMap } from './indiaPaths.js';

const customData = {
    'madhya-pradesh': { craft: {en: 'Zari Zardozi & Bagh Print', hi: 'ज़री ज़रदोज़ी'}, desc: {en: 'Heart of India, famous for exquisite Zari and Bagh prints.', hi: 'भारत का दिल, बेहतरीन ज़री और बाघ प्रिंट के लिए प्रसिद्ध।'} },
    'rajasthan': { craft: {en: 'Block Print', hi: 'ब्लॉक प्रिंट'}, desc: {en: 'Home to the iconic traditional hand-block printing.', hi: 'प्रतिष्ठित पारंपरिक हैंड-ब्लॉक प्रिंटिंग का घर।'} }
};

const INDIA_STATES = IndiaMap.locations.map(loc => {
    let d = loc.name;
    let fullId = d.toLowerCase().replace(/ /g, '-');
    let custom = customData[fullId] || customData[d.split(' ')[0].toLowerCase()];
    
    return {
        id: fullId,
        shortId: loc.id,
        name: { en: d, hi: d },
        craft: custom ? custom.craft : { en: 'Local Crafts', hi: 'स्थानीय शिल्प' },
        desc: custom ? custom.desc : { en: `Explore authentic artisan works preserving the heritage of ${d}.`, hi: `${d} की विरासत को संरक्षित करने वाले प्रामाणिक शिल्प देखें।` },
        path: loc.path,
        cx: 0,
        cy: 0,
        radius: 14,
        artisans: 0,
        neighbors: []
    };
});

export async function initMap() {
    try {
        const q = query(collection(db, "users"), where("type", "==", "Artisan"));
        const snapshot = await getDocs(q);
        
        INDIA_STATES.forEach(d => d.artisans = 0);
        
        snapshot.forEach(doc => {
            const user = doc.data();
            if(user.district || user.state) {
                const distId = (user.district || user.state).toLowerCase();
                const matched = INDIA_STATES.find(d => d.id === distId || d.name.en.toLowerCase().includes(distId));
                if(matched) matched.artisans++;
            }
        });
    } catch(e) {
        console.warn("Failed to fetch map artisan counts", e);
    }

    const container = document.getElementById('mp-map-container');
    
    const [vx, vy, vw, vh] = IndiaMap.viewBox.split(' ').map(Number);
    const paddedViewBox = `${vx - 20} ${vy - 40} ${vw + 40} ${vh + 60}`;
    
    let svgContent = `
        <svg id="mp-svg" viewBox="${paddedViewBox}" xmlns="http://www.w3.org/2000/svg">
            <defs>
                <filter id="soft-shadow">
                    <feDropShadow dx="0" dy="4" stdDeviation="8" flood-color="#000" flood-opacity="0.05" />
                </filter>
                <filter id="glow-highlight" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur stdDeviation="3" result="blur" />
                    <feComposite in="SourceGraphic" in2="blur" operator="over" />
                </filter>
    `;

    INDIA_STATES.forEach(d => {
        svgContent += `
                <clipPath id="clip-${d.id}">
                    <path d="${d.path}" />
                </clipPath>
        `;
    });

    svgContent += `</defs>
            <g id="map-paths-group">
    `;

    INDIA_STATES.forEach(d => {
        svgContent += `
            <g class="district-group" data-id="${d.id}" style="cursor: pointer; transition: transform 1.5s cubic-bezier(0.2, 0.8, 0.2, 1);">
                <path class="district-path" id="path-${d.id}" d="${d.path}" filter="url(#soft-shadow)" fill="#FFFFFF" stroke="#C05A35" stroke-width="1.5" style="transition: all 0.4s ease;" />
            </g>
        `;
    });

    svgContent += `</g>
            <g id="map-labels-group"></g>
            <g id="map-cars-group"></g>
        </svg>
    `;
    

    
    // Safely inject without destroying the sticky title
    const loadingEl = container.querySelector('.map-loading');
    if (loadingEl) loadingEl.remove();
    container.insertAdjacentHTML('beforeend', svgContent);

    const imageMapping = {
        'andaman-and-nicobar': 'andaman and nicobar.jpeg',
        'andaman-and-nicobar-islands': 'andaman and nicobar.jpeg',
        'andaman-&-nicobar-islands': 'andaman and nicobar.jpeg',
        'andhra-pradesh': 'andrapradesh.jpeg',
        'arunachal-pradesh': 'arunachal pradesh , sikkim.jpeg',
        'assam': 'assam.jpeg',
        'bihar': 'bihar.jpeg',
        'chhattisgarh': 'chhatisgarh.jpeg',
        'goa': 'goa.jpeg',
        'gujarat': 'gujrat.jpeg',
        'himachal-pradesh': 'himachal pradesh.jpeg',
        'jammu-and-kashmir': 'jammu and kashmer.jpeg',
        'jammu-&-kashmir': 'jammu and kashmer.jpeg',
        'jharkhand': 'jharkhand.jpeg',
        'karnataka': 'karnataka.jpeg',
        'kerala': 'kerala.jpeg',
        'lakshadweep': 'lakshwadeep.jpeg',
        'madhya-pradesh': 'madhyapradesh.jpeg',
        'maharashtra': 'maharashtra.jpeg',
        'manipur': 'manipur.jpeg',
        'meghalaya': 'meghalaya.jpeg',
        'mizoram': 'mizoram.jpeg',
        'nagaland': 'nagaland.jpeg',
        'odisha': 'odisa.jpeg',
        'punjab': 'punjab.jpeg',
        'rajasthan': 'rajasthan.jpeg',
        'sikkim': 'arunachal pradesh , sikkim.jpeg',
        'telangana': 'talangana.jpeg',
        'tamil-nadu': 'tamil nadu.jpeg',
        'uttar-pradesh': 'uttar pradesh.jpeg',
        'uttarakhand': 'uttrakhand.jpeg',
        'west-bengal': 'west bengal.jpeg'
    };

    // Compute bounding boxes for cx, cy and add image clip masks
    INDIA_STATES.forEach(d => {
        const pathEl = document.getElementById(`path-${d.id}`);
        if(pathEl) {
            const bbox = pathEl.getBBox();
            d.cx = bbox.x + bbox.width / 2;
            d.cy = bbox.y + bbox.height / 2;
            
            const g = pathEl.parentNode;
            
            // Scatter to 3 sides: Left, Right, and Down.
            const mapCenterX = 450;
            const mapCenterY = 450;
            const angle = Math.atan2(d.cy - mapCenterY, d.cx - mapCenterX);
            
            // Distance to push outward (smaller distance creates a slower, softer, more romantic float)
            const dist = 400 + Math.random() * 500;
            let rx = Math.cos(angle) * dist;
            let ry = Math.sin(angle) * dist;
            
            // To push ONLY left, right, and down:
            // If ry is negative (meaning it's going UP), flip it so it goes DOWN
            if (ry < 0) {
                ry = Math.abs(ry) + 400; 
                rx *= 1.5; // push them wider to the sides
            }
            
            const rrot = (Math.random() - 0.5) * 45;

            g.setAttribute('data-rx', rx);
            g.setAttribute('data-ry', ry);
            g.setAttribute('data-rrot', rrot);
            
            // Insert real image frame mapped to state name
            const img = document.createElementNS('http://www.w3.org/2000/svg', 'image');
            
            let filename = imageMapping[d.id];
            if (filename) {
                img.setAttribute('href', `./map/${filename}`); 
            } else {
                img.setAttribute('href', 'https://images.unsplash.com/photo-1600100397608-2617f694eabc?q=80&w=600&auto=format&fit=crop'); 
            }

            img.setAttribute('x', bbox.x);
            img.setAttribute('y', bbox.y);
            img.setAttribute('width', bbox.width);
            img.setAttribute('height', bbox.height);
            img.setAttribute('clip-path', `url(#clip-${d.id})`);
            img.setAttribute('preserveAspectRatio', 'xMidYMid slice');
            img.style.opacity = '1'; 
            img.style.pointerEvents = 'none';
            img.style.transition = 'opacity 0.4s ease';
            img.classList.add('district-img');
            g.appendChild(img);
        }
    });

    // Determine initial starting point (Delhi)
    const initialStart = INDIA_STATES.find(d => d.id === 'delhi' || d.name.en.toLowerCase().includes('delhi')) || INDIA_STATES[0];

    const islandIds = ['andaman', 'nicobar', 'lakshadweep'];
    const mainlandStates = INDIA_STATES.filter(d => !islandIds.some(i => d.id.includes(i)));

    // Calculate hidden logical connections for autonomous vehicles (no lines drawn)
    mainlandStates.forEach(d => {
        if(!d.neighbors) d.neighbors = [];
        const distances = mainlandStates.filter(o => o.id !== d.id).map(o => {
            const dist = Math.sqrt(Math.pow(o.cx - d.cx, 2) + Math.pow(o.cy - d.cy, 2));
            return { state: o, dist };
        });
        distances.sort((a,b) => a.dist - b.dist);
        
        const closest = distances.slice(0, 3).map(x => x.state);
        closest.forEach(neighbor => {
            if(!d.neighbors.includes(neighbor)) d.neighbors.push(neighbor);
            if(!neighbor.neighbors) neighbor.neighbors = [];
            if(!neighbor.neighbors.includes(d)) neighbor.neighbors.push(d);
        });
    });

    const andaman = INDIA_STATES.find(d => d.id.includes('andaman'));
    const lakshadweep = INDIA_STATES.find(d => d.id.includes('lakshadweep'));
    const tamilNadu = INDIA_STATES.find(d => d.id.includes('tamil-nadu')) || initialStart;
    const kerala = INDIA_STATES.find(d => d.id.includes('kerala')) || initialStart;

    // Render state names
    let labelsHtml = '';
    INDIA_STATES.forEach(d => {
        let ftSize = d.id === 'goa' || d.id === 'delhi' || d.id === 'sikkim' || d.id === 'tripura' ? 6 : 9;
        labelsHtml += `<text id="label-${d.id}" x="${d.cx}" y="${d.cy}" text-anchor="middle" dominant-baseline="middle" font-size="${ftSize}" font-weight="700" fill="#312217" style="pointer-events: none; transition: transform 1.5s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 1.5s ease; font-family: var(--font-heading-en); text-shadow: 2px 2px 2px #FFF, -2px -2px 2px #FFF, 2px -2px 2px #FFF, -2px 2px 2px #FFF, 0px 4px 6px rgba(0,0,0,0.5);">${d.name['en']}</text>`;
    });
    document.getElementById('map-labels-group').innerHTML = labelsHtml;

    // Autonomous wandering vehicles removed

    // ── Mobile: skip scatter animation, show map fully assembled ──
    const isMobile = window.innerWidth <= 768;

    if (isMobile) {
        // Force p=1 immediately — no scroll needed, map fully assembled
        window.assemblyProgress = 1;
        const groups = document.querySelectorAll('.district-group');
        groups.forEach(g => {
            g.style.transform = 'translate(0px, 0px) rotate(0deg)';
            g.style.opacity   = '1';
            g.style.transition = 'none'; // Instant — no animation lag on mobile

            const id = g.getAttribute('data-id');
            const label = document.getElementById(`label-${id}`);
            if (label) {
                label.style.transform = 'translate(0px, 0px)';
                label.style.opacity   = '1';
                label.style.transition = 'none';
            }
        });
        // No scroll listener needed on mobile
    } else {
        // ── Desktop: animated scroll-driven scatter → assemble ──
        window.assemblyProgress = 0;
        function updateMapAssembly() {
            const mapSection = document.getElementById('safar-map-anchor');
            if (!mapSection) return;

            const rect   = mapSection.getBoundingClientRect();
            const startY = 120;
            const endY   = -(window.innerHeight * 1.2);

            let p = (startY - rect.top) / (startY - endY);
            p = Math.max(0, Math.min(1, p));
            window.assemblyProgress = p;

            const groups = document.querySelectorAll('.district-group');
            groups.forEach(g => {
                if (g.isHovered && p === 1) return;

                const rx = parseFloat(g.getAttribute('data-rx') || 0);
                const ry = parseFloat(g.getAttribute('data-ry') || 0);
                const rr = parseFloat(g.getAttribute('data-rrot') || 0);

                const currentX = rx * (1 - p);
                const currentY = ry * (1 - p);
                const currentR = rr * (1 - p);

                const transformStr = `translate(${currentX}px, ${currentY}px) rotate(${currentR}deg)`;
                g.style.transform = transformStr;

                const opacityVal = Math.min(1, Math.max(0.2, p));
                g.style.opacity  = opacityVal;

                const id    = g.getAttribute('data-id');
                const label = document.getElementById(`label-${id}`);
                if (label) {
                    label.style.transform = transformStr;
                    label.style.opacity   = p < 0.5 ? 0 : (p - 0.5) * 2;
                }
            });
        }

        window.addEventListener('scroll', updateMapAssembly);
        updateMapAssembly();
    }

    attachMapEvents();
    
    // Cars animation removed
}

function attachMapEvents() {
    const groups = document.querySelectorAll('.district-group');
    
    groups.forEach(g => {
        const id = g.getAttribute('data-id');
        const data = INDIA_STATES.find(d => d.id === id);

        g.addEventListener('mouseenter', (e) => {
            if (window.assemblyProgress < 0.85) return;
            g.isHovered = true;
            // Pop effect up onto scale(1.08)
            g.style.transform = 'scale(1.08)';
            g.style.transformOrigin = `${data.cx}px ${data.cy}px`;
            
            const path = g.querySelector('.district-path');
            if (path) {
                path.setAttribute('fill', '#FFF0E6');
                path.setAttribute('filter', 'url(#glow-highlight)');
            }
            const img = g.querySelector('.district-img');
            if(img) {
                img.style.opacity = '1';
            }
        });

        g.addEventListener('mouseleave', () => {
            g.isHovered = false;
            if (window.assemblyProgress < 0.85) return;
            // Remove highlighting
            g.style.transform = 'scale(1)';
            
            const path = g.querySelector('.district-path');
            if (path) {
                path.setAttribute('fill', '#FFFFFF');
                path.setAttribute('filter', 'url(#soft-shadow)');
            }
        });

        g.addEventListener('click', () => {
            if (window.assemblyProgress < 0.85) return;
            g.style.transform = 'scale(1)';
            const path = g.querySelector('.district-path');
            if (path) {
                path.setAttribute('fill', '#FFFFFF');
                path.setAttribute('filter', 'url(#soft-shadow)');
            }
            if (data && data.shortId) {
                window.location.href = `state.html?id=${data.shortId}`;
            }
        });
    });
}


function openDistrictDrawer(data) {
    const lang = AppState.lang;
    const drawerHtml = `
        <div style="display:flex; flex-direction:column; gap:24px; height: 100%;">
            <div style="padding-bottom: 20px; border-bottom: 1px solid var(--border-light);">
                <h2 style="font-family: ${lang === 'en' ? 'var(--font-heading-en)' : 'var(--font-heading-hi)'}; font-size: 2rem; color: var(--primary);">
                    ${data.name[lang]}
                </h2>
                <h4 style="color: var(--secondary); margin-bottom: 12px; font-weight: 600;">${data.craft[lang]}</h4>
                <p style="color: var(--text-muted); font-size: 0.95rem; line-height: 1.6;">
                    ${data.desc[lang]}
                </p>
            </div>
            
            <div style="flex: 1; overflow-y: auto;">
                <h3 style="margin-bottom: 16px; font-size: 1.2rem;" data-en="Authentic Listings" data-hi="प्रामाणिक लिस्टिंग">Authentic Listings</h3>
                <div id="districtListingsContainer">
                    <p style="text-align: center; color: var(--text-muted); padding: 20px;">Searching authentic artisan listings...</p>
                </div>
            </div>
        </div>
    `;
    
    openDrawer(drawerHtml);
    fetchDistrictProducts(data.name.en);
}

async function fetchDistrictProducts(districtName) {
    const container = document.getElementById('districtListingsContainer');
    if(!container) return;

    try {
        const querySnapshot = await getDocs(collection(db, "products"));
        let html = '';
        let found = 0;

        querySnapshot.forEach((doc) => {
            const p = doc.data();
            if(p.district === districtName || districtName.includes(p.district) || p.district.includes(districtName)) {
                found++;
                const imgSrc = p.image;
                html += `
                    <div style="background: var(--white); border: 1px solid var(--border-light); border-radius: 16px; overflow: hidden; margin-bottom: 20px; box-shadow: var(--shadow-soft);">
                        <div style="height: 200px; background: url('${imgSrc}') center/cover;">
                            ${p.live ? `<div style="padding: 12px;">
                                <div style="background: rgba(255,255,255,0.9); display: inline-flex; align-items:center; gap: 6px; padding: 4px 10px; border-radius: var(--radius-pill); font-size: 0.8rem; font-weight: 600; color: #D32F2F;">
                                    <span style="display:inline-block; width:8px; height:8px; background:#D32F2F; border-radius:50%; animation: pulse 1s infinite;"></span> Live Auction
                                </div>
                            </div>` : ''}
                        </div>
                        <div style="padding: 16px;">
                            <h4 style="margin-bottom: 4px;">${p.name.en}</h4>
                            <p style="color: var(--text-muted); font-size: 0.85rem; margin-bottom: 12px;">By ${p.artisan.en}</p>
                            <div style="display: flex; justify-content: space-between; align-items: flex-end;">
                                <div>
                                    <div style="font-size: 0.8rem; color: var(--text-muted);">${p.live ? 'Current Bid' : 'Fixed Price'}</div>
                                    <div style="font-size: 1.25rem; font-weight: 700; color: var(--primary);">₹${p.price}</div>
                                </div>
                                ${p.live ? `<button class="primary-btn" onclick="window.placeBidPrompt()">Bid Now</button>` : `<button class="secondary-btn" onclick="window.addToCart(${p.price})" style="border: 1px solid var(--primary); color: var(--primary); background: transparent;">Add to Cart</button>`}
                            </div>
                        </div>
                    </div>
                `;
            }
        });

        if(found === 0) {
            container.innerHTML = `<div style="text-align: center; color: var(--text-muted); padding: 40px 20px;">
                <i class="ph ph-package" style="font-size: 2.5rem; color: #dcdcdc; margin-bottom: 10px;"></i>
                <p>No listings from ${districtName} currently.</p>
            </div>`;
        } else {
            container.innerHTML = html;
        }

    } catch (e) {
        container.innerHTML = `<p style="color:red; text-align:center;">Failed to load listings.</p>`;
        console.error(e);
    }
}

// window.addToCart is defined in product-modal.js — do NOT redefine it here
// The product-modal.js version manages the real cart array + localStorage correctly

function showCartToast(text) {
    let toast = document.getElementById('cart-toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'cart-toast';
        toast.style.cssText = `
            position: fixed; bottom: 90px; left: 50%; transform: translateX(-50%) translateY(0);
            background: #2E5A3E; color: #fff;
            padding: 10px 20px; border-radius: 30px;
            font-size: 0.85rem; font-weight: 600;
            box-shadow: 0 6px 20px rgba(0,0,0,0.18);
            z-index: 9999; display:flex; align-items:center; gap:8px;
            opacity:0; transition: opacity 0.25s ease, bottom 0.3s ease;
            white-space: nowrap;
        `;
        document.body.appendChild(toast);
    }
    toast.innerHTML = `<i class="ph-bold ph-check-circle"></i> Added to cart: ${text}`;
    toast.style.opacity = '1';
    toast.style.bottom = '100px';
    clearTimeout(toast._hideTimer);
    toast._hideTimer = setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.bottom = '90px';
    }, 2600);
}

window.placeBidPrompt = function() {
    alert("Live bidding functionality opens bidding modal here.");
};

// Initialize after a small delay to simulate loading the heavy map data
setTimeout(initMap, 800);
