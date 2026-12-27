// node scripts/build-library-stage.mjs [--check]
// Requires rustc with the wasm32-unknown-unknown target. No network or Cargo.
import {spawnSync} from 'node:child_process';
import {mkdtempSync, readFileSync, writeFileSync, existsSync, unlinkSync, rmdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const args = process.argv.slice(2);
assert(args.length === 0 || (args.length === 1 && args[0] === '--check'), 'Expected --check or no arguments');
const source = fileURLToPath(new URL('../experiments/library-stage-wasm/', import.meta.url));
const dest = new URL('../web/library-stage.wasm', import.meta.url);
const script = new URL('../web/library-stage.js', import.meta.url);
const tmp = mkdtempSync(join(tmpdir(), 'eclipse-library-stage-'));
const out = join(tmp, 'library-stage.wasm');
try {
  const result = spawnSync('rustc', [
    '--edition','2021','--target','wasm32-unknown-unknown','--crate-name','library_stage','--crate-type','cdylib',
    '-C','opt-level=3','-C','panic=abort','-C','strip=symbols','-C','codegen-units=1','lib.rs','-o',out
  ], {cwd:source, windowsHide:true, stdio:['ignore','inherit','inherit']});
  if (result.error) throw result.error;
  assert.equal(result.status,0,'Compilation failed');
  const bytes = readFileSync(out);
  const digest = createHash('sha256').update(bytes).digest('hex');
  assert(bytes.length <= 160000, 'Exceeds browser limit');
  const {instance} = await WebAssembly.instantiate(bytes);
  assert.equal(instance.exports.stage_abi(),1);
  assert.equal(instance.exports.count(),216);
  const js = readFileSync(script,'utf8');
  const marker = /const hash = '[a-f0-9]{64}';/g;
  assert.equal(js.match(marker)?.length,1,'Missing or ambiguous digest in browser adapter');
  const next = js.replace(marker, "const hash = '" + digest + "';");
  if (args.length) {
    assert(bytes.equals(readFileSync(dest)),'Rebuild the stage with the original Rust toolchain');
    assert(js === next,'Stale integrity digest');
  } else {
    writeFileSync(dest,bytes);
    if (js !== next) writeFileSync(script,next);
  }
  console.log('Library stage',bytes.length,'bytes',digest);
} finally {
  if (existsSync(out)) unlinkSync(out);
  rmdirSync(tmp);
}
