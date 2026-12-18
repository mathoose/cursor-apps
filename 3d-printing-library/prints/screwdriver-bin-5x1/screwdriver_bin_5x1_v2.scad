// screwdriver_bin_5x1_v2.scad - v2 of the 5x1 Gridfinity electric screwdriver + hex bit bin
// Driver (caliper): 16.0 mm dia, 196.0 mm tip-to-end.  Bits: 4.4 mm AF holes (chosen from fit test).
// Units mm, Z up. Gridfinity foot profile identical to v1 / gridfinity-shop custom_bin.scad.
$fn = 64;

grid_x = 5; grid_y = 1; pitch = 42.0; clr = 0.5; foot_h = 4.75; corner_r = 3.75;
W = grid_x * pitch - clr;   // 209.5
D = grid_y * pitch - clr;   // 41.5
H = 35.0;
top_chamfer = 0.6;
eps = 0.02;

// ---- cradle ----
end_wall   = 4.75;                  // (209.5 - 200.0) / 2
int_len    = 200.0;
handle_len = 170.0;
nose_len   = int_len - handle_len;  // 30.0
handle_d   = 17.2;
nose_d     = 10.4;
axis_z     = 33.3;                  // handle bottom 24.7 -> 10.3 mm deep = 64% of 16 mm driver
trough_chamf = 0.8;
x_butt = -W/2 + end_wall;           // -100.0
x_step = x_butt + handle_len;       // +70.0
x_tip  = x_butt + int_len;          // +100.0
x_hmid = (x_butt + x_step) / 2;     // -15.0  (middle of the handle)

// ---- 24 hex holes, 4.4 mm AF, 4 groups of 6 ----
hex_af = 4.40;
hex_cd = hex_af / cos(30);
hex_depth = 19.0;
hex_chamf = 0.8;
hex_chamf_cd = (hex_af + 2*hex_chamf) / cos(30);
row_y = 14.7;
hole_pitch = 11.5;
back_first = -93.5;                 // butt-side groups: -93.5 .. -36.0
front_first = 30.0;                 // tip-side groups:  +30.0 .. +87.5

// ---- middle pinch cutouts (both sides) ----
pinch_w = 30.0;                     // width along X
pinch_bottom = 23.0;                // 12 mm below top rim, below driver centreline (32.7)
pinch_r = 6.0;                      // rounded bottom corners

// ---- butt-end divot ----
divot_r = 9.0;
divot_cz = 36.5;                    // cuts ~7.5 mm down at the wall, rim ~11.6 mm wide

module rrect(w, d, r) { r2 = max(min(r, min(w, d)/2 - 0.01), 0.01); offset(r = r2) square([w - 2*r2, d - 2*r2], center = true); }
module slab(i, z0, z1) { translate([0, 0, z0]) linear_extrude(z1 - z0) rrect(W - 2*i, D - 2*i, corner_r - i); }
module loft(i0, z0, i1, z1) { hull() { slab(i0, z0, z0 + eps); slab(i1, z1 - eps, z1); } }
module cell_foot() {
  fw = pitch - clr;
  module fs(i, z0, z1) { translate([0, 0, z0]) linear_extrude(z1 - z0) rrect(fw - 2*i, fw - 2*i, corner_r - i); }
  hull() { fs(2.95, 0, eps); fs(2.15, 0.8 - eps, 0.8); }
  fs(2.15, 0.8 - eps, 2.6 + eps);
  hull() { fs(2.15, 2.6, 2.6 + eps); fs(0, foot_h - eps, foot_h); }
}
module feet() { for (i = [0 : grid_x - 1], j = [0 : grid_y - 1]) translate([(i - (grid_x - 1)/2)*pitch, (j - (grid_y - 1)/2)*pitch, 0]) cell_foot(); }
module bin_body() { union() { feet(); slab(0, foot_h - eps, H - top_chamfer); loft(0, H - top_chamfer - eps, top_chamfer, H); } }

// closed-end U trough (flat end faces) with 45 deg top chamfer incl. the end edges
module u_trough(x0, x1, diam, z_ax, chamf) {
  r = diam / 2; len = x1 - x0;
  translate([x0, 0, z_ax]) rotate([0, 90, 0]) cylinder(r = r, h = len, $fn = 64);
  translate([x0, -r, z_ax]) cube([len, diam, H - z_ax + 1]);
  hull() {
    translate([x0, -r, H - chamf]) cube([len, diam, eps]);
    translate([x0 - chamf, -r - chamf, H + eps]) cube([len + 2*chamf, diam + 2*chamf, eps]);
  }
}

module hex_hole() {
  translate([0, 0, H - hex_depth]) cylinder(d = hex_cd, h = hex_depth + 1, $fn = 6);
  translate([0, 0, H - hex_chamf]) cylinder(d1 = hex_cd, d2 = hex_chamf_cd, h = hex_chamf + eps, $fn = 6);
  translate([0, 0, H]) cylinder(d = hex_chamf_cd, h = 1, $fn = 6);
}

// rounded U profile in X-Z, extruded through the full width (both side walls + cradle)
module pinch() {
  translate([x_hmid, D/2 + 1, 0]) rotate([90, 0, 0]) linear_extrude(D + 2)
    hull() {
      translate([-pinch_w/2, pinch_bottom + pinch_r]) square([pinch_w, H + 2 - pinch_bottom - pinch_r]);
      translate([-pinch_w/2 + pinch_r, pinch_bottom + pinch_r]) circle(r = pinch_r);
      translate([ pinch_w/2 - pinch_r, pinch_bottom + pinch_r]) circle(r = pinch_r);
    }
}

module divot() {
  translate([x_butt - end_wall/2, 0, divot_cz]) sphere(r = divot_r, $fn = 96);
}

difference() {
  bin_body();
  u_trough(x_butt, x_step, handle_d, axis_z, trough_chamf);
  u_trough(x_step, x_tip,  nose_d,   axis_z, trough_chamf);
  for (sy = [-1, 1]) {
    for (k = [0 : 5]) {
      translate([back_first + k*hole_pitch, sy*row_y, 0]) hex_hole();
      translate([front_first + k*hole_pitch, sy*row_y, 0]) hex_hole();
    }
  }
  pinch();
  divot();
}
