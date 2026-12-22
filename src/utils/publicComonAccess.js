/**
 * Публичная витрина рекомендованных стратегий Comon для лендинга bank-future.com.
 * Без JWT, без ПДн: только GET/OPTIONS.
 */

const PUBLIC_COMON_PATHS = new Set([
    '/api/pfp/comon/public-recommended',
    '/api/pfp/comon/public-recommended/',
    '/pfp/comon/public-recommended',
    '/pfp/comon/public-recommended/',
]);

const LANDING_ORIGINS = new Set([
    'https://bank-future.com',
    'https://www.bank-future.com',
]);

function normalizeRequestPath(url) {
    return String(url || '').split('?')[0];
}

function isPublicComonPath(reqOrUrl) {
    if (typeof reqOrUrl === 'string') {
        return PUBLIC_COMON_PATHS.has(normalizeRequestPath(reqOrUrl));
    }
    const candidates = [
        reqOrUrl && reqOrUrl.originalUrl,
        reqOrUrl && reqOrUrl.url,
        reqOrUrl && reqOrUrl.path,
    ];
    return candidates.some((c) => PUBLIC_COMON_PATHS.has(normalizeRequestPath(c)));
}

/**
 * Лендинг читает каталог кросс-доменно. Credentials не нужны.
 * Origin bank-future.com отражаем явно; остальные origin для этой открытой витрины тоже пускаем через *.
 */
function publicComonCorsOptions(req) {
    const origin = req && req.headers ? String(req.headers.origin || '') : '';
    const allowOrigin = LANDING_ORIGINS.has(origin) ? origin : '*';
    return {
        origin: allowOrigin,
        credentials: false,
        methods: ['GET', 'OPTIONS'],
        allowedHeaders: ['Content-Type'],
        preflightContinue: false,
        optionsSuccessStatus: 204,
    };
}

module.exports = {
    PUBLIC_COMON_PATHS,
    LANDING_ORIGINS,
    normalizeRequestPath,
    isPublicComonPath,
    publicComonCorsOptions,
};
