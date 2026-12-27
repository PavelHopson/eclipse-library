// Explicit maintainer action, never imported by the browser. Downloads only these MIT files.
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
const root = import.meta.dirname;
const revision = '9e8635e2031c25859dc47ba07e72230dccb2682a';
const files = ['build/three.module.min.js', 'build/three.core.min.js', 'LICENSE'];
const records = [];
mkdirSync(path.join(root, 'vendor'), { recursive: true });
for (const file of files) {
  const entry = JSON.parse(execFileSync('gh', ['api', `repos/mrdoob/three.js/contents/${file}?ref=${revision}`], { maxBuffer: 5_000_000, timeout: 90000 }));
  if (entry.encoding !== 'base64' || !entry.content) throw Error(`Missing source content: ${file}`);
  const data = Buffer.from(entry.content, 'base64');
  const gitBlobSha = createHash('sha1').update(`blob ${data.length}\0`).update(data).digest('hex');
  if (gitBlobSha !== entry.sha) throw Error('Git blob mismatch');
  const dest = file === 'LICENSE' ? 'THREE-LICENSE.txt' : path.basename(file);
  writeFileSync(path.join(root, 'vendor', dest), data);
  records.push({ file: dest, bytes: data.length, sha256: createHash('sha256').update(data).digest('hex'), gitBlobSha, source: `https://github.com/mrdoob/three.js/blob/${revision}/${file}` });
}
writeFileSync(path.join(root, 'vendor/SOURCE.json'), JSON.stringify({ name: 'three', version: '0.180.0', tag: 'r180', revision, license: 'MIT', retrievedAt: new Date().toISOString(), files: records }, null, 2));
console.log(JSON.stringify(records));
