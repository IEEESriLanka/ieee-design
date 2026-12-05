// The award certificate: the award's name is its title and the second hero, above the
// recipient, who stays the hero. Nothing else is set as a title, so the page never calls
// itself a certificate (a certificate is not the award) and names no prize; the rules refuse
// one in the Section and warn in the master profile. The treatments are layout.js's.

import { fit, headline } from '../flyer/parts.js';
import { buildersFor } from './layout.js';

/** The award name, balanced, on at most two lines; a long one shrinks, never below 28 px. */
const awardTitle = (ctx) => fit(96, 'award-name', headline(ctx.brief.award), 'span', 28, 'award');

/** Builders by profile id, then treatment id. */
export const builders = buildersFor(awardTitle);
