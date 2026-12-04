// IEEE master brand document treatments, two per document type (one light, one dark).
// Every dark-ground cover or header band requires a confirmed reversed (dark-ground) unit logo.
// Plain ES module, no Node APIs.

export const documents = {
  letter: [
    { id: 'clean', title: 'Clean letterhead', ground: 'light', note: 'White A4 letterhead with IEEE Blue and soft grey double rules and full-colour unit logo.' },
    { id: 'band', title: 'IEEE Blue header', ground: 'dark', note: 'Full-width IEEE Blue top masthead with reversed white unit logo and crisp white letter sheet.' },
  ],
  guide: [
    { id: 'editorial', title: 'Editorial wash', ground: 'light', note: 'Pale grey cover lit by opaque IEEE Blue glows, white hairline step cards and an IEEE Blue quick-facts card.' },
    { id: 'blue', title: 'Dark Blue cover', ground: 'dark', note: 'Full-bleed Dark Blue cover with Cyan accent bar over crisp light interior step pages.' },
  ],
  report: [
    { id: 'dark', title: 'Dark Blue cover', ground: 'dark', note: 'Full-bleed Dark Blue cover with opaque geometric rings, generated contents, numbered chapters and back cover.' },
    { id: 'light', title: 'Light editorial', ground: 'light', note: 'Pale grey cover with IEEE Blue masthead, full-colour unit logo, generated contents and light interior.' },
  ],
  programme: [
    { id: 'blue', title: 'Dark Blue programme', ground: 'dark', note: 'Dark Blue cover with IEEE Blue timetable headers and circular framed speaker portraits.' },
    { id: 'clean', title: 'Print-light programme', ground: 'light', note: 'Ink-light white cover and crisp hairline timetable suited to fast office printing in A4 or A5.' },
  ],
  proposal: [
    { id: 'blue', title: 'Dark Blue proposal', ground: 'dark', note: 'Dark Blue cover, executive reach metrics strip and comparison tiers with a deep IEEE Blue featured card.' },
    { id: 'clean', title: 'Corporate light', ground: 'light', note: 'Crisp white corporate cover with IEEE Blue accent bar, hairline tier cards and clean comparison matrix.' },
  ],
};
