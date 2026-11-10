/**
 * Idempotent seed: BankFuture_ver2 USD product types + model portfolios.
 *
 * Usage:
 *   set BANKFUTURE_VER2_PROJECT_ID=NN
 *   node scripts/seed_bankfuture_ver2_usd_portfolios.js
 *
 * Optional:
 *   BANKFUTURE_VER2_FORCE=1  — rewrite risk_profiles on existing portfolios
 */
require('dotenv').config();
const db = require('../src/config/database');
const {
    BASE_CURRENCY,
    CATALOG_VERSION,
    USD_PRODUCT_TYPES,
    PORTFOLIO_CLASS_CODES,
    PORTFOLIO_NAME_BY_CLASS,
    resolutMarkerForCode,
    buildRiskProfiles,
    assertAllocationsSum100,
} = require('../src/catalogs/bankFutureVer2UsdCatalog');

function resolveProjectId() {
    const raw = process.env.BANKFUTURE_VER2_PROJECT_ID || process.env.PROJECT_ID;
    const id = Number(raw);
    if (!Number.isFinite(id) || id <= 0) {
        throw new Error(
            'Set BANKFUTURE_VER2_PROJECT_ID (or PROJECT_ID) to a positive projects.id before seeding'
        );
    }
    return id;
}

function lineForProduct(product) {
    return [
        {
            min_term_months: 0,
            max_term_months: 600,
            min_amount: 0,
            max_amount: 1e18,
            yield_percent: product.yield_percent,
        },
    ];
}

async function ensureProduct(projectId, def) {
    const marker = resolutMarkerForCode(def.code);
    let row = await db('products')
        .where({ project_id: projectId, resolut_pfp_code: marker })
        .first();

    if (!row) {
        row = await db('products')
            .where({ project_id: projectId, name: def.name, currency: BASE_CURRENCY })
            .first();
    }

    const payload = {
        project_id: projectId,
        agent_id: null,
        name: def.name,
        product_type: def.product_type,
        currency: BASE_CURRENCY,
        lines: JSON.stringify(lineForProduct(def)),
        resolut_pfp_code: marker,
        is_active: true,
        is_default: true,
        updated_at: new Date(),
    };

    if (row) {
        await db('products').where({ id: row.id }).update(payload);
        console.log(`↻ product ${def.code} id=${row.id}`);
        return row.id;
    }

    const [id] = await db('products').insert({
        ...payload,
        created_at: new Date(),
    });
    const productId = typeof id === 'object' && id != null ? id.id : id;
    console.log(`✅ product ${def.code} id=${productId}`);
    return productId;
}

async function findExistingPortfolio(projectId, classId, name) {
    const rows = await db('portfolios')
        .where({
            project_id: projectId,
            currency: BASE_CURRENCY,
            is_active: true,
            agent_id: null,
        })
        .andWhere((builder) => {
            builder.where({ name }).orWhere({ is_default: true });
        })
        .select('id', 'name', 'classes');

    for (const row of rows) {
        let classes = row.classes;
        if (typeof classes === 'string') {
            try {
                classes = JSON.parse(classes);
            } catch {
                classes = [];
            }
        }
        const ids = Array.isArray(classes) ? classes.map(Number) : [];
        if (ids.includes(Number(classId)) && (row.name === name || ids.length === 1)) {
            return row;
        }
    }
    return null;
}

async function ensurePortfolio(projectId, classRecord, productIdByCode, force) {
    const name = PORTFOLIO_NAME_BY_CLASS[classRecord.code] || `BankFuture USD — ${classRecord.name}`;
    const riskProfiles = buildRiskProfiles(productIdByCode);
    const existing = await findExistingPortfolio(projectId, classRecord.id, name);

    const payload = {
        project_id: projectId,
        agent_id: null,
        name,
        currency: BASE_CURRENCY,
        amount_from: 0,
        amount_to: 999999999999999,
        term_from_months: 0,
        term_to_months: 480,
        age_from: null,
        age_to: null,
        investor_type: null,
        gender: null,
        classes: JSON.stringify([classRecord.id]),
        risk_profiles: JSON.stringify(riskProfiles),
        is_active: true,
        is_default: true,
        updated_at: new Date(),
    };

    if (existing) {
        if (!force) {
            console.log(`ℹ️  portfolio exists for ${classRecord.code} id=${existing.id} (set BANKFUTURE_VER2_FORCE=1 to rewrite)`);
            return existing.id;
        }
        await db('portfolios').where({ id: existing.id }).update(payload);
        console.log(`↻ portfolio ${classRecord.code} id=${existing.id}`);
        return existing.id;
    }

    const [id] = await db('portfolios').insert({
        ...payload,
        created_at: new Date(),
    });
    const portfolioId = typeof id === 'object' && id != null ? id.id : id;
    console.log(`✅ portfolio ${classRecord.code} id=${portfolioId}`);
    return portfolioId;
}

async function run({ destroyDb = true } = {}) {
    assertAllocationsSum100();
    const projectId = resolveProjectId();
    const force = String(process.env.BANKFUTURE_VER2_FORCE || '') === '1';

    const project = await db('projects').where({ id: projectId }).first();
    if (!project) {
        throw new Error(`projects.id=${projectId} not found`);
    }

    console.log(`BankFuture Ver2 USD seed · catalog ${CATALOG_VERSION} · project ${projectId} (${project.name || project.slug || '—'})`);

    const productIdByCode = {};
    for (const def of USD_PRODUCT_TYPES) {
        productIdByCode[def.code] = await ensureProduct(projectId, def);
    }

    let createdOrUpdated = 0;
    for (const code of PORTFOLIO_CLASS_CODES) {
        const classRecord = await db('portfolio_classes').where({ code }).first();
        if (!classRecord) {
            console.warn(`⚠️  portfolio_classes missing: ${code}`);
            continue;
        }
        await ensurePortfolio(projectId, classRecord, productIdByCode, force);
        createdOrUpdated += 1;
    }

    console.log(`\nDone. Classes processed: ${createdOrUpdated}. Currency: ${BASE_CURRENCY}.`);
    if (destroyDb) {
        await db.destroy();
    }
}

module.exports = { run };

if (require.main === module) {
    run().catch(async (err) => {
        console.error(err);
        try {
            await db.destroy();
        } catch (_) {
            /* ignore */
        }
        process.exit(1);
    });
}