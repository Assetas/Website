// Tile art for /resources: one rendered scene per guide in the Resources menu, in brand colors, saved to
// src/static/img/resources/<guide slug>.webp (1,000 x 1,250) and <slug>-600.webp for narrow tiles.
//
// Usage: node tools/library-art.mjs [--preview <dir>] [slug ...]     (no slug: every scene)
//   --preview <dir> writes small PNGs (400 x 500) to <dir> and leaves the site's files alone.
//
// Each scene is a distance field drawn in a WebGL fragment shader (no model files, no stock images), rendered in
// headless Chromium at twice the size and scaled down with sharp. The bottom third stays quiet: the tile's title sits
// there, over a scrim (.shelf-tile, main.css). A new guide needs a scene here, named by its slug: give it a `map`
// (returns distance and material), a `cam` (eye, target, focal length), and a `tone` (the backdrop, from `tones`). Materials: 1 navy floor, 2 steel,
// 3 amber, 4 white, 5 brand blue, 6 dark navy.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "src", "static", "img", "resources");
const args = process.argv.slice(2);
const at = args.indexOf("--preview");
const preview = at >= 0 ? args.splice(at, 2)[1] : null;

// Backdrop low and high, then the floor.
const tones = {
  navy: ["vec3(.003, .014, .062)", "vec3(.008, .05, .21)", "vec3(.004, .02, .085)"],
  blue: ["vec3(.004, .05, .30)", "vec3(.01, .16, .72)", "vec3(.004, .075, .42)"],
  steel: ["vec3(.02, .07, .17)", "vec3(.075, .19, .37)", "vec3(.025, .085, .2)"],
};

const scenes = {
  // Inspection cards standing in a row, the first one checked.
  "digital-inspection-program": {
    tone: "navy",
    cam: ["vec3(-1.9, 2.1, 6.2)", "vec3(.42, .42, -.6)", "1.72"],
    map: `
      vec2 r = vec2(p.y + 1.3, 1.);
      for (int i = 0; i < 6; i++) {
        float k = float(i);
        vec3 q = p - vec3(k * .78 - .95, .15 + k * .06, 1.2 - k * .8);
        q.xz *= rot(-.42);
        q.yz *= rot(.10);
        float d = box(q, vec3(1.02, 1.42, .035), .1);
        d = max(d, -box(q - vec3(0., .98, .06), vec3(.74, .055, .04), .02));
        for (int j = 0; j < 4; j++) d = max(d, -box(q - vec3(.2, .56 - float(j) * .42, .06), vec3(.54, .035, .04), .02));
        r = un(r, vec2(d, i == 0 ? 4. : i < 3 ? 5. : 6.));
        for (int j = 0; j < 4; j++) {
          vec3 b = q - vec3(-.62, .56 - float(j) * .42, .07);
          if (i == 0 && j < 3) r = un(r, vec2(min(cap(b, vec3(-.1, 0., 0.), vec3(-.03, -.08, 0.), .032), cap(b, vec3(-.03, -.08, 0.), vec3(.13, .1, 0.), .032)), 3.));
          else r = un(r, vec2(box(b, vec3(.08, .08, .02), .02), 2.));
        }
      }
      return r;`,
  },
  // A field of columns, one per state, a few of them due.
  "emissions-inventory-requirements": {
    tone: "blue",
    cam: ["vec3(5.6, 6.6, 7.6)", "vec3(.1, -.2, -.35)", "2.05"],
    map: `
      vec2 r = vec2(p.y + 1.2, 1.);
      vec2 c = clamp(floor(p.xz / .82 + .5), -5., 5.);
      for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
        vec2 g = clamp(c + vec2(float(i), float(j)), -5., 5.);
        float n = hash(g + 3.7);
        float h = .16 + 1.75 * n * n * (.45 + .55 * sin(g.x * .7 + 1.) * cos(g.y * .6) + .35);
        h = max(h, .12);
        vec3 q = p - vec3(g.x * .82, -1.2 + h, g.y * .82);
        float m = n > .87 ? 3. : n > .55 ? 5. : n > .28 ? 4. : 6.;
        r = un(r, vec2(box(q, vec3(.33, h, .33), .06), m));
      }
      r.x *= .75;
      return r;`,
  },
  // Methane molecules in rows: the same source, counted the same way.
  "ghg-asset-registry": {
    tone: "steel",
    cam: ["vec3(1.6, 1.9, 7.2)", "vec3(.1, .25, 0.)", "1.7"],
    map: `
      vec2 r = vec2(p.y + 1.9, 1.);
      for (int i = 0; i < 7; i++) {
        vec3 o = i == 0 ? vec3(-.15, .55, 1.2) : i == 1 ? vec3(-2.1, 1.5, -.7) : i == 2 ? vec3(1.95, 1.75, -.9) : i == 3 ? vec3(-2.2, -.75, -.4) : i == 4 ? vec3(2.0, -.6, -.2) : i == 5 ? vec3(.1, 2.7, -2.2) : vec3(.2, -1.1, -2.6);
        vec3 q = p - o;
        float s = i == 0 ? 1. : .78;
        q /= s;
        if (length(q) > 1.7) { r = un(r, vec2((length(q) - 1.45) * s, 4.)); continue; }
        q.xz *= rot(float(i) * 1.3 + .5); q.yz *= rot(float(i) * .8 + .3);
        float d = length(q) - .56;
        vec2 m = vec2(d, i == 0 ? 3. : i == 4 || i == 1 ? 5. : 6.);
        vec3 t[4]; t[0] = vec3(1., 1., 1.); t[1] = vec3(-1., -1., 1.); t[2] = vec3(-1., 1., -1.); t[3] = vec3(1., -1., -1.);
        for (int j = 0; j < 4; j++) {
          vec3 h = t[j] * .577 * .98;
          m = un(m, vec2(cap(q, vec3(0.), h, .1), 2.));
          m = un(m, vec2(length(q - h) - .29, 4.));
        }
        r = un(r, vec2(m.x * s, m.y));
      }
      return r;`,
  },
  // A bolted flange with gas escaping at the gasket.
  "ldar-rule-map": {
    tone: "blue",
    cam: ["vec3(2.7, 1.7, 5.6)", "vec3(.1, .5, 0.)", "1.75"],
    map: `
      vec2 r = vec2(p.y + 1.75, 1.);
      vec3 q = p; q.xy *= rot(-.12); q.y += .25;
      float rad = length(q.yz);
      r = un(r, vec2(max(rad - .78, abs(q.x) - 7.) , 2.));
      float f = max(rad - 1.38, abs(abs(q.x) - .24) - .17) - .03;
      r = un(r, vec2(f, 5.));
      r = un(r, vec2(max(rad - 1.05, abs(q.x) - .09), 3.));
      float a = atan(q.z, q.y), n = 6.2831853 / 10.;
      a = mod(a + n * .5, n) - n * .5;
      vec3 b = vec3(q.x, rad * cos(a) - 1.15, rad * sin(a));
      r = un(r, vec2(max(length(b.yz) - .075, abs(b.x) - .66), 2.));
      vec2 hx = abs(b.yz);
      float nut = max(max(hx.x * .866 + hx.y * .5, hx.y) - .15, abs(abs(b.x) - .5) - .075) - .012;
      r = un(r, vec2(nut, 4.));
      for (int i = 0; i < 46; i++) {
        float k = float(i), u = (k + hash(vec2(k, 2.))) / 46.;
        float sp = .1 + 1.25 * u * u;
        vec3 o = vec3((hash(vec2(k, 5.)) - .5) * sp * 1.5 + .75 * u * u, 1.0 + 2.75 * u, .55 + (hash(vec2(k, 9.)) - .5) * sp * 1.3 - .3 * u);
        r = un(r, vec2(length(p - o) - mix(.045, .15, hash(vec2(k, 1.))) * (.55 + .6 * u), 3.));
      }
      r.x *= .8;
      return r;`,
  },
  // A stack of line pipe, one length marked.
  "pipeline-integrity-register": {
    tone: "steel",
    cam: ["vec3(3.1, 1.3, 6.2)", "vec3(.25, .42, 0.)", "1.7"],
    map: `
      vec2 r = vec2(p.y + 1.55, 1.);
      for (int j = 0; j < 4; j++) for (int i = 0; i < 5; i++) {
        if (i + j > 4) continue;
        vec2 o = vec2((float(i) - 2. + float(j) * .5) * 1.24, -.93 + float(j) * 1.074);
        float d = abs(length(p.xy - o) - .555) - .05;
        float off = hash(vec2(float(i), float(j) + 4.)) * .5;
        d = max(d, p.z - 1.3 - off) - .012;
        bool key = i == 1 && j == 1;
        r = un(r, vec2(d, key ? 3. : (i + j * 2) % 3 == 0 ? 5. : (i + j) % 2 == 0 ? 2. : 6.));
      }
      return r;`,
  },
  // A ball bearing with one ball that isn't like the rest.
  "reliability-engineering": {
    tone: "blue",
    cam: ["vec3(1.4, 1.9, 5.4)", "vec3(0., .3, 0.)", "1.62"],
    map: `
      vec2 r = vec2(p.y + 1.85, 1.);
      vec3 q = p - vec3(0., .42, 0.); q.xz *= rot(-.35); q.yz *= rot(-1.02);
      float rad = length(q.xz);
      float groove = length(vec2(rad - 1.42, q.y)) - .37;
      float outer = max(max(abs(rad - 1.86) - .24, abs(q.y) - .36) - .03, -groove);
      float inner = max(max(abs(rad - .98) - .22, abs(q.y) - .36) - .03, -groove);
      r = un(r, vec2(outer, 2.)); r = un(r, vec2(inner, 5.));
      float n = 6.2831853 / 9., a = atan(q.z, q.x) + .15, id = floor(a / n + .5);
      a -= id * n;
      vec3 b = vec3(rad * cos(a) - 1.42, q.y, rad * sin(a));
      r = un(r, vec2(length(b) - .335, id == 2. ? 3. : 4.));
      r = un(r, vec2(max(max(abs(rad - 1.42) - .05, abs(q.y) - .13), -(length(b) - .36)), 6.));
      return r;`,
  },
  // Tanks inside a containment wall, holding what got out.
  "spcc-rule-map": {
    tone: "navy",
    cam: ["vec3(4.6, 5.0, 6.6)", "vec3(0., -.2, 0.)", "2.35"],
    map: `
      vec2 r = vec2(p.y + 1.3, 1.);
      vec3 q = p; q.xz *= rot(.35);
      vec3 w = q - vec3(0., -.98, 0.);
      float wall = max(box(w, vec3(2.35, .36, 2.0), .08), -box(w - vec3(0., .3, 0.), vec3(2.13, .6, 1.78), .06));
      r = un(r, vec2(wall, 4.));
      float ripple = .008 * sin(q.x * 7. + sin(q.z * 4.)) * sin(q.z * 6.);
      r = un(r, vec2(box(q - vec3(0., -1.0 + ripple, 0.), vec3(2.14, .16, 1.79), .01), 3.));
      for (int i = 0; i < 3; i++) {
        vec3 o = i == 0 ? vec3(-1.15, 0., -.55) : i == 1 ? vec3(.65, 0., -.75) : vec3(.15, 0., .75);
        float R = i == 0 ? .82 : i == 1 ? .7 : .52, H = i == 0 ? 1.15 : i == 1 ? .85 : .55;
        vec3 t = q - o - vec3(0., -1.1 + H, 0.);
        float d = max(length(t.xz) - R, abs(t.y) - H) - .03;
        r = un(r, vec2(d, i == 1 ? 5. : 2.));
        r = un(r, vec2(max(length(t.xz) - R - .035, abs(abs(t.y) - H * .5) - .025), 6.));
        r = un(r, vec2(max(length(t.xz) - .16, abs(t.y - H) - .1) - .02, 6.));
      }
      return r;`,
  },
  // One drop, and the rings it sends out.
  "water-reliability": {
    tone: "blue",
    cam: ["vec3(0., 2.7, 6.0)", "vec3(0., .25, 0.)", "1.7"],
    map: `
      float d = length(p.xz - vec2(0., .2));
      float amp = .13 * exp(-d * .42) + .012;
      float h = amp * cos(d * 6.2) * smoothstep(0., .5, d) + .012 * sin(p.x * 2.1 + p.z * 1.3);
      float crown = .38 * exp(-d * d * 9.);
      vec2 r = vec2((p.y + .85 - h - crown) * .62, 5.);
      vec3 q = p - vec3(0., 1.35, .2);
      float y = clamp(q.y, -.5, 1.15);
      float w = y < 0. ? 0. : y / 1.15;
      float s = length(vec3(q.x, y < 0. ? q.y : max(q.y - 1.15, 0.), q.z)) - (y < 0. ? .5 : .5 * pow(1. - w, 1.15) * (1. + .55 * w));
      r = un(r, vec2(s * .6, 3.));
      r = un(r, vec2(length(p - vec3(.02, .34, .2)) - .13, 5.));
      return r;`,
  },
};

const frag = (s, aa) => `#version 300 es
precision highp float;
uniform vec2 res; out vec4 o;
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float hash(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13 + p.y * 3.7); }
float box(vec3 p, vec3 b, float r){ vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
float cap(vec3 p, vec3 a, vec3 b, float r){ vec3 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)) - r; }
vec2 un(vec2 a, vec2 b){ return a.x < b.x ? a : b; }
vec2 map(vec3 p){ ${s.map} }
vec3 nor(vec3 p){ vec2 e = vec2(.0009, 0.); return normalize(vec3(map(p + e.xyy).x - map(p - e.xyy).x, map(p + e.yxy).x - map(p - e.yxy).x, map(p + e.yyx).x - map(p - e.yyx).x)); }
vec2 march(vec3 ro, vec3 rd, float far){ float t = .02, m = 0.; for (int i = 0; i < 190; i++){ vec2 h = map(ro + rd * t); if (h.x < .0006 * t + .0003){ m = h.y; break; } t += h.x * .9; if (t > far) break; } return vec2(t, t > far ? 0. : m); }
float shadow(vec3 ro, vec3 rd){ float r = 1., t = .03; for (int i = 0; i < 48; i++){ float h = map(ro + rd * t).x; r = min(r, 9. * h / t); t += clamp(h, .02, .3); if (r < .005 || t > 9.) break; } r = clamp(r, 0., 1.); return r * r * (3. - 2. * r); }
float ao(vec3 p, vec3 n){ float a = 0., s = 1.; for (int i = 1; i < 6; i++){ float d = .07 * float(i); a += (d - map(p + n * d).x) * s; s *= .72; } return clamp(1. - 1.5 * a, 0., 1.); }
const vec3 L1 = vec3(-.52, .74, .43), L2 = vec3(.86, .32, -.4);
vec3 env(vec3 d){
  vec3 c = mix(vec3(.004, .018, .075), vec3(.03, .12, .36), smoothstep(-.3, 1., d.y));
  c += vec3(1.5, 1.6, 1.75) * smoothstep(.80, .93, dot(d, normalize(L1)));
  c += vec3(.12, .42, 1.25) * smoothstep(.62, .98, dot(d, normalize(L2)));
  c += vec3(.75, .85, 1.) * .55 * smoothstep(.10, .0, abs(d.x * .8 + d.z * .3 + .12)) * smoothstep(.1, .5, d.y);
  return c; }
void mat(float m, out vec3 b, out float metal, out float gloss){
  metal = 0.; gloss = .35;
  if (m < 1.5){ b = ${tones[s.tone][2]}; gloss = .32; }
  else if (m < 2.5){ b = vec3(.50, .58, .70); metal = .92; gloss = .9; }
  else if (m < 3.5){ b = vec3(1., .36, .008); gloss = .62; }
  else if (m < 4.5){ b = vec3(.80, .84, .90); gloss = .42; }
  else if (m < 5.5){ b = vec3(.004, .155, .92); gloss = .72; }
  else { b = vec3(.012, .05, .17); gloss = .75; } }
vec3 shade(vec3 p, vec3 rd, float m, out vec3 n, out float refl){
  n = nor(p); vec3 b; float metal, gloss; mat(m, b, metal, gloss);
  vec3 l = normalize(L1), l2 = normalize(L2), h = normalize(l - rd);
  float d = max(dot(n, l), 0.) * shadow(p + n * .004, l), a = ao(p, n);
  float fr = pow(clamp(1. + dot(n, rd), 0., 1.), 5.);
  vec3 c = b * (1. - metal) * (vec3(2.5, 2.45, 2.35) * d + a * mix(vec3(.05, .09, .2), vec3(.22, .32, .58), n.y * .5 + .5) + vec3(.1, .3, .9) * .55 * max(dot(n, l2), 0.) * a);
  c += vec3(1.) * pow(max(dot(n, h), 0.), mix(20., 160., gloss)) * gloss * 1.1 * (d > 0. ? 1. : 0.) * min(d * 3., 1.);
  c += b * metal * a * .12;
  refl = mix(mix(.02, .05, gloss) + fr * gloss * .7, .82, metal) * mix(.4, 1., a);
  return c; }
vec3 render(vec2 uv){
  vec3 ro = ${s.cam[0]}, ta = ${s.cam[1]};
  vec3 f = normalize(ta - ro), r = normalize(cross(f, vec3(0., 1., 0.))), u = cross(r, f);
  vec3 rd = normalize(uv.x * r + uv.y * u + ${s.cam[2]} * f);
  vec3 bg = mix(${tones[s.tone][0]}, ${tones[s.tone][1]}, smoothstep(-.9, 1.3, uv.y + uv.x * .35));
  vec3 col = vec3(0.), k = vec3(1.);
  for (int b = 0; b < 3; b++){
    vec2 h = march(ro, rd, 26.);
    if (h.y < .5){ col += k * (b == 0 ? bg : env(rd)); break; }
    vec3 p = ro + rd * h.x, n; float re;
    vec3 c = shade(p, rd, h.y, n, re);
    float fog = b == 0 ? smoothstep(8., 19., h.x) : 0.;
    if (h.y < 1.5 && b == 0) fog = max(fog, smoothstep(1.5, 9., length(p.xz)));
    col += k * mix(c, bg, fog);
    vec3 bc; float me, gl; mat(h.y, bc, me, gl);
    k *= re * (1. - fog) * mix(vec3(1.), bc * 1.35, me);
    if (max(k.x, max(k.y, k.z)) < .015) break;
    ro = p + n * .006; rd = reflect(rd, n);
  }
  return col; }
void main(){
  vec3 c = vec3(0.);
  for (int i = 0; i < ${aa}; i++) for (int j = 0; j < ${aa}; j++){
    vec2 q = gl_FragCoord.xy + (vec2(float(i), float(j)) + .5) / ${aa}. - .5;
    vec2 uv = (2. * q - res) / res.x; uv.y -= .36;
    vec3 s = render(uv); s = s * (2.51 * s + .03) / (s * (2.43 * s + .59) + .14); c += pow(clamp(s, 0., 1.), vec3(.4545));
  }
  c /= ${aa * aa}.;
  c += (hash(gl_FragCoord.xy) - .5) / 160.;
  o = vec4(c, 1.); }`;

const names = args.length ? args : Object.keys(scenes);
for (const n of names) if (!scenes[n]) throw new Error(`No scene for "${n}". Add one to tools/library-art.mjs.`);
fs.mkdirSync(preview || out, { recursive: true });
const [W, H] = preview ? [400, 500] : [1000, 1250];
const browser = await chromium.launch({ args: ["--use-angle=default", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 400, height: 500 } });
for (const name of names) {
  const t = Date.now();
  // Drawn in strips, so no single draw runs long enough for the driver to stop it.
  const url = await page.evaluate(async ({ src, W, H }) => {
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("webgl2", { preserveDrawingBuffer: true, antialias: false });
    const sh = (type, s) => { const x = g.createShader(type); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(x)); return x; };
    const pr = g.createProgram();
    g.attachShader(pr, sh(g.VERTEX_SHADER, "#version 300 es\nvoid main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }"));
    g.attachShader(pr, sh(g.FRAGMENT_SHADER, src)); g.linkProgram(pr);
    if (!g.getProgramParameter(pr, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(pr));
    g.useProgram(pr); g.viewport(0, 0, W, H); g.uniform2f(g.getUniformLocation(pr, "res"), W, H);
    g.enable(g.SCISSOR_TEST);
    const px = new Uint8Array(4), step = Math.ceil(H / 50);
    for (let y = 0; y < H; y += step) { g.scissor(0, y, W, step); g.drawArrays(g.TRIANGLES, 0, 3); g.readPixels(0, y, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); await new Promise((r) => setTimeout(r)); }
    return c.toDataURL("image/png");
  }, { src: frag(scenes[name], preview ? 2 : 3), W, H });
  const img = Buffer.from(url.split(",")[1], "base64");
  if (preview) fs.writeFileSync(path.join(preview, `${name}.png`), img);
  else {
    await sharp(img).webp({ quality: 82 }).toFile(path.join(out, `${name}.webp`));
    await sharp(img).resize(600).webp({ quality: 80 }).toFile(path.join(out, `${name}-600.webp`));
  }
  console.log(`${name}: ${((Date.now() - t) / 1000).toFixed(1)} s`);
}
await browser.close();
