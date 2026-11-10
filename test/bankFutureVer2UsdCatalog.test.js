const assert = require('assert');
const {
    USD_PRODUCT_TYPES,
    RISK_ALLOCATIONS,
    buildRiskProfiles,
    weightedYield,
    assertAllocationsSum100,
    BASE_CURRENCY,
} = require('../src/catalogs/bankFutureVer2UsdCatalog');

assert.strictEqual(BASE_CURRENCY, 'USD');
assertAllocationsSum100();

for (const [profile, allocation] of Object.entries(RISK_ALLOCATIONS)) {
    const total = Object.values(allocation).reduce((a, b) => a + b, 0);
    assert.strictEqual(total, 100, profile);
    const y = weightedYield(allocation);
    assert.ok(y > 0 && y < 20, `${profile} yield ${y}`);
}

const fakeIds = Object.fromEntries(USD_PRODUCT_TYPES.map((p, i) => [p.code, i + 1]));
const profiles = buildRiskProfiles(fakeIds);
assert.strictEqual(profiles.length, 5);
for (const rp of profiles) {
    const sumCap = rp.initial_capital.reduce((a, r) => a + r.share_percent, 0);
    const sumTop = rp.top_up.reduce((a, r) => a + r.share_percent, 0);
    assert.strictEqual(sumCap, 100, rp.profile_type);
    assert.strictEqual(sumTop, 100, rp.profile_type);
}

console.log('bankFutureVer2UsdCatalog.test.js OK');
