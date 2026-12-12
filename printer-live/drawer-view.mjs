import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

var G = window.DrawerGeometry;

function canvasTex(draw, size) {
  var c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  draw(c.getContext("2d"), size);
  var tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function paperBackground() {
  return canvasTex(function (g, size) {
    g.fillStyle = "#f4efe4";
    g.fillRect(0, 0, size, size);
    var img = g.getImageData(0, 0, size, size);
    var data = img.data;
    for (var i = 0; i < data.length; i += 4) {
      var n = (Math.random() - 0.5) * 16;
      data[i] = Math.max(0, Math.min(255, data[i] + n));
      data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + n * 0.9));
      data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + n * 0.7));
    }
    g.putImageData(img, 0, 0);
    g.strokeStyle = "rgba(90, 70, 45, 0.045)";
    g.lineWidth = 1;
    for (var k = 0; k < 28; k++) {
      var y = Math.random() * size;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(size * 0.3, y + (Math.random() - 0.5) * 6, size * 0.7, y + (Math.random() - 0.5) * 6, size, y);
      g.stroke();
    }
  }, 256);
}

function hatchMap() {
  return canvasTex(function (g, size) {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, size, size);
    g.globalAlpha = 0.22;
    for (var i = 0; i < 46; i++) {
      g.strokeStyle = i % 3 === 0 ? "rgba(255,255,255,0.9)" : "rgba(50, 38, 24, 0.55)";
      g.lineWidth = 1 + (i % 3);
      g.beginPath();
      var y = (i / 46) * size + (Math.random() - 0.5) * 2;
      g.moveTo(0, y);
      g.bezierCurveTo(size * 0.35, y + (Math.random() - 0.5) * 5, size * 0.7, y + (Math.random() - 0.5) * 5, size, y);
      g.stroke();
    }
  }, 128);
}

function toonGradient() {
  var c = document.createElement("canvas");
  c.width = 4;
  c.height = 1;
  var g = c.getContext("2d");
  ["#5e5a55", "#8d8880", "#c4beb4", "#ffffff"].forEach(function (color, i) {
    g.fillStyle = color;
    g.fillRect(i, 0, 1, 1);
  });
  var tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

export function createDrawerView(canvas, hooks) {
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
  var paper = paperBackground();
  var gradient = toonGradient();
  var hatch = hatchMap();
  renderer.setClearColor(0xf4efe4, 1);
  var scene = new THREE.Scene();
  scene.background = paper;
  var camera = new THREE.PerspectiveCamera(38, 1, 0.5, 8000);
  scene.add(new THREE.AmbientLight(0xfff6ea, 0.62));
  var key = new THREE.DirectionalLight(0xfff8f0, 1.05);
  key.position.set(-140, -220, 340);
  scene.add(key);
  var fill = new THREE.DirectionalLight(0xf0e2cc, 0.28);
  fill.position.set(180, 60, 80);
  scene.add(fill);

  var root = new THREE.Group();
  scene.add(root);
  var walls = new THREE.Group();
  var plates = new THREE.Group();
  var joints = new THREE.Group();
  var bins = new THREE.Group();
  var pickers = new THREE.Group();
  root.add(walls, plates, joints, bins, pickers);

  var PASTELS = [0xf0c9a0, 0xb7c9a8, 0xa9c4d4, 0xd4c4de, 0xe8b7b7, 0xead89a];
  function toon(color, map, repeat) {
    var mapped = map;
    if (map && repeat) {
      mapped = map.clone();
      mapped.wrapS = THREE.RepeatWrapping;
      mapped.wrapT = THREE.RepeatWrapping;
      mapped.repeat.set(repeat[0], repeat[1]);
      mapped.needsUpdate = true;
    }
    var mat = new THREE.MeshToonMaterial({ color: color, map: mapped, gradientMap: gradient });
    return mat;
  }
  var wallMat = toon(0xd7b48a, hatch, [3, 2]);
  var backMat = toon(0xc49a6c, hatch, [4, 2]);
  var plateMat = toon(0xf7f1e4, hatch, [4, 3]);
  var jointMat = toon(0xd08948, hatch, [1, 1]);
  var inkMat = new THREE.MeshBasicMaterial({ color: 0x2c241c, side: THREE.BackSide });
  var pencilMat = new THREE.LineBasicMaterial({ color: 0x4e463c });
  var pickMat = new THREE.MeshBasicMaterial({ visible: false });

  var target = new THREE.Vector3();
  // Straight on at the open front (no side yaw), looking down about 25°.
  var HOME_YAW = Math.PI;
  var HOME_PITCH = 25 * Math.PI / 180;
  var home = { yaw: HOME_YAW, pitch: HOME_PITCH, radius: 420 };
  var cam = { yaw: home.yaw, pitch: home.pitch, radius: home.radius };
  var userMoved = false;
  var pointers = {};
  var pinch = null;
  var tap = null;
  var running = true;
  var showJoints = true;
  var model = null;

  function resize() {
    var w = canvas.clientWidth || 320;
    var h = canvas.clientHeight || 320;
    if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) {
      renderer.setSize(w, h, false);
    }
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }

  function applyCamera() {
    var cp = Math.cos(cam.pitch);
    camera.position.set(
      target.x + cam.radius * cp * Math.sin(cam.yaw),
      target.y + cam.radius * cp * Math.cos(cam.yaw),
      target.z + cam.radius * Math.sin(cam.pitch)
    );
    camera.lookAt(target);
  }

  function frameHome() {
    if (!model || !model.ok) return;
    resize();
    var cfg = model.config;
    target.set(cfg.width / 2, cfg.depth * 0.46, Math.max(12, cfg.height * 0.38));
    home.yaw = HOME_YAW;
    home.pitch = HOME_PITCH;
    var pad = 10;
    var corners = [];
    var xs = [-pad, cfg.width + pad];
    var ys = [-pad, cfg.depth + pad];
    var zs = [-6, cfg.height + pad];
    for (var ix = 0; ix < xs.length; ix++) {
      for (var iy = 0; iy < ys.length; iy++) {
        for (var iz = 0; iz < zs.length; iz++) corners.push(new THREE.Vector3(xs[ix], ys[iy], zs[iz]));
      }
    }
    function fits(radius) {
      cam.yaw = HOME_YAW;
      cam.pitch = HOME_PITCH;
      cam.radius = radius;
      applyCamera();
      camera.updateMatrixWorld();
      for (var i = 0; i < corners.length; i++) {
        var p = corners[i].clone().project(camera);
        if (p.z < -1 || p.z > 1 || Math.abs(p.x) > 0.86 || Math.abs(p.y) > 0.82) return false;
      }
      return true;
    }
    var lo = 80;
    var hi = Math.max(cfg.width, cfg.depth, cfg.height) * 6;
    for (var n = 0; n < 18; n++) {
      var mid = (lo + hi) / 2;
      if (fits(mid)) hi = mid;
      else lo = mid;
    }
    home.radius = hi;
    cam.yaw = HOME_YAW;
    cam.pitch = HOME_PITCH;
    cam.radius = home.radius;
    applyCamera();
  }

  function reset() {
    userMoved = false;
    frameHome();
  }

  function clear(group) {
    while (group.children.length) {
      var child = group.children.pop();
      child.traverse(function (obj) {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material && obj.material.userData && obj.material.userData.ephemeral) {
          if (obj.material.map) obj.material.map.dispose();
          obj.material.dispose();
        }
      });
    }
  }

  function outlineGeo(geometry, thickness) {
    var geo = geometry.clone();
    var pos = geo.attributes.position;
    var norm = geo.attributes.normal;
    for (var i = 0; i < pos.count; i++) {
      pos.setXYZ(
        i,
        pos.getX(i) + norm.getX(i) * thickness,
        pos.getY(i) + norm.getY(i) * thickness,
        pos.getZ(i) + norm.getZ(i) * thickness
      );
    }
    return geo;
  }

  function addInk(mesh, thickness) {
    var ink = new THREE.Mesh(outlineGeo(mesh.geometry, thickness), inkMat);
    ink.raycast = function () {};
    mesh.add(ink);
  }

  function addPencilEdges(mesh) {
    var edges = new THREE.EdgesGeometry(mesh.geometry, 28);
    var pos = edges.attributes.position;
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i);
      var y = pos.getY(i);
      var z = pos.getZ(i);
      var j = wobble(x + z, y) * 0.2;
      pos.setXYZ(i, x + j, y + j * 0.3, z);
    }
    var line = new THREE.LineSegments(edges, pencilMat);
    line.raycast = function () {};
    mesh.add(line);
  }

  function box(w, d, h, mat, ink) {
    var mesh = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.4, w), Math.max(0.4, d), Math.max(0.4, h)), mat);
    addInk(mesh, ink == null ? 0.9 : ink);
    addPencilEdges(mesh);
    return mesh;
  }

  function wobble(x, y) {
    return Math.sin(x * 0.17 + y * 0.09) * 0.35 + Math.sin(x * 0.05) * 0.2;
  }

  function addWalls(cfg) {
    var t = 4;
    var W = cfg.width;
    var D = cfg.depth;
    var H = cfg.height;
    function put(mesh, x, y, z) {
      mesh.position.set(x, y, z);
      walls.add(mesh);
    }
    put(box(W, D, t, wallMat), W / 2, D / 2, -t / 2);
    put(box(t, D, H, wallMat), -t / 2, D / 2, H / 2);
    put(box(t, D, H, wallMat), W + t / 2, D / 2, H / 2);
    put(box(W + t * 2, t, H, backMat), W / 2, D + t / 2, H / 2);
  }

  function worldPoly(piece, local, clearance) {
    return local.map(function (p) {
      return [
        clearance + piece.x + piece.w / 2 + p[0],
        clearance + piece.y + piece.d / 2 + p[1]
      ];
    });
  }

  function addJoint(points) {
    if (points.length < 3) return;
    var shape = new THREE.Shape();
    shape.moveTo(points[0][0], points[0][1]);
    for (var i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1]);
    shape.closePath();
    var geo = new THREE.ExtrudeGeometry(shape, { depth: G.PLATE_H, bevelEnabled: false });
    geo.computeVertexNormals();
    var mesh = new THREE.Mesh(geo, jointMat);
    addInk(mesh, 0.45);
    joints.add(mesh);
  }

  function addPencilGrid(plan, clearance) {
    var z = G.PLATE_H + 0.25;
    var seen = {};
    var pts = [];
    function edge(x0, y0, x1, y1) {
      var key = [x0, y0, x1, y1].map(function (n) { return n.toFixed(2); }).join(",");
      var rev = [x1, y1, x0, y0].map(function (n) { return n.toFixed(2); }).join(",");
      if (seen[key] || seen[rev]) return;
      seen[key] = true;
      var lift = wobble(x0, y0);
      pts.push(x0, y0 + lift, z, x1, y1 + lift, z);
    }
    G.fullCells(plan).forEach(function (cell) {
      var x0 = clearance + cell.x;
      var y0 = clearance + cell.y;
      var x1 = x0 + cell.w;
      var y1 = y0 + cell.d;
      edge(x0, y0, x1, y0);
      edge(x1, y0, x1, y1);
      edge(x1, y1, x0, y1);
      edge(x0, y1, x0, y0);
    });
    if (!pts.length) return;
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    plates.add(new THREE.LineSegments(geo, pencilMat));
  }

  function rebuild(next, opts) {
    model = next;
    showJoints = !opts || opts.showJoints !== false;
    clear(walls);
    clear(plates);
    clear(joints);
    clear(bins);
    clear(pickers);
    if (!next || !next.ok) return;
    var cfg = next.config;
    addWalls(cfg);
    var clearance = cfg.clearance;
    next.pieces.forEach(function (piece) {
      var mesh = box(piece.w, piece.d, G.PLATE_H, plateMat, 0.55);
      mesh.position.set(clearance + piece.x + piece.w / 2, clearance + piece.y + piece.d / 2, G.PLATE_H / 2);
      plates.add(mesh);
      var seam = [
        piece.x, piece.y, G.PLATE_H + 0.35,
        piece.x + piece.w, piece.y, G.PLATE_H + 0.35,
        piece.x + piece.w, piece.y + piece.d, G.PLATE_H + 0.35,
        piece.x, piece.y + piece.d, G.PLATE_H + 0.35,
        piece.x, piece.y, G.PLATE_H + 0.35
      ];
      var pts = [];
      for (var i = 0; i < seam.length; i += 3) {
        pts.push(clearance + seam[i], clearance + seam[i + 1], seam[i + 2]);
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
      joints.add(new THREE.Line(geo, pencilMat));
      if (piece.connector.north || piece.connector.east || piece.connector.south || piece.connector.west) {
        G.connectorsFor(piece, cfg.puzzleFit).forEach(function (conn) {
          if (conn.role !== "male") return;
          addJoint(worldPoly(piece, conn.points, clearance));
        });
      }
    });
    joints.visible = showJoints;
    addPencilGrid(next, clearance);
    G.fullCells(next).forEach(function (cell) {
      var x = G.cellIndexX(next, cell);
      var y = G.cellIndexY(next, cell);
      var pick = box(cell.w * 0.96, cell.d * 0.96, 8, pickMat);
      pick.position.set(clearance + cell.x + cell.w / 2, clearance + cell.y + cell.d / 2, 4);
      pick.userData = { kind: "cell", x: x, y: y };
      pickers.add(pick);
    });
    (opts.bins || []).forEach(function (bin, index) {
      var rect = binRect(next, bin);
      if (!rect) return;
      var h = G.heightMm ? G.heightMm(bin) : bin.u * G.UNIT;
      var z0 = (bin.z || 0) * G.UNIT;
      var pastel = PASTELS[index % PASTELS.length];
      var bodyColor = opts.selected === index ? 0xc46b4a : pastel;
      var bodyMat = toon(bodyColor, hatch, [1.5, 1.5]);
      bodyMat.userData.ephemeral = true;
      var body = box(rect.w - 0.8, rect.d - 0.8, Math.max(2, h - 1.2), bodyMat, opts.selected === index ? 1.4 : 0.8);
      body.position.set(clearance + rect.x + rect.w / 2, clearance + rect.y + rect.d / 2, z0 + (h - 1.2) / 2);
      body.userData = { kind: "bin", index: index };
      bins.add(body);
      var lipColor = new THREE.Color(bodyColor).lerp(new THREE.Color(0xfff8ee), 0.42);
      var lipMat = toon(lipColor, null);
      lipMat.userData.ephemeral = true;
      var lip = box(rect.w - 0.3, rect.d - 0.3, 1.4, lipMat, 0.45);
      lip.position.set(body.position.x, body.position.y, z0 + h - 0.7);
      lip.userData = { kind: "bin", index: index };
      bins.add(lip);
    });
    if (!userMoved || (opts && opts.resetCamera)) {
      userMoved = false;
      frameHome();
    } else {
      applyCamera();
    }
    var host = canvas.parentElement;
    if (host) {
      var stacked = (opts.bins || []).filter(function (bin) { return (bin.z || 0) > 0; }).length;
      host.setAttribute("data-ready", "1");
      host.setAttribute("data-bins", String((opts.bins || []).length));
      host.setAttribute("data-stacked", String(stacked));
      host.setAttribute("data-joints", showJoints ? "shown" : "hidden");
    }
  }

  function binRect(plan, bin) {
    var cells = G.fullCells(plan).filter(function (cell) {
      var x = G.cellIndexX(plan, cell);
      var y = G.cellIndexY(plan, cell);
      return x >= bin.x && x < bin.x + bin.w && y >= bin.y && y < bin.y + bin.h;
    });
    if (!cells.length) return null;
    var x0 = Math.min.apply(null, cells.map(function (c) { return c.x; }));
    var y0 = Math.min.apply(null, cells.map(function (c) { return c.y; }));
    var x1 = Math.max.apply(null, cells.map(function (c) { return c.x + c.w; }));
    var y1 = Math.max.apply(null, cells.map(function (c) { return c.y + c.d; }));
    return { x: x0, y: y0, w: x1 - x0, d: y1 - y0 };
  }

  function pick(clientX, clientY) {
    var rect = canvas.getBoundingClientRect();
    var ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    var ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, camera);
    var hits = ray.intersectObjects(bins.children.concat(pickers.children), false);
    if (!hits.length || !hooks.onPick) return;
    hooks.onPick(hits[0].object.userData);
  }

  function pointerCount() { return Object.keys(pointers).length; }

  canvas.addEventListener("pointerdown", function (e) {
    canvas.setPointerCapture(e.pointerId);
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    tap = { x: e.clientX, y: e.clientY, moved: false };
    if (pointerCount() === 2) {
      var ids = Object.keys(pointers);
      var a = pointers[ids[0]];
      var b = pointers[ids[1]];
      pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), radius: cam.radius };
    }
  });
  canvas.addEventListener("pointermove", function (e) {
    if (!pointers[e.pointerId]) return;
    var prev = pointers[e.pointerId];
    var dx = e.clientX - prev.x;
    var dy = e.clientY - prev.y;
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 8) tap.moved = true;
    if (pointerCount() >= 2) {
      userMoved = true;
      var ids = Object.keys(pointers);
      var a = pointers[ids[0]];
      var b = pointers[ids[1]];
      var dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (!pinch) pinch = { dist: dist, radius: cam.radius };
      cam.radius = Math.max(80, Math.min(4000, pinch.radius * (pinch.dist / Math.max(20, dist))));
      applyCamera();
      return;
    }
    // Camera LOCKED to home angle: single-finger drag never orbits.
    // Pinch / wheel zoom only; tap still picks bins/cells.
    cam.yaw = HOME_YAW;
    cam.pitch = HOME_PITCH;
  });
  function endPointer(e) {
    var wasTap = tap && !tap.moved && pointerCount() === 1;
    delete pointers[e.pointerId];
    if (pointerCount() < 2) pinch = null;
    if (wasTap) pick(e.clientX, e.clientY);
    if (!pointerCount()) tap = null;
  }
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);
  canvas.addEventListener("wheel", function (e) {
    e.preventDefault();
    userMoved = true;
    cam.radius = Math.max(80, Math.min(4000, cam.radius * (e.deltaY > 0 ? 1.08 : 0.92)));
    applyCamera();
  }, { passive: false });

  function frame() {
    if (!running) return;
    var before = camera.aspect;
    resize();
    if (!userMoved && model && model.ok && Math.abs(camera.aspect - before) > 0.02) frameHome();
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  frame();

  return {
    update: rebuild,
    reset: reset,
    setJoints: function (on) {
      showJoints = !!on;
      joints.visible = showJoints;
      var host = canvas.parentElement;
      if (host) host.setAttribute("data-joints", showJoints ? "shown" : "hidden");
    },
    dispose: function () {
      running = false;
      paper.dispose();
      hatch.dispose();
      gradient.dispose();
      renderer.dispose();
    }
  };
}
