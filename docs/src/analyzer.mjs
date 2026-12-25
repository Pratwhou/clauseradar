import { CATEGORIES, RULES } from './rules.mjs';

export function splitIntoClauses(text) {
  if (!text || !text.trim()) return [];
  const clauses = [];
  // Split on blank lines, newlines, or sentence boundaries while preserving offsets.
  const re = /[^\n]+/g;
  let lineMatch;
  let idx = 0;

  while ((lineMatch = re.exec(text)) !== null) {
    const lineText = lineMatch[0];
    const lineStart = lineMatch.index;
    const trimmed = lineText.trim();
    if (!trimmed) continue;

    // Split long paragraphs into sentences so highlighting pinpoints the risky clause.
    if (lineText.length > 260) {
      const sentRe = /[^.!?]+[.!?]*/g;
      let sm;
      while ((sm = sentRe.exec(lineText)) !== null) {
        const sText = sm[0].trim();
        if (!sText) continue;
        const lead = sm[0].indexOf(sText);
        clauses.push({
          index: idx++,
          text: sText,
          start: lineStart + sm.index + lead,
          end: lineStart + sm.index + lead + sText.length,
        });
      }
    } else {
      const lead = lineText.indexOf(trimmed);
      clauses.push({
        index: idx++,
        text: trimmed,
        start: lineStart + lead,
        end: lineStart + lead + trimmed.length,
      });
    }
  }

  return clauses;
}

export function gradeForScore(score) {
  if (score >= 95) return 'A+';
  if (score >= 85) return 'A';
  if (score >= 72) return 'B';
  if (score >= 56) return 'C';
  if (score >= 40) return 'D';
  return 'F';
}

export function analyzeDocument(text) {
  const input = typeof text === 'string' ? text : '';
  const words = input.trim() ? input.trim().split(/\s+/).length : 0;
  const readingMinutes = Math.max(words > 0 ? 1 : 0, Math.ceil(words / 220));
  const clauses = splitIntoClauses(input);

  const findings = [];
  const seenRules = new Set();
  const categorySummary = {};
  for (const key of Object.keys(CATEGORIES)) {
    categorySummary[key] = { key, label: CATEGORIES[key].label, short: CATEGORIES[key].short, count: 0, critical: 0, caution: 0, watch: 0 };
  }

  for (const rule of RULES) {
    let matchedClause = null;
    let excerpt = '';
    for (const clause of clauses) {
      for (const pat of rule.patterns) {
        const m = pat.exec(clause.text);
        if (m) {
          matchedClause = clause;
          excerpt = m[0];
          break;
        }
      }
      if (matchedClause) break;
    }

    if (matchedClause && !seenRules.has(rule.id)) {
      seenRules.add(rule.id);
      findings.push({
        ruleId: rule.id,
        title: rule.title,
        category: rule.category,
        categoryLabel: CATEGORIES[rule.category].label,
        severity: rule.severity,
        penalty: rule.penalty,
        plainEnglish: rule.plainEnglish,
        whyItMatters: rule.whyItMatters,
        counterProposal: rule.counterProposal,
        clauseIndex: matchedClause.index,
        clauseText: matchedClause.text,
        excerpt,
      });

      const cat = categorySummary[rule.category];
      cat.count += 1;
      cat[rule.severity] += 1;
    }
  }

  const severityOrder = { critical: 0, caution: 1, watch: 2 };
  findings.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity] || b.penalty - a.penalty);

  // Compute score with gentle diminishing return so 1-2 severe flags hurt meaningfully
  // while 10+ flags push smoothly down toward 0.
  let rawPenalty = 0;
  findings.forEach((f, idx) => {
    const factor = idx < 4 ? 1.0 : idx < 8 ? 0.72 : 0.48;
    rawPenalty += f.penalty * factor;
  });
  const score = Math.max(0, Math.min(100, Math.round(100 - rawPenalty)));
  const grade = gradeForScore(score);

  return {
    score,
    grade,
    wordCount: words,
    readingMinutes,
    findings,
    categorySummary,
    clauses,
    counts: {
      total: findings.length,
      critical: findings.filter((f) => f.severity === 'critical').length,
      caution: findings.filter((f) => f.severity === 'caution').length,
      watch: findings.filter((f) => f.severity === 'watch').length,
    },
  };
}

export function exportMarkdownReport(title, analysis) {
  const lines = [];
  lines.push(`# ClauseRadar Report — ${title || 'Document Scan'}`);
  lines.push('');
  lines.push(`- **Fairness Grade:** ${analysis.grade} (${analysis.score}/100)`);
  lines.push(`- **Red Flags Found:** ${analysis.counts.total} (${analysis.counts.critical} critical, ${analysis.counts.caution} caution, ${analysis.counts.watch} watch)`);
  lines.push(`- **Length:** ${analysis.wordCount} words (~${analysis.readingMinutes} min read)`);
  lines.push('');

  if (analysis.findings.length === 0) {
    lines.push('No known red-flag clauses detected by ClauseRadar rules.');
  } else {
    lines.push('## Flagged Clauses');
    lines.push('');
    for (const f of analysis.findings) {
      lines.push(`### [${f.severity.toUpperCase()}] ${f.title} (${f.categoryLabel})`);
      lines.push(`- **Plain English:** ${f.plainEnglish}`);
      lines.push(`- **Why it matters:** ${f.whyItMatters}`);
      lines.push(`- **Suggested revision:** ${f.counterProposal}`);
      lines.push(`- **Excerpt:** "${f.excerpt}"`);
      lines.push('');
    }
  }
  lines.push('---');
  lines.push('_Generated offline by ClauseRadar (deterministic rule scan — not formal legal advice)._');
  return lines.join('\n') + '\n';
}
