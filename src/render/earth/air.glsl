// Earth's air (REACH-V18-VISUAL-01). Lengths in km. Sunlight has irradiance pi, so a white surface
// facing the Sun reflects 1. Altitudes are measured from the oblate globe.
uniform vec3 uPole;        // world-space north
uniform float uEquator;    // equatorial radius
uniform float uStretch;    // equatorial / polar radius - 1

const float AIR_H = 8.0;
const float HAZE_H = 1.6;
const vec3 AIR = vec3(5.80e-3, 13.56e-3, 33.1e-3);
const vec3 HAZE = vec3(2.2e-3);
const vec3 OZONE = vec3(0.0105, 0.0300, 0.0014);   // vertical optical depth

// The oblate globe as a sphere of the equatorial radius.
vec3 roundOut(vec3 v) { return v + uPole * (dot(v, uPole) * uStretch); }

// Air mass toward a direction at cosine mu, in scale heights; x = radius / scale height (Chapman function).
float airMass(float x, float mu) {
  float c = sqrt(1.5707963 * x);
  float up = c / ((c - 1.0) * abs(mu) + 1.0);
  if (mu >= 0.0) return up;
  float x0 = x * sqrt(max(1.0 - mu * mu, 0.0));
  return 2.0 * sqrt(1.5707963 * x0) * exp(min(x - x0, 40.0)) - up;
}

// Sunlight left after the air above altitude h. The planet's own shadow follows from the air mass.
vec3 sunThrough(float h, float mu) {
  float r = uEquator + h;
  vec3 tau = AIR * (AIR_H * exp(-h / AIR_H) * airMass(r / AIR_H, mu))
    + HAZE * 1.1 * (HAZE_H * exp(-h / HAZE_H) * airMass(r / HAZE_H, mu));
  float slant = 1.0 / sqrt(mu * mu + 0.0078);
  tau += OZONE * (mu > 0.0 ? slant : 2.0 * 11.3 - slant);
  return exp(-tau);
}
