import T from './three.js';

// The translucent column faces the bridge. Its base is in the local coordinate
// frame of the damaged deck, so the flame follows the ship through a swell.
const vertexShader = `
 varying vec2 st;
 void main(){
   st=uv;
   vec4 base=modelViewMatrix*vec4(0.,0.,0.,1.);
   float size=length(modelMatrix[0].xyz);
   base.xy+=(uv-vec2(.31,.06))*vec2(5.4,6.8)*size;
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
   vec2 p=vec2(st.x-.31-h*h*.38,h-.046);
   vec2 u=p*vec2(11.,16.)+vec2(seed-time*.59,-time*2.61);
   float f=.54*n(u)+.27*n(u*1.98)+.13*n(u*4.1)+.06*n(u*8.1);
   p.x+=.045*sin(11.*h+seed-time*1.37)*h+(f-.5)*(.15+.42*h);
   float width=.055+.23*sqrt(h);
   float alpha=smoothstep(.04,.4,f+.16-abs(p.x)/width*.66);
   alpha*=smoothstep(0.,.08,h)*(1.-smoothstep(.24,.98,h));
   float glow=exp(-length(p*vec2(1.,.75))*16.);
   float heat=1.-length(p*vec2(9.1,4.8))+(f-.5)*1.25;
   vec3 orange=mix(vec3(.81,.121,.013),vec3(1.46,1.06,.38),smoothstep(.16,.79,heat));
   vec3 smoke=vec3(.065,.067,.078)+f*f*.28*(1.-night*.6);
   vec3 color=mix(smoke,orange,smoothstep(.04,.42,heat))+glow*vec3(.74,.19,.023);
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
