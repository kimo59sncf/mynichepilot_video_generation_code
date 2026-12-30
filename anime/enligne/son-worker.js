import { mixSamples } from './engine/sound.js';
onmessage = ({ data: { n, c, voices } }) => { try { const x = mixSamples(c, voices); postMessage({ n, x }, [x.buffer]); } catch (e) { postMessage({ n, error: e.message }); } };
