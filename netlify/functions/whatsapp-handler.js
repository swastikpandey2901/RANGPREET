// ╔══════════════════════════════════════════════════════════════╗
// ║   RANGPREET × WHATSAPP — Order via Photo Handler            ║
// ║   Meta WhatsApp Cloud API (FREE — 1000 msg/month free)      ║
// ║                                                              ║
// ║   Flow:                                                      ║
// ║   Customer sends photo on WhatsApp                           ║
// ║   → This webhook receives it                                 ║
// ║   → Photo URL saved + order created in Firestore            ║
// ║   → Confirmation reply sent back to customer                ║
// ╚══════════════════════════════════════════════════════════════╝

const https = require('https');

const CORS_HEADERS = {
    'Access-Control-Allow-Origin':  '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Content-Type':                 'application/json'
};

const FIREBASE_PROJECT_ID = 'rangpreet-a4f0b';
const FIREBASE_API_KEY    = process.env.FIREBASE_API_KEY || 'AIzaSyDFgUsUxWdL1FZuVJGSbAcVKCOcCrQmOSQ';
const FIRESTORE_BASE      = 'firestore.googleapis.com';
const FIRESTORE_PATH      = `/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;

// ─── Set these in Netlify environment variables ───
const WA_PHONE_NUMBER_ID  = process.env.WA_PHONE_NUMBER_ID;   // e.g. "1234567890"
const WA_ACCESS_TOKEN     = process.env.WA_ACCESS_TOKEN;       // Meta permanent token
const WA_VERIFY_TOKEN     = process.env.WA_VERIFY_TOKEN || 'rangpreet_wa_verify_2024';

// ══════════════════════════════════════════════════════════════════
//  ENTRY POINT
// ══════════════════════════════════════════════════════════════════
exports.handler = async function (event) {
    if (event.httpMethod === 'OPTIONS') {
        return { statusCode: 204, headers: CORS_HEADERS, body: '' };
    }

    // ── GET: Meta webhook verification (one-time setup) ──
    if (event.httpMethod === 'GET') {
        const params = event.queryStringParameters || {};
        if (
            params['hub.mode']         === 'subscribe' &&
            params['hub.verify_token'] === WA_VERIFY_TOKEN
        ) {
            return { statusCode: 200, body: params['hub.challenge'] };
        }
        return { statusCode: 403, body: 'Verification failed' };
    }

    // ── POST: Incoming WhatsApp message ──
    if (event.httpMethod === 'POST') {
        try {
            const body    = JSON.parse(event.body || '{}');
            const entry   = body.entry?.[0];
            const changes = entry?.changes?.[0];
            const value   = changes?.value;

            if (!value?.messages) {
                return { statusCode: 200, body: 'No messages' };
            }

            const message     = value.messages[0];
            const fromPhone   = message.from;                       // Customer's WhatsApp number
            const customerName = value.contacts?.[0]?.profile?.name || 'Customer';
            const msgType     = message.type;                       // text | image | document

            // ── Handle image message (Photo Order) ──
            if (msgType === 'image') {
                const imageId      = message.image.id;
                const imageCaption = message.image.caption || '';

                // Get the image URL from Meta (temporary public URL)
                const mediaUrl = await getWhatsAppMediaUrl(imageId);

                // Save pending order with photo into Firestore
                const orderId = 'RP-WA-' + Date.now().toString().slice(-6);
                await saveWhatsAppOrder({
                    orderId,
                    customerName,
                    customerPhone: fromPhone,
                    imageUrl:      mediaUrl,
                    caption:       imageCaption,
                    status:        'pending_review',    // Artisan needs to review
                    source:        'whatsapp_photo'
                });

                // Reply to customer
                await sendWhatsAppMessage(fromPhone, 
                    `🙏 Namaste ${customerName}!\n\n` +
                    `Aapki photo hamein mil gayi! ✅\n\n` +
                    `🎨 *Order ID: ${orderId}*\n\n` +
                    `Humara artisan aapki photo dekh ke price batayenge aur 24 ghante mein contact karenge.\n\n` +
                    `📞 Koi bhi sawaal ke liye call bhi kar sakte hain!\n\n` +
                    `— RangPreet Team 🪷`
                );

                return { statusCode: 200, body: 'Photo order saved' };
            }

            // ── Handle text message ──
            if (msgType === 'text') {
                const text = message.text.body.toLowerCase();

                // Simple keyword responses
                let reply = '';
                if (text.includes('order') || text.includes('buy') || text.includes('kharidna')) {
                    reply = 
                        `Namaste! 🙏 RangPreet mein aapka swagat hai!\n\n` +
                        `📸 *Photo bhejkar order karein:* Jis kala ka aap order karna chahte hain, uski photo bhejein description ke saath.\n\n` +
                        `📞 *Call karein:* Hamare AI agent se seedha baat karein aur order place karein.\n\n` +
                        `🌐 *Website:* rangpreet.netlify.app pe browse karein.\n\n` +
                        `Kya help chahiye?`;
                } else if (text.includes('price') || text.includes('kitna') || text.includes('cost')) {
                    reply = 
                        `Hamare products ₹500 se ₹50,000+ tak ke hain!\n\n` +
                        `📸 Specific product ki photo bhejein → Artisan aapko exact price batayenge.\n\n` +
                        `Ya website pe explore karein: rangpreet.netlify.app`;
                } else if (text.includes('status') || text.includes('order id') || text.match(/rp-/i)) {
                    reply = `Order ID share karein (jaise RP-123456) aur main status check karta hoon!`;
                } else {
                    reply = 
                        `Namaste ${customerName}! 🎨\n\n` +
                        `Main RangPreet ka WhatsApp assistant hoon.\n\n` +
                        `📸 *Kisi bhi artwork ki photo bhejein* — main uska order place kar lunga!\n\n` +
                        `📞 Ya seedha *call karein* aur hamare AI agent se baat karein.\n\n` +
                        `Koi sawaal? Poochein! 🙏`;
                }

                if (reply) {
                    await sendWhatsAppMessage(fromPhone, reply);
                }
                return { statusCode: 200, body: 'Text handled' };
            }

            return { statusCode: 200, body: 'Message type not handled' };

        } catch (err) {
            console.error('WhatsApp handler error:', err);
            return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
        }
    }

    return { statusCode: 405, body: 'Method not allowed' };
};

// ══════════════════════════════════════════════════════════════════
//  META WHATSAPP API HELPERS
// ══════════════════════════════════════════════════════════════════

// Get temporary public URL of a WhatsApp media file
function getWhatsAppMediaUrl(mediaId) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'graph.facebook.com',
            path: `/v19.0/${mediaId}`,
            headers: { 'Authorization': `Bearer ${WA_ACCESS_TOKEN}` }
        };
        https.get(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const json = JSON.parse(data);
                    resolve(json.url || '');
                } catch(e) { reject(e); }
            });
        }).on('error', reject);
    });
}

// Send a WhatsApp message back to the customer
function sendWhatsAppMessage(to, text) {
    if (!WA_PHONE_NUMBER_ID || !WA_ACCESS_TOKEN) {
        console.warn('WhatsApp credentials not set. Message not sent.');
        return Promise.resolve();
    }
    const payload = JSON.stringify({
        messaging_product: 'whatsapp',
        to,
        type: 'text',
        text: { body: text }
    });
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'graph.facebook.com',
            path:     `/v19.0/${WA_PHONE_NUMBER_ID}/messages`,
            method:   'POST',
            headers: {
                'Content-Type':   'application/json',
                'Authorization':  `Bearer ${WA_ACCESS_TOKEN}`,
                'Content-Length': Buffer.byteLength(payload)
            }
        };
        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => resolve(JSON.parse(data)));
        });
        req.on('error', reject);
        req.write(payload);
        req.end();
    });
}

// ══════════════════════════════════════════════════════════════════
//  FIRESTORE HELPERS  (same pattern as vapi-tools.js)
// ══════════════════════════════════════════════════════════════════
async function saveWhatsAppOrder(orderObj) {
    const fields = {};
    for (const [k, v] of Object.entries(orderObj)) {
        fields[k] = typeof v === 'number'
            ? { integerValue: String(v) }
            : { stringValue: String(v || '') };
    }
    // Add timestamp
    fields.createdAt = { integerValue: String(Date.now()) };

    const payload = JSON.stringify({ fields });
    const path    = `${FIRESTORE_PATH}/orders?key=${FIREBASE_API_KEY}`;

    return new Promise((resolve, reject) => {
        const options = {
            hostname: FIRESTORE_BASE,
            path,
            method:  'POST',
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
