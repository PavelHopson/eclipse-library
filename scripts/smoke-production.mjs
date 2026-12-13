import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const repoRoot = new URL('../', import.meta.url);
const allowedHost = 'library.eclipse-forge.ru';

export function validateBaseUrl(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.hostname !== allowedHost || url.username || url.password) {
    throw new Error(`Production smoke is restricted to https://${allowedHost}/.`);
  }
  url.pathname = '/';
  url.search = '';
  url.hash = '';
  return url;
}

export function normalizeTextPayload(value) {
  return String(value).replace(/\r\n?/g, '\n');
}

export function extractVersionedAsset(html, filename) {
  const escaped = filename.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = html.match(new RegExp(`(?:src|href)=["'](${escaped}\\?v=\\d+)["']`));
  if (!match) throw new Error(`Versioned ${filename} was not found in index.html.`);
  return match[1];
}

export function assertMobileScrollGuard(appSource) {
  const mobileGuard = "if (window.matchMedia('(max-width: 960px)').matches) {";
  const desktopReveal = "link.scrollIntoView({ block: 'nearest' });";
  const guardStart = appSource.indexOf(mobileGuard);
  assert.notEqual(guardStart, -1, 'Mobile scrollspy guard is missing.');

  const openBrace = appSource.indexOf('{', guardStart);
  let depth = 0;
  let guardEnd = -1;
  for (let index = openBrace; index < appSource.length; index += 1) {
    if (appSource[index] === '{') depth += 1;
    if (appSource[index] === '}') depth -= 1;
    if (depth === 0) {
      guardEnd = index + 1;
      break;
    }
  }
  assert.notEqual(guardEnd, -1, 'Mobile scrollspy guard is malformed.');

  const desktopRevealStart = appSource.indexOf(desktopReveal, guardEnd);
  assert.notEqual(desktopRevealStart, -1, 'Desktop scrollspy reveal is missing.');
  const mobileBranch = appSource.slice(guardStart, guardEnd);
  assert.match(mobileBranch, /nav\.scrollLeft/, 'Mobile scrollspy must move only the horizontal category strip.');
  assert.match(mobileBranch, /return;/, 'Mobile scrollspy must return before the desktop reveal.');
  assert.doesNotMatch(mobileBranch, /scrollIntoView/, 'Mobile scrollspy must not move the document vertically.');
}

export function assertMobileGuideTocGuard(appSource) {
  const functionStart = appSource.indexOf('function revealActiveGuideLink(link)');
  assert.notEqual(functionStart, -1, 'Guide TOC scroll guard is missing.');
  const functionEnd = appSource.indexOf('function buildGuideToc', functionStart);
  assert.notEqual(functionEnd, -1, 'Guide TOC scroll guard is malformed.');
  const guard = appSource.slice(functionStart, functionEnd);
  assert.match(guard, /min-width: 1080px/, 'Guide TOC may reveal active links only in the desktop sidebar.');
  assert.match(guard, /scrollIntoView/, 'Desktop guide TOC reveal is missing.');
  assert.match(appSource, /tocDetails && !window\.matchMedia\('\(min-width: 1080px\)'\)\.matches/, 'Mobile guide TOC must collapse after section selection.');
}

export function assertTopicRouteResetOrder(appSource) {
  // The shared catalog path can run before the browse branch. Ignore calls
  // inside early-return branches and in handlers outside route().
  const router = appSource.match(/^([ \t]*)function route\(\) \{([\s\S]*?)^\1\}/m);
  assert.ok(router, 'Catalog router is missing.');
  const lines = router[2].split(/\r?\n/);
  const browse = lines.find(line => line.trimStart().startsWith("if (/^#browse\\//.test(h))"));
  assert.ok(browse, 'Browse topic route is missing.');
  assert.match(browse, /\bapplyTopicRoute\(.*\);\s*return;\s*\}/, 'Browse topic route is malformed.');
  const indent = browse.slice(0, browse.length - browse.trimStart().length);
  const clearStart = lines.findIndex(line => line.trimEnd() === indent + 'clearTopicRoute();');
  const catalogViewStart = lines.findIndex(line => line.trimEnd() === indent + "setView('catalog');");
  assert.notEqual(clearStart, -1, 'Topic reset in the catalog router is missing.');
  assert.notEqual(catalogViewStart, -1, 'Catalog view restoration in the router is missing.');
  assert.ok(
    clearStart < catalogViewStart,
    'Topic state must be cleared before the catalog reapplies filters for a normal category route.',
  );
}

async function fetchText(url) {
  const response = await fetch(url, {
    headers: { accept: 'text/html,application/json;q=0.9,*/*;q=0.8' },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`${url} returned HTTP ${response.status}.`);
  return response.text().then(normalizeTextPayload);
}

export async function smokeProduction(baseValue, deploySha = '') {
  const base = validateBaseUrl(baseValue);
  const cacheKey = encodeURIComponent(deploySha || Date.now().toString());
  const [localIndex, localApp, localShell, localLibraryStyle, localRuntime, localReview, localReviewStyle, localCatalog, localMetadata, localProjects, localMcpAudit, localGuides, localAgentExport, localRegistryPage, localRegistryScript, localRegistryStyle, localRegistry, localPromptPack, localAntiVibeGuide] = await Promise.all([
    readFile(new URL('web/index.html', repoRoot), 'utf8').then(normalizeTextPayload),
    readFile(new URL('web/app.js', repoRoot), 'utf8').then(normalizeTextPayload),
    readFile(new URL('web/library-shell.js', repoRoot), 'utf8').then(normalizeTextPayload),
    readFile(new URL('web/library-v2.css', repoRoot), 'utf8').then(normalizeTextPayload),
    readFile(new URL('web/catalog-runtime.js', repoRoot), 'utf8').then(normalizeTextPayload),
    readFile(new URL('web/catalog-review.js', repoRoot), 'utf8').then(normalizeTextPayload),
    readFile(new URL('web/review.css', repoRoot), 'utf8').then(normalizeTextPayload),
    readFile(new URL('web/catalog-index.json', repoRoot), 'utf8').then(JSON.parse),
    readFile(new URL('web/github-metadata.json', repoRoot), 'utf8').then(JSON.parse),
    readFile(new URL('web/projects.json', repoRoot), 'utf8').then(JSON.parse),
    readFile(new URL('web/mcp-audit.json', repoRoot), 'utf8').then(JSON.parse),
    readFile(new URL('web/guides.json', repoRoot), 'utf8').then(JSON.parse),
    readFile(new URL('web/api/v1/agents.json', repoRoot), 'utf8').then(JSON.parse),
    readFile(new URL('web/registry.html', repoRoot), 'utf8').then(normalizeTextPayload),
    readFile(new URL('web/registry.js', repoRoot), 'utf8').then(normalizeTextPayload),
    readFile(new URL('web/registry.css', repoRoot), 'utf8').then(normalizeTextPayload),
    readFile(new URL('web/star-technology-registry.json', repoRoot), 'utf8').then(JSON.parse),
    readFile(new URL('prompts/eclipse-command-presets.md', repoRoot), 'utf8').then(normalizeTextPayload),
    readFile(new URL('guides/anti-vibe-design-review-2026-08-23.md', repoRoot), 'utf8').then(normalizeTextPayload),
  ]);
  const [localSummary, localDetailShard] = await Promise.all([
    readFile(new URL('web/catalog-summary.json', repoRoot), 'utf8').then(JSON.parse),
    readFile(new URL('web/catalog-details/00.json', repoRoot), 'utf8').then(JSON.parse),
  ]);
  const liveIndex = await fetchText(new URL(`?deploy=${cacheKey}`, base));
  const localAppAsset = extractVersionedAsset(localIndex, 'app.js');
  const liveAppAsset = extractVersionedAsset(liveIndex, 'app.js');
  assert.equal(liveAppAsset, localAppAsset, 'Production index references an unexpected app version.');

  const appUrl = new URL(liveAppAsset, base);
  appUrl.searchParams.set('deploy', cacheKey);
  const liveApp = await fetchText(appUrl);
  assert.equal(liveApp, localApp, 'Production app.js does not match the deployed commit.');
  const localShellAsset = extractVersionedAsset(localIndex, 'library-shell.js');
  assert.equal(extractVersionedAsset(liveIndex, 'library-shell.js'), localShellAsset, 'Production index references an unexpected library shell version.');
  const shellUrl = new URL(localShellAsset, base);
  shellUrl.searchParams.set('deploy', cacheKey);
  assert.equal(await fetchText(shellUrl), localShell, 'Production library-shell.js does not match the deployed commit.');
  const localLibraryStyleAsset = extractVersionedAsset(localIndex, 'library-v2.css');
  assert.equal(extractVersionedAsset(liveIndex, 'library-v2.css'), localLibraryStyleAsset, 'Production index references an unexpected Library style version.');
  const libraryStyleUrl = new URL(localLibraryStyleAsset, base);
  libraryStyleUrl.searchParams.set('deploy', cacheKey);
  assert.equal(await fetchText(libraryStyleUrl), localLibraryStyle, 'Production library-v2.css does not match the deployed commit.');
  const localRuntimeAsset = extractVersionedAsset(localIndex, 'catalog-runtime.js');
  const liveRuntimeAsset = extractVersionedAsset(liveIndex, 'catalog-runtime.js');
  assert.equal(liveRuntimeAsset, localRuntimeAsset, 'Production index references an unexpected catalog runtime version.');
  const runtimeUrl = new URL(liveRuntimeAsset, base);
  runtimeUrl.searchParams.set('deploy', cacheKey);
  assert.equal(await fetchText(runtimeUrl), localRuntime, 'Production catalog-runtime.js does not match the deployed commit.');
  const localReviewAsset = extractVersionedAsset(localIndex, 'catalog-review.js');
  assert.equal(extractVersionedAsset(liveIndex, 'catalog-review.js'), localReviewAsset, 'Production index references an unexpected review runtime version.');
  const reviewUrl = new URL(localReviewAsset, base);
  reviewUrl.searchParams.set('deploy', cacheKey);
  assert.equal(await fetchText(reviewUrl), localReview, 'Production catalog-review.js does not match the deployed commit.');
  const localReviewStyleAsset = extractVersionedAsset(localIndex, 'review.css');
  assert.equal(extractVersionedAsset(liveIndex, 'review.css'), localReviewStyleAsset, 'Production index references an unexpected review style version.');
  const reviewStyleUrl = new URL(localReviewStyleAsset, base);
  reviewStyleUrl.searchParams.set('deploy', cacheKey);
  assert.equal(await fetchText(reviewStyleUrl), localReviewStyle, 'Production review.css does not match the deployed commit.');
  assert.doesNotMatch(liveIndex, /fonts\.googleapis\.com|fonts\.gstatic\.com/, 'Production must not depend on Google Fonts.');
  assertMobileScrollGuard(localApp);
  assertMobileScrollGuard(liveApp);
  assertMobileGuideTocGuard(localApp);
  assertMobileGuideTocGuard(liveApp);
  assertTopicRouteResetOrder(localApp);
  assertTopicRouteResetOrder(liveApp);

  const [livePromptPack, liveAntiVibeGuide] = await Promise.all([
    fetchText(new URL(`prompts/eclipse-command-presets.md?deploy=${cacheKey}`, base)),
    fetchText(new URL(`guides/anti-vibe-design-review-2026-08-23.md?deploy=${cacheKey}`, base)),
  ]);
  assert.equal(livePromptPack, localPromptPack, 'Production prompt pack does not match the deployed commit.');
  assert.equal(liveAntiVibeGuide, localAntiVibeGuide, 'Production Anti-vibe guide does not match the deployed commit.');

  const registryPageUrl = new URL(`registry.html?deploy=${cacheKey}`, base);
  const liveRegistryPage = await fetchText(registryPageUrl);
  assert.doesNotMatch(liveRegistryPage, /fonts\.googleapis\.com|fonts\.gstatic\.com/, 'Eclipse Registry must not depend on Google Fonts.');
  assert.equal(liveRegistryPage, localRegistryPage, 'Production registry.html does not match the deployed commit.');
  const registryScriptAsset = extractVersionedAsset(localRegistryPage, 'registry.js');
  assert.equal(extractVersionedAsset(liveRegistryPage, 'registry.js'), registryScriptAsset, 'Production registry references an unexpected script version.');
  const registryScriptUrl = new URL(registryScriptAsset, base);
  registryScriptUrl.searchParams.set('deploy', cacheKey);
  assert.equal(await fetchText(registryScriptUrl), localRegistryScript, 'Production registry.js does not match the deployed commit.');
  const registryStyleAsset = extractVersionedAsset(localRegistryPage, 'registry.css');
  assert.equal(extractVersionedAsset(liveRegistryPage, 'registry.css'), registryStyleAsset, 'Production registry references an unexpected style version.');
  const registryStyleUrl = new URL(registryStyleAsset, base);
  registryStyleUrl.searchParams.set('deploy', cacheKey);
  assert.equal(await fetchText(registryStyleUrl), localRegistryStyle, 'Production registry.css does not match the deployed commit.');

  const [liveCatalog, liveMetadata, liveProjects, liveMcpAudit, liveGuides, liveAgentExport, liveRegistry] = await Promise.all([
    fetchText(new URL(`catalog-index.json?deploy=${cacheKey}`, base)).then(JSON.parse),
    fetchText(new URL(`github-metadata.json?deploy=${cacheKey}`, base)).then(JSON.parse),
    fetchText(new URL(`projects.json?deploy=${cacheKey}`, base)).then(JSON.parse),
    fetchText(new URL(`mcp-audit.json?deploy=${cacheKey}`, base)).then(JSON.parse),
    fetchText(new URL(`guides.json?deploy=${cacheKey}`, base)).then(JSON.parse),
    fetchText(new URL(`api/v1/agents.json?deploy=${cacheKey}`, base)).then(JSON.parse),
    fetchText(new URL(`star-technology-registry.json?deploy=${cacheKey}`, base)).then(JSON.parse),
  ]);
  const [liveSummary, liveDetailShard] = await Promise.all([
    fetchText(new URL('catalog-summary.json?deploy=' + cacheKey, base)).then(JSON.parse),
    fetchText(new URL('catalog-details/00.json?deploy=' + cacheKey, base)).then(JSON.parse),
  ]);
  assert.equal(liveCatalog?.schemaVersion, 2, 'Production catalog index schema is invalid.');
  assert.equal(liveCatalog?.sourceHash, localCatalog.sourceHash, 'Production catalog index is stale.');
  assert.deepEqual(liveCatalog?.totals, localCatalog.totals, 'Production catalog index totals are stale.');
  assert.equal(liveSummary?.schemaVersion, 1, 'Production catalog summary schema is invalid.');
  assert.equal(liveSummary?.sourceHash, localSummary.sourceHash, 'Production catalog summary is stale.');
  assert.deepEqual(liveSummary?.totals, localSummary.totals, 'Production catalog summary totals are stale.');
  assert.equal(liveSummary?.details?.shards, 16, 'Production detail shard count is invalid.');
  assert.equal(liveDetailShard?.schemaVersion, 1, 'Production detail shard schema is invalid.');
  assert.equal(liveDetailShard?.shard, '00', 'Production detail shard identity is invalid.');
  assert.equal(liveDetailShard?.sourceHash, localDetailShard.sourceHash, 'Production detail shard is stale.');
  assert.equal(liveMetadata?.schemaVersion, 1, 'Production GitHub metadata schema is invalid.');
  assert.equal(liveMetadata?.totals?.repositories, localMetadata.totals.repositories, 'Production GitHub metadata is stale.');
  assert.equal(liveProjects?.schemaVersion, 1, 'Production projects schema is invalid.');
  assert.equal(liveProjects?.projects?.length, localProjects.projects.length, 'Production projects catalog is stale.');
  assert.equal(liveMcpAudit?.schemaVersion, 1, 'Production MCP audit schema is invalid.');
  assert.equal(liveMcpAudit?.servers?.length, localMcpAudit.servers.length, 'Production MCP audit status is stale.');
  assert.deepEqual(liveGuides?.totals, localGuides.totals, 'Production guides manifest is stale.');
  assert.deepEqual(liveAgentExport?.totals, localAgentExport.totals, 'Production agent export is stale.');
  assert.ok(liveAgentExport.items.every((item) => item.type !== 'grey'), 'Production agent export contains a grey resource.');
  assert.ok(liveAgentExport.items.every((item) => item.actions?.installFromCatalog === false), 'Production agent export allows direct install.');
  assert.equal(liveRegistry?.schemaVersion, 1, 'Production Eclipse technology registry schema is invalid.');
  assert.equal(liveRegistry?.updatedAt, localRegistry.updatedAt, 'Production Eclipse technology registry is stale.');
  assert.equal(liveRegistry?.entries?.length, localRegistry.entries.length, 'Production Eclipse technology registry entries are stale.');
  assert.equal(liveRegistry?.policy?.approvalTimeout, 'deny', 'Production Eclipse technology registry must fail closed on approval timeout.');

  return {
    appAsset: liveAppAsset,
    catalogItems: liveCatalog.totals.all,
    projects: liveProjects.projects.length,
    repositories: liveMetadata.totals.repositories,
    mcpServers: liveMcpAudit.servers.length,
    registryEntries: liveRegistry.entries.length,
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  try {
    const result = await smokeProduction(process.argv[2] || `https://${allowedHost}/`, process.env.DEPLOY_SHA);
    console.log(`Production smoke passed: ${result.appAsset}, ${result.catalogItems} catalog items, ${result.projects} projects, ${result.repositories} repositories, ${result.mcpServers} MCP audit records, ${result.registryEntries} Eclipse registry entries.`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
