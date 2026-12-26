import { readContractFile } from './src/contract-file.mjs';
import { analyzeDocument, exportMarkdownReport } from './src/analyzer.mjs';
import { diffPolicyVersions } from './src/diff.mjs';
import { PRESETS } from './src/presets.mjs';
import { buildPushbackEmail } from './src/pushback.mjs';

const tabs = [...document.querySelectorAll('[role="tab"]')];
const panels = [...document.querySelectorAll('[role="tabpanel"]')];

const elDocTitle = document.getElementById('doc-title');
const elDocText = document.getElementById('doc-text');
const elReader = document.getElementById('annotated-reader');
const elGradeBadge = document.getElementById('grade-badge');
const elScoreMeta = document.getElementById('score-meta');
const elScoreFill = document.getElementById('score-bar-fill');
const elCntCritical = document.getElementById('cnt-critical');
const elCntCaution = document.getElementById('cnt-caution');
const elCntWatch = document.getElementById('cnt-watch');
const elCatBars = document.getElementById('category-bars');
const elFindingsList = document.getElementById('findings-list');
const elExportMd = document.getElementById('btn-export-md');
const elSendPushback = document.getElementById('btn-send-pushback');
const elDiffOld = document.getElementById('diff-old');
const elDiffNew = document.getElementById('diff-new');
const elDiffResults = document.getElementById('diff-results');
const elDiffSummary = document.getElementById('diff-summary-text');
const elDiffPill = document.getElementById('diff-score-pill');
const elDiffAdded = document.getElementById('diff-added-flags');
const elDiffLines = document.getElementById('diff-lines');
const elPbDocType = document.getElementById('pb-doctype');
const elPbRecipient = document.getElementById('pb-recipient');
const elPbSender = document.getElementById('pb-sender');
const elPbChecks = document.getElementById('pb-checkboxes');
const elPbOutput = document.getElementById('pb-output');
const elLive = document.getElementById('live-status');
const elToast = document.getElementById('toast');

let currentAnalysis = analyzeDocument('');
let activeSeverity = 'all';
let selectedPushbackIds = new Set();
let toastTimer = null;

function announce(msg) {
  elLive.textContent = msg;
  elToast.textContent = msg;
  elToast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    elToast.hidden = true;
  }, 2400);
}

// Accessible tabs with hidden="until-found" + beforematch sync + roving tabindex
function selectTab(targetTab, moveFocus = false) {
  for (const tab of tabs) {
    const selected = tab === targetTab;
    tab.ariaSelected = String(selected);
    tab.tabIndex = selected ? 0 : -1;
  }
  for (const panel of panels) {
    const matches = panel.getAttribute('aria-labelledby') === targetTab.id;
    if (matches) {
      panel.removeAttribute('hidden');
      panel.tabIndex = 0;
    } else {
      panel.hidden = 'until-found';
      panel.removeAttribute('tabindex');
    }
  }
  if (moveFocus) targetTab.focus();
  targetTab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

for (const tab of tabs) {
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', (e) => {
    const idx = tabs.indexOf(tab);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      selectTab(tabs[(idx + 1) % tabs.length], true);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      selectTab(tabs[(idx - 1 + tabs.length) % tabs.length], true);
    } else if (e.key === 'Home') {
      e.preventDefault();
      selectTab(tabs[0], true);
    } else if (e.key === 'End') {
      e.preventDefault();
      selectTab(tabs[tabs.length - 1], true);
    }
  });
}

for (const panel of panels) {
  panel.addEventListener('beforematch', () => {
    const tabId = panel.getAttribute('aria-labelledby');
    const tab = tabs.find((t) => t.id === tabId);
    if (tab) selectTab(tab);
  });
}

function renderScan() {
  currentAnalysis = analyzeDocument(elDocText.value);
  selectedPushbackIds = new Set(currentAnalysis.findings.map((f) => f.ruleId));

  const hasText = currentAnalysis.wordCount > 0;
  elExportMd.disabled = !hasText;
  elSendPushback.disabled = currentAnalysis.findings.length === 0;

  elGradeBadge.textContent = hasText ? currentAnalysis.grade : '—';
  if (!hasText) {
    elGradeBadge.className = 'grade-badge grade-empty';
    elScoreMeta.textContent = 'Paste text or load a sample to scan.';
    elScoreFill.style.width = '0%';
  } else {
    elScoreMeta.textContent = `${currentAnalysis.score}/100 · ${currentAnalysis.wordCount} words (~${currentAnalysis.readingMinutes} min read)`;
    elScoreFill.style.width = `${currentAnalysis.score}%`;
    if (currentAnalysis.score >= 80) {
      elGradeBadge.className = 'grade-badge grade-good';
      elScoreFill.style.background = 'var(--ok)';
    } else if (currentAnalysis.score >= 56) {
      elGradeBadge.className = 'grade-badge grade-mid';
      elScoreFill.style.background = 'var(--caution)';
    } else {
      elGradeBadge.className = 'grade-badge grade-bad';
      elScoreFill.style.background = 'var(--critical)';
    }
  }

  elCntCritical.textContent = `${currentAnalysis.counts.critical} Critical`;
  elCntCaution.textContent = `${currentAnalysis.counts.caution} Caution`;
  elCntWatch.textContent = `${currentAnalysis.counts.watch} Watch`;

  // Category risk bars
  elCatBars.replaceChildren();
  for (const cat of Object.values(currentAnalysis.categorySummary)) {
    const li = document.createElement('li');
    li.className = 'cat-row';
    const top = document.createElement('div');
    top.className = 'cat-top';
    const label = document.createElement('span');
    label.textContent = cat.short;
    const count = document.createElement('strong');
    count.textContent = String(cat.count);
    top.append(label, count);

    const track = document.createElement('div');
    track.className = 'cat-track';
    const fill = document.createElement('div');
    fill.className = 'cat-fill';
    const pct = Math.min(100, cat.count * 34);
    fill.style.width = `${hasText ? pct : 0}%`;
    fill.style.background =
      cat.critical > 0 ? 'var(--critical)' : cat.caution > 0 ? 'var(--caution)' : cat.watch > 0 ? 'var(--watch)' : 'var(--ok)';
    track.appendChild(fill);
    li.append(top, track);
    elCatBars.appendChild(li);
  }

  // Annotated reader (XSS-safe textContent only)
  const clauseSeverity = new Map();
  const sevRank = { critical: 3, caution: 2, watch: 1 };
  for (const f of currentAnalysis.findings) {
    const cur = clauseSeverity.get(f.clauseIndex);
    if (!cur || sevRank[f.severity] > sevRank[cur]) {
      clauseSeverity.set(f.clauseIndex, f.severity);
    }
  }

  elReader.replaceChildren();
  if (currentAnalysis.clauses.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'Annotated clauses will appear here as soon as you paste text or pick a sample.';
    elReader.appendChild(empty);
  } else {
    for (const c of currentAnalysis.clauses) {
      const div = document.createElement('div');
      const sev = clauseSeverity.get(c.index);
      div.className = `clause${sev ? ` clause-${sev}` : ''}`;
      div.id = `clause-${c.index}`;
      div.textContent = c.text;
      elReader.appendChild(div);
    }
  }

  renderFindings();
  renderPushback();
}

function renderFindings() {
  elFindingsList.replaceChildren();
  const items = currentAnalysis.findings.filter(
    (f) => activeSeverity === 'all' || f.severity === activeSeverity,
  );
  if (items.length === 0) {
    const li = document.createElement('li');
    li.className = 'empty-state';
    li.textContent =
      currentAnalysis.wordCount === 0
        ? 'No document scanned yet.'
        : 'No matching red-flag clauses detected.';
    elFindingsList.appendChild(li);
    return;
  }

  for (const f of items) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'finding-card';

    const top = document.createElement('div');
    top.className = 'finding-top';
    const title = document.createElement('span');
    title.className = 'finding-title';
    title.textContent = f.title;
    const pill = document.createElement('span');
    pill.className = `mini-pill pill-${f.severity}`;
    pill.textContent = f.severity.toUpperCase();
    top.append(title, pill);

    const body = document.createElement('p');
    body.className = 'finding-body';
    body.textContent = f.plainEnglish;

    const fix = document.createElement('p');
    fix.className = 'finding-fix';
    fix.textContent = `Ask for: ${f.counterProposal}`;

    btn.append(top, body, fix);
    btn.addEventListener('click', () => {
      const target = document.getElementById(`clause-${f.clauseIndex}`);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        target.classList.add('clause-pulse');
        setTimeout(() => target.classList.remove('clause-pulse'), 1400);
      }
    });

    li.appendChild(btn);
    elFindingsList.appendChild(li);
  }
}

function runDiff() {
  const oldText = elDiffOld.value;
  const newText = elDiffNew.value;
  if (!oldText.trim() && !newText.trim()) {
    announce('Paste both versions or click Load Sneaky Update Demo.');
    return;
  }

  const diff = diffPolicyVersions(oldText, newText);
  elDiffResults.hidden = false;
  const sign = diff.scoreDelta > 0 ? '+' : '';
  elDiffSummary.textContent = `v1: ${diff.oldAnalysis.grade} (${diff.oldAnalysis.score}) → v2: ${diff.newAnalysis.grade} (${diff.newAnalysis.score}) · ${diff.addedFlags.length} new red flag(s), ${diff.removedFlags.length} removed.`;
  elDiffPill.textContent = `Score Δ ${sign}${diff.scoreDelta}`;

  elDiffAdded.replaceChildren();
  if (diff.addedFlags.length === 0) {
    const li = document.createElement('li');
    li.className = 'empty-state';
    li.textContent = 'No new red flags introduced between v1 and v2.';
    elDiffAdded.appendChild(li);
  } else {
    for (const f of diff.addedFlags) {
      const li = document.createElement('li');
      li.className = 'finding-card';
      const top = document.createElement('div');
      top.className = 'finding-top';
      const title = document.createElement('span');
      title.className = 'finding-title';
      title.textContent = f.title;
      const pill = document.createElement('span');
      pill.className = `mini-pill pill-${f.severity}`;
      pill.textContent = f.severity.toUpperCase();
      top.append(title, pill);
      const body = document.createElement('p');
      body.className = 'finding-body';
      body.textContent = `${f.plainEnglish} — Matched: "${f.excerpt}"`;
      li.append(top, body);
      elDiffAdded.appendChild(li);
    }
  }

  elDiffLines.replaceChildren();
  for (const row of diff.lineDiff) {
    const li = document.createElement('li');
    li.className = `diff-line diff-${row.type}`;
    const prefix = row.type === 'added' ? '+ ' : row.type === 'removed' ? '− ' : '  ';
    li.textContent = prefix + row.text;
    elDiffLines.appendChild(li);
  }
  announce(`Policy diff complete: ${diff.addedFlags.length} new red flag(s).`);
}

function renderPushback() {
  elPbChecks.replaceChildren();
  if (currentAnalysis.findings.length === 0) {
    const p = document.createElement('p');
    p.className = 'empty-state';
    p.textContent = 'Scan a document in the first tab to populate negotiable clauses here.';
    elPbChecks.appendChild(p);
  } else {
    for (const f of currentAnalysis.findings) {
      const label = document.createElement('label');
      label.className = 'pb-check-row';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = selectedPushbackIds.has(f.ruleId);
      cb.addEventListener('change', () => {
        if (cb.checked) selectedPushbackIds.add(f.ruleId);
        else selectedPushbackIds.delete(f.ruleId);
        updatePushbackText();
      });
      const text = document.createElement('span');
      text.textContent = `${f.title} (${f.severity})`;
      label.append(cb, text);
      elPbChecks.appendChild(label);
    }
  }
  updatePushbackText();
}

function updatePushbackText() {
  const chosen = currentAnalysis.findings.filter((f) => selectedPushbackIds.has(f.ruleId));
  elPbOutput.value = buildPushbackEmail({
    docType: elPbDocType.value,
    recipientName: elPbRecipient.value,
    senderName: elPbSender.value,
    findings: chosen,
  });
}

// Event wiring
elDocText.addEventListener('input', () => {
  ++fileLoadVersion;
  renderScan();
});
document.getElementById('btn-clear-scan').addEventListener('click', () => {
  ++fileLoadVersion;
  elDocTitle.value = '';
  elDocText.value = '';
  renderScan();
});

document.querySelectorAll('[data-preset]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const preset = PRESETS[btn.dataset.preset];
    if (!preset) return;
    ++fileLoadVersion;
    elDocTitle.value = preset.title;
    elDocText.value = preset.text;
    elPbDocType.value = preset.docType;
    renderScan();
    announce(`Loaded ${preset.title}`);
  });
});

const elFileUpload = document.getElementById('file-upload');
const elFileDrop = document.getElementById('file-drop');
let fileLoadVersion = 0;

async function loadContract(file) {
  if (!file) return;
  const version = ++fileLoadVersion;
  announce('Reading ' + file.name + ' locally…');
  try {
    const text = await readContractFile(file);
    if (version !== fileLoadVersion) return;
    if (!text.trim()) {
      announce('No selectable text found. Scanned PDFs require OCR before loading.');
      return;
    }
    elDocTitle.value = file.name;
    elDocText.value = text;
    renderScan();
    announce('Loaded ' + file.name);
  } catch (error) {
    if (version === fileLoadVersion) announce('Could not read file: ' + (error.message || 'Unknown error.'));
  }
}

elFileUpload.addEventListener('change', () => {
  const file = elFileUpload.files?.[0];
  elFileUpload.value = '';
  loadContract(file);
});
elFileDrop.addEventListener('dragover', (event) => {
  event.preventDefault();
  elFileDrop.classList.add('drag-over');
});
elFileDrop.addEventListener('dragleave', () => elFileDrop.classList.remove('drag-over'));
elFileDrop.addEventListener('drop', (event) => {
  event.preventDefault();
  elFileDrop.classList.remove('drag-over');
  const files = event.dataTransfer?.files;
  if (files?.length > 1) announce('Choose one contract at a time.');
  else loadContract(files?.[0]);
});

document.querySelectorAll('[data-sev]').forEach((btn) => {
  btn.addEventListener('click', () => {
    activeSeverity = btn.dataset.sev;
    document.querySelectorAll('[data-sev]').forEach((b) => b.classList.toggle('active', b === btn));
    renderFindings();
  });
});

elExportMd.addEventListener('click', () => {
  const md = exportMarkdownReport(elDocTitle.value, currentAnalysis);
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  const slug = (elDocTitle.value || 'clauseradar-report').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  a.download = `${slug}.md`;
  a.click();
  URL.revokeObjectURL(a.href);
  announce('Exported Markdown report');
});

elSendPushback.addEventListener('click', () => {
  selectTab(document.getElementById('tab-pushback'), true);
});

document.getElementById('btn-load-diff-demo').addEventListener('click', () => {
  elDiffOld.value = PRESETS['policy-diff'].oldText;
  elDiffNew.value = PRESETS['policy-diff'].newText;
  runDiff();
});
document.getElementById('btn-run-diff').addEventListener('click', runDiff);

elPbDocType.addEventListener('change', updatePushbackText);
elPbRecipient.addEventListener('input', updatePushbackText);
elPbSender.addEventListener('input', updatePushbackText);

document.getElementById('btn-copy-email').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(elPbOutput.value);
    announce('Pushback email copied!');
  } catch {
    announce('Clipboard blocked — select text and copy manually.');
  }
});

// Pre-load realistic SaaS ToS sample so first-time visitors instantly see the radar in action
elDocTitle.value = PRESETS['saas-tos'].title;
elDocText.value = PRESETS['saas-tos'].text;
elPbDocType.value = PRESETS['saas-tos'].docType;
renderScan();
