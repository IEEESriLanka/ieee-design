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
