/**
 * 智能批改助手 - Cloudflare Worker 后端
 * 功能：API KEY 负载均衡 + 代理 AI 请求
 */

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

const AI_API_URL = 'https://api.linapi.net/v1/chat/completions';

// 随机选择一个 API KEY
function getRandomApiKey() {
    return API_KEYS[Math.floor(Math.random() * API_KEYS.length)];
}

// 处理 CORS 预检请求
function handleOptions(request) {
    return new Response(null, {
        headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
            'Access-Control-Max-Age': '86400',
        },
    });
}

// 主请求处理
async function handleRequest(request) {
    // 处理 CORS
    if (request.method === 'OPTIONS') {
        return handleOptions(request);
    }

    // 只接受 POST 请求
    if (request.method !== 'POST') {
        return new Response(JSON.stringify({ error: 'Method not allowed' }), {
            status: 405,
            headers: {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
            },
        });
    }

    try {
        // 获取请求体
        const body = await request.json();
        
        // 随机选择 API KEY
        const apiKey = getRandomApiKey();
        
        // 转发请求到 AI API
        const response = await fetch(AI_API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`,
            },
            body: JSON.stringify(body),
        });

        // 获取响应
        const data = await response.json();

        // 返回响应
        return new Response(JSON.stringify(data), {
            status: response.status,
            headers: {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
            },
        });
    } catch (error) {
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
            },
        });
    }
}

export default {
    async fetch(request) {
        const url = new URL(request.url);
        
        // 路由：/api/grade
        if (url.pathname === '/api/grade') {
            return handleRequest(request);
        }
        
        return new Response('Not Found', { status: 404 });
    },
};
