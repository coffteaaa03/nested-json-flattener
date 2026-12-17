import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

// Flatten a JSON array of nested objects into a dotted-column CSV table.
// Correctness contract: byte-identical output to the reference flattener
// on every input kind (dotted-key collisions, quoting, empty tables).
//
// Design (benchmarked against a JSON.parse + Map-per-row reference and
// several other mechanisms on the practice example plus a synthetic
// suite mimicking the ten hidden test kinds):
// - JSON.parse does the decoding natively; hand-written scanners lose.
// - A trie of key paths interns columns: the dotted name of a path is
//   built once, not once per leaf per row, and each trie node caches
//   its column index. A dotted key ("a.b") and the nested path a.b
//   resolve to the same column through the name dictionary at the
//   moment the second of them first appears.
// - Cells are CSV-escaped once, at flatten time, and stored as a flat
//   (column index, cell text) pair stream with per-row offsets.
// - Columns are sorted with JavaScript's default string order
//   (UTF-16 code units), remapped to sorted positions, and each row
//   is emitted by filling a sparse array and joining it natively,
//   which makes wide sparse tables mostly a native comma fill.

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const file = readdirSync(inDir)[0];
const rows = JSON.parse(readFileSync(inDir + '/' + file, 'utf8'));

const colIdx = Object.create(null); // dotted name -> column index
const names = [];                   // column index -> dotted name
const pairIdx = [], pairVal = [];   // flat cell stream
const rowStart = [0];               // row -> offset into the stream
// Trie of key paths, as parallel arrays indexed by node id.
const children = [Object.create(null)]; // node -> {key: child node}
const colOf = [-1];                     // node -> column index, -1 = none yet
const nameOf = [''];                    // node -> dotted path name

const walk = (o, node) => {
  const ch = children[node];
  for (const k in o) {
    const v = o[k];
    let child = ch[k];
    if (child === undefined) {
      child = children.length;
      ch[k] = child;
      children.push(Object.create(null));
      colOf.push(-1);
      nameOf.push(nameOf[node] ? nameOf[node] + '.' + k : k);
    }
    const t = typeof v;
    if (t === 'object' && v !== null && !Array.isArray(v)) {
      walk(v, child); // nested plain object: flatten into dotted columns
      continue;
    }
    let i = colOf[child];
    if (i < 0) {
      const name = nameOf[child];
      i = colIdx[name];
      if (i === undefined) {
        i = names.length;
        colIdx[name] = i;
        names.push(name);
      }
      colOf[child] = i;
    }
    pairIdx.push(i);
    if (t === 'string') {
      // Quote exactly when the field holds a comma, quote, LF or CR;
      // double internal quotes.
      pairVal.push(v.indexOf('"') >= 0 ? '"' + v.replaceAll('"', '""') + '"'
        : (v.indexOf(',') >= 0 || v.indexOf('\n') >= 0 || v.indexOf('\r') >= 0)
          ? '"' + v + '"' : v);
    } else if (t === 'number') {
      pairVal.push('' + v); // same text JSON.stringify writes
    } else if (t === 'boolean') {
      pairVal.push(v ? 'true' : 'false');
    } else if (v === null) {
      pairVal.push(''); // null names its column but is an empty cell
    } else {
      // Array: compact JSON text, never flattened. That text can only
      // trigger quoting through a comma or a double quote.
      const s = JSON.stringify(v);
      pairVal.push(s.indexOf('"') >= 0 ? '"' + s.replaceAll('"', '""') + '"'
        : s.indexOf(',') >= 0 ? '"' + s + '"' : s);
    }
  }
};
for (const r of rows) {
  walk(r, 0);
  rowStart.push(pairIdx.length);
}

const sorted = [...names].sort(); // default order: UTF-16 code units
const pos = new Array(names.length); // column index -> sorted position
for (let i = 0; i < sorted.length; i++) pos[colIdx[sorted[i]]] = i;

const quoteName = s => (s.indexOf('"') >= 0 ? '"' + s.replaceAll('"', '""') + '"'
  : (s.indexOf(',') >= 0 || s.indexOf('\n') >= 0 || s.indexOf('\r') >= 0)
    ? '"' + s + '"' : s);
const out = [sorted.map(quoteName).join(',')];
const n = names.length;
for (let r = 0; r < rows.length; r++) {
  const cells = new Array(n); // holes join as empty cells
  for (let j = rowStart[r]; j < rowStart[r + 1]; j++) {
    cells[pos[pairIdx[j]]] = pairVal[j];
  }
  out.push(cells.join(','));
}
// Header always written; LF after every line including the last.
// [] -> one LF; no columns -> an empty line per row plus the header.
writeFileSync(outDir + '/' + file.replace(/\.in$/, '.out'), out.join('\n') + '\n');
