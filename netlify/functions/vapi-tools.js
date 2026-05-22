// ╔══════════════════════════════════════════════════════════════╗
// ║   RANGPREET × VAPI — Tool Call Handler                      ║
// ║   Vapi agent calls this endpoint when it needs to:          ║
// ║   • Fetch products from Firebase                            ║
// ║   • Place an order into Firebase                            ║
// ║   • Check order status                                      ║
// ║   • Verify user via Email OTP (NEW)                         ║
// ╚══════════════════════════════════════════════════════════════╝

const https = require('https');

const CORS_HEADERS = {
    'Access-Control-Allow-Origin':  '*',
    'Access-Control-Allow-Headers': 'Content-Type, x-vapi-secret',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type':                 'application/json'
};

// ─── Firebase project config (hardcoded — already public in your client JS) ───
const FIREBASE_PROJECT_ID = 'rangpreet-a4f0b';
const FIREBASE_API_KEY    = process.env.FIREBASE_API_KEY || 'AIzaSyDFgUsUxWdL1FZuVJGSbAcVKCOcCrQmOSQ';
const FIRESTORE_BASE      = `firestore.googleapis.com`;
const FIRESTORE_PATH      = `/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;

// ─── Optional: set VAPI_SECRET in Netlify env vars → same value in Vapi dashboard ───
const VAPI_SECRET = process.env.VAPI_SECRET || null;

// ─── Resend API key for sending OTP emails (free: 3000 emails/month) ───
// Sign up free at resend.com → Create API Key → add to Netlify env vars
const RESEND_API_KEY = process.env.RESEND_API_KEY || '';

// OTP expiry: 10 minutes
const OTP_EXPIRY_MS = 10 * 60 * 1000;

// ══════════════════════════════════════════════════════════════════
//  ENTRY POINT
// ══════════════════════════════════════════════════════════════════
exports.handler = async function (event) {
    if (event.httpMethod === 'OPTIONS') {
        return { statusCode: 204, headers: CORS_HEADERS, body: '' };
    }
    if (event.httpMethod !== 'POST') {
        return { statusCode: 405, headers: CORS_HEADERS, body: 'Method Not Allowed' };
    }

    // ── Optional secret verification ──
    if (VAPI_SECRET) {
        const incomingSecret = event.headers['x-vapi-secret'] || event.headers['X-Vapi-Secret'];
        if (incomingSecret !== VAPI_SECRET) {
            return { statusCode: 403, headers: CORS_HEADERS, body: JSON.stringify({ error: 'Unauthorized' }) };
        }
    }

    try {
        const body = JSON.parse(event.body || '{}');

        // ── Vapi sends a "message" object with toolCallList ──
        const message       = body.message || {};
        const toolCallList  = message.toolCallList || [];
        const callInfo      = message.call || {};

        // Extract caller phone (Vapi provides this automatically)
        const callerPhone = callInfo.customer?.number || callInfo.phoneNumber?.number || 'Unknown';

        const results = [];

        for (const toolCall of toolCallList) {
            const toolName = toolCall.function?.name;
            let args = {};
            try { args = JSON.parse(toolCall.function?.arguments || '{}'); } catch(e) {}

            let result = '';

            if (toolName === 'verify_user') {
                result = await handleVerifyUser(args);
            } else if (toolName === 'confirm_otp') {
                result = await handleConfirmOtp(args);
            } else if (toolName === 'get_products') {
                result = await handleGetProducts(args);
            } else if (toolName === 'place_order') {
                result = await handlePlaceOrder({ ...args, callerPhone });
            } else if (toolName === 'check_order') {
                result = await handleCheckOrder(args);
            } else {
                result = `Tool "${toolName}" is not recognized.`;
            }

            results.push({
                toolCallId: toolCall.id,
                result
            });
        }

        return {
            statusCode: 200,
            headers: CORS_HEADERS,
            body: JSON.stringify({ results })
        };

    } catch (err) {
        console.error('vapi-tools error:', err);
        return {
            statusCode: 500,
            headers: CORS_HEADERS,
            body: JSON.stringify({ error: err.message || 'Internal error' })
        };
    }
};

// ══════════════════════════════════════════════════════════════════
//  TOOL 0a: VERIFY USER — Check Firebase Auth + Send OTP email
//  Args: { email }
// ══════════════════════════════════════════════════════════════════
async function handleVerifyUser(args) {
    const email = (args.email || '').trim().toLowerCase();

    if (!email || !email.includes('@')) {
        return 'Kripya apni valid email address batayein. Jaise: example@gmail.com';
    }

    try {
        // ── Check if user exists in Firebase Auth ──
        const signInMethods = await checkFirebaseUserExists(email);

        if (!signInMethods || signInMethods.length === 0) {
            // User does NOT exist in Firebase
            return `"${email}" RangPreet pe registered nahi hai. Kripya pehle website pe register karein: rangpreet.netlify.app — phir call karein!`;
        }

        // ── User exists — generate 6-digit OTP ──
        const otp       = Math.floor(100000 + Math.random() * 900000).toString();
        const expiresAt = Date.now() + OTP_EXPIRY_MS;

        // ── Store OTP in Firestore (otp_sessions collection) ──
        await firestoreSetDoc('otp_sessions', email.replace(/[.@]/g, '_'), {
            email:     { stringValue: email },
            otp:       { stringValue: otp },
            expiresAt: { integerValue: String(expiresAt) },
            verified:  { booleanValue: false }
        });

        // ── Send OTP via email ──
        await sendOtpEmail(email, otp);

        return `Aapka account mil gaya! Aapki email "${email}" pe ek 6-digit OTP bheja gaya hai. Please apna OTP batayein. OTP 10 minute mein expire hoga.`;

    } catch (e) {
        console.error('verify_user error:', e);
        return 'User verify karne mein problem aayi. Thodi der baad try karein.';
    }
}

// ══════════════════════════════════════════════════════════════════
//  TOOL 0b: CONFIRM OTP — Verify the OTP user spoke
//  Args: { email, otp }
// ══════════════════════════════════════════════════════════════════
async function handleConfirmOtp(args) {
    const email = (args.email || '').trim().toLowerCase();
    const otp   = (args.otp   || '').trim().replace(/\s/g, '');

    if (!email || !otp) {
        return 'Email aur OTP dono chahiye. Please apna OTP dobara bolein.';
    }

    try {
        const docKey  = email.replace(/[.@]/g, '_');
        const docData = await firestoreGetDoc('otp_sessions', docKey);
        const session = parseFirestoreDoc(docData);

        if (!session || !session.otp) {
            return 'OTP session nahi mili. Kripya pehle apni email verify karwayein.';
        }

        if (Date.now() > parseInt(session.expiresAt)) {
            return 'OTP expire ho gaya hai. Kripya dobara verify karein — main aapko naya OTP bhejta hoon.';
        }

        if (session.otp !== otp) {
            return 'OTP galat hai. Dhyan se bolein — 6 numbers ka code jo email pe aaya tha.';
        }

        // ── OTP correct — mark as verified ──
        await firestoreSetDoc('otp_sessions', docKey, {
            email:    { stringValue: email },
            otp:      { stringValue: otp },
            expiresAt:{ integerValue: String(session.expiresAt) },
            verified: { booleanValue: true }
        });

        return `OTP sahi hai! Aap successfully verify ho gaye hain. Ab aap products browse kar sakte hain ya order place kar sakte hain. Kya karna chahenge?`;

    } catch (e) {
        console.error('confirm_otp error:', e);
        return 'OTP confirm karne mein problem aayi. Thodi der baad try karein.';
    }
}

// ══════════════════════════════════════════════════════════════════
//  TOOL 1: GET PRODUCTS
//  Args: { category?, state?, max_price?, search? }
// ══════════════════════════════════════════════════════════════════
async function handleGetProducts(args) {
    try {
        const allDocs = await firestoreGet('products');
        let products  = allDocs.map(parseFirestoreDoc);

        // ── Filter by category ──
        if (args.category) {
            const cat = args.category.toLowerCase();
            products = products.filter(p =>
                (p.category?.en || '').toLowerCase().includes(cat) ||
                (p.category?.hi || '').toLowerCase().includes(cat) ||
                (p.name?.en     || '').toLowerCase().includes(cat)
            );
        }

        // ── Filter by state ──
        if (args.state) {
            const st = args.state.toLowerCase();
            products = products.filter(p =>
                (p.state    || '').toLowerCase().includes(st) ||
                (p.district || '').toLowerCase().includes(st)
            );
        }

        // ── Filter by max price ──
        if (args.max_price) {
            products = products.filter(p => parseInt(p.price) <= parseInt(args.max_price));
        }

        // ── Filter by search keyword ──
        if (args.search) {
            const kw = args.search.toLowerCase();
            products = products.filter(p =>
                JSON.stringify(p).toLowerCase().includes(kw)
            );
        }

        // ── Only in-stock items ──
        products = products.filter(p => !p.live && (p.qty === undefined || p.qty > 0));

        if (products.length === 0) {
            return 'Koi product nahi mila aapke filter ke liye. Kya aap koi aur category ya price range try karna chahenge?';
        }

        // ── Format for voice (max 5 results) ──
        const top5 = products.slice(0, 5);
        const lines = top5.map((p, i) => {
            const name    = p.name?.en    || 'Unknown Product';
            const price   = p.price       ? `₹${p.price}` : 'Price on request';
            const artisan = p.artisan?.en || 'Unknown Artisan';
            const loc     = p.district    ? `from ${p.district}` : '';
            return `${i + 1}. ${name} by ${artisan} ${loc} — ${price}. Product ID: ${p.id}`;
        }).join('. ');

        return `Maine ${products.length} product${products.length > 1 ? 's' : ''} find kiye. Top ${top5.length} hain: ${lines}. Kya aap kisi specific product ka order karna chahenge? Uska Product ID batayein.`;

    } catch (e) {
        console.error('get_products error:', e);
        return 'Products fetch karne mein kuch dikkat aayi. Thodi der baad try karein.';
    }
}

// ══════════════════════════════════════════════════════════════════
//  TOOL 2: PLACE ORDER
//  Args: { product_id, customer_name, address, quantity? }
// ══════════════════════════════════════════════════════════════════
async function handlePlaceOrder(args) {
    try {
        if (!args.product_id || !args.customer_name || !args.address) {
            return 'Order place karne ke liye mujhe Product ID, aapka naam, aur delivery address chahiye. Kya aap ye details de sakte hain?';
        }

        // ── Verify product exists and is in stock ──
        let product = null;
        try {
            const doc = await firestoreGetDoc('products', args.product_id);
            product = parseFirestoreDoc(doc);
        } catch(e) {
            return `Product ID "${args.product_id}" nahi mila. Kya aap sahi Product ID confirm karenge?`;
        }

        if (product.qty !== undefined && product.qty <= 0) {
            return `"${product.name?.en || args.product_id}" abhi stock mein nahi hai. Koi aur product try karein?`;
        }

        // ── Generate order ID ──
        const orderId  = 'RP-' + Date.now().toString().slice(-6) + '-CALL';
        const quantity = parseInt(args.quantity) || 1;
        const price    = parseInt(product.price) || 0;

        const orderData = {
            orderId:       { stringValue: orderId },
            productId:     { stringValue: args.product_id },
            productName:   { stringValue: product.name?.en || args.product_id },
            customerName:  { stringValue: args.customer_name },
            customerPhone: { stringValue: args.callerPhone || 'Unknown' },
            address:       { stringValue: args.address },
            quantity:      { integerValue: String(quantity) },
            price:         { integerValue: String(price) },
            totalAmount:   { integerValue: String(price * quantity) },
            status:        { stringValue: 'pending' },
            source:        { stringValue: 'voice_call' },    // Marks this as a call order
            createdAt:     { integerValue: String(Date.now()) },
            artisanId:     { stringValue: product.artisanUid || product.uid || '' },
            artisanName:   { stringValue: product.artisan?.en || '' }
        };

        // ── Write order to Firestore ──
        await firestoreCreate('orders', orderData);

        const total = (price * quantity).toLocaleString('en-IN');
        return `Aapka order successfully place ho gaya! Order ID hai: ${orderId}. "${product.name?.en}" ke liye total amount ₹${total} hai. Aapke address "${args.address}" pe delivery ki jayegi. Artisan aapko jald hi contact karenge. Dhanyawad!`;

    } catch (e) {
        console.error('place_order error:', e);
        return 'Order place karne mein kuch problem aayi. Thodi der baad try karein ya website pe order karein.';
    }
}

// ══════════════════════════════════════════════════════════════════
//  TOOL 3: CHECK ORDER STATUS
//  Args: { order_id }
// ══════════════════════════════════════════════════════════════════
async function handleCheckOrder(args) {
    if (!args.order_id) {
        return 'Order status check karne ke liye Order ID batayein. Order ID kuch aisa hoga: RP-123456.';
    }

    try {
        // Query orders where orderId == args.order_id
        const allOrders = await firestoreGet('orders');
        const orders = allOrders.map(parseFirestoreDoc);
        const order = orders.find(o => o.orderId === args.order_id);

        if (!order) {
            return `Order ID "${args.order_id}" nahi mili. Kya Order ID sahi hai?`;
        }

        const statusMap = {
            'pending':   'Pending — Artisan ne abhi confirm nahi kiya',
            'confirmed': 'Confirmed — Artisan ne accept kar liya',
            'shipped':   'Shipped — Aapka order raste mein hai',
            'delivered': 'Delivered — Order pahunch gaya',
            'cancelled': 'Cancelled'
        };
        const statusText = statusMap[order.status] || order.status;

        return `Order ${args.order_id} ka status hai: ${statusText}. Product: ${order.productName}. Total: ₹${order.totalAmount}.`;

    } catch (e) {
        console.error('check_order error:', e);
        return 'Order status check karne mein problem aayi. Thodi der baad try karein.';
    }
}

// ══════════════════════════════════════════════════════════════════
//  AUTH HELPERS
// ══════════════════════════════════════════════════════════════════

// Check Firebase Auth: returns array of sign-in methods (empty = user not found)
function checkFirebaseUserExists(email) {
    return new Promise((resolve, reject) => {
        const payload = JSON.stringify({
            identifier:   email,
            continueUri:  'https://rangpreet.netlify.app'
        });
        const options = {
            hostname: 'identitytoolkit.googleapis.com',
            path:     `/v1/accounts:fetchSignInMethodsForEmail?key=${FIREBASE_API_KEY}`,
            method:   'POST',
            headers: {
                'Content-Type':   'application/json',
                'Content-Length': Buffer.byteLength(payload)
            }
        };
        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const json = JSON.parse(data);
                    resolve(json.signinMethods || []);
                } catch(e) { reject(e); }
            });
        });
        req.on('error', reject);
        req.write(payload);
        req.end();
    });
}

// Send OTP email via Resend (free: resend.com)
function sendOtpEmail(toEmail, otp) {
    if (!RESEND_API_KEY) {
        console.warn('RESEND_API_KEY not set. OTP not sent via email. OTP was:', otp);
        return Promise.resolve(); // Dev mode — just log
    }
    const payload = JSON.stringify({
        from:    'RangPreet <onboarding@resend.dev>',
        to:      [toEmail],
        subject: `${otp} — RangPreet Phone Order OTP`,
        html: `
            <div style="font-family:sans-serif;max-width:480px;margin:auto;padding:32px;border:1px solid #eee;border-radius:12px;">
                <h2 style="color:#C05A35;margin-bottom:8px;">🎨 RangPreet</h2>
                <p style="color:#555;">Aapne phone se order karne ke liye call kiya hai.</p>
                <div style="background:#fff8f0;border:2px solid #C05A35;border-radius:8px;padding:20px;text-align:center;margin:24px 0;">
                    <div style="font-size:13px;color:#888;margin-bottom:8px;">Aapka One-Time Password (OTP)</div>
                    <div style="font-size:42px;font-weight:900;letter-spacing:10px;color:#C05A35;">${otp}</div>
                    <div style="font-size:12px;color:#aaa;margin-top:8px;">10 minute mein expire hoga</div>
                </div>
                <p style="color:#555;font-size:13px;">Ye OTP phone pe agent ko batayein. Agar aapne call nahi ki toh ignore karein.</p>
                <hr style="border:none;border-top:1px solid #eee;margin:20px 0;">
                <p style="color:#aaa;font-size:11px;">RangPreet — Indian Art Marketplace</p>
            </div>`
    });
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'api.resend.com',
            path:     '/emails',
            method:   'POST',
            headers: {
                'Authorization': `Bearer ${RESEND_API_KEY}`,
                'Content-Type':  'application/json',
                'Content-Length': Buffer.byteLength(payload)
            }
        };
        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                console.log('Resend response:', res.statusCode, data);
                resolve();
            });
        });
        req.on('error', reject);
        req.write(payload);
        req.end();
    });
}

// ══════════════════════════════════════════════════════════════════
//  FIRESTORE REST API HELPERS  (no npm packages needed!)
// ══════════════════════════════════════════════════════════════════

function firestoreGet(collection) {
    return new Promise((resolve, reject) => {
        const path = `${FIRESTORE_PATH}/${collection}?key=${FIREBASE_API_KEY}&pageSize=200`;
        https.get({ hostname: FIRESTORE_BASE, path, headers: { 'Accept': 'application/json' } }, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const json = JSON.parse(data);
                    resolve(json.documents || []);
                } catch(e) { reject(e); }
            });
        }).on('error', reject);
    });
}

function firestoreGetDoc(collection, docId) {
    return new Promise((resolve, reject) => {
        const path = `${FIRESTORE_PATH}/${collection}/${docId}?key=${FIREBASE_API_KEY}`;
        https.get({ hostname: FIRESTORE_BASE, path, headers: { 'Accept': 'application/json' } }, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const json = JSON.parse(data);
                    if (json.error) reject(new Error(json.error.message));
                    else resolve(json);
                } catch(e) { reject(e); }
            });
        }).on('error', reject);
    });
}

function firestoreCreate(collection, fields) {
    return new Promise((resolve, reject) => {
        const payload = JSON.stringify({ fields });
        const path    = `${FIRESTORE_PATH}/${collection}?key=${FIREBASE_API_KEY}`;
        const options = {
            hostname: FIRESTORE_BASE,
            path,
            method:   'POST',
            headers: {
                'Content-Type':   'application/json',
                'Content-Length': Buffer.byteLength(payload)
            }
        };
        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const json = JSON.parse(data);
                    if (res.statusCode >= 400) reject(new Error(json.error?.message || 'Write failed'));
                    else resolve(json);
                } catch(e) { reject(e); }
            });
        });
        req.on('error', reject);
        req.write(payload);
        req.end();
    });
}

// PATCH (upsert) — used to overwrite OTP session by email key
function firestoreSetDoc(collection, docId, fields) {
    return new Promise((resolve, reject) => {
        const fieldNames = Object.keys(fields).map(f => `updateMask.fieldPaths=${f}`).join('&');
        const payload    = JSON.stringify({ fields });
        const path = `${FIRESTORE_PATH}/${collection}/${docId}?key=${FIREBASE_API_KEY}&${fieldNames}`;
        const options = {
            hostname: FIRESTORE_BASE,
            path,
            method:   'PATCH',
            headers: {
                'Content-Type':   'application/json',
                'Content-Length': Buffer.byteLength(payload)
            }
        };
        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const json = JSON.parse(data);
                    if (res.statusCode >= 400) reject(new Error(json.error?.message || 'SetDoc failed'));
                    else resolve(json);
                } catch(e) { reject(e); }
            });
        });
        req.on('error', reject);
        req.write(payload);
        req.end();
    });
}

// ─── Convert Firestore nested format → plain JS object ───
function parseFirestoreDoc(doc) {
    if (!doc || !doc.fields) return {};
    const id = (doc.name || '').split('/').pop();
    return { id, ...parseFields(doc.fields) };
}

function parseFields(fields) {
    const out = {};
    for (const [key, val] of Object.entries(fields)) {
        out[key] = parseValue(val);
    }
    return out;
}

function parseValue(val) {
    if (val.stringValue  !== undefined) return val.stringValue;
    if (val.integerValue !== undefined) return parseInt(val.integerValue);
    if (val.doubleValue  !== undefined) return val.doubleValue;
    if (val.booleanValue !== undefined) return val.booleanValue;
    if (val.nullValue    !== undefined) return null;
    if (val.mapValue)    return parseFields(val.mapValue.fields || {});
    if (val.arrayValue)  return (val.arrayValue.values || []).map(parseValue);
    return null;
}
