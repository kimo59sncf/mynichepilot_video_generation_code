import { mixSamples } from './engine/sound.js';
import { soundtrack } from './engine/tele.js';
onmessage = ({ data: { n, c, voices, tl, total } }) => { try { const x = tl ? soundtrack(tl, total, voices) : mixSamples(c, voices); postMessage({ n, x }, [x.buffer]); } catch (e) { postMessage({ n, error: e.message }); } };
