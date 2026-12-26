import T from './three.js';
import { noiseMap } from './geometry.js';
const metalNoise = noiseMap();

// Local-space texture coordinates make the paint, pitting and water streaks
// stick to the individual part as its mount rolls, turns or recoils.
export function weatherSteel(material, scale = 1, grade = 1) {
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = function (shader, renderer) {
    previous.call(this, shader, renderer);
    shader.uniforms.finishNoise = { value: metalNoise };
    shader.uniforms.finishScale = { value: scale };
    shader.uniforms.wear = { value: grade };
    shader.vertexShader =
      'varying vec3 machined,face;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n machined=position; face=normal;'
      );
    shader.fragmentShader =
      `
      uniform sampler2D finishNoise;
      uniform float finishScale,wear;
      varying vec3 machined,face;
    ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec3 axisN=abs(face);
      vec2 planar=axisN.y>.65?machined.xz:vec2(axisN.x>.65?machined.z:machined.x,machined.y);
      vec2 steel=planar*finishScale;
      vec3 grain=texture2D(finishNoise,steel*.1037).rgb-.5;
      vec3 stain=texture2D(finishNoise,steel*vec2(.008,.005)).rgb-.5;
      vec3 scuff=texture2D(finishNoise,steel*vec2(.0133,.378)).rgb-.5;
      vec3 rivulet=texture2D(finishNoise,steel*vec2(.217,.017)).rgb-.5;
      float tooth=dot(grain,vec3(.32,.21,.24))+stain.g*.31;
      tooth+=mix(rivulet.r*.27,scuff.r*.22,axisN.y);
      float chip=smoothstep(.72,.94,grain.r*.66+scuff.g+stain.b*.54);
      float rust=smoothstep(.53,.82,stain.r+.84*rivulet.b+grain.b*.19);
      diffuseColor.rgb*=max(.18,1.+tooth*wear);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.084,.032),rust*.4*wear);
      diffuseColor.rgb+=chip*vec3(.194,.215,.221)*wear;
    `
      );
  };
  material.customProgramCacheKey = () => previous.toString() + '+weathered';
  return material;
}

// Build a local orthographic depth map for each rigid model once. The table
// can cast shadows across a turret or landing strip without a per-frame pass.
function deckHeight(geo) {
  const w = 512,
    h = 128;
  const depth = new Uint8Array(w * h);
  const a = geo.attributes.position.array;
  const x = (i) => ((a[i] + 5.2) * w) / 10.4 - 0.5;
  const z = (i) => ((a[i + 2] + 1.3) * h) / 2.6 - 0.5;
  for (let i = 0; i < a.length; i += 9) {
    const x0 = x(i),
      x1 = x(i + 3),
      x2 = x(i + 6);
    const z0 = z(i),
      z1 = z(i + 3),
      z2 = z(i + 6);
    const area = (z1 - z2) * (x0 - x2) + (x2 - x1) * (z0 - z2);
    if (Math.abs(area) < 0.002) continue;
    const r = Math.min(w - 1, Math.floor(Math.max(x0, x1, x2)));
    const b = Math.min(h - 1, Math.floor(Math.max(z0, z1, z2)));
    for (let v = Math.max(0, Math.ceil(Math.min(z0, z1, z2))); v <= b; v++) {
      for (let u = Math.max(0, Math.ceil(Math.min(x0, x1, x2))); u <= r; u++) {
        const l = ((z1 - z2) * (u - x2) + (x2 - x1) * (v - z2)) / area;
        const m = ((z2 - z0) * (u - x2) + (x0 - x2) * (v - z2)) / area;
        if (l < 0 || m < 0 || m + l > 1) continue;
        const y = a[i + 1] * l + a[i + 4] * m + a[i + 7] * (1 - l - m);
        depth[u + v * w] = Math.max(depth[u + v * w], Math.min(255, Math.round(y * 62)));
      }
    }
  }
  const map = new T.DataTexture(depth, w, h, T.RedFormat);
  map.minFilter = map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export function coatShip(material, geo) {
  if (!geo.userData.depth) geo.userData.depth = deckHeight(geo);
  weatherSteel(material, 4.2, 1.14);
  const steel = material.onBeforeCompile;
  material.customProgramCacheKey = () => 'deck-occlusion';
  material.onBeforeCompile = function (shader, r) {
    steel.call(this, shader, r);
    shader.uniforms.relief = { value: geo.userData.depth };
    shader.vertexShader =
      'varying vec2 localLight;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n localLight=normalize((vec4(-.42,.0,-1.,0.)*modelMatrix).xz);'
      );
    shader.fragmentShader =
      `
      varying vec2 localLight;
      uniform sampler2D relief;
      float upper(vec2 st,float h){
        return smoothstep(.036,.19,texture2D(relief,st).r*4.113-h);
      }
    ` +
      shader.fragmentShader.replace(
        '#include <alphamap_fragment>',
        `
      vec2 res=1./vec2(10.4,2.6);
      vec2 st=machined.xz*res+.5;
      float y=machined.y;
      float ao=upper(st+vec2(.012,0),y)+upper(st-vec2(.012,0),y)
            +upper(st+vec2(0,.038),y)+upper(st-vec2(0,.038),y);
      float blocked=0.;
      for(int i=1;i<=8;i++){
        float d=float(i*i)*.021;
        blocked=max(blocked,upper(st+d*localLight*res,y+.86*d));
      }
      diffuseColor.rgb*=(1.-.112*ao)*(1.-.6*blocked);
      if(axisN.y>.92){
        float groove=abs(fract(machined.x*2.77)-.5);
        float panel=smoothstep(.48,.496,groove);
        diffuseColor.rgb*=1.-.25*panel;
      }
      diffuseColor.rgb*=.47+.53*smoothstep(.0,.32,y);
      #include <alphamap_fragment>
    `
      );
  };
  return material;
}
