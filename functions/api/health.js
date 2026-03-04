// Health check endpoint for Cloudflare Pages Functions

export async function onRequest(context) {
    const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
    };

    if (context.request.method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders });
    }

    return new Response(JSON.stringify({
        status: 'ok',
        service: 'AI Education Platform API',
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        endpoints: {
            chat: '/api/chat',
            health: '/api/health'
        }
    }), {
        headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
        }
    });
}
