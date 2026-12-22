const { getLiveRecommendedShowcase } = require('../services/comonPublicShowcaseService');

/**
 * GET /api/pfp/comon/public-recommended
 * Открытая read-only витрина текущих recommended-стратегий Comon для лендинга.
 */
async function getPublicRecommended(req, res) {
    try {
        const payload = await getLiveRecommendedShowcase();
        if (!payload.available) {
            return res.status(503).json(payload);
        }
        return res.json(payload);
    } catch (e) {
        console.warn('[comonPublicShowcase] unexpected', e && e.message ? e.message : e);
        return res.status(503).json({
            available: false,
            source: 'comon_live',
            catalog: 'recommended',
            error: true,
            error_code: 'COMON_UNAVAILABLE',
            message: 'Каталог автоследования Comon сейчас недоступен.',
            generated_at: new Date().toISOString(),
            count: 0,
            items: [],
        });
    }
}

module.exports = {
    getPublicRecommended,
};
