export interface FilePayload {
  fileName: string;
  fileType: string;
  text?: string;
  fileContent?: string;
}

export const MAX_FILE_SIZE = 10 * 1024 * 1024;
export const FILE_TYPES = '.pdf,.docx,.pptx,.xlsx,.txt,.md,.csv,.png,.jpg,.jpeg,.webp';

const WORDS_PER_PAGE = 25;

const readPdf = async (file: File) => {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
  const pages: string[] = [];
  for (let number = 1; number <= pdf.numPages; number++) {
    const { items } = await (await pdf.getPage(number)).getTextContent();
    let page = '';
    let lastY: number | null = null;
    for (const item of items) {
      if (!('str' in item)) continue;
      const y = item.transform[5];
      const height = Math.abs(item.transform[3]) || 10;
      if (lastY !== null && Math.abs(y - lastY) > height * 1.7) page += '\n\n';
      else if (item.hasEOL || (lastY !== null && Math.abs(y - lastY) > height * 0.5)) page += '\n';
      page += item.str;
      lastY = y;
    }
    pages.push(page.replace(/-\n(?=\p{Ll})/gu, '').replace(/[ \t]+/g, ' ').trim());
  }
  await pdf.destroy();
  const text = pages.join('\n\n');
  return text.split(/\s+/).length >= pages.length * WORDS_PER_PAGE ? text : '';
};

const toBase64 = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
  reader.onerror = () => reject(new Error('We couldn’t open that file. Try choosing it again.'));
  reader.readAsDataURL(file);
});

export const readFile = async (file: File): Promise<FilePayload> => {
  const about = { fileName: file.name, fileType: file.type };
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
    const text = await readPdf(file).catch(() => '');
    if (text) return { ...about, text };
  }
  if (file.type.startsWith('text/') || /\.(txt|md|csv)$/i.test(file.name)) return { ...about, text: await file.text() };
  return { ...about, fileContent: await toBase64(file) };
};
