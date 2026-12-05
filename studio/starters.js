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
