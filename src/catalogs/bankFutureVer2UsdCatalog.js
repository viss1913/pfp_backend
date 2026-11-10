/**
 * BankFuture_ver2 — USD product types + model portfolios (no tickers).
 * Base currency: USD. Used by seed script and Finam v2 showcase.
 */

const BASE_CURRENCY = 'USD';
const CATALOG_VERSION = '2026-03-10';
const PRODUCT_CODE_PREFIX = 'BF2_';

/** @typedef {{ code: string, name: string, product_type: string, yield_percent: number, description: string }} Bf2ProductDef */

/** @type {Bf2ProductDef[]} */
const USD_PRODUCT_TYPES = Object.freeze([
    {
        code: 'US_TREASURY',
        name: 'US Treasuries',
        product_type: 'BOND',
        yield_percent: 4.2,
        description: 'U.S. government bonds — core defensive USD sleeve.',
    },
    {
        code: 'US_IG_CORP',
        name: 'US Investment Grade Corporates',
        product_type: 'BOND',
        yield_percent: 5.0,
        description: 'Investment-grade corporate credit (USD).',
    },
    {
        code: 'US_HY_CORP',
        name: 'US High Yield Corporates',
        product_type: 'BOND',
        yield_percent: 7.0,
        description: 'High-yield corporate bonds — higher coupon, higher credit risk.',
    },
    {
        code: 'USD_CASH',
        name: 'USD Cash / Money Market',
        product_type: 'DEPOSIT',
        yield_percent: 4.0,
        description: 'USD cash and money-market instruments for liquidity.',
    },
    {
        code: 'US_EQ_ENERGY',
        name: 'US Equities — Energy',
        product_type: 'STOCK',
        yield_percent: 9.0,
        description: 'U.S. equity exposure to the energy sector (type sleeve, not tickers).',
    },
    {
        code: 'US_EQ_AI',
        name: 'US Equities — AI & Semiconductors',
        product_type: 'STOCK',
        yield_percent: 12.0,
        description: 'U.S. equity exposure to AI / semiconductor theme.',
    },
    {
        code: 'US_EQ_TECH',
        name: 'US Equities — Technology',
        product_type: 'STOCK',
        yield_percent: 11.0,
        description: 'U.S. equity exposure to broad technology.',
    },
    {
        code: 'US_EQ_HEALTH',
        name: 'US Equities — Healthcare',
        product_type: 'STOCK',
        yield_percent: 9.5,
        description: 'U.S. equity exposure to healthcare.',
    },
    {
        code: 'US_EQ_FIN',
        name: 'US Equities — Financials',
        product_type: 'STOCK',
        yield_percent: 9.0,
        description: 'U.S. equity exposure to financials.',
    },
    {
        code: 'US_EQ_CONSUMER',
        name: 'US Equities — Consumer',
        product_type: 'STOCK',
        yield_percent: 8.5,
        description: 'U.S. equity exposure to consumer sectors.',
    },
    {
        code: 'US_EQ_INDUSTRIALS',
        name: 'US Equities — Industrials',
        product_type: 'STOCK',
        yield_percent: 9.0,
        description: 'U.S. equity exposure to industrials.',
    },
]);

/**
 * Allocations by risk profile: { productCode: sharePercent }.
 * Shares must sum to 100.
 */
const RISK_ALLOCATIONS = Object.freeze({
    CONSERVATIVE: Object.freeze({
        US_TREASURY: 40,
        US_IG_CORP: 30,
        US_HY_CORP: 5,
        USD_CASH: 15,
        US_EQ_HEALTH: 5,
        US_EQ_CONSUMER: 5,
    }),
    MODERATELY_CONSERVATIVE: Object.freeze({
        US_TREASURY: 28,
        US_IG_CORP: 27,
        US_HY_CORP: 8,
        USD_CASH: 7,
        US_EQ_TECH: 8,
        US_EQ_HEALTH: 8,
        US_EQ_FIN: 7,
        US_EQ_CONSUMER: 7,
    }),
    BALANCED: Object.freeze({
        US_TREASURY: 15,
        US_IG_CORP: 18,
        US_HY_CORP: 10,
        USD_CASH: 5,
        US_EQ_TECH: 12,
        US_EQ_AI: 10,
        US_EQ_HEALTH: 10,
        US_EQ_FIN: 8,
        US_EQ_ENERGY: 6,
        US_EQ_INDUSTRIALS: 6,
    }),
    MODERATELY_AGGRESSIVE: Object.freeze({
        US_TREASURY: 8,
        US_IG_CORP: 12,
        US_HY_CORP: 10,
        USD_CASH: 3,
        US_EQ_TECH: 15,
        US_EQ_AI: 18,
        US_EQ_HEALTH: 10,
        US_EQ_FIN: 8,
        US_EQ_ENERGY: 8,
        US_EQ_INDUSTRIALS: 8,
    }),
    AGGRESSIVE: Object.freeze({
        US_TREASURY: 5,
        US_IG_CORP: 5,
        US_HY_CORP: 8,
        USD_CASH: 2,
        US_EQ_TECH: 18,
        US_EQ_AI: 22,
        US_EQ_HEALTH: 10,
        US_EQ_FIN: 8,
        US_EQ_ENERGY: 10,
        US_EQ_INDUSTRIALS: 7,
        US_EQ_CONSUMER: 5,
    }),
});

/** Portfolio class codes that get a USD model portfolio for BankFuture_ver2. */
const PORTFOLIO_CLASS_CODES = Object.freeze([
    'INVESTMENT',
    'PASSIVE_INCOME',
    'FIN_RESERVE',
    'OTHER',
    'PENSION',
]);

const PORTFOLIO_NAME_BY_CLASS = Object.freeze({
    INVESTMENT: 'BankFuture USD — Growth & Allocation',
    PASSIVE_INCOME: 'BankFuture USD — Income Sleeve',
    FIN_RESERVE: 'BankFuture USD — Reserve',
    OTHER: 'BankFuture USD — Goals',
    PENSION: 'BankFuture USD — Long Horizon',
});

function productByCode(code) {
    return USD_PRODUCT_TYPES.find((p) => p.code === code) || null;
}

function resolutMarkerForCode(code) {
    return `${PRODUCT_CODE_PREFIX}${code}`;
}

function weightedYield(allocation) {
    let sum = 0;
    let weight = 0;
    for (const [code, share] of Object.entries(allocation)) {
        const product = productByCode(code);
        if (!product) continue;
        const w = Number(share) || 0;
        sum += product.yield_percent * w;
        weight += w;
    }
    if (weight <= 0) return 0;
    return Math.round((sum / weight) * 100) / 100;
}

function assertAllocationsSum100() {
    for (const [profile, allocation] of Object.entries(RISK_ALLOCATIONS)) {
        const total = Object.values(allocation).reduce((a, b) => a + Number(b), 0);
        if (total !== 100) {
            throw new Error(`BankFuture_ver2 allocation ${profile} sums to ${total}, expected 100`);
        }
    }
}

/**
 * Build risk_profiles JSON for a portfolio given map code -> product_id.
 * @param {Record<string, number>} productIdByCode
 */
function buildRiskProfiles(productIdByCode) {
    assertAllocationsSum100();
    return Object.entries(RISK_ALLOCATIONS).map(([profile_type, allocation]) => {
        const instruments = [];
        let order = 1;
        for (const [code, share] of Object.entries(allocation)) {
            const productId = productIdByCode[code];
            if (!productId) {
                throw new Error(`Missing product id for code ${code}`);
            }
            instruments.push({
                product_id: productId,
                share_percent: share,
                order_index: order,
            });
            order += 1;
        }
        return {
            profile_type,
            potential_yield_percent: weightedYield(allocation),
            description: `BankFuture_ver2 USD model · ${profile_type}`,
            initial_capital: instruments,
            top_up: instruments.map((row) => ({ ...row })),
        };
    });
}

/**
 * Showcase sections for Finam Report v2 (type sleeves, not tickers).
 */
const SHOWCASE_CATALOG = Object.freeze({
    bonds: Object.freeze({
        pill: 'Bonds',
        eyebrow: 'USD fixed income',
        headline: 'Bond sleeves for the plan',
        lead: 'Government and corporate USD credit used as building blocks — not single-name bonds.',
        sections: Object.freeze([
            Object.freeze({
                title: 'Government',
                products: Object.freeze([
                    {
                        name: 'US Treasuries',
                        blurb: 'Core duration and liquidity in USD.',
                        yieldLabel: '~4.2%',
                    },
                ]),
            }),
            Object.freeze({
                title: 'Corporate',
                products: Object.freeze([
                    {
                        name: 'Investment Grade Corporates',
                        blurb: 'Quality credit for coupon and diversification.',
                        yieldLabel: '~5.0%',
                    },
                    {
                        name: 'High Yield Corporates',
                        blurb: 'Higher coupon sleeve with higher credit risk.',
                        yieldLabel: '~7.0%',
                    },
                ]),
            }),
        ]),
    }),
    equities: Object.freeze({
        pill: 'Equities',
        eyebrow: 'USD equity sectors',
        headline: 'Sector sleeves (no tickers)',
        lead: 'Equity exposure is expressed as economy segments — Energy, AI, Technology, Healthcare, Financials, Consumer, Industrials.',
        sections: Object.freeze([
            Object.freeze({
                title: 'Growth themes',
                products: Object.freeze([
                    { name: 'AI & Semiconductors', blurb: 'Theme sleeve for AI infrastructure and chips.', yieldLabel: '~12%' },
                    { name: 'Technology', blurb: 'Broad U.S. technology sector.', yieldLabel: '~11%' },
                ]),
            }),
            Object.freeze({
                title: 'Cyclical & defensive',
                products: Object.freeze([
                    { name: 'Energy', blurb: 'Energy sector sleeve.', yieldLabel: '~9%' },
                    { name: 'Healthcare', blurb: 'Healthcare sector sleeve.', yieldLabel: '~9.5%' },
                    { name: 'Financials', blurb: 'Banks and financials sleeve.', yieldLabel: '~9%' },
                    { name: 'Consumer', blurb: 'Consumer sector sleeve.', yieldLabel: '~8.5%' },
                    { name: 'Industrials', blurb: 'Industrials sector sleeve.', yieldLabel: '~9%' },
                ]),
            }),
        ]),
    }),
});

module.exports = {
    BASE_CURRENCY,
    CATALOG_VERSION,
    PRODUCT_CODE_PREFIX,
    USD_PRODUCT_TYPES,
    RISK_ALLOCATIONS,
    PORTFOLIO_CLASS_CODES,
    PORTFOLIO_NAME_BY_CLASS,
    SHOWCASE_CATALOG,
    productByCode,
    resolutMarkerForCode,
    weightedYield,
    buildRiskProfiles,
    assertAllocationsSum100,
};
