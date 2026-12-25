const DOC_CONTEXT = {
  'job-offer': {
    label: 'employment agreement / offer letter',
    opening: 'Thank you again for sending over the offer agreement — I am excited about the role and working with the team.',
    closing: 'Once we align on these standard points, I am ready to sign promptly.',
  },
  freelance: {
    label: 'freelance / consulting agreement',
    opening: 'Thanks for sharing the contract draft. I reviewed it carefully so we can get started smoothly.',
    closing: 'Happy to jump on a quick call if helpful — once updated, I am ready to kick off.',
  },
  lease: {
    label: 'residential lease agreement',
    opening: 'Thank you for sending over the lease. I am looking forward to moving in and wanted to confirm a few clauses before signing.',
    closing: 'Please let me know if these updates work for you so we can finalize the lease.',
  },
  vendor: {
    label: 'vendor / SaaS agreement',
    opening: 'Thanks for sending the agreement. Before our team approves signature, could we review a few standard commercial adjustments?',
    closing: 'Let us know which revisions work on your side so we can keep things moving.',
  },
};

export function buildPushbackEmail({ docType = 'job-offer', recipientName = '', senderName = '', findings = [] }) {
  const ctx = DOC_CONTEXT[docType] ?? DOC_CONTEXT['job-offer'];
  const greeting = recipientName.trim() ? `Hi ${recipientName.trim()},` : 'Hello,';
  const signoff = senderName.trim() ? senderName.trim() : '[Your Name]';

  const lines = [];
  lines.push(`Subject: Quick review notes on the ${ctx.label}`);
  lines.push('');
  lines.push(greeting);
  lines.push('');
  lines.push(ctx.opening);
  lines.push('');

  if (findings.length === 0) {
    lines.push('Everything looks clear right now — no specific revisions flagged yet.');
  } else {
    lines.push('Before finalizing, could we clarify or adjust the following items?');
    lines.push('');
    findings.forEach((f, idx) => {
      lines.push(`${idx + 1}. ${f.title}`);
      lines.push(`   Current wording: "${f.excerpt}"`);
      lines.push(`   Suggested update: ${f.counterProposal}`);
      lines.push('');
    });
  }

  lines.push(ctx.closing);
  lines.push('');
  lines.push('Best regards,');
  lines.push(signoff);

  return lines.join('\n');
}
