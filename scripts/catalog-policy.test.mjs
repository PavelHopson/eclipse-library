import test from 'node:test';
import assert from 'node:assert/strict';
import { agentEligibility, categoryWithoutDate, dateFromCategory, normalizeLicense } from './catalog-policy.mjs';

function pinned(license, observedSpdx = 'NOASSERTION', names = ['LICENSE']) {
  const revision = 'a'.repeat(40);
  const url = 'https://github.com/example/project';
  return [{
    url, license, reviewStatus: 'inferred',
    licenseEvidence: names.map(name => ({ kind: 'license', url: url + '/blob/' + revision + '/' + name })),
    licenseReview: { checkedAt: '2026-12-27', revision, terms: license, observedSpdx },
  }, { key: 'example/project', licenseInfo: { spdxId: observedSpdx, url: url + '/license' } }];
}

test('a pinned review covers the license only and preserves mixed and modified terms', () => {
  for (const terms of ['MIT for code, CC-BY-4.0 for text', 'Modified MIT with attribution']) {
    const [item, repo] = pinned(terms);
    const value = normalizeLicense(item, repo);
    assert.equal(value.label, terms);
    assert.equal(value.kind, 'custom');
    assert.equal(value.spdx, null);
    assert.equal(value.status, 'editor-reviewed');
    assert.equal(value.requiresReview, false);
    assert.equal(item.reviewStatus, 'inferred');
  }
});

test('a license for one component never certifies the whole resource', () => {
  const [item, repo] = pinned('MIT', 'MIT');
  for (const license of ['MIT', 'MIT for code only', 'CC BY 4.0 for data only', 'Service terms']) {
    const value = normalizeLicense({ ...item, license, reviewStatus: 'verified', licenseScope: 'partial' }, repo);
    assert.equal(value.label, license);
    assert.equal(value.spdx, null);
    assert.equal(value.status, 'unverified');
    assert.equal(value.requiresReview, true);
  }
  const stale = normalizeLicense({ ...item, reviewStatus: 'verified', licenseEvidence: [] }, repo);
  assert.equal(stale.status, 'unverified');
  assert.equal(stale.requiresReview, true);
});

test('stale reviews, invalid dates and unrelated evidence return to review', () => {
  const [item, repo] = pinned('Modified MIT');
  for (const patch of [
    { license: 'MIT' }, { url: 'https://github.com/example/other' },
    { licenseReview: { ...item.licenseReview, checkedAt: '2026-02-31' } },
    { licenseReview: { ...item.licenseReview, revision: 'b'.repeat(40) } },
    { licenseEvidence: [] },
    { licenseEvidence: [{ kind: 'license', url: 'https://github.com.evil.invalid/example/project/blob/' + 'a'.repeat(40) + '/LICENSE' }] },
  ]) assert.equal(normalizeLicense({ ...item, ...patch }, repo).requiresReview, true);
  assert.equal(normalizeLicense(item, { ...repo, licenseInfo: { spdxId: 'MIT' } }).requiresReview, true);
});

test('reviewed SPDX can refine the family or document two alternatives without concealing conflict', () => {
  for (const [terms, spdxId] of [['AGPL-3.0-only','AGPL-3.0'],['MIT OR Apache-2.0','Apache-2.0']]) {
    const [item, repo] = pinned(terms, spdxId, ['LICENSE-MIT', 'LICENSE-APACHE']);
    const value = normalizeLicense(item, repo);
    assert.equal(value.spdx, terms);
    assert.equal(value.status, 'editor-reviewed');
    assert.equal(value.requiresReview, false);
  }
  assert.equal(normalizeLicense(...pinned('MIT OR Apache-2.0', 'MIT')).requiresReview, true);
  assert.equal(normalizeLicense(...pinned('MIT OR Apache-2.0', 'BSD-3-Clause', ['LICENSE-A','LICENSE-B'])).requiresReview, true);
});

test('moves exact and ranged catalog dates into addedAt', () => {
  assert.equal(dateFromCategory('Подборка Eclipse (03.08.2026)'), '2026-08-03');
  assert.equal(dateFromCategory('Подборка Eclipse (28.05–05.06.2026)'), '2026-05-28');
  assert.equal(categoryWithoutDate('Operational stack (02.08.2026)'), 'Operational stack');
  assert.equal(categoryWithoutDate('Подборка Eclipse (15–24.07.2026, продолжение)'), 'Подборка Eclipse');
});

test('normalizes repository license with evidence', () => {
  const result = normalizeLicense(
    { license: 'Нужно проверить в официальном источнике', reviewStatus: 'inferred', url: 'https://github.com/example/project' },
    { licenseInfo: { name: 'MIT License', spdxId: 'MIT', url: 'https://api.github.com/licenses/mit' } },
  );
  assert.equal(result.spdx, 'MIT');
  assert.equal(result.status, 'source-declared');
  assert.equal(result.requiresReview, false);
  assert.equal(result.evidence[0].kind, 'license');
});

test('fails closed for grey resources and direct installation', () => {
  const result = agentEligibility({ type: 'grey', decision: 'reference', riskLevel: 'high', reviewStatus: 'verified', url: 'https://example.com' }, null);
  assert.equal(result.eligible, false);
  assert.equal(result.installAllowed, false);
  assert.deepEqual(result.reasons, ['grey-resource']);
});

test('excludes insecure official sources from agent recommendations', () => {
  const result = agentEligibility({ type: 'service', decision: 'reference', riskLevel: 'low', reviewStatus: 'verified', url: 'http://example.com' }, null);
  assert.equal(result.eligible, false);
  assert.deepEqual(result.reasons, ['insecure-transport']);
});

test('preserves mixed code and model license terms instead of collapsing to repository SPDX', () => {
  const original = 'NeMo code — Apache-2.0; VoiceChat model — OpenMDW-1.1';
  const result = normalizeLicense(
    { license: original, reviewStatus: 'verified', url: 'https://github.com/nvidia-nemo/speech' },
    { licenseInfo: { name: 'Apache License 2.0', spdxId: 'Apache-2.0', url: 'https://api.github.com/repos/nvidia-nemo/speech/license' } },
  );
  assert.equal(result.label, original);
  assert.equal(result.spdx, null);
  assert.equal(result.kind, 'custom');
  assert.equal(result.status, 'editor-reviewed');
  assert.equal(result.requiresReview, false);
});
test('normalizes Creative Commons catalog licenses', () => {
  const cc0 = normalizeLicense(
    { license: 'CC0 1.0 for the list; every linked application has its own license', reviewStatus: 'verified', url: 'https://github.com/example/list' },
    null,
  );
  const attribution = normalizeLicense(
    { license: 'CC-BY-4.0', reviewStatus: 'verified', url: 'https://example.com/spec' },
    null,
  );
  assert.equal(cc0.spdx, 'CC0-1.0');
  assert.equal(cc0.kind, 'open-source');
  assert.equal(attribution.spdx, 'CC-BY-4.0');
});


test('keeps non-commercial and rider licenses out of the open-source bucket', () => {
  const nonCommercial = normalizeLicense(
    { license: 'CC-BY-NC-4.0; non-commercial content license', reviewStatus: 'verified', url: 'https://example.com/license' },
    null,
  );
  const rider = normalizeLicense(
    { license: 'MIT with an additional rider restricting named parties', reviewStatus: 'verified', url: 'https://example.com/license' },
    { licenseInfo: { name: 'Other', spdxId: 'NOASSERTION', url: 'https://api.github.com/repos/example/project/license' } },
  );
  assert.equal(nonCommercial.spdx, 'CC-BY-NC-4.0');
  assert.equal(nonCommercial.kind, 'custom');
  assert.equal(nonCommercial.requiresReview, false);
  assert.equal(rider.spdx, null);
  assert.equal(rider.kind, 'custom');
});

test('normalizes reviewed copyleft and source-available licenses', () => {
  const lgpl = normalizeLicense(
    { license: 'LGPL-3.0-or-later', reviewStatus: 'verified', url: 'https://example.com/license' },
    null,
  );
  const elastic = normalizeLicense(
    { license: 'Elastic-2.0', reviewStatus: 'verified', url: 'https://example.com/license' },
    null,
  );
  assert.equal(lgpl.spdx, 'LGPL-3.0-or-later');
  assert.equal(lgpl.kind, 'open-source');
  assert.equal(elastic.spdx, 'Elastic-2.0');
  assert.equal(elastic.kind, 'source-available');
});

const manual = { kind: 'license', label: 'Условия из карточки', url: 'https://example.org/LICENSE' };
const reviewed = { license: 'Apache 2.0', reviewStatus: 'verified', url: 'https://example.org', licenseEvidence: [manual] };
const repository = (spdxId, url = 'https://example.org/repository/license') => ({
  licenseInfo: { name: 'Repository', spdxId, url },
});

test('a different repository SPDX keeps the editor decision and explicitly requires review', () => {
  const result = normalizeLicense(reviewed, repository('BSD-3-Clause'));
  assert.equal(result.spdx, 'Apache-2.0');
  assert.equal(result.original, 'Apache 2.0');
  assert.equal(result.kind, 'open-source');
  assert.equal(result.status, 'editor-reviewed');
  assert.equal(result.requiresReview, true);
  assert.deepEqual(result.evidence, [manual]);
  assert.equal(normalizeLicense(reviewed, repository('MIT', null)).requiresReview, true);
});

test('a conflict never promotes an inferred license or uses its contradictory repository link', () => {
  const result = normalizeLicense({ ...reviewed, reviewStatus: 'inferred', licenseEvidence: [] }, repository('MIT'));
  assert.equal(result.status, 'unverified');
  assert.equal(result.requiresReview, true);
  assert.equal(result.evidence.length, 1);
  assert.equal(result.evidence[0].kind, 'official-source');
  assert.equal(result.evidence[0].url, reviewed.url);
});

test('NOASSERTION and missing SPDX cannot confirm the selected license', () => {
  for (const id of ['NOASSERTION', null, '']) {
    const result = normalizeLicense(reviewed, repository(id));
    assert.equal(result.status, 'editor-reviewed');
    assert.equal(result.requiresReview, false);
    assert.deepEqual(result.evidence, [manual]);
    const inferred = normalizeLicense({ ...reviewed, reviewStatus: 'inferred' }, repository(id));
    assert.equal(inferred.status, 'unverified');
    assert.equal(inferred.requiresReview, true);
  }
});

test('a matching SPDX requires a URL and never replaces an editorial link with the same URL', () => {
  const result = normalizeLicense(reviewed, repository('Apache-2.0', manual.url));
  assert.equal(result.status, 'source-declared');
  assert.equal(result.requiresReview, false);
  assert.deepEqual(result.evidence, [manual]);
  assert.equal(normalizeLicense(reviewed, repository('Apache-2.0', null)).status, 'editor-reviewed');
  assert.deepEqual(normalizeLicense(reviewed, repository('MIT', manual.url)).evidence, [manual]);
  assert.deepEqual(reviewed.licenseEvidence, [manual]);
});


test('an editorial HTTPS string stays manual, and does not by itself confirm an SPDX', () => {
  const url = 'https://github.com/coreyhaines31/marketingskills/blob/main/LICENSE';
  const licenseEvidence = [url];
  const item = { ...reviewed, license: 'MIT', licenseEvidence };
  const withoutRepo = normalizeLicense(item, null);
  assert.equal(withoutRepo.status, 'editor-reviewed');
  assert.deepEqual(withoutRepo.evidence, [{ kind: 'license', label: 'Ссылка редактора на условия лицензии', url }]);
  assert.equal(normalizeLicense({ ...item, reviewStatus: 'inferred' }, null).requiresReview, true);
  const withRepo = normalizeLicense(item, repository('MIT'));
  assert.equal(withRepo.status, 'source-declared');
  assert.deepEqual(withRepo.evidence.map(e => e.url), ['https://example.org/repository/license', url]);
  assert.deepEqual(normalizeLicense(item, repository('BSD-3-Clause')).evidence, withoutRepo.evidence);
  assert.deepEqual(licenseEvidence, [url]);
});

test('rejects malformed, non-HTTPS and credential-bearing manual strings', () => {
  const invalid = ['javascript:alert(1)', 'data:text/plain,x', 'file:///local', '//example.org/x',
    'http://example.org/LICENSE', 'https:example.org', 'https:///example.org', 'https://',
    'https://[bad', 'https://user@example.org/path', 'https://example.org/a b', 'https://example.org/%zz'];
  const result = normalizeLicense({ ...reviewed, licenseEvidence: [...invalid, manual] }, null);
  assert.deepEqual(result.evidence, [manual]);
});
