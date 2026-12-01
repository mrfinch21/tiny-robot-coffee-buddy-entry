// "Morning Brew Buddy" — Tiny Robot Coffee Buddy Art Jam entry (Node 22, stdlib only).
// A tiny cream-and-teal robot in a red knitted scarf, holding a steaming cup
// of coffee with both hands in warm morning light. The picture is the
// entry.png beside this file, generated for this bounty; this program copies
// it, byte for byte, to /output/entry.png. It takes no network and no input,
// so every run writes the same bytes.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { closeSync, fstatSync, openSync, readSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, 'entry.png');
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const target = join(outDir, 'entry.png');

// Fail fast on a corrupt or wrong-sized source instead of copying it blind:
// the gate refuses anything that is not a whole PNG/JPEG at most 1 MiB and
// 1024 by 1024, so a bad source should stop the run here, loudly.
const sourceHead = readFileSync(source);
const sourceDims = pngDims(sourceHead.subarray(0, Math.min(sourceHead.length, 33)));
if (!sourceDims) throw new Error(`main.ts: ${source} is not a readable PNG`);
if (sourceHead.length > 1048576) throw new Error(`main.ts: ${source} is ${sourceHead.length} bytes (max 1048576)`);
if (sourceDims[0] > 1024 || sourceDims[1] > 1024) {
  throw new Error(`main.ts: ${source} is ${sourceDims[0]}x${sourceDims[1]} (max 1024x1024)`);
}

mkdirSync(outDir, { recursive: true });
copyFileSync(source, target);

// Verify the copy is byte-identical: hash both files and compare.
const sha = (p: string): string => createHash('sha256').update(readFileSync(p)).digest('hex');
const fromHash = sha(source);
const toHash = sha(target);
if (fromHash !== toHash) throw new Error(`main.ts: copy mismatch: ${source} != ${target}`);
console.log(`main.ts: wrote ${target} (${sourceDims[0]}x${sourceDims[1]}, ${readFileSync(target).length} bytes, sha256 ${toHash})`);

// The gate's limits: at most 1 MiB and 1024 by 1024 pixels.
// The gate, not this program, refuses a picture past them; this check only
// reports on stderr so a local run shows a problem before you submit.
for (const line of gateWarnings(source)) console.error(line);

/** Each gate limit the picture at `path` is past, one line each. */
function gateWarnings(path: string): string[] {
  const fd = openSync(path, 'r');
  let bytes: number;
  let head: Buffer;
  try {
    bytes = fstatSync(fd).size;
    head = Buffer.alloc(Math.min(bytes, 4 * 1024 * 1024));
    head = head.subarray(0, readSync(fd, head, 0, head.length, 0));
  } finally {
    closeSync(fd);
  }
  const problems: string[] = [];
  if (bytes > 1048576) problems.push(`entry.png is ${bytes} bytes (max 1048576)`);
  const dims = pngDims(head);
  if (dims && (dims[0] > 1024 || dims[1] > 1024)) {
    problems.push(`entry.png is ${dims[0]}x${dims[1]} (max 1024x1024)`);
  }
  if (!dims) problems.push('entry.png is not a PNG I can read the size of');
  return problems;
}

/** Width and height from a PNG header, or null when it is not a PNG. */
function pngDims(head: Buffer): [number, number] | null {
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (head.length < 24 || !head.subarray(0, 8).equals(pngMagic)) return null;
  if (head.toString('ascii', 12, 16) !== 'IHDR') return null;
  return [head.readUInt32BE(16), head.readUInt32BE(20)];
}
