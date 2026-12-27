const SPDX_ALIASES = new Map([
  ['apache 2.0', 'Apache-2.0'],
  ['apache-2.0', 'Apache-2.0'],
  ['mit', 'MIT'],
  ['agpl-3.0-only', 'AGPL-3.0-only'],
  ['agpl-3.0', 'AGPL-3.0'],
  ['gpl-3.0-or-later', 'GPL-3.0-or-later'],
  ['gpl-3.0-only', 'GPL-3.0-only'],
  ['gpl-3.0', 'GPL-3.0'],
  ['lgpl-3.0-or-later', 'LGPL-3.0-or-later'],
  ['mpl-2.0', 'MPL-2.0'],
  ['eupl-1.2', 'EUPL-1.2'],
  ['elastic-2.0', 'Elastic-2.0'],
  ['bsd-3-clause', 'BSD-3-Clause'],
  ['cc-by-nc-sa-4.0', 'CC-BY-NC-SA-4.0'],
  ['cc-by-nc-4.0', 'CC-BY-NC-4.0'],
  ['cc by 4.0', 'CC-BY-4.0'],
  ['cc-by-4.0', 'CC-BY-4.0'],
  ['cc0 1.0', 'CC0-1.0'],
  ['cc0-1.0', 'CC0-1.0'],
]);

const UNKNOWN_LICENSE = /нужно проверить|не указана|не раскрыт|unknown|needs? verification/i;
const SERVICE_LICENSE = /условия (?:сайта|сервиса)|terms|saas|проприетарн|commercial/i;
const SOURCE_AVAILABLE = /source.available|functional source|open source license|business source/i;
const NON_COMMERCIAL_LICENSES = new Set(['CC-BY-NC-4.0', 'CC-BY-NC-SA-4.0']);
const SOURCE_AVAILABLE_LICENSES = new Set(['Elastic-2.0']);

export function dateFromCategory(value) {
  const text = String(value || '');
  const full = text.match(/(?<!\d)(\d{1,2})[.\-/](\d{1,2})[.\-/](20\d{2})(?!\d)/);
  if (full) {
    const rangePrefix = text.slice(0, full.index).match(/(?<!\d)(\d{1,2})(?:[.\-/](\d{1,2}))?\s*[–—-]\s*$/);
    const day = rangePrefix?.[1] || full[1];
    const month = rangePrefix?.[2] || full[2];
    return isoDate(full[3], month, day);
  }
  return null;
}

export function categoryWithoutDate(value) {
  return String(value || '')
    .replace(/^[\u200D\uFE0F\s]+/u, '')
    .replace(/\s*\((?=[^)]*\d{1,2}[.\-/]\d{1,2}[.\-/]20\d{2})[^)]*\)\s*$/u, '')
    .replace(/\s*\((?:\d{1,2}(?:[.\-/]\d{1,2})?\s*[–—-]\s*)?\d{1,2}[.\-/]\d{1,2}[.\-/]20\d{2}\)\s*$/u, '')
    .replace(/\s+(?:\d{1,2}(?:[.\-/]\d{1,2})?\s*[–—-]\s*)?\d{1,2}[.\-/]\d{1,2}[.\-/]20\d{2}\s*$/u, '')
    .trim();
}

function isoDate(year, month, day) {
  const result = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const parsed = new Date(`${result}T00:00:00Z`);
  return Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== result ? null : result;
}

function spdxValuesFromText(value) {
  const text = String(value || '');
  return [...new Set([...SPDX_ALIASES].filter(([needle]) =>
    new RegExp(`(?:^|[^a-z0-9])${needle.replace(/[.]/g, '\\.')}(?:$|[^a-z0-9])`, 'i').test(text)
  ).map(([, spdx]) => spdx))];
}

function manualLicenseEvidence(entry) {
  if (typeof entry !== 'string') return entry;
  if (!/^https:\/\/[^/]/i.test(entry) || /[\s\\\u0000-\u001f\u007f]|%(?![\da-f]{2})/i.test(entry)) return null;
  try {
    const url = new URL(entry);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    return { kind: 'license', label: 'Ссылка редактора на условия лицензии', url: entry };
  } catch {
    return null;
  }
}

// A scoped license check must not promote the entire card to verified.
// Invalidate it on changed terms, repository evidence or a different snapshot.
function currentLicenseReview(item, repository, original) {
  const check = item.licenseReview;
  const key = githubRepoKey(item.url);
  if (!check || !key || !original || repository?.key !== key || check.terms !== original ||
      typeof check.observedSpdx !== 'string' || check.observedSpdx !== repository.licenseInfo?.spdxId ||
      !/^[a-f0-9]{40}$/.test(check.revision) || !/^\d{4}-\d{2}-\d{2}$/.test(check.checkedAt) ||
      !Number.isFinite(Date.parse(check.checkedAt)) || new Date(check.checkedAt).toISOString().slice(0, 10) !== check.checkedAt) return false;
  const prefix = 'https://github.com/' + key + '/blob/' + check.revision + '/';
  const files = (item.licenseEvidence || []).filter(entry => {
    if (entry?.kind !== 'license' || typeof entry.url !== 'string') return false;
    return entry.url.toLowerCase().startsWith(prefix) && /^LICENSE(?:[-.][A-Za-z0-9.-]+)?$/.test(entry.url.slice(prefix.length));
  }).map(entry => entry.url.slice(prefix.length));
  return new Set(files).size >= original.split(' OR ').length;
}

export function normalizeLicense(item, repository) {
  const original = String(item.license || '').trim();
  const repoLicense = repository?.licenseInfo || null;
  const repoSpdx = repoLicense?.spdxId && repoLicense.spdxId !== 'NOASSERTION' ? repoLicense.spdxId : null;
  const declaredSpdx = spdxValuesFromText(original);
  const mixedTerms = declaredSpdx.length > 1 || (declaredSpdx.length > 0 && /OpenMDW|model weights|каждой.*модел|separate.*license|Commons Clause|additional rider|except.*directory|dual.license|commercial license/i.test(original));
  const checked = currentLicenseReview(item, repository, original);
  const alternatives = original.split(' OR ');
  const explicit = checked && alternatives.every(id => SPDX_ALIASES.get(id.toLowerCase()) === id &&
    !NON_COMMERCIAL_LICENSES.has(id) && !SOURCE_AVAILABLE_LICENSES.has(id));
  const modified = /^Modified MIT\b/i.test(original);
  // Evidence for a component, a plan or a README cannot license the whole resource.
  const partial = item.licenseScope === 'partial';
  const spdx = partial ? null : explicit ? original : mixedTerms || modified ? null : declaredSpdx[0] || repoSpdx || null;
  const unknown = !original || UNKNOWN_LICENSE.test(original);
  const kind = (partial && declaredSpdx.length > 0) || (mixedTerms && !explicit) || modified
    ? 'custom'
    : spdx
      ? NON_COMMERCIAL_LICENSES.has(spdx)
        ? 'custom'
        : SOURCE_AVAILABLE_LICENSES.has(spdx)
          ? 'source-available'
          : 'open-source'
      : SOURCE_AVAILABLE.test(original)
        ? 'source-available'
        : SERVICE_LICENSE.test(original)
          ? 'service-terms'
          : unknown
            ? 'unknown'
            : 'custom';
  const repoConfirms = Boolean(repoLicense?.url && repoSpdx && repoSpdx === spdx);
  // GitHub reports the license family for AGPL and one file for a dual license.
  const compatible = explicit && alternatives.some(id => id === repoSpdx || id === repoSpdx + '-only');
  const conflict = Boolean(spdx && repoSpdx && repoSpdx !== spdx && !compatible);
  let status = 'unverified';
  if (!partial && (!item.licenseReview || checked)) {
    if (repoConfirms) status = 'source-declared';
    else if ((checked || item.reviewStatus === 'verified') && !unknown) status = 'editor-reviewed';
  }
  const evidence = [];
  const manual = (item.licenseEvidence || []).map(manualLicenseEvidence);
  // A file can document custom terms, but cannot substantiate a different SPDX.
  // Preserve the editor's label when both sources point to the same URL.
  if (repoLicense?.url && (!spdx || repoConfirms) && !checked && !manual.some((entry) => entry?.url === repoLicense.url)) {
    evidence.push({ kind: 'license', label: `${repoSpdx || repoLicense.name || 'Repository'} license`, url: repoLicense.url });
  }
  manual.forEach((entry) => {
    if (entry?.url && !evidence.some((current) => current.url === entry.url)) evidence.push(entry);
  });
  if (!evidence.length) evidence.push({ kind: 'official-source', label: 'Официальный источник; точные условия ещё нужно сверить', url: item.url });
  return {
    label: mixedTerms ? original : spdx || original || 'Лицензия не указана',
    original: original || null,
    spdx,
    kind,
    status,
    requiresReview: conflict || status === 'unverified' || Boolean(item.licenseReview && !checked),
    evidence,
  };
}

export function agentEligibility(item, repository) {
  const reasons = [];
  if (item.type === 'grey') reasons.push('grey-resource');
  if (item.decision === 'no') reasons.push('editorial-decision-no');
  if (item.riskLevel === 'high' && item.reviewStatus !== 'verified') reasons.push('unverified-high-risk');
  if (['archived', 'disabled'].includes(repository?.state)) reasons.push(`repository-${repository.state}`);
  try {
    if (new URL(String(item.url || '')).protocol !== 'https:') reasons.push('insecure-transport');
  } catch {
    reasons.push('invalid-source-url');
  }
  return { eligible: reasons.length === 0, reasons, installAllowed: false };
}

export function githubRepoKey(value) {
  try {
    const url = new URL(String(value || ''));
    if (url.hostname.toLowerCase().replace(/^www\./, '') !== 'github.com') return null;
    const [owner, repo] = url.pathname.split('/').filter(Boolean);
    return owner && repo ? `${owner.toLowerCase()}/${repo.replace(/\.git$/i, '').toLowerCase()}` : null;
  } catch {
    return null;
  }
}
