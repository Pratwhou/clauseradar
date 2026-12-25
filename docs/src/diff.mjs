import { analyzeDocument, splitIntoClauses } from './analyzer.mjs';

/**
 * Longest-common-subsequence line/sentence diff between two policy versions,
 * paired with semantic red-flag delta detection.
 */
function lcsDiff(aLines, bLines) {
  const m = aLines.length;
  const n = bLines.length;

  // Guard against huge inputs in the browser by falling back to set diff above 350 clauses.
  if (m * n > 120000) {
    const aSet = new Set(aLines);
    const bSet = new Set(bLines);
    const out = [];
    for (const l of aLines) out.push({ type: bSet.has(l) ? 'same' : 'removed', text: l });
    for (const l of bLines) {
      if (!aSet.has(l)) out.push({ type: 'added', text: l });
    }
    return out;
  }

  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (aLines[i] === bLines[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const result = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (aLines[i] === bLines[j]) {
      result.push({ type: 'same', text: aLines[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({ type: 'removed', text: aLines[i] });
      i++;
    } else {
      result.push({ type: 'added', text: bLines[j] });
      j++;
    }
  }
  while (i < m) result.push({ type: 'removed', text: aLines[i++] });
  while (j < n) result.push({ type: 'added', text: bLines[j++] });
  return result;
}

export function diffPolicyVersions(oldText, newText) {
  const oldAnalysis = analyzeDocument(oldText);
  const newAnalysis = analyzeDocument(newText);

  const oldIds = new Map(oldAnalysis.findings.map((f) => [f.ruleId, f]));
  const newIds = new Map(newAnalysis.findings.map((f) => [f.ruleId, f]));

  const addedFlags = newAnalysis.findings.filter((f) => !oldIds.has(f.ruleId));
  const removedFlags = oldAnalysis.findings.filter((f) => !newIds.has(f.ruleId));
  const unchangedFlags = newAnalysis.findings.filter((f) => oldIds.has(f.ruleId));

  const aLines = splitIntoClauses(oldText).map((c) => c.text);
  const bLines = splitIntoClauses(newText).map((c) => c.text);
  const lineDiff = lcsDiff(aLines, bLines);

  return {
    oldAnalysis,
    newAnalysis,
    scoreDelta: newAnalysis.score - oldAnalysis.score,
    addedFlags,
    removedFlags,
    unchangedFlags,
    lineDiff,
  };
}
