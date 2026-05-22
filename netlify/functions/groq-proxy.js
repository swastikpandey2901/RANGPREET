const https = require('https');

const CORS_HEADERS = {
    'Access-Control-Allow-Origin':  '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type':                 'application/json'
};

exports.handler = async function (event) {
    // Handle CORS preflight
    if (event.httpMethod === 'OPTIONS') {
        return { statusCode: 204, headers: CORS_HEADERS, body: '' };
    }
    if (event.httpMethod !== 'POST') {
        return { statusCode: 405, headers: CORS_HEADERS, body: 'Method Not Allowed' };
    }

    // Check all common casings for the Groq API key
    let GROQ_KEY = process.env.GROQ_API_KEY 
                  || process.env.groq_api_key
                  || process.env.GROQ_KEY 
                  || process.env.groq_key;
                  
    if (typeof GROQ_KEY === 'string') {
        GROQ_KEY = GROQ_KEY.trim();
    }
                  
    if (!GROQ_KEY) {
        return {
            statusCode: 500,
            body: JSON.stringify({ 
                error: 'Groq API key not found. Please set GROQ_API_KEY in Netlify environment variables.',
                hint: 'Go to Netlify → Site → Environment Variables and add GROQ_API_KEY'
            })
        };
    }

    try {
        const body = JSON.parse(event.body);
        
        // Translate format schema to OpenAI / Groq schema
        const messages = [];

        // System Instruction
        if (body.system_instruction?.parts?.[0]?.text) {
            messages.push({
                role: 'system',
                content: body.system_instruction.parts[0].text
            });
        }

        // History and Current Message
        if (body.contents && Array.isArray(body.contents)) {
            for (const item of body.contents) {
                // Roles are generally 'user' and 'assistant'
                const role = item.role === 'model' ? 'assistant' : 'user';
                
                // Convert every turn into flat text format for Groq standard text models
                let textContent = "";
                for (const part of item.parts) {
                    if (part.text) textContent += part.text + " ";
                }
                messages.push({ role, content: textContent.trim() });
            }
        }

        const groqPayload = JSON.stringify({
            model: 'llama-3.3-70b-versatile',
            messages,
            stream: false,
            temperature: 0.7,
            max_tokens: 300
        });

        const result = await new Promise((resolve, reject) => {
            const options = {
                hostname: 'api.groq.com',
                path:     '/openai/v1/chat/completions',
                method:   'POST',
                headers: {
                    'Content-Type':   'application/json',
                    'Authorization':  `Bearer ${GROQ_KEY}`,
                    'Content-Length': Buffer.byteLength(groqPayload)
                }
            };

            const req = https.request(options, (res) => {
                let data = '';
                res.on('data', chunk => data += chunk);
                res.on('end', () => resolve({ status: res.statusCode, data }));
            });

            req.on('error', reject);
            req.write(groqPayload);
            req.end();
        });

        if (result.status >= 400) {
            console.error('Groq API Error:', result.data);
            return {
                statusCode: result.status,
                body: JSON.stringify({ error: 'Groq API Error', details: result.data })
            };
        }

        const groqData = JSON.parse(result.data);
        const responseText = groqData?.choices?.[0]?.message?.content || "";

        return {
            statusCode: 200,
            headers: CORS_HEADERS,
            body: JSON.stringify({ responseText })
        };

    } catch (error) {
        console.error('Groq Proxy Exception:', error);
        return {
            statusCode: 500,
            headers: CORS_HEADERS,
            body: JSON.stringify({ error: error.message || 'Server error in Groq Proxy' })
        };
    }
};
