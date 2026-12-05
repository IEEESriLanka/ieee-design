// Document registry: one table of the five multi-page IEEE document types, their allowed
// paper sizes (in mm and 96-dpi CSS px), and their display nouns. Every document outputs
// vector PDF only (never raster). Plain ES module, no Node APIs.

const A4 = { id: 'a4', label: 'A4 portrait', mm: [210, 297], width: 794, height: 1123 };
const A5 = { id: 'a5', label: 'A5 portrait', mm: [148, 210], width: 559, height: 794 };

export const DOCUMENTS = {
  letter: {
    id: 'letter',
    name: 'Letter',
    noun: 'letter',
    defaultPaper: 'a4',
    papers: { a4: A4 },
  },
  guide: {
    id: 'guide',
    name: 'Quick guide',
    noun: 'quick guide',
    defaultPaper: 'a4',
    papers: { a4: A4 },
  },
  report: {
    id: 'report',
    name: 'Report',
    noun: 'report',
    defaultPaper: 'a4',
    papers: { a4: A4 },
  },
  programme: {
    id: 'programme',
    name: 'Programme',
    noun: 'programme',
    defaultPaper: 'a4',
    papers: { a4: A4, a5: A5 },
  },
  proposal: {
    id: 'proposal',
    name: 'Proposal',
    noun: 'proposal',
    defaultPaper: 'a4',
    papers: { a4: A4 },
  },
};

export const DOCUMENT_IDS = Object.keys(DOCUMENTS);

export function documentSpec(type) {
  const spec = DOCUMENTS[type];
  if (!spec) throw new Error(`unknown document type "${type}"; use one of ${DOCUMENT_IDS.join(', ')}`);
  return spec;
}

export function paperIds(type) {
  return Object.keys(documentSpec(type).papers);
}

export function documentPaper(type, paperId) {
  const spec = documentSpec(type);
  const id = paperId ?? spec.defaultPaper;
  const paper = spec.papers[id];
  if (!paper) {
    throw new Error(`a ${spec.noun} has no "${id}" paper size; use ${Object.keys(spec.papers).join(' or ')}`);
  }
  return paper;
}
