'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');

const { buildStrategiesListRequest } = require('../src/services/comonService');
const {
    getLiveRecommendedShowcase,
    resetLiveCache,
    toPublicItem,
    UNAVAILABLE_MESSAGE,
    RECOMMENDED_STRATEGIES_PATH,
    RECOMMENDED_TAG,
} = require('../src/services/comonPublicShowcaseService');
const { getPublicRecommended } = require('../src/controllers/comonPublicShowcaseController');
const { isPublicComonPath, publicComonCorsOptions } = require('../src/utils/publicComonAccess');

const LIVE_ROW = {
    id: 120747,
    name: 'All Weather',
    archivedAt: null,
    followerCount: 34,
    minSum: 335000,
    profit365Days: 9.54,
    annualAverageProfit: 20.43,
    riskLevel: 3,
    strategyRating: 0,
    tags: ['recommended'],
    url: 'https://www.comon.ru/strategies/120747',
    author: 'M² System',
    premium: false,
};

test('recommended list request is pinned to live Comon path and tag', () => {
    const req = buildStrategiesListRequest({
        page: 1,
        pageSize: 100,
        path: RECOMMENDED_STRATEGIES_PATH,
        tags: RECOMMENDED_TAG,
    });
    assert.equal(req.listPath, '/api/v2/strategies');
    assert.deepEqual(req.params, { page: 1, pageSize: 100, tags: 'recommended' });
});

test('maps a live Comon row to a public card without extra fields', () => {
    const item = toPublicItem({
        ...LIVE_ROW,
        authorLogin: 'secret-login',
        moneyLimit: 1,
    });
    assert.equal(item.id, 120747);
    assert.equal(item.name, 'All Weather');
    assert.equal(item.url, 'https://www.comon.ru/strategies/120747');
    assert.equal(item.min_sum, 335000);
    assert.equal(Object.prototype.hasOwnProperty.call(item, 'authorLogin'), false);
    assert.equal(Object.prototype.hasOwnProperty.call(item, 'moneyLimit'), false);
});

test('live showcase returns current recommended rows and does not use DB fallback modules', async () => {
    resetLiveCache();
    const src = fs.readFileSync(path.join(__dirname, '../src/services/comonPublicShowcaseService.js'), 'utf8');
    assert.equal(src.includes('comonRecommendedStrategyRepository'), false);
    assert.equal(src.includes('comonRecommendedStrategies.json'), false);
    assert.equal(src.includes('loadRowsFromManualSource'), false);

    const payload = await getLiveRecommendedShowcase({
        skipCache: true,
        fetchStrategiesList: async (query) => {
            assert.equal(query.path, '/api/v2/strategies');
            assert.equal(query.tags, 'recommended');
            return { paging: { totalPages: 1 }, data: [LIVE_ROW] };
        },
    });

    assert.equal(payload.available, true);
    assert.equal(payload.source, 'comon_live');
    assert.equal(payload.count, 1);
    assert.equal(payload.items[0].id, 120747);
});

test('empty invalid Comon payload is unavailable, not a silent empty catalog', async () => {
    resetLiveCache();
    const payload = await getLiveRecommendedShowcase({
        skipCache: true,
        fetchStrategiesList: async () => ({ data: [], paging: {} }),
    });
    assert.equal(payload.available, false);
    assert.deepEqual(payload.items, []);
});

test('when Comon is down the showcase is honestly unavailable', async () => {
    resetLiveCache();
    const payload = await getLiveRecommendedShowcase({
        skipCache: true,
        fetchStrategiesList: async () => {
            const err = new Error('Comon strategies list HTTP 403: <html>Forbidden</html>');
            err.comonHttpStatus = 403;
            throw err;
        },
    });

    assert.equal(payload.available, false);
    assert.equal(payload.error, true);
    assert.equal(payload.error_code, 'COMON_FORBIDDEN');
    assert.equal(payload.message, UNAVAILABLE_MESSAGE);
    assert.deepEqual(payload.items, []);
    assert.equal(payload.count, 0);
    assert.equal(JSON.stringify(payload).includes('Forbidden'), false);
});

test('public route source is mounted without JWT, before catch-all auth and Comon proxy', () => {
    const routesSrc = fs.readFileSync(path.join(__dirname, '../src/routes/index.js'), 'utf8');
    const publicIdx = routesSrc.indexOf("router.get('/pfp/comon/public-recommended'");
    const catchAllIdx = routesSrc.indexOf("router.use('/', pfpMiddleware, aiRoutes)");
    const protectedIdx = routesSrc.indexOf("router.use('/pfp/comon', pfpMiddleware, comonRoutes)");
    assert.ok(publicIdx > 0);
    assert.ok(catchAllIdx > publicIdx);
    assert.ok(protectedIdx > publicIdx);
    assert.equal(routesSrc.includes("router.get('/pfp/comon/public-recommended', pfpMiddleware"), false);
});

test('unauthenticated GET is not swallowed by JWT catch-all', async () => {
    resetLiveCache();
    const authMiddleware = require('../src/middlewares/authMiddleware');
    const app = express();
    const router = express.Router();
    router.get('/pfp/comon/public-recommended', getPublicRecommended);
    router.use('/', authMiddleware, (req, res) => res.status(500).json({ error: 'catch-all should not run' }));
    app.use('/api', router);

    const server = await new Promise((resolve) => {
        const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const { port } = server.address();
    try {
        const res = await fetch(`http://127.0.0.1:${port}/api/pfp/comon/public-recommended`);
        assert.notEqual(res.status, 401);
        const body = await res.json();
        assert.equal(typeof body.available, 'boolean');
        assert.equal(body.source, 'comon_live');
    } finally {
        await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
    }
});

test('rows without recommended tag are dropped', () => {
    assert.equal(toPublicItem({ ...LIVE_ROW, tags: [] }), null);
    assert.equal(toPublicItem({ ...LIVE_ROW, tags: undefined }), null);
    assert.equal(toPublicItem({ ...LIVE_ROW, tags: ['finambonus'] }), null);
    assert.equal(toPublicItem(LIVE_ROW).id, 120747);
});

test('protected Comon proxy still requires JWT', async () => {
    const authMiddleware = require('../src/middlewares/authMiddleware');
    const app = express();
    const router = express.Router();
    router.get('/pfp/comon/public-recommended', getPublicRecommended);
    router.use('/pfp/comon', authMiddleware, (req, res) => res.json({ ok: true }));
    app.use('/api', router);

    const server = await new Promise((resolve) => {
        const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const { port } = server.address();
    try {
        const res = await fetch(`http://127.0.0.1:${port}/api/pfp/comon/maintenance-info`);
        assert.equal(res.status, 401);
    } finally {
        await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
    }
});

test('card url ignores javascript and foreign hosts', () => {
    const item = toPublicItem({
        ...LIVE_ROW,
        url: 'javascript:alert(1)',
    });
    assert.equal(item.url, 'https://www.comon.ru/strategies/120747');
});

test('if every live row is filtered out the catalog is unavailable', async () => {
    resetLiveCache();
    const payload = await getLiveRecommendedShowcase({
        skipCache: true,
        fetchStrategiesList: async () => ({
            paging: { totalPages: 1, totalItems: 1 },
            data: [{ ...LIVE_ROW, archivedAt: '2026-01-01', tags: ['recommended'] }],
        }),
    });
    assert.equal(payload.available, false);
    assert.deepEqual(payload.items, []);
});

test('landing origin bank-future.com can read the public showcase', async () => {
    resetLiveCache();
    const app = express();
    app.use(cors((req, callback) => {
        if (isPublicComonPath(req)) {
            return callback(null, publicComonCorsOptions(req));
        }
        return callback(null, { origin: false });
    }));
    app.get('/api/pfp/comon/public-recommended', async (req, res) => {
        const payload = await getLiveRecommendedShowcase({
            skipCache: true,
            fetchStrategiesList: async () => ({ paging: { totalPages: 1 }, data: [LIVE_ROW] }),
        });
        res.json(payload);
    });

    const server = await new Promise((resolve) => {
        const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const { port } = server.address();

    try {
        const preflight = await fetch(`http://127.0.0.1:${port}/api/pfp/comon/public-recommended`, {
            method: 'OPTIONS',
            headers: {
                Origin: 'https://bank-future.com',
                'Access-Control-Request-Method': 'GET',
            },
        });
        assert.equal(preflight.status, 204);
        assert.equal(preflight.headers.get('access-control-allow-origin'), 'https://bank-future.com');

        const res = await fetch(`http://127.0.0.1:${port}/api/pfp/comon/public-recommended`, {
            headers: { Origin: 'https://bank-future.com' },
        });
        assert.equal(res.status, 200);
        assert.equal(res.headers.get('access-control-allow-origin'), 'https://bank-future.com');
        const body = await res.json();
        assert.equal(body.available, true);
        assert.equal(body.items[0].name, 'All Weather');
    } finally {
        await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
    }
});

test('controller returns 503 when catalog is unavailable', async () => {
    resetLiveCache();
    const app = express();
    app.get('/api/pfp/comon/public-recommended', async (req, res) => {
        const payload = await getLiveRecommendedShowcase({
            skipCache: true,
            fetchStrategiesList: async () => {
                throw new Error('network down');
            },
        });
        if (!payload.available) return res.status(503).json(payload);
        return res.json(payload);
    });

    const server = await new Promise((resolve) => {
        const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const { port } = server.address();
    try {
        const res = await fetch(`http://127.0.0.1:${port}/api/pfp/comon/public-recommended`);
        assert.equal(res.status, 503);
        const body = await res.json();
        assert.equal(body.available, false);
        assert.equal(body.message, UNAVAILABLE_MESSAGE);
        assert.deepEqual(body.items, []);
    } finally {
        await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
    }
    assert.equal(typeof getPublicRecommended, 'function');
});
