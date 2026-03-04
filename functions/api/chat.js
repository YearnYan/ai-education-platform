// Cloudflare Workers API for AI Education Platform

const API_KEYS = [
    'sk-ddSimAIPN75Xrxu0kNITGoOesplbPCauMdWRaQxFSUpe1I5P',
    'sk-MUtqPk7C4gmNEskWqXNOFtg5seON9GSZhmbHCttylaW13nI3',
    'sk-OvOpLKBCjE7S6OPHMQD5gemOQV7wAe5lBM7z5n1vP9Y1MbYn',
    'sk-IcosNAosLdFQmB0gnSmxSbRBfyT20EcAXNBmGkY9UQZAchHC',
    'sk-cu3Akqdp23nzOlpzDFYSM7ofYwqr8qlT5h6kwEuUvfcPQrcG',
    'sk-i6Kf9oa8yhIAyuOdwpHJC0zH5EAYMCIBDEwKkyeARjJ4Ggvl',
    'sk-QoY5e1hqAXMui530hkhmdVnHf1T7bXqHllYQkLguhpf1gukV',
    'sk-u8NYHQs9oiV7JJTkdObUpdtiOmen7LcDu2J8FLzY95kATHYR',
    'sk-B6O4SHkSmQLwxxbC1oD45FOzezFeYhgFauaSY9o3YFQZhH8O',
    'sk-UHh4pMaR6OXKJURb1upF0CnCUYKjeI5uVh6wAscQfjiIiFKg',
    'sk-de53FSX5b08wKHUUnbjxSffRy3BYu92GYVbQoqI9Q9R0C2AZ',
    'sk-wHZ7Au7YoYiZlY8WzVa7VZ1fO3d0vRJbdTH2L8JMtAGELS7c',
    'sk-mqEBFOwZ7VUWwX3BazyF2phHX1peg71554adSx0rNDqoUcoX',
    'sk-9PfiZOYhohpNyZnoTnbliMiAqAtTjzJMzUzH0kapqw45uBtF',
    'sk-hlJmvdybzvQwrx6FIjFmUgs4th3iX9eWbXi6WHo8UmCmlK3B',
    'sk-oTzMn1ovdY2gwY8sNC4N3DkZCGcpnZiIGm2YIAKieTyawCbv',
    'sk-lOf6mPFZZENvE5485lNO6EmzXfxtbsPqDcnTaMTQD6QkDU02',
    'sk-WMltB3eIPX3objShJUK56NGDjAUWQiHMcX4ceS7e8FvRZnTs',
    'sk-YaopiztJ7eQgl1DhPoB0M8aVNc9pYONbFdS8IDoy6Jj9ShuX',
    'sk-qngxLx5zkb9ZQx2FVklKOjc8bDqp7umDLs0s5dFzIma4VXDc'
];

// Simple round-robin counter (stored in memory, resets on worker restart)
let currentKeyIndex = 0;

export async function onRequestPost(context) {
    const { request } = context;

    // CORS headers
    const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
    };

    // Handle OPTIONS request
    if (request.method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders });
    }

    try {
        const body = await request.json();
        const maxRetries = 3;
        let lastError = null;

        for (let attempt = 0; attempt < maxRetries; attempt++) {
            // Get next API key (round-robin)
            const apiKey = API_KEYS[currentKeyIndex];
            currentKeyIndex = (currentKeyIndex + 1) % API_KEYS.length;

            try {
                const response = await fetch('https://api.linapi.net/v1/chat/completions', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${apiKey}`
                    },
                    body: JSON.stringify({
                        model: 'gemini-3-flash-preview',
                        ...body
                    })
                });

                if (!response.ok) {
                    throw new Error(`API request failed: ${response.status}`);
                }

                const data = await response.json();

                return new Response(JSON.stringify(data), {
                    headers: {
                        'Content-Type': 'application/json',
                        ...corsHeaders
                    }
                });

            } catch (error) {
                lastError = error;
                console.error(`Attempt ${attempt + 1} failed:`, error.message);

                // Wait before retry (except for last attempt)
                if (attempt < maxRetries - 1) {
                    await new Promise(resolve => setTimeout(resolve, 1000));
                }
            }
        }

        // All retries failed
        return new Response(JSON.stringify({
            error: 'All API keys failed',
            message: lastError?.message || 'Unknown error'
        }), {
            status: 500,
            headers: {
                'Content-Type': 'application/json',
                ...corsHeaders
            }
        });

    } catch (error) {
        return new Response(JSON.stringify({
            error: 'Invalid request',
            message: error.message
        }), {
            status: 400,
            headers: {
                'Content-Type': 'application/json',
                ...corsHeaders
            }
        });
    }
}

// Health check endpoint
export async function onRequestGet(context) {
    const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
    };

    return new Response(JSON.stringify({
        status: 'ok',
        totalKeys: API_KEYS.length,
        currentKeyIndex: currentKeyIndex,
        timestamp: new Date().toISOString()
    }), {
        headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
        }
    });
}
