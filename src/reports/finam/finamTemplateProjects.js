/**
 * Проекты, для которых PDF собирается пайплайном HTML из src/reports/finam/.
 * 2/14 — Финам test/prod; 23 — AV Информ (Finam-template, отчёт v2 через `report_finam=2`, см. миграцию 20260515130000);
 * 3/28 — ATB tenants (v2 + finamV2AtbBranding); 29 — SBER (демо, v2);
 * 11 — BankFuture Ver2 (USD, international brokers). Does not change Rostech (project 22).
 * Проект 14 не «владеет» кодом.
 */
const DEFAULT_FINAM_TEMPLATE_PROJECT_IDS = [2, 3, 11, 14, 23, 28, 29];

function parseFinamTemplateProjectIds() {
    const raw = process.env.FINAM_REPORT_PROJECT_IDS;
    if (raw == null || String(raw).trim() === '') {
        return [...DEFAULT_FINAM_TEMPLATE_PROJECT_IDS];
    }
    return String(raw)
        .split(',')
        .map((s) => Number(String(s).trim()))
        .filter((n) => Number.isFinite(n) && n > 0);
}

function isFinamTemplateProject(projectId) {
    const pid = projectId == null ? NaN : Number(projectId);
    if (!Number.isFinite(pid) || pid <= 0) return false;
    return parseFinamTemplateProjectIds().includes(pid);
}

module.exports = {
    DEFAULT_FINAM_TEMPLATE_PROJECT_IDS,
    parseFinamTemplateProjectIds,
    isFinamTemplateProject,
};
