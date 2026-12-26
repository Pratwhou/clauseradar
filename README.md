# ClauseRadar

[![CI](https://github.com/Pratwhou/clauseradar/actions/workflows/ci.yml/badge.svg)](https://github.com/Pratwhou/clauseradar/actions/workflows/ci.yml)
[![Live App](https://img.shields.io/badge/Live%20App-GitHub%20Pages-b91c1c.svg)](https://pratwhou.github.io/clauseradar/)
[![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-blue.svg)](LICENSE)

Spot red-flag clauses in **Terms of Service, job offers, freelance contracts, and apartment leases** before you sign — diff sneaky policy updates overnight — and draft polite pushback emails in one click. **100% offline in your browser, zero uploads, zero AI wrapper fees.**

**[Open Live App → https://pratwhou.github.io/clauseradar/](https://pratwhou.github.io/clauseradar/)**

## Why ClauseRadar?

Every week people blindly click "I agree" or sign a lease/offer hiding:
- AI training rights on private work & indefinite data retention
- Post-employment non-competes, training bonds & personal side-project IP grabs
- Forced arbitration, class-action waivers & one-sided indemnity
- Deposit forfeiture traps, automatic annual lock-ins & unannounced landlord entry

Existing tools require uploading sensitive private contracts to random cloud AI servers. **ClauseRadar runs 100% locally in your browser** using 32 transparent, community-editable rules.

## What Makes It Unique

1. **Instant Fairness Grade (`A+`–`F`) + Annotated Clause Reader** — click any detected red flag to jump straight to the exact highlighted line.
2. **Policy Update Diff (`v1 → v2`)** — paste an old and updated policy side by side to isolate *only* newly introduced red flags.
3. **One-Click Diplomatic Pushback Email Builder** — pick the flagged items you care about and copy a polite, ready-to-send counter-proposal email.
4. **Markdown Report Export** — save a shareable summary offline.

## Load a contract file

Choose or drop a TXT, MD, PDF, or DOCX file in the scan tab. Text and Markdown load directly. PDF and DOCX parsers load locally on demand from the bundled assets. Scanned PDFs without selectable text require OCR beforehand.

To rebuild the bundled parsers after editing their source, run npm ci and npm run build. Commit the updated docs/vendor files with the source changes.

## Add a Red-Flag Rule in 10 Lines

Contributions are the superpower of ClauseRadar! Add a new object to `docs/src/rules.mjs`:

```js
{
  id: 'example-rule',
  title: 'Short Title',
  category: 'billing',
  severity: 'caution', // 'critical' | 'caution' | 'watch'
  penalty: 10,
  patterns: [/your\s+regex/i],
  plainEnglish: 'One clear sentence.',
  whyItMatters: 'Real-world consequence.',
  counterProposal: 'Suggested fair replacement wording.',
}
```

Then run `npm test` and open a PR — see [CONTRIBUTING.md](CONTRIBUTING.md).

## Disclaimer

ClauseRadar performs deterministic pattern matching for education and faster document reading. It is **not** formal legal advice.

## License

GNU AGPLv3 © 2026 Pratwhou — see [LICENSE](LICENSE). Open-source contributions are welcome; derivative works and modified hosted services must remain open source under AGPLv3.
