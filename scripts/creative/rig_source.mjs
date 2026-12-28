// The rig pilot uses the existing character design, not a second asset family.
import { scene } from './scene.mjs';
import { mesh } from './mesh.mjs';

const actor = process.argv[2];
if (!['programmer', 'presenter', 'robot'].includes(actor)) throw Error('Unsupported character rig');
const model = scene(0, actor, 'idle');
const geometry = Object.fromEntries([...new Set(model.nodes.filter(n => n.kind).map(n => n.kind))]
  .map(kind => [kind, mesh(kind)]));
process.stdout.write(JSON.stringify({ model, geometry }));
