/** Read local files without transmitting their contents. The parser loads only for binary formats. */
export async function readContractFile(file, loadParsers = () => import('../vendor/document-parsers.mjs')) {
  const extension = /\.([^.]+)$/.exec(file.name)?.[1].toLowerCase();
  if (['txt', 'md', 'text'].includes(extension)) return file.text();
  if (!['pdf', 'docx'].includes(extension)) throw new Error('Choose a TXT, MD, PDF or DOCX file.');
  const parsers = await loadParsers();
  const bytes = new Uint8Array(await file.arrayBuffer());
  return extension === 'pdf' ? parsers.extractPdf(bytes) : parsers.extractDocx(bytes);
}
