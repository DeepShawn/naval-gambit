import T from './three.js';
import { seedRandom } from './geometry.js';

// Each quad is stretched along its instantaneous velocity, including the
// change of direction as the falling spray returns to the surface.
const sprayVertex = `
  attribute vec4 launch;
  attribute vec4 scatter;
  uniform float age, incendiary, thinning, night;
  varying float alpha, seed, kind;
  varying vec3 tone;
  varying vec2 coord;
  void main(){
    float t=age-launch.w;
    seed=scatter.x;
    coord=uv*2.-1.;
    kind=scatter.y;
    float ember=step(.82,kind)*incendiary;
    vec3 speed=launch.xyz;
    speed*=mix(vec3(1.,1.,1.),vec3(1.32,.79,1.32),incendiary);
    vec3 start=vec3(scatter.z,0.,scatter.w)*.57;
    float drag=1.06+seed*.85;
    float loft=(1.-exp(-drag*max(0.,t)))/drag;
    vec3 p=start+speed*loft;
    p.y-=16.8*t*t;
    if(t<=0. || p.y<0.){
      gl_Position=vec4(2.,2.,2.,1.);return;
    }
    vec3 v=speed*exp(-drag*t)-vec3(0.,33.6*t,0.);
    vec4 center=modelViewMatrix*vec4(p,1.);
    vec2 axis=normalize((modelViewMatrix*vec4(v,0.)).xy+vec2(.0001));
    vec2 tangent=vec2(-axis.y,axis.x);
    float width=mix(.016+.048*seed,.066+.16*seed,1.-smoothstep(.24,.55,kind));
    width*=thinning*(1.-.58*min(1.,t))*(1.-.42*incendiary);
    float streak=width*(1.1+length(v)*.072)+ember*.26;
    center.xy+=axis*coord.y*streak+tangent*coord.x*width;
    gl_Position=projectionMatrix*center;
    float light=clamp(.19+p.y*.053+dot(normalize(p+.01),vec3(-.22,.1,-.43))+.33*seed,0.,1.);
    vec3 ice=mix(vec3(.18,.30,.39),vec3(.95,.98,1.),light);
    ice*=1.-night*.35;
    vec3 spark=mix(vec3(1.,.25,.03),vec3(1.,.95,.60),seed);
    tone=mix(ice,spark,ember);
    if(incendiary>.5 && ember<.5)tone*=mix(vec3(1.54,.68,.41),vec3(.22,.19,.18),min(1.,age*1.7));
    alpha=(1.-smoothstep(.48,.99,t))*(.42+seed*.5)*mix(1.,.38,incendiary*(1.-ember));
  }
`;
const sprayFragment = `
  varying float alpha,seed,kind;
  varying vec3 tone;
  varying vec2 coord;
  void main(){
    float shape=1.-smoothstep(.28,1.,dot(coord,coord));
    float fleck=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))+seed));
    gl_FragColor=vec4(tone*(.85+.34*fleck),alpha*shape*(.79+.33*fleck));
  }
`;
function spray(uniforms) {
  const random = seedRandom(6276);
  const buffer = new T.InstancedBufferGeometry();
  const quad = new T.PlaneGeometry(2, 2);
  buffer.setIndex(quad.index);
  buffer.setAttribute('position', quad.attributes.position);
  buffer.setAttribute('uv', quad.attributes.uv);
  const launch = [],
    scatter = [];
  // The fastest central jets and the lower, wider crown break up differently.
  const streams = Array.from({ length: 27 }, (_, i) => {
    const a = (2 * Math.PI * (i + random() * 0.8)) / 27;
    const r = i % 3 === 0 ? 1 + random() * 5 : 6 + random() * 14;
    return { a, r, s: 36 - r * 0.91 + random() * 8 };
  });
  for (let i = 0; i < 7400; i++) {
    const { a, r, s } = streams[i % streams.length];
    const kind = random(),
      angle = a + (random() - 0.5) * (0.165 + kind ** 2 * 1.15);
    const v = (0.48 + 0.58 * random()) * r;
    const scatterY = kind > 0.77 ? random() * 1.54 : random() * 0.38 + 0.63;
    const latency = random() ** 2 * 0.193;
    launch.push(Math.cos(angle) * v, s * scatterY * (1 - latency * 2.72), Math.sin(angle) * v, latency);
    scatter.push(random(), kind, Math.cos(a) * random(), Math.sin(a) * random());
  }
  buffer.setAttribute('launch', new T.InstancedBufferAttribute(new Float32Array(launch), 4));
  buffer.setAttribute('scatter', new T.InstancedBufferAttribute(new Float32Array(scatter), 4));
  const mesh = new T.Mesh(
    buffer,
    new T.ShaderMaterial({
      uniforms,
      vertexShader: sprayVertex,
      fragmentShader: sprayFragment,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
    })
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  return mesh;
}

const planeVertex = `
 varying vec2 coord;
 void main(){
   coord=position.xy;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }
`;
const foamShader = `
 uniform sampler2D field;
 uniform float age,incendiary,night,exposure;
 varying vec2 coord;
 float n(vec2 p){return texture2D(field,p/256.).r;}
 void main(){
   float t=age;
   float r=length(coord);
   vec2 u=coord+vec2(.4*t,-.28*t);
   float world=n(u*1.3)+n(u*3.7)*.57+n(u*12.)*.32+n(u*36.)*.13-1.;
   float edge=length(coord+world*.83);
   float front=.32+16.*(1.-exp(-2.3*t));
   float crest=exp(-abs(edge-front)*3.)+.6*exp(-abs(edge-front*.78)*4.);
   float foam=(1.-smoothstep(.1,1.,edge/max(.001,front)))*exp(-1.47*t);
   float fleck=smoothstep(.44,.79,n(u*19.)+.25*world);
   float alpha=clamp(crest*(.54+world)+foam*(.85+world+fleck)+fleck*crest,0.,.94);
   vec3 col=vec3(.75,.89,.95)*(1.-.45*night)+world*.24;
   float shade=exp(-r*r*.023);
   float heat=incendiary*exp(-length(coord*vec2(1.,.72))*.127)*(1.3+world)*exp(-1.8*t);
   vec3 light=vec3(1.56,.43,.04)*heat*exposure;
   col=mix(vec3(.02,.075,.113)+light*1.8,col+light,alpha);
   gl_FragColor=vec4(col,clamp(alpha+.64*shade+heat,0.,.99));
 }
`;

// Bounded ray integration of rising, turbulent fuel and smoke. The volume is
// only present after a confirmed hit, so it contains no hidden ship geometry.
const fireVertex = `
 varying vec3 localPos;
 void main(){
   localPos=position+vec3(0.,7.,0.);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }
`;
const fireShader = `
 uniform highp sampler3D density;
 uniform vec3 eye;
 uniform float age, thinning, exposure;
 varying vec3 localPos;
 float fbm(vec3 p){
   return texture(density,p).r*.55+texture(density,p*2.03).r*.271+
          texture(density,p*4.14).r*.132+texture(density,p*8.4).r*.065;
 }
 void main(){
    vec3 ray=normalize(localPos-eye);
    vec3 farPlane=mix(vec3(-10.,0.,-10.),vec3(10.,14.,10.),step(vec3(0.),ray));
    vec3 travel=(farPlane-localPos)/ray;
    float lengthToExit=min(min(travel.x,travel.y),travel.z);
    float dt=.37*thinning;
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    float k=dt*jitter;
    float grow=1.-exp(-age*13.);
    float size=.46+4.92*grow+1.66*age;
    vec3 center=vec3(1.23*age,1.7+age*5.8,0.);
    vec4 acc=vec4(0.);
    for(int i=0;i<52;i++){
      if(k>lengthToExit||acc.a>.988)break;
      vec3 s=localPos+k*ray;
      vec3 p=s-center;
      p.y*=.92;
      p.xz*=vec2(.87,1.1);
      vec3 u=p/size;
      float r=length(u);
      if(r<1.45){
        vec3 tex=(p+vec3(-age*1.2,-age*5.,0.))*.014;
        tex.xz+=vec2(sin(p.y*.8+age),cos(p.x+age))*.008;
        float turbulence=fbm(tex)-.49;
        float puff=1.-r+1.94*turbulence;
        float a=1.-exp(-dt*max(0.,puff)*3.64);
        float temperature=1.54-age*1.29-r*.65-u.y*.18+1.55*turbulence;
        float emission=smoothstep(.22,.91,temperature);
        float light=clamp(.35+u.y*.39-u.x*.26-u.z*.22+turbulence*.82,0.,1.);
        vec3 soot=mix(vec3(.062,.052,.05),vec3(.51,.496,.465),light);
        vec3 flame=mix(vec3(.66,.074,.008),vec3(1.54,.37,.026),smoothstep(.16,.61,temperature));
        flame=mix(flame,vec3(1.65,1.33,.76),smoothstep(.56,1.06,temperature));
        vec3 col=mix(soot,flame*exposure,emission);
        acc+=vec4(col*a,a)*(1.-acc.a);
      }
      k+=dt;
    }
    gl_FragColor=vec4(acc.rgb/max(.001,acc.a),acc.a*(1.-.68*smoothstep(.65,1.15,age)));
 }
`;

export class Impact {
  constructor(scene, range, field) {
    const rand = seedRandom(8290),
      n = 64;
    const data = Uint8Array.from({ length: n ** 3 }, () => Math.floor(rand() * 256));
    const density = new T.Data3DTexture(data, n, n, n);
    density.format = T.RedFormat;
    density.wrapS = density.wrapT = density.wrapR = T.RepeatWrapping;
    density.magFilter = density.minFilter = T.LinearFilter;
    density.needsUpdate = true;
    this.uniforms = {
      field: { value: field },
      density: { value: density },
      eye: { value: new T.Vector3() },
      age: { value: 0 },
      night: { value: 0 },
      incendiary: { value: 0 },
      thinning: { value: 1 },
      exposure: { value: 1 },
    };
    this.group = new T.Group();
    this.group.position.z = -range;
    scene.add(this.group);
    const material = (vertexShader, fragmentShader) =>
      new T.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
      });
    this.fire = new T.Mesh(new T.BoxGeometry(20, 14, 20), material(fireVertex, fireShader));
    this.fire.position.y = 7;
    this.fire.renderOrder = 5;
    this.surface = new T.Mesh(new T.PlaneGeometry(40, 40), material(planeVertex, foamShader));
    this.surface.rotation.x = -Math.PI / 2;
    this.surface.renderOrder = 3;
    this.drops = spray(this.uniforms);
    this.group.add(this.fire, this.surface, this.drops);
    this.group.visible = false;
  }
  update(camera, result, age, quality, night, flash) {
    this.group.visible = !!result;
    if (!result) return;
    this.fire.visible = result.hit;
    const u = this.uniforms;
    u.eye.value.copy(camera.position).sub(this.group.position);
    u.night.value = night;
    u.exposure.value = flash ? 1 : 0.44;
    u.incendiary.value = Number(result.hit);
    u.age.value = age;
    u.thinning.value = [1.84, 1.26, 1][quality];
    this.drops.geometry.instanceCount = [1900, 4250, 7400][quality];
  }
}
