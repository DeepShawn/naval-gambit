import T from './three.js';

// The translucent column faces the bridge. Its base is in the local coordinate
// frame of the damaged deck, so the flame follows the ship through a swell.
const vertexShader = `
 varying vec2 st;
 void main(){
   st=uv;
   vec4 base=modelViewMatrix*vec4(0.,0.,0.,1.);
   float size=length(modelMatrix[0].xyz);
   base.xy+=(uv-vec2(.31,.06))*vec2(6.84,8.41)*size;
   gl_Position=projectionMatrix*base;
 }
`;
const fragmentShader = `
 varying vec2 st;
 uniform sampler2D field;
 uniform float time,seed,night;
 float n(vec2 p){return texture2D(field,p/256.).r;}
 void main(){
   float h=st.y;
   vec2 p=vec2(st.x-.31-.24*h-h*h*.196,h-.048);
   vec2 u=p*vec2(11.,16.)+vec2(seed-time*.59,-time*2.61);
   float f=.47*n(u)+.281*n(u*1.98)+.16*n(u*4.1)+.089*n(u*8.1);
   float flicker=n(vec2(seed,time*.81));
   float detail=n(u*vec2(7.4,4.9)+f*1.8);
   float swell=n(u*vec2(1.57,1.05)+f*2.);
   f+=.13*(detail-.5);
   p.x+=.045*sin(11.*h+seed-time*1.37)*h+(f-.5)*(.163+.51*h);
   float width=.055+.23*sqrt(h);
   float alpha=smoothstep(.04,.4,f+.16-abs(p.x)/width*.66);
   alpha*=smoothstep(0.,.08,h)*(1.-smoothstep(.24,.98,h));
   float glow=exp(-length(p*vec2(1.,.75))*16.);
   float heat=.817+.27*flicker-length(p*vec2(9.8,6.3))+(f-.5)*1.77+(swell-.5)*.55;
   float rim=smoothstep(.24,.67,f-swell*.285);
   vec3 orange=mix(vec3(.838,.107,.003),vec3(1.52,.992,.32),smoothstep(.19,.86,heat));
   vec3 smoke=vec3(.022,.025,.033)+vec3(.36,.339,.317)*rim*(1.-night*.38)+vec3(.471,.105,.013)*exp(-h*12.);
   vec3 color=mix(smoke,orange,smoothstep(.09,.47,heat))+glow*vec3(.74,.19,.023);
   gl_FragColor=vec4(color,max(glow*.89,alpha)*smoothstep(0.,.05,st.x)*(1.-smoothstep(.86,1.,st.x)));
 }
`;
export function deckFire(sky, seed) {
  const material = new T.ShaderMaterial({
    uniforms: { field: sky.field, time: sky.time, night: sky.night, seed: { value: seed * 17.23 } },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
  });
  const plume = new T.Mesh(new T.PlaneGeometry(), material);
  plume.frustumCulled = false;
  plume.visible = false;
  return plume;
}
