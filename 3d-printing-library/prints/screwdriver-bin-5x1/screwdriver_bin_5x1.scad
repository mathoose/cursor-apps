// screwdriver_bin_5x1.scad - 5x1 Gridfinity bin (35 mm tall) for Precise Electric Screwdriver + 36x 4mm hex bits
// Units: mm. Z up, bed at z=0. Exact Gridfinity foot profile matching /workspace/gridfinity-shop/custom_bin.scad.

$fn = 64;

// ---- Gridfinity 5x1 outer envelope ----
grid_x   = 5;
grid_y   = 1;
pitch    = 42.0;
clr      = 0.5;
foot_h   = 4.75;
corner_r = 3.75;

W = grid_x * pitch - clr;   // 209.5 mm (X: -104.75 .. +104.75)
D = grid_y * pitch - clr;   // 41.5 mm  (Y: -20.75  .. +20.75)
H = 35.0;                   // Total height = 35.0 mm (flat top, no stacking lip)
top_chamfer = 0.6;
eps = 0.02;

// ---- Screwdriver cradle (centered along X, Y=0) ----
end_wall      = 1.8;        // solid wall at both X ends (>= 1.6 mm)
handle_len    = 175.0;      // fits ~171.5 mm handle (raw 174.5 mm)
nose_len      = W - 2*end_wall - handle_len; // 30.9 mm for chuck (12.5mm) + installed bit (17.8mm)
handle_d      = 17.2;       // +1.2 mm over ~16.0 mm handle (raw 16.3 mm)
nose_d        = 10.0;       // +2.0 mm over 8.0 mm chuck, +5.4 mm over 4 mm bit
axis_z        = 33.3;       // 1.7 mm below Z=35.0 -> bottom at Z=24.7 (10.3 mm deep = ~64% of 16mm driver)
trough_chamf  = 0.8;

x_butt = -W/2 + end_wall;           // -102.95
x_step = x_butt + handle_len;       // +72.05
x_tip  = W/2 - end_wall;            // +102.95

// ---- 36x 4mm precision hex bit holes (2 rows x 18 along both long sides) ----
hex_af      = 4.60;                     // across flats (+0.60 mm over 4.0 mm hex shank)
hex_cd      = hex_af / cos(30);         // 5.3116 mm circumdiameter
hex_depth   = 19.0;                     // Z=16.0..35.0 -> 9 mm of 28mm bit protrudes; 11.25 mm above foot_h
hex_chamf   = 0.8;                      // 45-deg lead-in chamfer at top
hex_chamf_cd = (hex_af + 2*hex_chamf) / cos(30);
row_y       = 14.7;                     // centered in 12.15 mm side ledge (3.75 mm wall to outer & cradle)
n_per_row   = 18;                       // 18 x 2 = 36 holes total (24 kit bits + 12 spares)
hole_pitch  = 11.0;                     // 17 * 11.0 = 187.0 mm span (-93.5 .. +93.5)

module rrect(w, d, r) {
  r2 = max(min(r, min(w, d)/2 - 0.01), 0.01);
  offset(r = r2) square([w - 2*r2, d - 2*r2], center = true);
}

module slab(i, z0, z1) {
  translate([0, 0, z0]) linear_extrude(z1 - z0) rrect(W - 2*i, D - 2*i, corner_r - i);
}

module loft(i0, z0, i1, z1) {
  hull() { slab(i0, z0, z0 + eps); slab(i1, z1 - eps, z1); }
}

// Standard Gridfinity cell foot (exact match to custom_bin.scad)
module cell_foot() {
  fw = pitch - clr;
  module fs(i, z0, z1) {
    translate([0, 0, z0]) linear_extrude(z1 - z0) rrect(fw - 2*i, fw - 2*i, corner_r - i);
  }
  hull() { fs(2.95, 0, eps); fs(2.15, 0.8 - eps, 0.8); }
  fs(2.15, 0.8 - eps, 2.6 + eps);
  hull() { fs(2.15, 2.6, 2.6 + eps); fs(0, foot_h - eps, foot_h); }
}

module feet() {
  for (i = [0 : grid_x - 1], j = [0 : grid_y - 1])
    translate([(i - (grid_x - 1)/2)*pitch, (j - (grid_y - 1)/2)*pitch, 0])
      cell_foot();
}

module bin_body() {
  union() {
    feet();
    slab(0, foot_h - eps, H - top_chamfer);
    loft(0, H - top_chamfer - eps, top_chamfer, H);
  }
}

// U-shaped cylindrical trough along X from x0 to x1, with top edge chamfer
module u_trough(x0, x1, diam, z_ax, chamf) {
  r = diam / 2;
  len = x1 - x0;
  // Semicircular cylinder + vertical sides up to H + 1
  translate([x0, 0, z_ax])
    rotate([0, 90, 0])
      cylinder(r = r, h = len, $fn = 64);
  translate([x0, -r, z_ax])
    cube([len, diam, H - z_ax + 1]);
  // 45-deg top lead-in chamfer along all 4 top edges of the trough
  hull() {
    translate([x0, -r, H - chamf])
      cube([len, diam, eps]);
    translate([x0 - chamf, -r - chamf, H + eps])
      cube([len + 2*chamf, diam + 2*chamf, eps]);
  }
}

module hex_hole() {
  // Flats parallel to X (Y-width = hex_af = 4.60 mm, X-width = hex_cd = 5.31 mm)
  translate([0, 0, H - hex_depth])
    cylinder(d = hex_cd, h = hex_depth + 1, $fn = 6);
  // 45-deg lead-in chamfer at top
  translate([0, 0, H - hex_chamf])
    cylinder(d1 = hex_cd, d2 = hex_chamf_cd, h = hex_chamf + eps, $fn = 6);
  translate([0, 0, H])
    cylinder(d = hex_chamf_cd, h = 1, $fn = 6);
}

difference() {
  bin_body();

  // Driver handle cradle + chuck/bit channel
  u_trough(x_butt, x_step + eps, handle_d, axis_z, trough_chamf);
  u_trough(x_step - eps, x_tip,  nose_d,   axis_z, trough_chamf);

  // 36 hex bit holes (2 rows x 18)
  for (sy = [-1, 1]) {
    for (k = [0 : n_per_row - 1]) {
      hx = (k - (n_per_row - 1)/2) * hole_pitch;
      translate([hx, sy * row_y, 0])
        hex_hole();
    }
  }
}
