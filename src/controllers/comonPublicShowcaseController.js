const { getLiveRecommendedShowcase } = require('../services/comonPublicShowcaseService');

/**
 * GET /api/pfp/comon/public-recommended
 * Открытая read-only витрина текущих recommended-стратегий Comon для лендинга.
 */
async function getPublicRecommended(req, res) {
    const payload = await getLiveRecommendedShowcase();
    if (!payload.available) {
        return res.status(503).json(payload);
    }
    return res.json(payload);
}

module.exports = {
    getPublicRecommended,
};
