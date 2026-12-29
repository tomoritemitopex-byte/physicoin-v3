struct Uniforms {
  resolution: vec2f,
  time: f32,
  phase: f32,
  pointer: vec2f,
  scroll: f32,
  energy: f32,
};

@group(0) @binding(0) var<uniform> u: Uniforms;

struct VOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
};

@vertex
fn vs(@builtin(vertex_index) i: u32) -> VOut {
  var corners = array<vec2f, 3>(vec2f(-1.0, -1.0), vec2f(3.0, -1.0), vec2f(-1.0, 3.0));
  let p = corners[i];
  var out: VOut;
  out.pos = vec4f(p, 0.0, 1.0);
  out.uv = p * 0.5 + 0.5;
  return out;
}

fn hash21(p: vec2f) -> f32 {
  return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453);
}

@fragment
fn fs(in: VOut) -> @location(0) vec4f {
  let res = max(u.resolution, vec2f(1.0));
  let uv = (in.uv - 0.5) * vec2f(res.x / res.y, 1.0);
  let p = uv * 1.55;
  let t = u.time;
  let ph = u.phase;
  let cyan = vec3f(0.0, 0.94, 1.0);
  let violet = vec3f(0.44, 0.0, 1.0);
  let base = vec3f(0.008, 0.014, 0.028);

  var col = base;

  // Deep ambient glows that breathe with route + time.
  let g1c = vec2f(-0.62 - u.pointer.x * 0.06, 0.48 - u.pointer.y * 0.04);
  let g2c = vec2f(0.64 - u.pointer.x * 0.04, -0.12 + u.pointer.y * 0.04);
  col += cyan * exp(-dot(p - g1c, p - g1c) * 1.25) * (0.11 + 0.03 * sin(t * 0.35));
  col += violet * exp(-dot(p - g2c, p - g2c) * 1.1) * (0.14 + 0.04 * sin(t * 0.27 + 2.0));

  // Travelling perspective lattice — the floor of the fourth dimension.
  let horizon = 0.015 - u.pointer.y * 0.035 + sin(t * 0.18) * 0.006;
  if (p.y < horizon) {
    let depth = max(horizon - p.y, 0.0015);
    let z = 0.6 / depth;
    let x = (p.x + u.pointer.x * 0.09) * z;
    let zz = z * 0.72 + t * 0.5 + u.scroll * 1.8;
    let g = abs(fract(vec2f(x, zz)) - 0.5);
    let lines = smoothstep(0.46, 0.5, max(g.x, g.y));
    let fade = exp(-depth * 3.0) * smoothstep(0.0, 0.07, depth);
    let tone = mix(violet, cyan, 0.5 + 0.5 * sin(zz * 0.32 + t * 0.2));
    col += tone * lines * fade * 0.46;
    col += cyan * exp(-depth * 20.0) * 0.18;
  }

  // Orbital instrument: nested rings, phase shifts hue + rotation per route.
  let center = vec2f(0.59, 0.035) + u.pointer * vec2f(0.045, -0.03);
  let q = p - center;
  let r = length(q);
  let a = atan2(q.y, q.x);
  col += cyan * exp(-r * 5.2) * 0.18;
  col += violet * exp(-r * 2.1) * 0.09;

  for (var k: i32 = 0; k < 4; k++) {
    let fk = f32(k);
    let rk = 0.3 + fk * 0.22;
    let w = 0.003 + fk * 0.0009;
    let ring = 1.0 - smoothstep(0.0, w, abs(r - rk));
    var speed = 0.34 + fk * 0.1;
    if (k % 2 == 1) {
      speed = -speed;
    }
    let arc = 0.5 + 0.5 * sin(a * (2.0 + fk) + t * speed + ph * 5.0);
    let tone = mix(cyan, violet, fract(fk * 0.31 + ph));
    col += tone * ring * (0.2 + 0.8 * arc) * 0.42;
  }

  // Orbiting signal nodes.
  for (var j: i32 = 0; j < 6; j++) {
    let fj = f32(j);
    let ang = t * (0.16 + fj * 0.026) + fj * 1.37 + ph * 2.4;
    let rad = 0.3 + f32(j % 3) * 0.22;
    let pos = center + vec2f(cos(ang), sin(ang)) * rad;
    let d = length(p - pos);
    let tone = mix(cyan, violet, fract(fj * 0.27 + ph));
    col += tone * exp(-d * 52.0) * 0.95;
    col += tone * exp(-d * 10.0) * 0.05;
  }

  // Distant motes / stars above the horizon.
  let cell = floor(p * 13.0 + vec2f(t * 0.04, -t * 0.06));
  let h = hash21(cell);
  let local = fract(p * 13.0) - 0.5;
  let twinkle = 0.55 + 0.45 * sin(t * 1.6 + h * 42.0);
  col += cyan * step(0.978, h) * twinkle * exp(-dot(local, local) * 20.0) * 0.55;

  // Slow scan plane.
  let beam = exp(-abs(p.y + p.x * 0.32 - sin(t * 0.16) * 0.5) * 6.0);
  col += cyan * beam * 0.022;

  // Vignette + soft tone curve + fine grain.
  col *= 1.0 - 0.4 * dot(uv, uv);
  col = col / (vec3f(1.0) + col * 0.5);
  col += vec3f((hash21(in.pos.xy * 0.37 + vec2f(t * 60.0)) - 0.5) * 0.014);

  return vec4f(max(col, vec3f(0.0)), 1.0);
}
