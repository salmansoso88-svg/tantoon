// The bee's file arrives packed (tools/pack.py) and is put back together here, byte for byte. A browser that cannot unpack takes the plain file.
const at = f => new URL('../bee3d/' + f, import.meta.url).href;
export async function model() {
  if ('DecompressionStream' in self) try { const r = await fetch(at('bee.bin')); if (r.ok) return build(await new Response(r.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()); } catch (e) { console.warn('bee.bin', e?.message); }
  const r = await fetch(at('bee.glb')); if (!r.ok) throw new Error('bee.glb ' + r.status); return r.arrayBuffer();
}
export function build(buf) {
  const u = new Uint8Array(buf), hl = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + hl))), g = new Uint8Array(28 + h.json + h.bin), w = new DataView(g.buffer), B = 28 + h.json; let p = 4 + hl;
  [0x46546C67, 2, g.length, h.json, 0x4E4F534A].forEach((v, i) => w.setUint32(i * 4, v, true)); g.set(u.subarray(p, p += h.json), 20); w.setUint32(20 + h.json, h.bin, true); w.setUint32(24 + h.json, 0x004E4942, true);
  for (const [o, L, st, m] of h.views) {
    const d = B + o, n = L / st; if (m === 0) g.set(u.subarray(p, p + L), d);
    else if (m < 3) for (let c = 0; c < st; c++) for (let i = 0, q = p + c * n, a = 0, t = d + c; i < n; i++, t += st) g[t] = a = m === 1 ? u[q + i] : a + u[q + i] & 255;
    else { const hi = L / 2; for (let c = 0; c < st / 2; c++) for (let i = 0, q = p + c * n, a = 0, t = d + c * 2; i < n; i++, t += st) { const v = u[q + i] | u[q + hi + i] << 8; a = a + (v >> 1 ^ -(v & 1)) & 65535; g[t] = a & 255; g[t + 1] = a >> 8; } }
    p += L;
  }
  return g.buffer;
}
