import T from './three.js';
import { Impact } from './impact.js';
import { Parts, canvasTexture, seedRandom } from './geometry.js';
import { horizon } from './horizon.js';
import { fleetModel } from './ships.js';
import { coordinate } from './rules.mjs';

const clamp = (x) => T.MathUtils.clamp(x, 0, 1);
const ease = (v, lo, hi) => T.MathUtils.smoothstep(v, lo, hi);
const axis = new T.Vector3(0, 1, 0);
const range = 232,
  height = 39,
  muzzle = 6;
function trajectory(u) {
  return new T.Vector3(0, (1 - u) * (muzzle + 4 * height * u), -range * u);
}
function tangent(u) {
  return new T.Vector3(0, 4 * height * (1 - 2 * u) - muzzle, -range).normalize();
}

function gunBattery() {
  const base = new Parts(),
    center = new Parts(),
    outer = new Parts();
  base.box(0x425468, 0, -1, 9, 23, 4.4, 13);
  base.cylinder(0x263c50, 0, 1.49, 7.8, 4, 0.76, 32);
  base.cylinder(0x8593a1, 0, 2.58, 7.8, 3.84, 1.62, 8, 0.8);
  base.box(0x1c2833, 0, 2.68, 5.14, 5.33, 1.3, 0.66);
  for (const x of [-1.63, 0, 1.63]) {
    const barrels = x === 0 ? center : outer;
    if (x !== 0) base.box(0xc48d43, x, 3.43, 8, 0.58, 0.078, 1.73);
    for (const [length, z, r, c] of [
      [3.8, 6.1, 0.648, 0x384b5b],
      [3.8, 3.16, 0.489, 0x526778],
      [0.68, 0.95, 0.53, 0x25384b],
      [0.76, 0.38, 0.467, 0x738595],
      [0.042, 0, 0.346, 0x08121e],
    ]) {
      barrels.cylinder(c, x, -z, 0, r, length, 96);
    }
    for (const d of [1.5, 1.64, 4.4, 4.6, 5.55]) barrels.cylinder(0x192935, x, -d, 0, 0.545, 0.082, 24);
  }
  // Deck rail, welded joints, barrel sleeves and flange studs.
  for (let x = -11; x <= 11; x++) {
    base.box(0x222e3c, x, 1.204, 9, 0.019, 0.017, 12.97);
    base.cylinder(0x53677a, x, 1.64, 2.55, 0.041, 0.86, 8);
  }
  for (const y of [1.63, 2.04]) base.rod(0x95a2ab, [-11, y, 2.55], [11, y, 2.55], 0.035);
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 1.63,
      barrel = i === 1 ? center : outer;
    for (const [z, r, c] of [
      [0.1, 0.48, 0x393f44],
      [0.68, 0.481, 0x23282f],
      [1.21, 0.548, 0x647581],
      [2.03, 0.502, 0x636f78],
      [2.08, 0.5, 0x32393e],
      [3.64, 0.51, 0x384455],
      [4.33, 0.655, 0x1a2b38],
      [4.37, 0.665, 0x5c6c77],
    ])
      barrel.cylinder(c, x, -z, 0, r, 0.032, 40);
    for (let j = 0; j < 16; j++) {
      const a = (j * Math.PI) / 8;
      barrel.cylinder(0x9fa7a6, x + Math.cos(a) * 0.586, -4.31, Math.sin(a) * 0.586, 0.042, 0.12, 6);
    }
  }
  return [base, outer, center].map(
    (p) => new T.Mesh(p.finish(), new T.MeshPhongMaterial({ vertexColors: true, shininess: 31 }))
  );
}
function shell() {
  // A turned ogive, copper driving bands and a brushed-steel jacket.
  const profile = [
    [0, -0.75],
    [0.282, -0.75],
    [0.303, -0.705],
    [0.307, -0.54],
    [0.307, 0.35],
    [0.303, 0.46],
    [0.28, 0.64],
    [0.24, 0.81],
    [0.177, 1.01],
    [0.095, 1.197],
    [0.052, 1.26],
    [0, 1.29],
  ];
  const metal = canvasTexture(512, 512, (c) => {
    const rand = seedRandom(828);
    const gradient = c.createLinearGradient(0, 0, 0, 512);
    gradient.addColorStop(0, '#6b7073');
    gradient.addColorStop(0.53, '#39444c');
    gradient.addColorStop(1, '#27313a');
    c.fillStyle = gradient;
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 3400; i++) {
      c.fillStyle = rand() > 0.5 ? '#bbc6d711' : '#10131c21';
      c.fillRect(rand() * 512, rand() * 512, rand() * 53, rand() * 2);
    }
    for (const y of [91, 163, 210, 370, 420]) {
      c.fillStyle = '#10191c';
      c.fillRect(0, y, 512, 3);
    }
    c.fillStyle = '#e4ae51';
    c.fillRect(0, 212, 512, 12);
    c.fillStyle = '#bcc4ba';
    c.font = 'bold 18px monospace';
    for (let j = 0; j < 3; j++) c.fillText('HC   406 MM', 19 + 171 * j, 345);
  });
  const env = canvasTexture(512, 256, (c, w, h) => {
    const gradient = c.createLinearGradient(0, 0, 0, h);
    for (const [u, color] of [
      [0, '#46769a'],
      [0.32, '#c8e8fc'],
      [0.495, '#ffbe7f'],
      [0.505, '#253d54'],
      [1, '#010b11'],
    ])
      gradient.addColorStop(u, color);
    c.fillStyle = gradient;
    c.fillRect(0, 0, w, h);
  });
  env.mapping = T.EquirectangularReflectionMapping;
  const object = new T.Mesh(
    new T.LatheGeometry(
      profile.map(([x, y]) => new T.Vector2(x, y)),
      48
    ),
    new T.MeshPhongMaterial({
      map: metal,
      envMap: env,
      combine: T.MixOperation,
      reflectivity: 0.36,
      side: T.DoubleSide,
      shininess: 61,
      specular: 0x92867a,
    })
  );
  const bands = new Parts();
  for (const y of [-0.625, -0.548]) bands.cylinder(0xc67b3b, 0, y, 0, 0.316, 0.05, 48);
  bands.cylinder(0xb79963, 0, -0.743, 0, 0.281, 0.022, 48);
  object.add(new T.Mesh(bands.finish(), new T.MeshPhongMaterial({ vertexColors: true, shininess: 53 })));
  const tracer = new T.Mesh(
    new T.CircleGeometry(0.159, 32),
    new T.MeshBasicMaterial({ color: 0xffec93, side: T.DoubleSide })
  );
  tracer.rotation.x = Math.PI / 2;
  tracer.position.y = -0.757;
  object.add(tracer);
  return object;
}

function glow() {
  return canvasTexture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, '#fffed7');
    g.addColorStop(0.18, '#fff480e6');
    g.addColorStop(0.38, '#ff861cba');
    g.addColorStop(0.64, '#f7360068');
    g.addColorStop(1, '#ff270000');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}

function plume() {
  return canvasTexture(256, 256, (c) => {
    const rand = seedRandom(41);
    for (let i = 0; i < 250; i++) {
      const x = 128 + (rand() - 0.5) * 155,
        y = 128 + (rand() - 0.5) * 135,
        r = 14 + rand() * 35;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, '#ffffff49');
      g.addColorStop(1, '#ffffff00');
      c.fillStyle = g;
      c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  });
}

// Only the committed public result reaches this scene. There is no enemy
// fleet in the water during the approach or an ordinary hit.
export class ShellCamera {
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(55, 1, 0.06, 1200);
  constructor(ships, noise) {
    const scene = this.scene;
    this.overlay = document.getElementById('flight');
    this.caption = document.getElementById('flightText');
    this.backdrop = horizon(noise);
    scene.add(this.backdrop);
    scene.add(new T.HemisphereLight(0xe8f6ff, 0x445665, 1.6));
    const lamp = new T.DirectionalLight(0xffc690, 2.76);
    lamp.position.set(6, 4, -6);
    scene.add(lamp);
    this.sun = lamp;
    this.flash = new T.PointLight(0xffbf58, 0, 31);
    this.flash.position.set(0.07, muzzle, -1.6);
    scene.add(this.flash);
    const [deck, outer, barrels] = gunBattery();
    this.gun = barrels;
    this.outer = outer;
    barrels.quaternion.setFromUnitVectors(axis, tangent(0));
    this.shell = shell();
    outer.quaternion.copy(barrels.quaternion);
    outer.position.set(0, muzzle, 0);
    for (const gun of [outer, barrels]) {
      gun.material.envMap = this.shell.material.envMap;
      gun.material.combine = T.MixOperation;
      gun.material.reflectivity = 0.17;
      gun.material.specular.setHex(0x55616b);
      gun.material.shininess = 67;
    }
    scene.add(deck, outer, barrels, this.shell);
    this.wrecks = ships.map((geo) => {
      const ship = fleetModel(geo);
      ship.material.color.setHex(0x71585a);
      ship.material.onBeforeCompile = (shader) => {
        shader.vertexShader =
          'varying vec3 worldPoint;\n' +
          shader.vertexShader.replace(
            '#include <project_vertex>',
            '#include <project_vertex>\n worldPoint=(modelMatrix*vec4(transformed,1.)).xyz;'
          );
        shader.fragmentShader =
          'varying vec3 worldPoint;\n' +
          shader.fragmentShader.replace(
            '#include <clipping_planes_fragment>',
            '#include <clipping_planes_fragment>\n if(worldPoint.y<.16*sin(worldPoint.x*2.+worldPoint.z))discard;'
          );
      };
      ship.scale.setScalar(2.38);
      scene.add(ship);
      return ship;
    });
    const flareMap = glow(),
      fogMap = plume();
    const sprite = (map, additive = false) => {
      const s = new T.Sprite(
        new T.SpriteMaterial({
          map,
          transparent: true,
          depthWrite: false,
          blending: additive ? T.AdditiveBlending : T.NormalBlending,
        })
      );
      scene.add(s);
      return s;
    };
    this.muzzle = sprite(flareMap, true);
    this.blast = Array.from({ length: 10 }, (_, i) => {
      const p = sprite(fogMap, true);
      p.material.color.setHex(i < 4 ? 0xffd473 : 0xf34a13);
      return p;
    });
    this.smoke = Array.from({ length: 9 }, (_, i) => {
      const f = sprite(fogMap);
      f.material.color.setHex(i % 2 === 0 ? 0x6c6870 : 0xc3afa1);
      return f;
    });
    this.tracer = sprite(flareMap, true);
    const random = seedRandom(878);
    this.fog = Array.from({ length: 17 }, (_, i) => {
      const puff = sprite(fogMap);
      puff.position.set((random() - 0.5) * 117, random() * 42, -89 - i * 9.83);
      puff.scale.set(78 + random() * 72, 36 + random() * 32, 1);
      puff.material.rotation = (random() - 0.5) * 0.37;
      return puff;
    });
    this.impact = new Impact(scene, range, noise);
  }
  render(renderer, time, shot, elapsed, { flash, shake, quality = 2, night = 0, storm = 0 }) {
    const start = 230,
      since = Math.max(0, elapsed - start),
      after = Math.max(0, (elapsed - shot.impact) / 1000);
    // Briefly slow time at the muzzle. The camera can see the recoil and
    // expanding propellant gases before it catches up with the shell.
    const slow = clamp(since / 248);
    const travel = clamp((since - 248) / (shot.impact - start - 248));
    const u = 0.018 * slow + 0.982 * travel * (0.09 + 1.85 * travel - 0.94 * travel * travel);
    this.sun.intensity = 2.76 - 1.67 * night;
    this.sun.color.setRGB(1 - night * 0.59, 0.566, 0.28 + night * 0.66);
    const c = this.camera;
    c.aspect = renderer.domElement.clientWidth / renderer.domElement.clientHeight;
    const pos = trajectory(u),
      dir = tangent(u),
      follow = ease(u, 0, 0.16),
      dive = ease(u, 0.54, 1);
    const recoil = ease(since, 0, 117) * (1 - ease(since, 121, 455));
    const ignition = elapsed < start ? 0 : Math.exp(-since / 120);
    this.gun.position.set(0, muzzle, 0).addScaledVector(tangent(0), -recoil * 1.2);
    this.muzzle.position.set(0, muzzle, -0.5);
    this.muzzle.scale.setScalar(9 + 2 * ignition);
    this.muzzle.material.opacity = flash ? ignition : 0;
    this.blast.forEach((s, i) => {
      s.visible = !!flash && since > 0 && since < 290;
      if (!s.visible) return;
      const phi = i * 2.4;
      const spread = slow * (i < 4 ? 1.24 : 4.3);
      s.position.set(
        spread * Math.cos(phi),
        muzzle + spread * Math.sin(phi) + 0.76,
        -1.1 - 2.4 * slow - (i % 3) * 0.75
      );
      s.scale.setScalar(1.5 + slow * (5 + (i % 4)));
      s.material.opacity = 0.86 * (1 - ease(since, 18, 248));
      s.material.rotation = phi;
    });
    this.smoke.forEach((s, i) => {
      s.visible = u > 0 && since < 552;
      const expansion = since / 61;
      s.position.set(
        Math.cos(i * 2) * expansion,
        6 + expansion * (0.35 + Math.sin(i) * 0.72),
        -expansion * (i + 2) * 0.108
      );
      s.material.opacity = 0.59 * ease(since, 0, 140) * (1 - ease(since, 250, 552));
      s.scale.setScalar(0.76 + expansion * 1.43);
    });
    this.flash.intensity = flash ? ignition * 190 : 0;
    this.shell.visible = this.tracer.visible = u > 0 && u < 1;
    this.shell.position.copy(pos);
    this.shell.quaternion.setFromUnitVectors(axis, dir);
    this.tracer.position.copy(pos).addScaledVector(dir, -0.82);
    this.tracer.scale.setScalar(1.045);
    this.tracer.material.opacity = 0.74;
    c.position.copy(pos).addScaledVector(dir, -3.4 - 1.35 * follow - 2.15 * dive);
    c.position.x = 5.52 * (1 - follow) + 1.63 * follow + 5 * dive;
    c.position.y += 1.72 + 2.53 * (1 - follow) + dive * 13 + after * 5;
    c.position.z += 4.8 * (1 - follow) + 13 * dive + after * 6;
    const aim = pos.clone().addScaledVector(dir, follow * 1.3 * (1 - dive));
    aim.y += 0.08 * follow + 0.97 * dive + Math.min(3.8, after * 11) - 2.23 * (1 - follow);
    c.lookAt(aim);
    if (shake) {
      c.rotateZ(0.045 * recoil);
      if (shot.result) c.rotateX(0.018 * Math.exp(-after * 8) * Math.sin(after * 68));
    }
    c.fov = 55 + 9 * (1 - follow) + Math.max(0, 0.94 - c.aspect) * 42;
    c.updateProjectionMatrix();
    const result = shot.result;
    this.wrecks.forEach((ship, i) => {
      ship.visible = result?.sunk === i;
      if (!ship.visible) return;
      ship.position.set(0, -after * 1.26, -range);
      ship.rotation.set(0.23 + after * 0.635, 0.38, -0.22 * after);
    });
    this.fog.forEach((s, i) => {
      s.visible = quality >= 2 || (quality === 1 && i % 3 !== 1) || (quality === 0 && i % 2 === 0);
      s.material.color.setRGB(0.68 - night * 0.42, 0.745 - night * 0.391, 0.8 - night * 0.29);
      s.material.opacity = (quality === 0 ? 0.7 : 0.51) * (1 - ease(u, 0.77, 1) * 0.76);
    });
    this.impact.update(c, shot.result, after, quality, night, flash);
    const uniforms = this.backdrop.material.uniforms;
    uniforms.time.value = time;
    if (uniforms.night) {
      uniforms.night.value = night;
      uniforms.storm.value = storm;
      uniforms.quality.value = quality;
    }
    const label =
      coordinate(shot.cell) +
      '  ·  ' +
      (result ? shot.message : elapsed < start ? '主炮发射' : u < 0.42 ? '炮弹追踪' : '穿越雾区');
    if (this.caption.textContent !== label) this.caption.textContent = label;
    renderer.render(this.scene, c);
  }
}
