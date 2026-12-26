import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { zipSync, strToU8 } from 'fflate';
import { readContractFile } from '../docs/src/contract-file.mjs';

function makePdf(text) {
  const stream = 'BT /F1 12 Tf 72 720 Td (' + text + ') Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += (index + 1) + ' 0 obj\n' + object + '\nendobj\n';
  });
  const xref = Buffer.byteLength(pdf);
  pdf += 'xref\n0 ' + offsets.length + '\n0000000000 65535 f \n';
  for (const offset of offsets.slice(1)) pdf += String(offset).padStart(10, '0') + ' 00000 n \n';
  return Buffer.from(pdf + 'trailer\n<< /Size ' + offsets.length + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');
}

describe('local contract extraction', () => {
  it('reads text and Markdown without loading parsers', async () => {
    for (const name of ['terms.txt', 'terms.MD', 'terms.text']) {
      const file = new File(['Plain text'], name);
      assert.equal(await readContractFile(file, () => { throw Error('unexpected parser load'); }), 'Plain text');
    }
  });

  it('extracts DOCX paragraphs, entities and breaks', async () => {
    const xml = '<w:document><w:body><w:p><w:r><w:t>Pay &amp; benefits</w:t><w:br/><w:t>Due &#49; day</w:t></w:r></w:p><w:p><w:r><w:t>Terms</w:t></w:r></w:p></w:body></w:document>';
    const bytes = zipSync({ 'word/document.xml': strToU8(xml) });
    const text = await readContractFile(new File([bytes], 'offer.docx'));
    assert.equal(text, 'Pay & benefits\nDue 1 day\nTerms');
  });

  it('extracts PDF text from local bytes', async () => {
    const text = await readContractFile(new File([makePdf('Contract terms')], 'offer.pdf'));
    assert.match(text, /Contract terms/);
  });

  it('rejects unsupported files and invalid documents', async () => {
    await assert.rejects(readContractFile(new File(['x'], 'offer.exe')), /Choose/);
    await assert.rejects(readContractFile(new File(['bad'], 'offer.docx')));
    await assert.rejects(readContractFile(new File(['bad'], 'offer.pdf')));
  });
});
