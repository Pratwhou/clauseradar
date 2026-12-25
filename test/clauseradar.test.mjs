import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { analyzeDocument, exportMarkdownReport, gradeForScore } from '../docs/src/analyzer.mjs';
import { diffPolicyVersions } from '../docs/src/diff.mjs';
import { PRESETS } from '../docs/src/presets.mjs';
import { buildPushbackEmail } from '../docs/src/pushback.mjs';
import { CATEGORIES, RULES } from '../docs/src/rules.mjs';

describe('rule registry integrity', () => {
  it('defines 32 unique rules covering all 8 categories', () => {
    assert.equal(RULES.length, 32);
    const ids = new Set(RULES.map((r) => r.id));
    assert.equal(ids.size, 32);
    for (const key of Object.keys(CATEGORIES)) {
      const count = RULES.filter((r) => r.category === key).length;
      assert.ok(count >= 4, `Category ${key} should have at least 4 rules`);
    }
  });
});

describe('analyzeDocument', () => {
  it('gives clean fair prose 100/100 (A+) with zero false positives', () => {
    const clean =
      'You own everything you create. We only process files needed to deliver the service and delete them within 30 days after account deletion. Cancel anytime before renewal.';
    const res = analyzeDocument(clean);
    assert.equal(res.score, 100);
    assert.equal(res.grade, 'A+');
    assert.equal(res.findings.length, 0);
  });

  it('detects clauses across all 8 risk categories', () => {
    const megaDoc = [
      'We may use your data to train our AI models.',
      'Subscriptions automatically renew for successive annual terms unless you cancel with 60 days prior written notice.',
      'Any dispute goes to binding individual arbitration.',
      'Employee agrees to a non-compete restriction for 12 months.',
      'You grant us a perpetual, irrevocable, worldwide, royalty-free license to your content.',
      'We may modify these terms at any time and continued use constitutes acceptance.',
      'You agree to indemnify, defend, and hold harmless the company.',
      'Landlord may enter the premises at any time without prior notice.',
    ].join('\n');

    const res = analyzeDocument(megaDoc);
    const hitCategories = new Set(res.findings.map((f) => f.category));
    for (const key of Object.keys(CATEGORIES)) {
      assert.ok(hitCategories.has(key), `Expected category ${key} to trigger`);
    }
    assert.ok(res.counts.critical >= 4);
    assert.equal(gradeForScore(res.score), res.grade);
    assert.ok(res.score < 50);
  });

  it('flags realistic SaaS ToS, job offer, and lease presets with low grades', () => {
    for (const key of ['saas-tos', 'job-offer', 'apartment-lease']) {
      const res = analyzeDocument(PRESETS[key].text);
      assert.ok(res.findings.length >= 4, `Preset ${key} should trigger >=4 flags`);
      assert.ok(res.score <= 55, `Preset ${key} should score D or F (got ${res.score})`);
    }
  });

  it('exports a clean Markdown summary report', () => {
    const res = analyzeDocument(PRESETS['job-offer'].text);
    const md = exportMarkdownReport('Offer Letter', res);
    assert.match(md, /# ClauseRadar Report — Offer Letter/);
    assert.match(md, /\*\*Fairness Grade:\*\*/);
    assert.match(md, /\[CRITICAL\]/);
  });
});

describe('diffPolicyVersions', () => {
  it('isolates newly introduced red flags and computes exact scoreDelta', () => {
    const { oldText, newText } = PRESETS['policy-diff'];
    const diff = diffPolicyVersions(oldText, newText);
    assert.ok(diff.oldAnalysis.score > diff.newAnalysis.score);
    assert.equal(diff.scoreDelta, diff.newAnalysis.score - diff.oldAnalysis.score);
    assert.ok(diff.addedFlags.some((f) => f.ruleId === 'ai-training-grab'));
    assert.ok(diff.addedFlags.some((f) => f.ruleId === 'mandatory-arbitration'));
    assert.ok(diff.addedFlags.some((f) => f.ruleId === 'perpetual-irrevocable-license'));
    assert.equal(diff.unchangedFlags.some((f) => f.ruleId === 'as-is-disclaimer'), true);
    assert.ok(diff.lineDiff.some((r) => r.type === 'added'));
    assert.ok(diff.lineDiff.some((r) => r.type === 'removed'));
  });
});

describe('buildPushbackEmail', () => {
  it('generates a tailored negotiation email including counter-proposals', () => {
    const res = analyzeDocument(PRESETS['job-offer'].text);
    const email = buildPushbackEmail({
      docType: 'job-offer',
      recipientName: 'Jordan',
      senderName: 'Alex',
      findings: res.findings.slice(0, 2),
    });
    assert.match(email, /Subject: Quick review notes on the employment agreement/);
    assert.match(email, /Hi Jordan,/);
    assert.match(email, /Alex$/);
    assert.match(email, /Suggested update:/);
    assert.ok(email.includes(res.findings[0].title));
  });
});
