// Observed cloud cover, 20 March 2024 (VIIRS).
uniform sampler2D uCloudMap;
uniform float uCloudAmount;   // 0 until the map is ready; also the cloud setting's fade

// Map offset that moves `km` along the surface toward the Sun. `up` is the local normal.
vec2 towardSun(vec3 up, vec3 L, float km) {
  vec3 east = cross(uPole, up);
  float cosLat = max(length(east), 0.05);
  east /= cosLat;
  vec3 north = cross(up, east);
  vec3 along = L - up * dot(L, up);
  along /= max(length(along), 1e-3);
  return vec2(dot(along, east) / (cosLat * 6.2831853), dot(along, north) / 3.1415927) * (km / uEquator);
}
