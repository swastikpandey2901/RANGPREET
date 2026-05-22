import { AppState, openDrawer, closeDrawer, openModal } from './main.js';
import { db, doc, getDoc } from './firebase.js';

export function initCheckout() {
    const cartBtn = document.getElementById('cartBtn');
    if(cartBtn) {
        // We leave the legacy cart handler active for safety, but override specific item purchases via native routing.
        cartBtn.addEventListener('click', () => {
             const badge = document.querySelector('.cart-badge');
             const count = parseInt(badge.textContent) || 0;
             if(count === 0) {
                 openDrawer(`
                    <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; height:100%; text-align:center; color:var(--text-muted);">
                        <i class="ph ph-shopping-cart" style="font-size:48px; margin-bottom:16px;"></i>
                        <h3>Your Cart is Empty</h3>
                        <p style="margin-top:8px;">Browse the Kala Mandi or Explore pages to discover unique art.</p>
                        <button class="primary-btn" style="margin-top:24px;" onclick="window.closeDrawer()">Continue Exploring</button>
                    </div>
                `);
             }
        });
    }
}

// -------------------------------------------------------------
// P2P Direct Checkout (0% Fee, Custom Artisan QR)
// -------------------------------------------------------------
window.initiateDirectCheckout = async function(productId) {
    document.querySelector('.cart-badge').textContent = '1';
    
    // Fetch product context
    const snap = await getDoc(doc(db, "products", productId));
    const p = snap.data();
    
    // Check if artisan provided a personal payment QR code
    if(!p.paymentQr) {
        alert("This Artisan has not linked a Direct Payment QR yet. Proceeding formally.");
        return; 
        // Can fallback to standard generic escrow here if needed
    }
    
    const ui = `
        <div style="padding: 20px; text-align: center;">
            <h2 style="font-family: var(--font-heading-hi); margin-bottom: 10px; color:#2E5A3E;">Direct P2P Checkout</h2>
            <p style="color: var(--text-muted); font-size: 0.9rem; margin-bottom: 25px;">Scan the Artisan's personal Payment Link to purchase directly. <strong>0% Platform Commission</strong>.</p>
            
            <div style="background: white; padding: 25px; border-radius: 12px; border: 2px solid #2E5A3E; display: inline-block;">
                <img src="${p.paymentQr}" style="width: 200px; height: 200px; object-fit: contain; margin-bottom: 15px; border-radius: 8px;">
                <h3 style="margin-bottom: 4px; font-weight:800; display:flex; justify-content:center; align-items:center; gap:6px;"><i class="ph-fill ph-check-circle" style="color:green;"></i> ${p.artisan.en}</h3>
                <div style="font-size: 0.85rem; color: var(--text-muted); margin-bottom:10px;">Verified Artisan UPI/Bank QR</div>
                
                <div style="font-size: 1.6rem; font-weight: 800; color: var(--text-main); border-top: 1px dashed #ccc; padding-top: 15px;">Amount due: ₹${p.price}</div>
            </div>
            
            <div style="margin-top: 30px; display:flex; flex-direction:column; gap:10px;">
                <button class="btn-blue" style="width:100%; background:#2E5A3E;" onclick="
                    alert('Payment Confirmed directly with the Artisan! Order Locked.'); 
                    document.querySelector('.cart-badge').textContent = '0';
                    window.closeDrawer();
                ">I have completed this payment securely</button>
            </div>
        </div>
    `;
    openDrawer(ui);
};

// -------------------------------------------------------------
// Platform Escrow Checkout (Live Auction Security)
// -------------------------------------------------------------
window.initiateEscrowCheckout = async function(productId, winningBidAmount) {
     document.querySelector('.cart-badge').textContent = '1';
     
     const snap = await getDoc(doc(db, "products", productId));
     const p = snap.data();
     
     // Math calculation for standard 5% gate fee structure
     const fee = Math.round(winningBidAmount * 0.05);
     const artisanCut = winningBidAmount - fee;
     
     const ui = `
        <div style="padding: 20px; text-align: center;">
            <h2 style="font-family: var(--font-heading-hi); margin-bottom: 10px; color:#d4af37;">Platform Escrow Security</h2>
            <p style="color: var(--text-muted); font-size: 0.85rem; margin-bottom: 25px;">Live Auction items must strictly route through the Platform Escrow Server to guarantee delivery trust and mitigate bidding fraud.</p>
            
            <div style="background: var(--bg-color); padding: 25px; border-radius: 12px; border: 2px dashed #d4af37; display: inline-block; position:relative; max-width: 100%;">
                <div style="position:absolute; top:-12px; right:-12px; background:#d4af37; color:black; padding:4px 12px; font-size:0.75rem; font-weight:800; border-radius:20px; box-shadow:0 4px 10px rgba(0,0,0,0.1);">ESCROW ACTIVE</div>
                
                <i class="ph-bold ph-qr-code" style="font-size:120px; color:var(--text-main); margin-bottom: 10px;"></i>
                <h3 style="margin-bottom: 15px; font-weight:800; display:flex; align-items:center; justify-content:center; gap:6px;">
                    <i class="ph-fill ph-lock-key" style="color:var(--text-main);"></i> RangPreet Secure Vault
                </h3>
                
                <div style="text-align:left; background: #fff; padding: 15px; border-radius: 8px; font-size:0.9rem; border:1px solid var(--border-light); width:100%;">
                    <div style="display:flex; justify-content:space-between; margin-bottom:8px;"><span>Final Winning Bid:</span> <strong>₹${winningBidAmount}</strong></div>
                    <div style="display:flex; justify-content:space-between; margin-bottom:8px; color:#D32F2F;"><span>Platform Intercept (5%):</span> <strong style="opacity:0.8">-₹${fee}</strong></div>
                    <div style="display:flex; justify-content:space-between; margin-bottom:4px; color:#2E5A3E;"><span>Artisan Transfer:</span> <strong>₹${artisanCut}</strong></div>
                </div>
                
                <div style="font-size: 1.5rem; font-weight: 800; color: #000; margin-top:20px; padding-top:10px;">Vault Transfer: ₹${winningBidAmount}</div>
            </div>
            
            <div style="margin-top: 30px;">
                <button class="primary-btn" style="width:100%; background:#d4af37; color:black; font-weight:900;" onclick="
                    alert('Funds securely vaulted in Escrow! The Artisan will directly dispatch the item presently.');
                    document.querySelector('.cart-badge').textContent = '0';
                    window.closeDrawer();
                ">Authorize Vault Deposit</button>
            </div>
        </div>
     `;
     openDrawer(ui);
};

window.finishCheckout = function() {
    closeDrawer();
};

// -------------------------------------------------------------
// Standard Cart Payment Gateway
// -------------------------------------------------------------
window.initiateGenericCheckout = function() {
    const rawCart = localStorage.getItem('rangpreet_cart');
    const cart = rawCart ? JSON.parse(rawCart) : [];
    
    if (cart.length === 0) {
        alert("Your cart is empty!");
        return;
    }
    
    const total = cart.reduce((sum, item) => sum + (parseInt(item.price) || 0) * (item.qty || 1), 0);
    
    // Close the cart drawer before opening the modal gateway
    if(window.closeCartDrawer) window.closeCartDrawer();
    
    const gatewayHtml = `
        <div style="padding: 10px; max-height: 80vh; overflow-y: auto;">
            <div id="pg-checkout-step">
                <div style="text-align: center; margin-bottom: 20px;">
                    <h2 style="font-family: var(--font-heading-hi); color:#d4af37; margin-bottom: 5px;">RangPreet Secure Pay</h2>
                    <p style="color: var(--text-muted); font-size: 0.85rem;">Official Payment Gateway</p>
                </div>
                
                <div style="background: var(--bg-color); padding: 15px; border-radius: 8px; border: 1px solid var(--border-light); margin-bottom: 20px;">
                    <div style="display:flex; justify-content:space-between; margin-bottom:8px; font-weight:600; color:var(--text-main);">
                        <span>Total Payable:</span> 
                        <span style="font-size:1.2rem; color:var(--primary);">₹${total.toLocaleString('en-IN')}</span>
                    </div>
                    <div style="font-size:0.8rem; color:var(--text-muted);">For ${cart.length} authentic traditional item(s)</div>
                </div>
                
                <h4 style="margin-bottom: 12px; color:var(--text-main);">Select Payment Method</h4>
                <div style="display:flex; flex-direction:column; gap: 10px; margin-bottom: 25px;">
                    <label style="border: 1px solid var(--primary); padding: 12px; border-radius: 8px; display:flex; align-items:center; gap:10px; cursor:pointer; background:rgba(192, 90, 53, 0.05);">
                        <input type="radio" name="pay_mode" value="upi" checked> 
                        <i class="ph-fill ph-device-mobile" style="font-size:1.4rem; color:var(--primary);"></i> 
                        <div style="flex:1;">
                            <div style="font-weight:600; font-size:0.95rem;">UPI (GPay, PhonePe, Paytm)</div>
                        </div>
                    </label>
                    <label style="border: 1px solid var(--border-light); padding: 12px; border-radius: 8px; display:flex; align-items:center; gap:10px; cursor:pointer;">
                        <input type="radio" name="pay_mode" value="card"> 
                        <i class="ph-fill ph-credit-card" style="font-size:1.4rem; color:var(--text-muted);"></i> 
                        <div style="flex:1;">
                            <div style="font-weight:600; font-size:0.95rem;">Credit / Debit Card</div>
                        </div>
                    </label>
                    <label style="border: 1px solid var(--border-light); padding: 12px; border-radius: 8px; display:flex; align-items:center; gap:10px; cursor:pointer;">
                        <input type="radio" name="pay_mode" value="netbanking"> 
                        <i class="ph-fill ph-bank" style="font-size:1.4rem; color:var(--text-muted);"></i> 
                        <div style="flex:1;">
                            <div style="font-weight:600; font-size:0.95rem;">Net Banking</div>
                        </div>
                    </label>
                </div>
                
                <button class="primary-btn" style="width:100%; padding:14px; font-size:1.1rem; box-shadow: 0 4px 15px rgba(212,175,55,0.3); background:var(--primary);" onclick="window.processGenericPayment()">
                    Pay ₹${total.toLocaleString('en-IN')} Securely
                </button>
                <div style="text-align:center; font-size:0.75rem; color:var(--text-muted); margin-top:10px;">
                    <i class="ph ph-shield-check"></i> 100% Encrypted & Secure
                </div>
            </div>
            
            <div id="pg-processing-step" style="display:none; text-align:center; padding: 40px 20px;">
                <div class="spinner" style="margin: 0 auto 20px;"></div>
                <h3 style="color:var(--text-main);">Processing Payment...</h3>
                <p style="color:var(--text-muted); font-size:0.85rem; margin-top:10px;">Please do not close this window or press back.</p>
            </div>
            
            <div id="pg-success-step" style="display:none; text-align:center; padding: 40px 20px;">
                <div class="check-circle" style="margin: 0 auto 20px;">
                    <i class="ph-bold ph-check"></i>
                </div>
                <h2 style="color:green; margin-bottom: 10px; font-family:var(--font-heading-hi);">Payment Successful!</h2>
                <p style="color:var(--text-muted); margin-bottom:25px;">Your order has been placed. Our artisans are overjoyed!</p>
                <div style="padding: 15px; background: rgba(0,128,0,0.05); border-radius: 8px; border: 1px dashed green; margin-bottom: 25px; color: green; font-weight: 600;">
                    Order ID: RP-${Math.floor(Math.random() * 900000) + 100000}
                </div>
                <button class="btn-blue" style="width:100%;" onclick="window.finalizeGenericPayment()">Continue Exploring</button>
            </div>
        </div>
    `;
    
    openModal(gatewayHtml);
};

window.processGenericPayment = function() {
    document.getElementById('pg-checkout-step').style.display = 'none';
    document.getElementById('pg-processing-step').style.display = 'block';
    
    setTimeout(() => {
        document.getElementById('pg-processing-step').style.display = 'none';
        document.getElementById('pg-success-step').style.display = 'block';
    }, 2500);
};

window.finalizeGenericPayment = function() {
    // Clear cart entirely
    localStorage.removeItem('rangpreet_cart');
    document.querySelector('.cart-badge').textContent = '0';
    try { if (window.cart) window.cart.length = 0; } catch(e){} // Optional local sync
    closeModal();
};

// Toggle border styling for radio buttons
document.addEventListener('change', function(e) {
    if(e.target.name === 'pay_mode') {
        const labels = document.querySelectorAll('input[name="pay_mode"]');
        labels.forEach(radio => {
            const parent = radio.parentElement;
            const icon = parent.querySelector('i');
            if (radio.checked) {
                parent.style.borderColor = 'var(--primary)';
                parent.style.background = 'rgba(192, 90, 53, 0.05)';
                if(icon) icon.style.color = 'var(--primary)';
            } else {
                parent.style.borderColor = 'var(--border-light)';
                parent.style.background = 'transparent';
                if(icon) icon.style.color = 'var(--text-muted)';
            }
        });
    }
});

setTimeout(initCheckout, 200);
