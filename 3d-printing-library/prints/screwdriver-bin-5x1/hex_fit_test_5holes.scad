// hex_fit_test_5holes.scad - quick fit-test strip for 4 mm precision hex bits
// 5 holes at 11.0 mm pitch (same as the 5x1 bin), AF 4.2 / 4.4 / 4.6 / 4.8 / 5.0 mm.
// Hole orientation + 0.8 mm 45 deg top chamfer match screwdriver_bin_5x1.scad (4.6 = current bin size).
$fn = 64;
L = 62; W = 17; H = 12; cr = 2.5;
sizes = [4.2, 4.4, 4.6, 4.8, 5.0];
pitch = 11.0;
hole_y = 1.6;          // holes shifted toward the back, labels on the front top band
depth = 10.0;          // floor = H - depth = 2.0 mm
chamf = 0.8;
label_depth = 0.6;
eps = 0.01;

module rrect(l, w, r) { offset(r = r) square([l - 2*r, w - 2*r], center = true); }

module hex_hole(af) {
  cd = af / cos(30);
  ccd = (af + 2*chamf) / cos(30);
  translate([0, 0, H - depth]) cylinder(d = cd, h = depth + 1, $fn = 6);
  translate([0, 0, H - chamf]) cylinder(d1 = cd, d2 = ccd, h = chamf + eps, $fn = 6);
  translate([0, 0, H]) cylinder(d = ccd, h = 1, $fn = 6);
}

difference() {
  linear_extrude(H) rrect(L, W, cr);
  for (k = [0 : len(sizes) - 1])
    translate([(k - 2) * pitch, hole_y, 0]) hex_hole(sizes[k]);
  // debossed labels on top, front band
  for (k = [0 : len(sizes) - 1])
    translate([(k - 2) * pitch, -W/2 + 2.9, H - label_depth])
      linear_extrude(label_depth + 1)
        text(str(floor(sizes[k]), ".", round((sizes[k]-floor(sizes[k]))*10)), size = 3.4, font = "DejaVu Sans:style=Bold", halign = "center", valign = "center");
}
