// Reverse the lines of a file, byte for byte.
// Only LF (0x0A) ends a line; CR and every other byte belong to their line.
// Working on raw bytes keeps BOMs, NULs, control characters and every
// multi-byte character exactly as they were, with no decoding step at all.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const LF = 0x0a;

function reversed(data: Buffer): Buffer {
  if (data.length === 0) return Buffer.alloc(0);
  // Collect the start offset of each line. indexOf scans in native code,
  // which matters at a million lines; a byte-at-a-time loop is far slower.
  const starts: number[] = [0];
  let at = data.indexOf(LF);
  while (at !== -1) {
    starts.push(at + 1);
    at = data.indexOf(LF, at + 1);
  }
  // A trailing LF ends the last line; it does not start a new empty one,
  // so drop the start offset that points just past the end of the file.
  // A final line with no LF keeps its start and gains an LF in the answer.
  const endsWithLf = starts[starts.length - 1] === data.length;
  if (endsWithLf) starts.pop();
  // The answer is the same size, plus one LF when the file lacked a final one.
  // Copy each line straight into its place in one preallocated buffer:
  // joining a million pieces with Buffer.concat costs far more than this.
  const out = Buffer.alloc(data.length + (endsWithLf ? 0 : 1));
  let pos = 0;
  for (let k = starts.length - 1; k >= 0; k--) {
    const from = starts[k];
    const to = k + 1 < starts.length ? starts[k + 1] - 1 : data.length - (endsWithLf ? 1 : 0);
    data.copy(out, pos, from, to);
    pos += to - from;
    out[pos++] = LF;
  }
  return out;
}

const arg = process.argv[2];
if (arg) {
  // Brief mode: path argument in, answer to standard output.
  process.stdout.write(reversed(readFileSync(arg)));
} else {
  // Grader mode: the only file in /input, answer to /output with same id.
  // Local grading hands those directories over as environment variables.
  const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  const name = readdirSync(inDir).find((n) => n.endsWith(".in")) ?? "";
  const id = name.slice(0, -3);
  const answer = reversed(readFileSync(join(inDir, name)));
  writeFileSync(join(outDir, id + ".out"), answer);
}
