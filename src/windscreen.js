import T from './three.js';

// The marks live on the window in ship space. Looking to port moves the
// cracks, spray and reflected instruments out of view with the glass.
const vertexShader = `
 varying vec2 st;
 varying vec3 sight;
 void main(){
   st=uv;
   vec4 world=modelMatrix*vec4(position,1.);
   sight=world.xyz-cameraPosition;
   gl_Position=projectionMatrix*viewMatrix*world;
 }
`;
const fragmentShader = `
 varying vec2 st;
 varying vec3 sight;
 uniform sampler2D field,dials,damage;
 uniform float time,night,storm,dawn,quality,current,fracture;
 vec2 bead(vec2 uv, float runoff) {
   float speed=texture2D(field,vec2((floor(uv.x)+.5)/256.,.251)).g;
   uv.y+=speed*3.+(1.15+1.53*speed)*time*runoff;
   vec3 id=texture2D(field,(floor(uv)+.5)/256.).xyz;
   vec2 d=fract(uv)-.25-id.xy*.5;
   d.x+=runoff*.17*d.y;
   float radius=.027+.089*id.y*id.y;
   vec2 p=d*vec2(1.,1.-runoff*.49)/radius;
   float r=length(p);
   float water=(1.-smoothstep(.71,1.33,r))*smoothstep(.71,.82,id.z);
   float glint=1.-smoothstep(.11,.53,length(p+vec2(.21,.48)));
   return vec2(water,water*clamp(.22-.31*p.y+glint,0.,1.));
 }
 void main(){
    vec3 ray=normalize(sight);
    vec2 p=(st-.5)*vec2(9.19,2.76);
    vec2 grain=texture2D(field,p*vec2(.61,.47)).xy;
    float stain=texture2D(field,p*vec2(.019,.029)).x;
    float grime=pow(abs(st.y*2.-1.),4.)*stain;
    float gloss=smoothstep(.31,.95,stain)*.018+grime*.059;
    float glow=exp(-length(ray-normalize(vec3(-.164,.048+.126*dawn,-.987)))*6.3);
    float rub=texture2D(field,vec2(p.x*.063,length(p-vec2(0.,-3.84))*.85)).r;
    float flare=glow*(1.-night)*(.094*grain.x+.16*rub*stain);
    vec3 shade=vec3(.39,.56,.61)*gloss+vec3(1.,.699,.396)*flare;
    float opacity=gloss+flare*.72;
    // Dim double reflection from the slanted navigation console.
    vec2 mirror=vec2(fract(.5+ray.x*.55+p.x*.512),.52-p.y*.98-.12*ray.y+.043*abs(p.x));
    if(mirror.y>0. && mirror.y<1.){
       vec3 panel=texture2D(dials,mirror).rgb;
       panel+=.38*texture2D(dials,mirror-vec2(.008,.014)).rgb;
       shade+=sqrt(panel)*(.043+.068*night)*current;
    }
    vec2 drops=bead(p*19.,0.)*(.095+.51*storm+glow*.12);
    if(storm>.03 && quality>.5) drops+=bead(p*vec2(7.4,5.64),1.)*.59*storm;
    shade+=vec3(.88,.94,.98)*drops.y;
    opacity+=drops.x;
    if(fracture>.0){
      vec4 crack=texture2D(damage,st);
      float a=crack.a*fracture;
      shade=mix(shade,crack.rgb*(1.-night*.35),a);
      opacity=mix(opacity,1.,a);
    }
    gl_FragColor=vec4(shade,clamp(opacity,0.,1.));
 }
`;
export function windscreen(sky, gauge, cracks) {
  const damage = new T.CanvasTexture(cracks);
  const { time, field, night, dawn, storm, quality } = sky;
  const uniforms = {
    time,
    field,
    night,
    dawn,
    storm,
    quality,
    damage: { value: damage },
    dials: { value: gauge },
    current: { value: 1 },
    fracture: { value: 0 },
  };
  const material = new T.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
  });
  const sheet = new T.Mesh(new T.PlaneGeometry(9.19, 2.76), material);
  sheet.position.set(0, 9.98, -4.32);
  sheet.rotation.x = -0.052;
  sheet.renderOrder = 11;
  let last = 0;
  sheet.update = (level, dimming) => {
    uniforms.current.value = (1 - 0.06 * level) * (1 - dimming);
    if (level !== last) {
      damage.needsUpdate = true;
      uniforms.fracture.value = level ? 0.57 + 0.023 * level : 0;
      last = level;
    }
  };
  return sheet;
}
