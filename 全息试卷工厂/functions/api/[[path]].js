// Cloudflare Worker - API代理与负载均衡
// 20个API KEY轮询，保护密钥安全

const API_KEYS = [
  "sk-ddSimAIPN75Xrxu0kNITGoOesplbPCauMdWRaQxFSUpe1I5P",
  "sk-MUtqPk7C4gmNEskWqXNOFtg5seON9GSZhmbHCttylaW13nI3",
  "sk-OvOpLKBCjE7S6OPHMQD5gemOQV7wAe5lBM7z5n1vP9Y1MbYn",
  "sk-IcosNAosLdFQmB0gnSmxSbRBfyT20EcAXNBmGkY9UQZAchHC",
  "sk-cu3Akqdp23nzOlpzDFYSM7ofYwqr8qlT5h6kwEuUvfcPQrcG",
  "sk-i6Kf9oa8yhIAyuOdwpHJC0zH5EAYMCIBDEwKkyeARjJ4Ggvl",
  "sk-QoY5e1hqAXMui530hkhmdVnHf1T7bXqHllYQkLguhpf1gukV",
  "sk-u8NYHQs9oiV7JJTkdObUpdtiOmen7LcDu2J8FLzY95kATHYR",
  "sk-B6O4SHkSmQLwxxbC1oD45FOzezFeYhgFauaSY9o3YFQZhH8O",
  "sk-UHh4pMaR6OXKJURb1upF0CnCUYKjeI5uVh6wAscQfjiIiFKg",
  "sk-de53FSX5b08wKHUUnbjxSffRy3BYu92GYVbQoqI9Q9R0C2AZ",
  "sk-wHZ7Au7YoYiZlY8WzVa7VZ1fO3d0vRJbdTH2L8JMtAGELS7c",
  "sk-mqEBFOwZ7VUWwX3BazyF2phHX1peg71554adSx0rNDqoUcoX",
  "sk-9PfiZOYhohpNyZnoTnbliMiAqAtTjzJMzUzH0kapqw45uBtF",
  "sk-hlJmvdybzvQwrx6FIjFmUgs4th3iX9eWbXi6WHo8UmCmlK3B",
  "sk-oTzMn1ovdY2gwY8sNC4N3DkZCGcpnZiIGm2YIAKieTyawCbv",
  "sk-lOf6mPFZZENvE5485lNO6EmzXfxtbsPqDcnTaMTQD6QkDU02",
  "sk-WMltB3eIPX3objShJUK56NGDjAUWQiHMcX4ceS7e8FvRZnTs",
  "sk-YaopiztJ7eQgl1DhPoB0M8aVNc9pYONbFdS8IDoy6Jj9ShuX",
  "sk-qngxLx5zkb9ZQx2FVklKOjc8bDqp7umDLs0s5dFzIma4VXDc"
];

// 轮询计数器（使用时间戳模拟，因为Worker是无状态的）
function getNextKeyIndex() {
  return Math.floor(Math.random() * API_KEYS.length);
}

// CORS响应头
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function onRequest(context) {
  const { request } = context;
  const url = new URL(request.url);
  const path = url.pathname;

  // 处理CORS预检请求
  if (request.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // 路由处理
  if (path === '/api/chat') {
    return handleChat(request);
  } else if (path === '/api/image') {
    return handleImage(request);
  }

  return new Response('Not Found', { status: 404 });
}

// 处理聊天请求
async function handleChat(request) {
  try {
    const body = await request.json();
    const keyIndex = getNextKeyIndex();
    const apiKey = API_KEYS[keyIndex];

    const response = await fetch('https://api.linapi.net/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify(body)
    });

    const data = await response.json();
    
    return new Response(JSON.stringify(data), {
      headers: {
        'Content-Type': 'application/json',
        ...corsHeaders
      }
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
        ...corsHeaders
      }
    });
  }
}

// 处理图片生成请求
async function handleImage(request) {
  try {
    const body = await request.json();
    const keyIndex = getNextKeyIndex();
    const apiKey = API_KEYS[keyIndex];

    const response = await fetch('https://api.linapi.net/v1/images/generations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify(body)
    });

    const data = await response.json();
    
    return new Response(JSON.stringify(data), {
      headers: {
        'Content-Type': 'application/json',
        ...corsHeaders
      }
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
        ...corsHeaders
      }
    });
  }
}
