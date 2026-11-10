/**
 * Create BankFuture Ver2 tenant (English names) + report_finam=2 + USD catalog seed.
 *
 * Usage (Immers backend container or local with DB):
 *   node scripts/create_bankfuture_ver2_project.js
 *   BANKFUTURE_VER2_FORCE=1 node scripts/create_bankfuture_ver2_project.js
 */
require('dotenv').config();
const crypto = require('crypto');
const db = require('../src/config/database');
const projectService = require('../src/services/projectService');

const SLUG = 'bankfuture-ver2';
const NAME = 'BankFuture Ver2';

const DEFAULT_SETTINGS = {
    baseCurrency: 'USD',
    displayName: 'BankFuture Ver2',
    locale: 'en',
    reportBrand: 'bankfuture_ver2',
    partner_link_tracking: {
        enabled: true,
        defaults: { utm_source: 'pfp', utm_medium: 'report_pdf', utm_campaign: 'bankfuture_ver2' },
        agent_id_param: 'agent_id',
        agent_id_in: 'query',
    },
};

function parseSettings(raw) {
    if (raw == null || raw === '') return {};
    if (typeof raw === 'object') return { ...raw };
    try {
        return JSON.parse(String(raw));
    } catch (_) {
        return {};
    }
}

async function ensureReportFinamV2(projectId) {
    const existing = await db('system_settings')
        .where({ key: 'report_finam', project_id: projectId })
        .first();
    if (existing) {
        if (String(existing.value) !== '2') {
            await db('system_settings')
                .where({ id: existing.id })
                .update({ value: '2', updated_at: db.fn.now() });
            console.log('↻ system_settings.report_finam → 2');
        } else {
            console.log('ℹ️ report_finam already 2');
        }
        return;
    }
    await db('system_settings').insert({
        key: 'report_finam',
        value: '2',
        value_type: 'number',
        description: 'Finam report version: 2 = v2 (BankFuture Ver2)',
        category: 'report',
        project_id: projectId,
    });
    console.log('✅ system_settings.report_finam=2');
}

async function ensureProject() {
    let project = await db('projects').where({ slug: SLUG }).first();
    if (project) {
        const settings = { ...parseSettings(project.settings), ...DEFAULT_SETTINGS };
        await db('projects').where({ id: project.id }).update({
            name: NAME,
            settings: JSON.stringify(settings),
            status: 'active',
            updated_at: db.fn.now(),
        });
        project = await projectService.getProjectById(project.id);
        console.log(`ℹ️ project exists id=${project.id} slug=${project.slug}`);
        return project;
    }

    project = await projectService.createProject({
        name: NAME,
        slug: SLUG,
        public_key: 'pk_' + crypto.randomBytes(12).toString('hex'),
        status: 'active',
        settings: DEFAULT_SETTINGS,
    });
    console.log(`✅ created project id=${project.id} slug=${project.slug}`);
    return project;
}

async function run() {
    const project = await ensureProject();
    await ensureReportFinamV2(project.id);

    process.env.BANKFUTURE_VER2_PROJECT_ID = String(project.id);
    const { run: seedRun } = require('./seed_bankfuture_ver2_usd_portfolios');
    await seedRun({ destroyDb: false });

    const fresh = await projectService.getProjectById(project.id);
    console.log('\n=== BankFuture Ver2 tenant ===');
    console.log(JSON.stringify({
        id: fresh.id,
        name: fresh.name,
        slug: fresh.slug,
        public_key: fresh.public_key,
        baseCurrency: 'USD',
    }, null, 2));

    await db.destroy();
}

// Allow seed script to export run without auto-exec when required — handled below in seed file update.
if (require.main === module) {
    run().catch(async (err) => {
        console.error(err);
        try { await db.destroy(); } catch (_) { /* ignore */ }
        process.exit(1);
    });
}

module.exports = { run, SLUG, NAME, DEFAULT_SETTINGS };
