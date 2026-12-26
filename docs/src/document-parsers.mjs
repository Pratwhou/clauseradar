import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/build/pdf.mjs';
import { unzipSync, strFromU8 } from 'fflate';

// The bundled module and worker are served together from docs/vendor.
GlobalWorkerOptions.workerSrc = new URL('./pdf.worker.min.mjs', import.meta.url).href;

export async function extractPdf(bytes) {
  const task = getDocument({ data: bytes });
  try {
    const pdf = await task.promise;
    const pages = [];
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const content = await page.getTextContent();
      pages.push(content.items.filter((item) => 'str' in item)
        .map((item) => item.str + (item.hasEOL ? '\n' : ' ')).join('').trim());
      page.cleanup();
    }
    return pages.join('\n\n');
  } finally {
    await task.destroy();
  }
}

function decodeXml(text) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  return text.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (whole, entity) => {
    if (entity[0] !== '#') return named[entity] ?? whole;
    const value = entity[1].toLowerCase() === 'x'
      ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    return value <= 0x10ffff ? String.fromCodePoint(value) : whole;
  });
}

export function extractDocx(bytes) {
  const files = unzipSync(bytes, {
    filter(file) {
      if (file.name !== 'word/document.xml') return false;
      if (file.originalSize > 50 * 1024 * 1024) throw new Error('Document text is too large.');
      return true;
    },
  });
  if (!files['word/document.xml']) throw new Error('Word document text was not found.');
  const xml = strFromU8(files['word/document.xml']);
  const parts = [];
  const tokens = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:(?:tab|br|cr)\b[^>]*\/>|<\/w:p>/g;
  for (const token of xml.matchAll(tokens)) {
    if (token[1] !== undefined) parts.push(decodeXml(token[1]));
    else if (token[0].startsWith('</w:p')) parts.push('\n');
    else if (token[0].startsWith('<w:tab')) parts.push('\t');
    else parts.push('\n');
  }
  return parts.join('').trim();
}
