const comonService = require('./comonService');

const DISCLAIMER_RU =
    'Информация носит ознакомительный характер и не является индивидуальной инвестиционной рекомендацией. ' +
    'Доходность в прошлом не гарантирует доходность в будущем. Условия стратегий на стороне оператора (Comon) могут меняться. ' +
    'Список на витрине — текущие рекомендованные стратегии Comon и не заменяет консультацию.';

const RECOMMENDED_STRATEGIES_PATH = '/api/v2/strategies';
const RECOMMENDED_TAG = 'recommended';
const PAGE_SIZE = 100;
const MAX_PAGES = 3;
const CACHE_TTL_MS = 120000;
const UNAVAILABLE_MESSAGE = 'Каталог автоследования Comon сейчас недоступен.';

/** @type {{ expires: number, payload: object } | null} */
let liveCache = null;

function comonPublicBaseUrl() {
    return (process.env.COMON_BASE_URL || 'https://www.comon.ru').replace(/\/$/, '');
}

function resolveStrategyPageUrl(row) {
    if (!row || typeof row !== 'object') return '';
    const idNum = row.id != null ? Number(row.id) : NaN;
    const base = comonPublicBaseUrl();
    const pick = (v) => (v != null && String(v).trim() ? String(v).trim() : '');
    let u = pick(row.url);
    if (!u) u = pick(row.pageUrl);
    if (!u) u = pick(row.link);
    if (u.startsWith('/')) u = `${base}${u}`;
    if (!u && Number.isFinite(idNum) && idNum > 0) u = `${base}/strategies/${idNum}`;
    return u;
}

function toPublicItem(row) {
    if (!row || typeof row !== 'object') return null;
    const id = row.id != null ? Number(row.id) : NaN;
    if (!Number.isFinite(id) || id <= 0) return null;
    if (row.archivedAt != null) return null;
    const tags = Array.isArray(row.tags) ? row.tags.map((t) => String(t)) : [];
    if (tags.length > 0 && !tags.includes(RECOMMENDED_TAG)) return null;
    return {
        id,
        name: row.name != null ? String(row.name) : '',
        url: resolveStrategyPageUrl(row),
        min_sum: row.minSum != null ? Number(row.minSum) : null,
        risk_level: row.riskLevel != null ? Number(row.riskLevel) : null,
        profit_365_days_percent: row.profit365Days != null ? Number(row.profit365Days) : null,
        annual_average_profit_percent: row.annualAverageProfit != null ? Number(row.annualAverageProfit) : null,
        follower_count: row.followerCount != null ? Number(row.followerCount) : null,
        strategy_rating: row.strategyRating != null ? Number(row.strategyRating) : null,
        tags,
        author: row.author != null ? String(row.author) : null,
        premium: Boolean(row.premium),
    };
}

function unavailablePayload(errorCode) {
    return {
        available: false,
        source: 'comon_live',
        catalog: 'recommended',
        error: true,
        error_code: errorCode || 'COMON_UNAVAILABLE',
        message: UNAVAILABLE_MESSAGE,
        generated_at: new Date().toISOString(),
        disclaimer_ru: DISCLAIMER_RU,
        count: 0,
        items: [],
    };
}

function successPayload(items) {
    return {
        available: true,
        source: 'comon_live',
        catalog: 'recommended',
        generated_at: new Date().toISOString(),
        disclaimer_ru: DISCLAIMER_RU,
        count: items.length,
        items,
    };
}

/**
 * Живой recommended-каталог Comon. Без MySQL и без JSON-fallback.
 * @param {{ fetchStrategiesList?: Function }} [deps]
 * @returns {Promise<object[]>}
 */
async function fetchLiveRecommendedRows(deps = {}) {
    const fetchList = deps.fetchStrategiesList || comonService.fetchStrategiesList.bind(comonService);
    const all = [];
    let page = 1;

    while (page <= MAX_PAGES) {
        const body = await fetchList({
            page,
            pageSize: PAGE_SIZE,
            path: RECOMMENDED_STRATEGIES_PATH,
            tags: RECOMMENDED_TAG,
        });
        const chunk = Array.isArray(body?.data) ? body.data : [];
        if (page === 1 && chunk.length === 0) {
            const totalItems = Number(body?.paging?.totalItems);
            if (!Number.isFinite(totalItems) || totalItems !== 0) {
                const err = new Error('Comon recommended catalog returned an empty or invalid list');
                err.comonHttpStatus = 502;
                throw err;
            }
        }
        all.push(...chunk);

        const totalPages = Number(body?.paging?.totalPages);
        if (Number.isFinite(totalPages) && totalPages > MAX_PAGES) {
            const err = new Error('Comon recommended catalog exceeds page limit');
            err.comonHttpStatus = 502;
            throw err;
        }
        const hasMore = Number.isFinite(totalPages) && totalPages > 0
            ? page < totalPages
            : chunk.length >= PAGE_SIZE;
        if (!hasMore || chunk.length === 0) break;
        page += 1;
    }

    return all;
}

function resetLiveCache() {
    liveCache = null;
}

/**
 * @param {{ fetchStrategiesList?: Function, now?: number, skipCache?: boolean }} [deps]
 */
async function getLiveRecommendedShowcase(deps = {}) {
    const now = Number.isFinite(deps.now) ? deps.now : Date.now();
    if (!deps.skipCache && liveCache && liveCache.expires > now && liveCache.payload) {
        return liveCache.payload;
    }

    try {
        const rows = await fetchLiveRecommendedRows(deps);
        const items = rows.map(toPublicItem).filter(Boolean);
        const payload = successPayload(items);
        liveCache = { expires: now + CACHE_TTL_MS, payload };
        return payload;
    } catch (e) {
        const status = e && e.comonHttpStatus != null ? Number(e.comonHttpStatus) : null;
        const code = status === 403 ? 'COMON_FORBIDDEN' : 'COMON_UNAVAILABLE';
        console.warn('[comonPublicShowcase]', code, e && e.message ? String(e.message).slice(0, 180) : e);
        return unavailablePayload(code);
    }
}

module.exports = {
    RECOMMENDED_STRATEGIES_PATH,
    RECOMMENDED_TAG,
    CACHE_TTL_MS,
    UNAVAILABLE_MESSAGE,
    toPublicItem,
    fetchLiveRecommendedRows,
    getLiveRecommendedShowcase,
    resetLiveCache,
};
