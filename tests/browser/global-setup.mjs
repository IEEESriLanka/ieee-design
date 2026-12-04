// Builds the studio into dist/ once, before any worker starts, when dist/ is missing or older
// than the sources. The goldens spec exports from dist/ (the pipeline goldens:update writes
// with), so it must not be stale and the workers must not race to build it.
import { ensureBuilt } from '../../render/server.mjs';

export default async function globalSetup() {
  await ensureBuilt({ log: (m) => console.log(m) });
}
