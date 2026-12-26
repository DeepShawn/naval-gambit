import T from './three.js';
import { Parts, canvasTexture } from './geometry.js';
import { SIZE, SHIPS, inside, cells, perimeter } from './rules.mjs';
import { HIT, SUNK, MISS, key } from './battle.mjs';
import { weatherSteel } from './steel.js';
import { fleetModel } from './ships.js';

const half = SIZE / 2;
const plan = `
  varying vec2 p;
  void main() {
    p = vec2(uv.x,1.-uv.y)*10.;
    gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;
const water = `
  varying vec2 p;
  uniform sampler2D noiseTex, chartData;
  uniform vec2 target,focus;
  uniform float clock, obscured, quality;
  uniform vec4 hulls[5];
  float noise(vec2 x) {
    vec2 i=floor(x), f=fract(x);
    return texture2D(noiseTex,(i+f*f*(3.-2.*f)+.5)/256.).r;
  }
  float wave(vec2 q){
    return texture2D(noiseTex, q/256.).g;
  }
  void main(){
    vec2 q = p+vec2(35.,12.);
    float t=clock*.24;
    float sea = .52*noise(q*.56)+.25*noise(q*1.2)+.15*noise(q*2.3)+.08*noise(q*4.6);
    vec2 rip = q*vec2(6.8,25.);
    float texture1 = wave(rip+vec2(t,t*.8))*.45+wave(rip*2.16-vec2(t,t*1.7))*.33
                    +wave(rip*3.81+t)*.22;
    float edge = min(min(p.x,p.y),min(10.-p.x,10.-p.y));
    vec3 col = mix(vec3(.009,.085,.151),vec3(.035,.267,.36),sea);
    col += vec3(.08,.14,.164)*(texture1-.44);
    col += vec3(.02,.051,.057)*pow(1.-clamp(edge*.245,0.,1.),2.);
    // Sparse, fixed depth contours, independent of fleet data.
    float contours = (noise(q*.45)*.57+noise(q*.94)*.25+noise(q*1.75)*.13+noise(q*3.6)*.05)*11.;
    float iso=abs(fract(contours)-.5)/max(.001,fwidth(contours));
    col += vec3(.018,.134,.15)*(1.-smoothstep(.15,.97,iso))*smoothstep(.5,1.05,length(p-5.)*.17);
    col += vec3(.045,.18,.218)*smoothstep(.69,.92,texture1);
    // Low-angle reflections on the miniature sea. Each hull is either
    // friendly or an already announced wreck.
    vec2 leeway=p*vec2(4.1,11.8)+.64*noise(p*2.1+t);
    float a=noise(leeway+vec2(t,-1.3*t));
    float b=wave(leeway*1.28+vec2(-t,.4*t)+a);
    float c=wave(leeway*3.72+vec2(2.*t,1.1*t)+b);
    float comb=.39*a+.32*b+.29*c;
    float sun=exp(-.84*abs((p.x-3.)+.19*p.y+(a-.5)*1.5));
    float sparkle=smoothstep(.55,.84,comb);
    col*=vec3(.91,1.03,.96)*(.87+.34*comb);
    col+=vec3(.37,.51,.525)*sparkle*.36;
    col+=vec3(.38,.275,.17)*sun*(.24+sparkle)*exp(-p.y*.25);
    for(int i=0;i<5;i++){
      vec4 vessel=hulls[i];
      if(vessel.z<.01)continue;
      vec2 diff=p-vessel.xy;
      vec2 uv=vessel.w<.5?diff:vec2(-diff.y,diff.x);
      float x=uv.x/vessel.z;
      float narrow=smoothstep(.13,.51,x)+smoothstep(.3,.58,-x)*.42;
      float waterline=.31*(1.-narrow)+.072*(comb-.45);
      float edge=abs(uv.y)-waterline;
      float shadow=exp(-max(0.,edge)*7.1)*(1.-smoothstep(.43,.56,abs(x)));
      col*=1.-.55*shadow;
      float wash=exp(-abs(edge)*16.)*(1.-smoothstep(.427,.53,abs(x)));
      float flecks=smoothstep(.35,.75,comb+texture1*.21);
      col+=vec3(.56,.684,.72)*wash*flecks*(.63+.37*narrow);
    }
    vec4 data=texture2D(chartData,(floor(p)+.5)/10.);
    vec2 local=fract(p)-.5;
    float radius=length(local);
    if(data.a>.0){
      float stripe=1.-smoothstep(.12,.21,abs(fract(4.*(p.x+p.y))-.5));
      float inner=1.-smoothstep(.396,.49,max(abs(local.x),abs(local.y)));
      vec3 amber=vec3(1.,.622,.205);
      col=mix(col,amber,(.083+.22*stripe)*inner);
      if(data.a>.8)col=mix(col,vec3(.93,.19,.063),.54);
    }
    if(obscured>.5) {
      float drift = noise(q*.54+t*.25);
      float mid=noise(q*1.36-t*.24+drift);
      float fog = .5*drift+.29*mid+.21*noise(q*3.23+t*.41+mid);
      if(quality>.5)fog+=.108*(noise(q*7.2+fog-t*.13)-.5);
      float gap = data.b*(1.-smoothstep(.39,.68,radius+fog*.27-.14));
      vec3 bank=mix(vec3(.162,.234,.279),vec3(.636,.703,.73),smoothstep(.24,.82,fog));
      bank+=.14*(mid-noise(q*1.36-t*.24+drift-.225));
      col=mix(col,bank,(.25+.61*fog)*(1.-gap));
    }
    vec2 axis=abs(floor(p)-focus);
    if(focus.x>=0.&&min(axis.x,axis.y)<.25){
      col+=vec3(.041,.176,.196)*(max(axis.x,axis.y)<.25?.93:.49);
      if(max(axis.x,axis.y)<.25)col+=vec3(.14,.72,.78)*smoothstep(.41,.47,max(abs(local.x),abs(local.y)));
    }
    vec2 d=abs(fract(p+.5)-.5), pix=fwidth(p);
    vec2 dist=d/max(vec2(.0001),pix);
    float grid=1.-smoothstep(.12,1.04,min(dist.x,dist.y));
    float crosses=(1.-smoothstep(.032,.065,max(d.x,d.y)))*(1.-smoothstep(.32,1.12,min(dist.x,dist.y)));
    col=mix(col,vec3(.49,.8,.866),grid*.61);
    col=mix(col,vec3(.65,.935,1.),crosses*.65);
    float outer = edge/max(pix.x,pix.y);
    col+=vec3(.04,.22,.24)*exp(-outer*.22);
    col=mix(col,vec3(.445,.932,.99),1.-smoothstep(.65,1.7,outer));
    if(data.r>.5){
      col=mix(col,vec3(.76,.934,.95),(1.-smoothstep(.075,.124,radius))*.97);
      col+=vec3(.22,.338,.364)*(1.-smoothstep(.0,.026,abs(radius-.188)));
    }
    if(data.g>.5) col+=vec3(.99,.21,.016)*exp(-radius*4.6);
    if(data.b>.5) col=mix(col,vec3(.29,.099,.057),.331);
    if(distance(floor(p),target)<.1){
      vec2 m=abs(local);
      float bars=1.-smoothstep(.012,.038,min(m.x,m.y));
      float ring=1.-smoothstep(.014,.041,abs(radius-.316));
      float box=1.-smoothstep(.02,.06,.5-max(m.x,m.y));
      col=mix(col,vec3(1.,.49,.07),.32);
      col=mix(col,vec3(1.,.89,.51),max(box,max(ring,bars*smoothstep(.1,.21,radius))));
    }
    gl_FragColor=vec4(col,1.);
  }
`;
const fires = `
 varying vec2 p;
 uniform float clock;
 uniform sampler2D chartData,noiseTex;
 void main(){
   vec4 data=texture2D(chartData,(floor(p)+.5)/10.);
   if(data.g<.5 && data.b<.5)discard;
   vec2 q=fract(p)-.5;
   if(data.b>.5){
      // Leave the wreck visible underneath the radio confirmation marks.
      q=(q-vec2(.318,.319))*1.89;
      float d=abs(abs(q.x)-abs(q.y));
      float a=(1.-smoothstep(.032,.089,d))*(1.-smoothstep(.19,.31,length(q)));
      gl_FragColor=vec4(1.,.58,.322,a*.99);return;
   }
   // Flow is clipped to the hit cell, even in a strong crosswind.
   vec2 flow=p*vec2(6.3,4.2)+vec2(-clock*.57,clock*2.71);
   float a=texture2D(noiseTex,flow/256.).g;
   float b=texture2D(noiseTex,(flow*2.43+a)/256.).b;
   float c=texture2D(noiseTex,(flow*4.3+b)/256.).r;
   float g=texture2D(noiseTex,(flow*8.2-c)/256.).b;
   float eddy=.37*a+.29*b+.22*c+.12*g-.5;
   float lift=.16-q.y;
   float drift=q.x+eddy*.19-lift*lift*.29;
   float radius=length(vec2(drift*1.23,(lift-.063)*1.007));
   float heat=1.01-radius*3.23+eddy*1.39+(b-.5)*.23;
   vec3 col=mix(vec3(.68,.067,.006),vec3(1.3,.47,.018),smoothstep(.12,.65,heat));
   col=mix(col,vec3(1.5,1.26,.62),smoothstep(.65,1.04,heat));
   float soot=(1.-smoothstep(.08,.39,abs(drift-eddy*.27)))*smoothstep(.21,.43,lift)*(.84+eddy);
   float cut=1.-smoothstep(.36,.49,max(abs(q.x),abs(q.y)));
   float flame=smoothstep(-.08,.24,heat);
   gl_FragColor=vec4(mix(vec3(.088,.097,.114)+eddy*.29,col,flame),cut*max(flame,soot));
 }
`;
const highlight = `
  varying vec2 p;
  uniform vec2 span;
  uniform vec3 tint;
  void main(){
    vec2 q = p*.1*span;
    vec2 dist = min(q,span-q);
    float d = min(dist.x,dist.y);
    float width = max(.001,fwidth(d));
    float frame = 1.-smoothstep(.018,.018+width,abs(d-.04));
    float corner = step(max(dist.x,dist.y),.21)*(1.-smoothstep(.04,.04+width,abs(d-.044)));
    vec3 col = tint + (frame + corner)*.27;
    float stripes=step(.7,tint.r)*(1.-smoothstep(.16,.26,abs(fract((q.x+q.y)*4.)-.5)));
    gl_FragColor=vec4(col,.18+.29*exp(-d*9.)+.51*frame+.76*corner+.36*stripes);
  }
`;

function flat(width, depth, material, y) {
  const mesh = new T.Mesh(new T.PlaneGeometry(width, depth), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  return mesh;
}
function caseGeometry() {
  const b = new Parts();
  function oct(w, d, r) {
    return [
      [-w + r, -d],
      [w - r, -d],
      [w, -d + r],
      [w, d - r],
      [w - r, d],
      [-w + r, d],
      [-w, d - r],
      [-w, -d + r],
    ];
  }
  b.loft(
    [
      [-0.62, oct(6.12, 5.87, 0.4)],
      [-0.32, oct(6.13, 5.87, 0.4), 0x0e1721],
      [-0.26, oct(6.12, 5.87, 0.4), 0x4a606d],
      [-0.13, oct(6.04, 5.82, 0.33), 0x182a36],
      [-0.075, oct(6.04, 5.82, 0.33), 0x546775],
      [-0.054, oct(5.96, 5.75, 0.33), 0x304151],
      [-0.04, oct(5.75, 5.585, 0.23), 0x182635],
      [-0.028, oct(5.68, 5.535, 0.21), 0x637986],
      [-0.014, oct(5.6, 5.49, 0.2), 0x222c2e],
    ],
    0x182426
  );
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      b.box(0x0e1b23, 5.834 * sign, -0.034, (j - 1) * 3.55, 0.128, 0.06, 3.13);
    }
    for (const end of [-1, 1]) {
      b.cylinder(0x0b1822, 5.67 * sign, -0.012, 5.39 * end, 0.11, 0.058);
      b.cylinder(0x8797a0, 5.67 * sign, 0.016, 5.39 * end, 0.069, 0.035, 8);
      b.box(0x122539, 5.67 * sign, 0.036, 5.39 * end, 0.095, 0.01, 0.023, 0, sign * 0.73 * end);
    }
  }
  return b.finish();
}
function createMarkings(narrow) {
  const dim = narrow ? 1024 : 2048;
  const tex = canvasTexture(dim, dim, (c, w, h) => {
    c.scale(w / 12, h / 12);
    c.translate(6, 6);
    c.fillStyle = '#d4eee9';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'bold 50px Arial, sans-serif';
    const sx = narrow ? 0.0085 : 0.0063,
      sy = narrow ? 0.00865 : 0.0076;
    c.save();
    c.scale(sx, sy);
    for (let i = 0; i < SIZE; i++) {
      c.fillText(String.fromCharCode(65 + i), (i - 4.5) / sx, -5.25 / sy);
      c.fillText(String(i + 1), -5.316 / sx, (i - 4.47) / sy);
    }
    c.restore();
    for (const side of [-1, 1]) {
      c.fillStyle = '#326275';
      for (let i = 0; i <= 50; i++) {
        const t = i * 0.2 - 5;
        const tick = i % 5 === 0 ? 0.166 : 0.07;
        c.fillRect(t - 0.009, 5.07 * side, 0.018, side * tick);
        c.fillRect(5.07 * side, t - 0.009, side * tick, 0.018);
      }
      for (const edge of [-1, 1]) {
        c.fillStyle = '#83ffff';
        c.fillRect(5.015 * side, 5.015 * edge, -side * 0.35, -edge * 0.047);
        c.fillRect(5.015 * side, 5.015 * edge, -side * 0.047, -edge * 0.35);
      }
      c.shadowColor = '#04dfff';
      c.shadowBlur = 24;
      c.fillStyle = '#abede7';
      for (let j = 0; j < 3; j++) c.fillRect(side * 5.834 - 0.028, (j - 1) * 3.55 - 1.34, 0.056, 2.68);
      c.fillRect(-1.83, side * 5.638, 3.66, 0.031);
      c.shadowBlur = 0;
      for (let j = 0; j < 5; j++) c.fillRect(side * (2.025 + j * 0.097), 5.614, 0.049, 0.087);
      c.fillStyle = '#5695a5';
      for (let j = 0; j < 23; j++) c.fillRect((2.86 + j * 0.089) * side, 5.32, 0.026, 0.085);
    }
  });
  tex.anisotropy = 4;
  return tex;
}
// A single cached atlas lets us magnify the two active coordinates
// without redrawing or uploading the large chart texture on pointermove.
function axisLabels() {
  const atlas = canvasTexture(128 * SIZE, 256, (c, w, h) => {
    c.fillStyle = '#11535e';
    c.fillRect(0, 0, w, h);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#ddffff';
    c.font = 'bold 114px Arial, sans-serif';
    for (let i = 0; i < SIZE; i++) {
      c.fillText(String.fromCharCode(65 + i), i * 128 + 64, 70);
      c.fillText(String(i + 1), i * 128 + 64, 198, 112);
    }
  });
  atlas.repeat.set(1 / SIZE, 0.5);
  return [atlas, atlas.clone()].map((map, i) => {
    map.offset.y = i === 0 ? 0.5 : 0;
    const plaque = flat(0.64, 0.502, new T.MeshBasicMaterial({ map }), 0.017);
    plaque.visible = false;
    return plaque;
  });
}
function contactTexture() {
  return canvasTexture(256, 96, (c) => {
    c.translate(128, 48);
    c.scale(125, 46);
    const g = c.createRadialGradient(0, 0, 0.07, 0, 0, 1);
    g.addColorStop(0, '#000f18fc');
    g.addColorStop(0.61, '#000812d9');
    g.addColorStop(0.83, '#000b156b');
    g.addColorStop(1, '#001b2800');
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
  });
}
export class Chart {
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(50, 1, 0.1, 130);
  zoom = 1;
  offset = new T.Vector2();
  ray = new T.Raycaster();
  floor = new T.Plane(new T.Vector3(0, 1, 0), 0);
  constructor(ships, noise, area) {
    this.area = area;
    this.scene.add(new T.HemisphereLight(0xd9edff, 0x314356, 1.41));
    const light = new T.DirectionalLight(0xffe7c3, 2.18);
    light.position.set(-5, 10, -6);
    const fill = new T.DirectionalLight(0x91ccf8, 0.88);
    fill.position.set(7, 4, 2);
    this.scene.add(light, fill);
    this.scene.add(
      new T.Mesh(
        caseGeometry(),
        weatherSteel(
          new T.MeshPhongMaterial({
            vertexColors: true,
            side: T.DoubleSide,
            specular: 0x31404a,
            shininess: 40,
          }),
          2.1,
          0.94
        )
      )
    );
    this.labels = flat(12, 12, new T.MeshBasicMaterial({ transparent: true, depthWrite: false }), 0.009);
    this.marks = new T.DataTexture(new Uint8Array(400), 10, 10);
    this.water = flat(
      10,
      10,
      new T.ShaderMaterial({
        uniforms: {
          chartData: { value: this.marks },
          hulls: { value: SHIPS.map(() => new T.Vector4()) },
          quality: { value: 2 },
          target: { value: new T.Vector2(-1, -1) },
          focus: { value: new T.Vector2(-1, -1) },
          clock: { value: 0 },
          noiseTex: { value: noise },
          obscured: { value: 0 },
        },
        vertexShader: plan,
        fragmentShader: water,
      }),
      0
    );
    this.fire = flat(
      10,
      10,
      new T.ShaderMaterial({
        uniforms: this.water.material.uniforms,
        vertexShader: plan,
        fragmentShader: fires,
        depthTest: false,
        depthWrite: false,
        transparent: true,
      }),
      0.18
    );
    this.fire.renderOrder = 6;
    this.axis = axisLabels();
    this.scene.add(this.labels, this.water, this.fire, ...this.axis);
    const shadow = new T.MeshBasicMaterial({ map: contactTexture(), transparent: true, depthWrite: false });
    this.fleet = ships.map((geometry, i) => {
      const root = new T.Group(),
        ship = fleetModel(geometry);
      const s = (SHIPS[i].length - 0.18) / 10;
      ship.scale.set(s, s * 0.8, [0.473, 0.425, 0.417, 0.417, 0.325][i]);
      const shade = flat(SHIPS[i].length * 1.21, 1.35, shadow, 0.014);
      shade.position.x = 0.036;
      shade.position.z = 0.155;
      shade.renderOrder = 2;
      root.add(shade, ship);
      return root;
    });
    this.selection = flat(
      1,
      1,
      new T.ShaderMaterial({
        uniforms: { span: { value: new T.Vector2() }, tint: { value: new T.Vector3() } },
        vertexShader: plan,
        fragmentShader: highlight,
        transparent: true,
        depthWrite: false,
      }),
      0.009
    );
    this.selection.renderOrder = 1;
    this.scene.add(this.selection);
  }
  update(state) {
    const { fleet, selected, preview, enemy, locked } = state;
    const invalid = !!preview?.error;
    this.water.material.uniforms.obscured.value = Number(enemy);
    this.selection.visible = !locked && !enemy && !!(preview || fleet[selected]);
    const intel = enemy ? state.away : state.home;
    const texels = this.marks.image.data;
    texels.fill(0);
    if (!locked && !enemy && preview) {
      fleet.forEach((p, i) => {
        if (i === selected || !p) return;
        const line = cells(i, p);
        for (const c of [...line, ...perimeter(line)]) texels[4 * key(c) + 3] = 127;
      });
      for (const c of cells(selected, preview.pose)) {
        if (inside(c) && texels[4 * key(c) + 3]) texels[4 * key(c) + 3] = 255;
      }
    }
    if (intel)
      intel.marks.forEach((m, k) => {
        if (m === MISS) texels[4 * k] = 255;
        if (m === HIT) texels[4 * k + 1] = 255;
        if (m === SUNK) texels[4 * k + 2] = 255;
      });
    this.fire.visible = !!intel?.hits;
    this.marks.needsUpdate = true;
    const c = enemy && state.target;
    this.water.material.uniforms.target.value.set(c ? c.x : -1, c ? c.y : -1);
    this.emphasize();
    this.fleet.forEach((group, i) => {
      const sunk = !!intel?.wrecks[i];
      group.visible = enemy ? sunk : !!(fleet[i] || (selected === i && preview));
      if (group.visible && !group.parent) this.scene.add(group);
      if (!group.visible) group.removeFromParent();
      const hull = this.water.material.uniforms.hulls.value[i];
      hull.set(0, 0, 0, 0);
      if (!group.visible) return;
      const chosen = selected === i,
        dragging = chosen && preview;
      const p = enemy ? intel.wrecks[i] : dragging ? preview.pose : fleet[i];
      const len = SHIPS[i].length,
        w = p.vertical ? 1 : len,
        h = p.vertical ? len : 1;
      const x = p.x - half + w / 2,
        z = p.y - half + h / 2;
      group.position.set(x, 0.02, z);
      if (!dragging) hull.set(x + half, z + half, len, Number(p.vertical));
      group.rotation.y = p.vertical ? Math.PI * 0.5 : 0;
      const ship = group.children[1];
      ship.position.y = sunk ? -0.042 : dragging ? 0.039 : 0;
      group.userData.lift = dragging ? preview.lift : 0;
      group.userData.anchor = [x, z];

      group.userData.bobbing = !sunk && !dragging;
      ship.rotation.x = sunk ? 0.47 : 0;
      ship.rotation.z = sunk ? -0.055 : 0;
      ship.material.color.setHex(sunk ? 0xc5a699 : 0xffffff);
      ship.material.emissive.setHex(!chosen || locked ? 0 : invalid ? 0x872323 : 0x001b22);
      if (chosen) {
        this.selection.position.set(x, 0.009, z);
        this.selection.scale.set(w, h, 1);
        this.selection.material.uniforms.span.value.set(w, h);
        this.selection.material.uniforms.tint.value.set(...(invalid ? [1, 0.166, 0.12] : [0.01, 0.91, 1]));
      }
    });
  }
  point(cell) {
    const u = this.water.material.uniforms.focus.value;
    u.set(cell?.x ?? -1, cell?.y ?? -1);
    this.emphasize();
  }
  emphasize() {
    const { focus, target } = this.water.material.uniforms;
    const { x, y } = focus.value.x >= 0 ? focus.value : target.value;
    const [column, row] = this.axis;
    column.visible = row.visible = x >= 0;
    if (x < 0) return;
    column.material.map.offset.x = x / SIZE;
    row.material.map.offset.x = y / SIZE;
    column.position.set(x - 4.5, 0.017, -5.25);
    row.position.set(-5.316, 0.017, y - 4.47);
  }
  reject(i) {
    this.fleet[i].userData.rejected = performance.now();
  }
  resize(width, height, target) {
    this.width = width;
    this.height = height;
    this.rect = this.area.getBoundingClientRect();
    const narrow = this.rect.width < 540;
    // Under a perspective projection, the farthest row is the limiting
    // touch target. Keep the 1.8 m eye height. Reduce perspective and
    // crop the ornamental rim first, always retaining the coordinate strip.
    const r = this.rect;
    const rise = (1.8 * 12) / 1.4;
    const desiredTilt = T.MathUtils.degToRad(15);
    const limit = Math.min((r.height / (target * 11.12) - 1) / 10, (r.width / (target * 11.68) - 1) / 5);
    this.tilt = T.MathUtils.clamp(limit * rise, T.MathUtils.degToRad(3), desiredTilt);
    const k = (Math.sin(this.tilt) * Math.cos(this.tilt)) / rise;
    this.horizontal = Math.min(
      r.height / 9.08,
      Math.max(r.width / (narrow ? 12.42 : 12.7), Math.min(r.width / 11.68, target * (1 + 5 * k)))
    );
    this.depth = T.MathUtils.clamp(r.height / (target * (1 + 10 * k)), 11.12, 11.79);
    if (this.narrow !== narrow) {
      this.narrow = narrow;
      this.labels.material.map?.dispose();
      this.labels.material.map = createMarkings(narrow);
      this.labels.material.needsUpdate = true;
    }
    this.resetZoom();
  }
  resetZoom() {
    this.point(null);
    this.zoom = 1;
    this.offset.set(0, 0);
  }
  magnify(factor, x, y) {
    const old = this.zoom,
      r = this.rect;
    this.zoom = T.MathUtils.clamp(old * factor, 1, 2.5);
    const delta = 1 - this.zoom / old;
    this.offset.x += delta * (x - r.left - r.width / 2 - this.offset.x);
    this.offset.y += delta * (y - r.top - r.height / 2 - this.offset.y);
    this.clampOffset();
  }
  clampOffset() {
    const r = this.rect;
    const limitX = (r.width * (this.zoom - 1)) / 2,
      limitY = (r.height * (this.zoom - 1)) / 2;
    this.offset.clamp(new T.Vector2(-limitX, -limitY), new T.Vector2(limitX, limitY));
  }
  // Perspective projected onto the measured slot in the HUD. Moving the optical
  // centre keeps the ship and pointer projections identical even off-centre.
  project(transition) {
    const r = this.rect,
      width = this.width,
      height = this.height;
    const cos = Math.cos(this.tilt);
    const distance = (1.8 * 12) / 1.4 / cos;
    const sizeX = this.horizontal;
    const a = this.tilt + transition * 0.76;
    const zoom = 1 + (this.zoom - 1) * (1 - transition);
    const k = Math.sin(a) / distance;
    const yScale = (r.height * (1 - (k * 5.86) ** 2)) / this.depth / cos;
    const cam = this.camera;
    cam.position.set(0, Math.cos(a) * distance, Math.sin(a) * distance);
    cam.lookAt(0, 0, 0);
    cam.aspect = width / height;
    const angle = 2 * Math.atan(height / (2 * distance * sizeX));
    cam.fov = T.MathUtils.clamp(T.MathUtils.radToDeg(angle), 45, 75);
    cam.zoom = (zoom * Math.tan(T.MathUtils.degToRad(cam.fov) / 2)) / Math.tan(angle / 2);
    cam.updateProjectionMatrix();
    const m = cam.projectionMatrix.elements;
    m[5] *= yScale / sizeX;
    m[8] = 1 - (2 * (r.left + r.width * 0.5 + this.offset.x * (1 - transition))) / width;
    m[9] =
      (2 *
        (r.top +
          r.height * 0.5 -
          k * r.height * 2.93 * zoom +
          this.offset.y * (1 - transition) +
          height * transition * 0.93)) /
        height -
      1;
    m[8] += (this.shake || 0) * 0.015;
    m[9] += (this.shake || 0) * 0.009;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    cam.updateMatrixWorld(true);
  }
  cell(x, y, allowOutside = false) {
    if (!allowOutside && !this.contains(x, y)) return null;
    this.ray.setFromCamera(new T.Vector2((2 * x) / this.width - 1, 1 - (2 * y) / this.height), this.camera);
    const p = this.ray.ray.intersectPlane(this.floor, new T.Vector3());
    if (!p) return null;
    const cell = { x: Math.floor(p.x + half), y: Math.floor(p.z + half) };
    return allowOutside || inside(cell) ? cell : null;
  }
  contains(x, y) {
    const r = this.rect;
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }
  render(renderer, time, transition) {
    this.water.material.uniforms.clock.value = time;
    this.fleet.forEach((g, i) => {
      if (!g.visible || !g.userData.bobbing) return;
      const ship = g.children[1];
      ship.position.y = 0.012 + 0.009 * Math.cos(time * 1.31 + i * 4.8);
      ship.rotation.x = 0.027 * Math.sin(time * 1.12 + i * 2.37);
      ship.rotation.z = 0.007 * Math.cos(time * 0.83 + i * 1.7);
    });
    this.project(transition);
    const now = performance.now();
    for (const group of this.fleet) {
      if (!group.visible) continue;
      const { anchor, lift, rejected } = group.userData;
      group.position.set(anchor[0], 0.02, anchor[1]);
      // Only the raised model moves with the finger. The snap outline,
      // cell labels, validation and actual drop all use the same ray.
      if (lift) {
        const q = group.position.clone().project(this.camera);
        q.y += (2 * lift) / this.height;
        group.position.copy(q.unproject(this.camera));
      }
      if (rejected && now - rejected < 270) {
        const t = (now - rejected) / 270;
        group.position.x += Math.sin(6 * Math.PI * t) * 0.14 * (1 - t);
      }
    }
    renderer.clearDepth();
    if (this.zoom > 1 && transition === 0) {
      const r = this.rect;
      renderer.setScissor(r.left, this.height - r.bottom, r.width, r.height);
      renderer.setScissorTest(true);
    }
    renderer.render(this.scene, this.camera);
    renderer.setScissorTest(false);
  }
}
