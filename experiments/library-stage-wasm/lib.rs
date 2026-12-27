//! Deterministic projection for the public Library cover. No DOM, network,
//! imports, allocator ABI or user data. The browser only reads a fixed frame.
use std::cell::RefCell;
use std::f32::consts::TAU;

const W: usize = 960;
const H: usize = 624;
const DUST: usize = 56_000;
const ORBITS: usize = 216;
type Color = [u8; 3];

struct Star {
    radius: f32,
    phase: f32,
    height: f32,
    speed: f32,
    color: Color,
}
struct Rng(u32);
impl Rng {
    fn value(&mut self) -> f32 {
        self.0 = self.0.wrapping_mul(1664525).wrapping_add(1013904223);
        (self.0 >> 8) as f32 / 16777216.0
    }
    fn spread(&mut self) -> f32 {
        self.value() + self.value() + self.value() - 1.5
    }
}
fn galaxy() -> Vec<Star> {
    let mut random = Rng(317);
    (0..DUST)
        .map(|i| {
            let q = random.value();
            let core = i % 5 == 0;
            let r = if core {
                q.sqrt() * random.value() * 155.0 + 1.0
            } else {
                q * 374.0 + 22.0
            };
            let trace = random.spread();
            let a = if core || i % 7 == 0 {
                random.value() * TAU
            } else {
                (i % 2) as f32 * TAU * 0.5 + 2.85 * (1.0 + r / 42.0).ln() + trace * 0.38
            };
            let z = random.spread() * if core { 64.0 } else { 22.0 + q * 32.0 };
            let lum = (0.32 + random.value().powi(5) * 2.1) * (1.0 - 0.72 * r / 420.0);
            let tint = if core || r < 100.0 || random.value() < 0.17 {
                [248., 161., 91.]
            } else if trace > 0.16 {
                [104., 181., 255.]
            } else {
                [181., 134., 251.]
            };
            let shade = if i % 18 == 0 { 1.8 } else { 1.0 };
            Star {
                radius: r,
                phase: a,
                height: z,
                speed: 0.067 + 3.4 / (r + 8.0),
                color: tint.map(|c| (c * lum * shade) as u8),
            }
        })
        .collect()
}
struct Stage {
    stars: Vec<Star>,
    pixels: Vec<u8>,
    tracks: [[f32; 4]; ORBITS],
}
impl Stage {
    fn new() -> Self {
        Self {
            stars: Vec::new(),
            pixels: Vec::new(),
            tracks: [[0.0; 4]; ORBITS],
        }
    }
    fn project(&mut self, t: f32, x: f32, y: f32) {
        if self.stars.is_empty() {
            self.stars = galaxy();
            self.pixels.resize(W * H * 4, 0);
        }
        let pixels = &mut self.pixels;
        pixels.fill(0);
        let (s, c) = (-0.31 + x * 0.23 + 0.04 * (0.4 * t).sin()).sin_cos();
        let (sin_tilt, cos_tilt) = (0.72 + y * 0.28 + 0.05 * (0.22 * t).cos()).sin_cos();
        for (i, p) in self.stars.iter().enumerate() {
            let (sin, cos) = (p.phase + p.speed * t).sin_cos();
            let u = p.radius * cos;
            let v = p.radius * sin * cos_tilt - p.height * sin_tilt;
            let depth = p.radius * sin * sin_tilt + p.height * cos_tilt;
            let scale = 1380.0 / (1380.0 - depth);
            let px = 480.0 + scale * (u * c - v * s);
            let py = 312.0 + scale * (u * s + v * c);
            if px < 3.0 || px >= (W - 3) as f32 || py < 3.0 || py >= (H - 3) as f32 {
                continue;
            }
            // Bilinear splats avoid one-pixel jumps as the disk revolves.
            let k = (py as usize * W + px as usize) * 4;
            let dx = px - px.floor();
            let dy = py - py.floor();
            for (at, w) in [
                (k, (1. - dx) * (1. - dy)),
                (k + 4, dx * (1. - dy)),
                (k + 4 * W, (1. - dx) * dy),
                (k + 4 * W + 4, dx * dy),
            ] {
                add(pixels, at, p.color, w * scale);
            }
            if i % 18 == 0 {
                for j in [k - 4, k + 4, k - W * 4, k + W * 4] {
                    add(pixels, j, p.color, 0.28);
                }
            }
        }
    }
    fn orbit(&mut self, t: f32, x: f32, y: f32) {
        let mut rnd = Rng(68);
        for (i, row) in self.tracks.iter_mut().enumerate() {
            let radius = if i < 4 {
                [233., 309., 357., 389.][i]
            } else {
                130. + rnd.value().powi(2) * 226.
            };
            let h = if i < 4 {
                0.27
            } else {
                0.125 + rnd.value() * 0.06 + y * 0.035
            };
            let a = rnd.value() * TAU + (t * 0.65 + x * 0.38) * (170. / radius).powf(1.5);
            let (s, c) = a.sin_cos();
            let (u, v) = (radius * c, radius * s * h);
            // Sampling even occulted particles keeps the rest of the disk stable.
            let width = 0.16 + rnd.value() * 0.85;
            let w = if v < 0. && u * u + v * v < 13340. {
                0.
            } else if i < 4 {
                2.
            } else {
                width
            };
            *row = [u, v, w, a];
        }
    }
}
#[inline]
fn add(p: &mut [u8], k: usize, col: Color, weight: f32) {
    for j in 0..3 {
        p[k + j] = p[k + j].saturating_add((col[j] as f32 * weight) as u8);
    }
    p[k + 3] = 255;
}
thread_local! { static STATE:RefCell<Stage>=RefCell::new(Stage::new()); }
#[no_mangle]
pub extern "C" fn stage_abi() -> u32 {
    1
}
#[no_mangle]
pub extern "C" fn count() -> usize {
    ORBITS
}
#[no_mangle]
pub extern "C" fn frame(mode: u32, time: f32, x: f32, y: f32) -> *const u8 {
    if mode > 1 || ![time, x, y].iter().all(|n| n.is_finite()) {
        return std::ptr::null();
    }
    let (t, x, y) = (time.clamp(0., 86400.), x.clamp(-1., 1.), y.clamp(-1., 1.));
    STATE.with(|cell| {
        let mut s = cell.borrow_mut();
        if mode == 1 {
            s.project(t, x, y);
            s.pixels.as_ptr()
        } else {
            s.orbit(t, x, y);
            s.tracks.as_ptr().cast()
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn orbit_is_reversible_and_occulted() {
        let mut s = Stage::new();
        s.orbit(1., 0., 0.);
        let first = s.tracks;
        assert!(first.iter().any(|r| r[2] == 0.));
        for [x, y, w, _] in first {
            assert!(
                x.is_finite() && y.is_finite() && (y >= 0. || x * x + y * y >= 13340. || w == 0.)
            );
        }
        s.orbit(3., 1., -1.);
        assert_ne!(first, s.tracks);
        s.orbit(1., 0., 0.);
        assert_eq!(first, s.tracks);
        assert!(s.pixels.is_empty());
    }
    #[test]
    fn galaxy_reuses_memory_and_tracks_pointer() {
        let mut s = Stage::new();
        s.project(2., 0., 0.);
        let first = s.pixels.clone();
        let ptr = s.pixels.as_ptr();
        assert_eq!(first.len(), W * H * 4);
        assert!(first.chunks_exact(4).filter(|p| p[3] > 0).count() > 15000);
        for x in [-1., 1.] {
            s.project(2., x, -x);
            assert_ne!(first, s.pixels)
        }
        s.project(2., 0., 0.);
        assert_eq!(first, s.pixels);
        assert_eq!(ptr, s.pixels.as_ptr());
    }
    #[test]
    fn invalid_input_fails_closed() {
        assert!(frame(3, 0., 0., 0.).is_null());
        assert!(frame(0, f32::NAN, 0., 0.).is_null());
    }
}
