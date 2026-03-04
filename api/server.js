const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');

const app = express();
const PORT = process.env.PORT || 3000;

// API Keys pool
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

// API Key management
let currentKeyIndex = 0;
const keyStats = API_KEYS.map((key, index) => ({
    key,
    index,
    requestCount: 0,
    errorCount: 0,
    lastUsed: null,
    isBlocked: false
}));

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.static('../'));

// Get next available API key with load balancing
function getNextApiKey() {
    // Filter out blocked keys
    const availableKeys = keyStats.filter(k => !k.isBlocked);

    if (availableKeys.length === 0) {
        // Reset all keys if all are blocked
        keyStats.forEach(k => k.isBlocked = false);
        return keyStats[0];
    }

    // Sort by request count (least used first) and error count
    availableKeys.sort((a, b) => {
        if (a.errorCount !== b.errorCount) {
            return a.errorCount - b.errorCount;
        }
        return a.requestCount - b.requestCount;
    });

    return availableKeys[0];
}

// Mark key as used
function markKeyUsed(keyIndex, success = true) {
    const keyStat = keyStats.find(k => k.index === keyIndex);
    if (keyStat) {
        keyStat.requestCount++;
        keyStat.lastUsed = new Date();
        if (!success) {
            keyStat.errorCount++;
            // Block key if too many errors
            if (keyStat.errorCount >= 3) {
                keyStat.isBlocked = true;
                // Unblock after 5 minutes
                setTimeout(() => {
                    keyStat.isBlocked = false;
                    keyStat.errorCount = 0;
                }, 5 * 60 * 1000);
            }
        }
    }
}

// Proxy endpoint for AI requests
app.post('/api/chat', async (req, res) => {
    const maxRetries = 3;
    let lastError = null;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
        const keyStat = getNextApiKey();

        try {
            const response = await fetch('https://api.linapi.net/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${keyStat.key}`
                },
                body: JSON.stringify({
                    model: 'gemini-3-flash-preview',
                    ...req.body
                })
            });

            if (!response.ok) {
                throw new Error(`API request failed: ${response.status}`);
            }

            const data = await response.json();
            markKeyUsed(keyStat.index, true);

            return res.json(data);

        } catch (error) {
            lastError = error;
            markKeyUsed(keyStat.index, false);
            console.error(`Attempt ${attempt + 1} failed with key ${keyStat.index}:`, error.message);

            // Wait before retry
            if (attempt < maxRetries - 1) {
                await new Promise(resolve => setTimeout(resolve, 1000));
            }
        }
    }

    // All retries failed
    res.status(500).json({
        error: 'All API keys failed',
        message: lastError?.message || 'Unknown error'
    });
});

// Health check endpoint
app.get('/api/health', (req, res) => {
    const availableKeys = keyStats.filter(k => !k.isBlocked).length;
    res.json({
        status: 'ok',
        totalKeys: API_KEYS.length,
        availableKeys,
        keyStats: keyStats.map(k => ({
            index: k.index,
            requestCount: k.requestCount,
            errorCount: k.errorCount,
            isBlocked: k.isBlocked,
            lastUsed: k.lastUsed
        }))
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`API server running on port ${PORT}`);
    console.log(`Total API keys: ${API_KEYS.length}`);
});
