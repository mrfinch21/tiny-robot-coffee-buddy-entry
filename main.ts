// Morning Brew Buddy — entry for the Tiny Robot Coffee Buddy Art Jam.
// The artwork is a small cream-and-teal robot in a red scarf, beaming while
// it cradles a steaming mug of coffee with both hands. That picture lives
// next to this file as entry.png; all this program does is place an exact
// copy of it at /output/entry.png. There is no network use, no randomness
// and no input, so repeated runs produce the identical file every time.
//
// To try it outside the grading harness, point the output elsewhere:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// The competition gate's ceilings for the finished picture.
const MAX_BYTES = 1024 * 1024;
const MAX_SIDE = 1024;

// The eight bytes every PNG file starts with.
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const scriptDir = dirname(fileURLToPath(import.meta.url));
const picturePath = join(scriptDir, 'entry.png');
const destinationDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const destinationPath = join(destinationDir, 'entry.png');

run();

function run(): void {
  if (!existsSync(picturePath)) {
    throw new Error(`missing picture: ${picturePath} does not exist`);
  }

  const picture = readFileSync(picturePath);
  const size = inspectPng(picture);

  const problems = checkGate(picture.length, size);
  if (problems.length > 0) {
    throw new Error(`picture fails the gate: ${problems.join('; ')}`);
  }

  mkdirSync(destinationDir, { recursive: true });
  copyFileSync(picturePath, destinationPath);

  const before = digest(picture);
  const after = digest(readFileSync(destinationPath));
  if (before !== after) {
    throw new Error(`copy mismatch: ${picturePath} and ${destinationPath} differ`);
  }

  const written = statSync(destinationPath).size;
  console.log(`wrote ${destinationPath}`);
  console.log(`picture: ${size.width}x${size.height} PNG, ${written} bytes`);
  console.log(`sha256: ${after}`);
  console.log(`gate: ${MAX_SIDE}x${MAX_SIDE} max, ${MAX_BYTES} bytes max — within limits`);
}

// Read the width and height out of a PNG's IHDR chunk. Anything that is
// not a well-formed PNG, or is too short to hold the header, is refused
// here with a plain message instead of being copied and failing later.
function inspectPng(bytes: Buffer): { width: number; height: number } {
  if (bytes.length < 33) {
    throw new Error(`picture is only ${bytes.length} bytes — too short for a PNG header`);
  }
  for (let i = 0; i < PNG_SIGNATURE.length; i++) {
    if (bytes[i] !== PNG_SIGNATURE[i]) {
      throw new Error('picture is not a PNG (bad signature)');
    }
  }
  if (bytes.toString('ascii', 12, 16) !== 'IHDR') {
    throw new Error('picture is not a PNG (first chunk is not IHDR)');
  }
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

// Every gate rule the finished picture has to satisfy, as readable lines.
// The task asks for one square picture, so a rectangle is refused too.
function checkGate(byteCount: number, size: { width: number; height: number }): string[] {
  const failures: string[] = [];
  if (byteCount > MAX_BYTES) {
    failures.push(`${byteCount} bytes exceeds the ${MAX_BYTES}-byte cap`);
  }
  if (size.width > MAX_SIDE || size.height > MAX_SIDE) {
    failures.push(`${size.width}x${size.height} exceeds the ${MAX_SIDE}x${MAX_SIDE} cap`);
  }
  if (size.width !== size.height) {
    failures.push(`${size.width}x${size.height} is not square`);
  }
  return failures;
}

function digest(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}
