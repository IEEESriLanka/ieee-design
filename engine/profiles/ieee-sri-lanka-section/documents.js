// IEEE Sri Lanka Section document treatments, two per document type.
// Built from the Section's palette (Navy, IEEE Blue, Gold, pale Section wash, ExCom gradient).
// Plain ES module, no Node APIs.

export const documents = {
  letter: [
    { id: 'classic', title: 'Section letterhead', ground: 'light', note: 'Crisp white A4 letterhead with horizontal Section identifier, IEEE Blue and soft hairline double rule.' },
    { id: 'stripe', title: 'Navy masthead', ground: 'dark', note: 'Deep Navy top masthead with reversed white Section identifier, gold accent bar and clean white body.' },
  ],
  guide: [
    { id: 'editorial', title: 'Section editorial', ground: 'light', note: 'Pale Section wash cover with opaque blue glows, white hairline step cards and deep IEEE Blue feature card.' },
    { id: 'navy', title: 'Navy cover', ground: 'dark', note: 'Full-bleed Section Navy cover with opaque blue blooms and gold rule over light interior step pages.' },
  ],
  report: [
    { id: 'navy', title: 'Navy executive', ground: 'dark', note: 'Full-bleed Section Navy cover with opaque blooms and gold rule, contents page, chapters and back cover.' },
    { id: 'light', title: 'Section wash', ground: 'light', note: 'Pale Section wash cover with deep Navy architectural header rule, contents page, chapters and back cover.' },
  ],
  programme: [
    { id: 'navy', title: 'Navy programme', ground: 'dark', note: 'Section Navy cover with gold accents, structured session timetable and ExCom-gradient speaker cards.' },
    { id: 'light', title: 'Light programme', ground: 'light', note: 'Pale Section wash cover for crisp A4 or A5 printing, clean timetable and ExCom-gradient speaker cards.' },
  ],
  proposal: [
    { id: 'navy', title: 'Navy proposal', ground: 'dark', note: 'Section Navy cover with gold accent rule, reach metrics, deep IEEE Blue featured tier and contacts.' },
    { id: 'light', title: 'Editorial proposal', ground: 'light', note: 'Pale Section wash cover with hairline tier cards, structured comparison table and partner band.' },
  ],
};
