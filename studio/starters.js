const base = { v: 1, profile: 'ieee-master', piece: 'flyer', template: 'event', size: 'post' };

const panelSample = {
  ...base,
  profile: 'ieee-sri-lanka-section',
  kicker: 'Panel discussion',
  title: "Engineering what's next.",
  description: 'A conversation about practical research, responsible design and the work ahead.',
  date: 'Friday, 12 March 2027',
  time: '5.30 pm',
  venue: 'Example Auditorium, Colombo',
  cta: 'Register by 10 March',
  speakers: [
    { name: 'Alex Silva', role: 'Moderator', affiliation: 'Example University' },
    { name: 'Jamie Rao', role: 'Panelist', affiliation: 'Research and development' },
    { name: 'Sam Lee', role: 'Panelist', affiliation: 'Product engineering' },
    { name: 'Taylor Perera', role: 'Panelist', affiliation: 'Community technology' },
  ],
};

export function starterBrief(id) {
  if (id === 'flyer') return { ...base };
  if (id === 'panel') return { ...base, kicker: 'Panel discussion', speakers: [{ name: '' }, { name: '' }] };
  if (id === 'panel-sample') return structuredClone(panelSample);
  if (id === 'certificate') return { v: 1, profile: base.profile, piece: 'certificate', template: 'participation' };
  return null;
}

const letterSample = {
  v: 1,
  profile: 'ieee-sri-lanka-section',
  document: 'letter',
  title: 'Letter of Service',
  date: '12 March 2027',
  ref: 'IEEE-SL/2027/EC-018',
  senderUnit: 'Editorial Committee 2027',
  senderAddress: 'Trace Expert City, Colombo 10, Sri Lanka',
  senderContact: 'info@ieee.lk  ·  www.ieee.lk',
  recipient: 'The Dean\nFaculty of Engineering\nExample University',
  salutation: 'Dear Sir/Madam,',
  subject: 'Letter of Service: Sam Sample',
  valediction: 'Yours sincerely,',
  signatures: [{ name: 'Alex Sample', role: 'Editorial Activities Officer', unit: 'IEEE Sri Lanka Section' }],
  body: 'This letter confirms that **Sam Sample** served with the Editorial Committee of the IEEE Sri Lanka Section for the 2027 term.\n\n- Coordinated technical announcements and spotlight features.\n- Reviewed branch materials against IEEE brand rules.\n\nWe thank Sam Sample for their dedicated volunteer service.',
};

const guideSample = {
  v: 1,
  profile: 'ieee-sri-lanka-section',
  document: 'guide',
  title: 'Volunteer Event Quick Guide',
  kicker: 'Quick guide',
  subtitle: 'Prepare, verify and submit IEEE Section event proposals in three steps.',
  unit: 'IEEE Sri Lanka Section',
  version: 'Edition 2027.1',
  date: '15 March 2027',
  body: '> [!WHO]\n> Written for committee chairs and student branch coordinators.\n\n## Step-by-Step Checklist\n\n:::steps\n1. **Confirm your date and venue.** Verify calendar availability before announcing.\n2. **Submit your event listing.** Publish details in IEEE vTools Events.\n3. **Prepare on-brand graphics.** Use the IEEE Design Kit for flyers and posters.\n:::\n\n> [!TIP]\n> Keep headlines concise so every flyer and document prints cleanly.',
};

export function starterDocument(id) {
  if (id === 'letter') return { v: 1, profile: 'ieee-master', document: 'letter', title: 'Official Letter', date: '', recipient: '', subject: '', salutation: 'Dear Sir/Madam,', valediction: 'Yours sincerely,', body: '' };
  if (id === 'letter-sample') return structuredClone(letterSample);
  if (id === 'guide') return { v: 1, profile: 'ieee-master', document: 'guide', title: 'Quick Guide', body: '## Getting Started\n\nWrite your steps here.' };
  if (id === 'guide-sample') return structuredClone(guideSample);
  return null;
}

const deckSampleMd = `---
v: 1
deck: true
profile: ieee-sri-lanka-section
title: IEEE Sri Lanka Section Overview 2027
subtitle: Engineering leadership, student branches and technical impact
event: Section Executive Orientation 2027
date: Saturday, 14 March 2027
venue: Trace Expert City, Colombo 10
unit: IEEE Sri Lanka Section
email: info@ieee.lk
web: www.ieee.lk
---

## Agenda
layout: agenda
kicker: Session outline

- 09:00 | Welcome and Section overview
- 09:20 | Membership and branch milestones
- 09:45 | 2027 priorities and open Q&A

notes:
Welcome officers and walk through the three topics in one minute.

## Key achievements
layout: stats
kicker: 2026 impact

- 4,200+ | Active members | Student, graduate and professional grades
- 24 | Student branches | Universities islandwide
- 180 | Events delivered | Workshops, panels and symposiums

notes:
Credit the branch and chapter volunteer teams behind these numbers.

## 2027 priorities
layout: bullets
kicker: Roadmap

- Expand technical workshops and hybrid access outside Colombo.
- Adopt the open IEEE Design Kit across committees and chapters.
- Deepen industry mentorship for student research teams.

## Thank you
layout: closing
subtitle: Questions, handbooks and volunteer contacts.
contact: Trace Expert City, Colombo 10
`;

const deckBlankMd = `---
v: 1
deck: true
profile: ieee-master
title: Presentation Title
subtitle: Event or session subtitle
unit: IEEE Student Branch
---

## Agenda
layout: agenda

- Introduction | Context and objectives
- Main technical topic | Core concepts and evidence
- Key takeaways | Summary and next steps

## Key points
layout: bullets

- First clear takeaway in one concise line.
- Second takeaway backed by a metric or example.
- Third takeaway with the next step for your audience.

## Thank you
layout: closing
subtitle: Questions and discussion.
`;

export function starterDeck(id) {
  if (id === 'deck') return deckBlankMd;
  if (id === 'deck-sample') return deckSampleMd;
  return null;
}
