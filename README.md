# Fastest Nested JSON Flattener to Dotted CSV

[![make.fun bounty](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/coffteaaa03/nested-json-flattener/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/coffteaaa03/nested-json-flattener/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)

Entry for the [make.fun](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce) bounty "Fastest Nested JSON Flattener to Dotted CSV": read the only file in `/input` (a JSON array of nested row objects), flatten nested plain objects into dotted column names, sort the columns in JavaScript's default string order, and write the CSV table to `/output` with LF line ends and quotes only where a field holds a comma, a double quote, an LF or a CR. Least CPU time among entries that pass every hidden test wins.

## How it works

`main.ts` is a single stdlib-only Node.js 22 program:

- `JSON.parse` decodes the input natively; hand-written scanners measured slower.
- A trie of key paths interns columns, so each dotted column name is built once instead of once per leaf per row, and every trie node caches its column index. A dotted key (`"a.b"`) and the nested path `a.b` resolve to the same column.
- Cells are CSV-escaped once at flatten time (arrays as compact `JSON.stringify` text, numbers as `JSON.stringify` writes them, `null` as an empty cell that still names its column) and stored as a flat column-index/cell pair stream.
- Columns are sorted in UTF-16 code-unit order, remapped to sorted positions, and each row is emitted by filling a sparse array and joining it natively, so wide sparse tables are mostly a native comma fill.

## Run

```sh
node main.ts
```

Reads the single `/input/<id>.in` file and writes `/output/<id>.out`.
