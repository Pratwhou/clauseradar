# Contributing to ClauseRadar

Thank you for helping protect everyday users from predatory fine print!

## Running Tests

```bash
npm test
```

## Adding a Red-Flag Rule

1. Open `docs/src/rules.mjs` and add your rule entry under one of the 8 categories (or propose a new category in an issue).
2. Keep regexes bounded and safe against catastrophic backtracking.
3. Add a positive match test and a clean-text non-match test in `test/clauseradar.test.mjs`.
4. Submit a pull request — all contributions remain open source under GNU AGPLv3.
