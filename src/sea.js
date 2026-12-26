import { seaMist } from './mist.js';
import T from './three.js';

// A camera-centred polar grid concentrates geometry near the bow. Use the
// undisplaced WORLD position for the phase, even in the travelling camera.
const vertexShader = `
 uniform float time,storm,flight,quality,impactZ;
 varying vec3 point,slope;
 varying float crest;
 void swell(in vec2 dir,in float wavelength,in float amplitude,in float offset,in float r,
  in vec2 p,inout vec3 disp,inout vec2 grad,inout float sharp){
    float k=6.2831853/wavelength;
    float fade=1.-smoothstep(4.7,12.5,r/wavelength);
    float phase=k*dot(dir,p)-sqrt(9.81*k)*time+offset;
    float a=amplitude*fade*(1.+1.47*storm);
    vec2 wave=vec2(sin(phase),cos(phase))*a;
    disp.xz+=.72*wave.y*dir;
    disp.y+=wave.x;
    grad+=wave.y*k*dir;
    sharp+=wave.x*k;
 }
 void main(){
   vec2 forward=normalize((vec4(0.,0.,-1.,0.)*viewMatrix).xz);
   float theta=position.x*mix(1.87,3.142,flight);
   float t=position.y+.5;
   float r=4.*(exp(5.64*t)-1.)+flight*5700.*pow(max(0.,(t-.91)/.09),3.);
   vec2 dir=cos(theta)*forward+sin(theta)*vec2(-forward.y,forward.x);
   vec2 p=cameraPosition.xz+dir*r;
   vec3 d=vec3(0.);
   vec2 g=vec2(0.);
   float sharp=0.;
   swell(vec2(.584,.812),48.17,.365,2.4,r,p,d,g,sharp);
   swell(vec2(-.224,.975),27.5,.293,3.7,r,p,d,g,sharp);
   swell(vec2(.928,.371),16.62,.118,5.1,r,p,d,g,sharp);
   swell(vec2(-.748,.663),10.17,.119,1.4,r,p,d,g,sharp);
   swell(vec2(.214,.977),7.45,.086,.28,r,p,d,g,sharp);
   swell(vec2(.659,.752),4.62,.045,1.7,r,p,d,g,sharp);
   if(quality>.5){
     swell(vec2(-.455,.89),3.19,.035,.21,r,p,d,g,sharp);
     swell(vec2(-.83,.557),2.12,.021,3.49,r,p,d,g,sharp);
   }
   float strength=flight>.5?mix(.026,.94,smoothstep(15.,34.,length(p-vec2(0.,impactZ)))):1.;
   point=vec3(p.x,0.,p.y)+d*strength;
   slope=vec3(-g.x,1.-.73*sharp,-g.y);
   crest=sharp;
   gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
 }
`;

const fragmentShader = `
 varying vec3 point,slope;
 varying float crest;
 uniform sampler2D field;
 uniform float time,storm,night,dawn,bolt,lightning,flight,quality;
 ${seaMist}
 uniform vec4 escorts[5];
 uniform vec2 hotDeck[5];
 vec3 tex(vec2 p){return texture2D(field,p/256.).rgb-.5;}
 void main(){
   vec3 sight=point-cameraPosition;
   float r=length(sight);
   vec3 ray=sight/r;
   float a=atan(ray.x,-ray.z);
   float t=time;
   // Short wind-driven capillary waves, in three crossed trains. The
   // highest frequencies lose contrast outside their sampling limit.
   vec2 p=point.xz;
   vec3 n0=tex(p*vec2(.56,.91)+vec2(-.45,-.82)*t);
   vec3 n1=tex(p*vec2(1.54,2.68)+vec2(.63,-1.57)*t+n0.xy);
   vec2 q=mat2(.955,-.295,.295,.955)*p;
   vec3 n2=tex(q*vec2(4.1,8.7)+vec2(-1.08,-1.98)*t+n1.xy*.7);
   vec3 n3=tex(p*vec2(16.5,25.7)+vec2(1.6,-2.1)*t+n2.yz*.58);
   vec3 n4=quality>.5?tex(q*vec2(32.7,64.)+vec2(-2.76,-3.82)*t+n2.zx*.44):vec3(0.);
   float nearby=1.-smoothstep(38.,270.,r);
   float closeup=1.-smoothstep(16.,126.,r);
   vec3 n=(n0*.38+n1*.32+n2*.24*(.62+.38*nearby)+n3*.195*nearby+n4*.109*closeup);
   vec3 N=normalize(slope+vec3(n.x,.0,n.z)*(.82+.38*storm));
   vec3 refl=reflect(ray,N);
   vec3 sun=normalize(vec3(-.164,.048+.126*dawn,-.987));
   float facing=clamp(dot(-ray,N),0.,1.);
   float fresnel=.027+.973*pow(1.-facing,4.5);
   float surface=clamp(.4+N.z*1.65+N.x*.67+.37*crest,0.,1.);
   float glow=exp(-abs(a+.164)*3.1);
   vec3 fog=mix(vec3(.595,.595,.61),vec3(.993,.639,.353),glow);
   vec3 sky=mix(vec3(.498,.605,.687),vec3(.103,.202,.301),smoothstep(.015,.91,refl.y));
   sky+=vec3(.55,.112,-.053)*glow*exp(-abs(refl.y)*3.);
   vec3 refract=mix(vec3(.013,.063,.086),vec3(.084,.26,.296),surface);
   float green=smoothstep(.04,.35,crest+.059*n1.r)*smoothstep(.0,.7,surface);
   refract+=green*vec3(.014,.081,.067);
   vec3 water=mix(refract,sky,.13+fresnel*.85);
   water*=.5+.56*surface;
   float direction=length(refl-sun);
   float sparkle=.061/(.032+direction*direction*59.);
   float scatter=exp(-direction*6.7)*.97;
   vec3 sunlight=vec3(1.,.61,.278)*(scatter+sparkle*2.41)+vec3(.81,.64,.47)*smoothstep(.49,1.45,sparkle);
   water+=sunlight;
   vec3 dusk=mix(vec3(.01,.036,.054),vec3(.24,.32,.385),surface*fresnel*.95);
   dusk+=vec3(.068,.118,.166)*surface+vec3(.27,.38,.5)*scatter*(1.-.85*storm);
   water=mix(water,dusk,night);
   float f=.47*n1.y+.33*n2.z+.2*n3.x;
   float lace=clamp(.48+f*1.52+n4.g*.22,0.,1.);
   float broken=smoothstep(.16,.34,crest+f*.25);
   water+=mix(vec3(.51,.57,.57),vec3(.28,.36,.44),night)*broken*lace*(.59+.72*storm);
   if(flight<.5 && ray.z<-.25 && r>50.){
     float bearing=ray.x/(-ray.z);
     for(int i=0;i<5;i++){
       vec4 hull=escorts[i];
       if(hull.z<.01)continue;
       float dx=(bearing*(hull.y+cameraPosition.z)-hull.x)/(1.-bearing*hull.w);
       float u=dx/hull.z;
       float z=hull.y+cameraPosition.z+dx*hull.w;
       float under=-ray.y*z/(-ray.z)-cameraPosition.y;
       if(abs(u)<1.09 && under>-.85 && z>0.){
         float ripple=n.x*.36+N.z*.038;
         float spread=1.-smoothstep(.39,.54,abs(u+ripple));
         float shadow=spread*exp(-abs(under*(.21+.7*n.y)+N.z)*1.17);
         water=mix(water,vec3(.028,.058,.078),shadow*.93);
         float wake=1.-smoothstep(.15,.94,abs(under-.09-f*.68));
         float streaks=1.-smoothstep(.45,1.09,abs(u+.1));
         water+=vec3(.61,.615,.631)*wake*streaks*lace*(1.-.38*night);
         vec2 fire=hotDeck[i];
         if(fire.y>0.){
           float offset=u-fire.x+n.x*.32;
           water+=vec3(1.31,.38,.043)*lace*exp(-abs(offset)*(14.-fire.y*1.7)-under*.34);
         }
       }
     }
   }
   water+=lightning*vec3(.5,.67,.83)*(surface*.52+exp(-abs(a-bolt)*7.)*(.47+n.y));
   float haze=smoothstep(82.,1210.,r)*.79+.21*(1.-exp(-r*(.0009+.003*storm)));
   fog=mix(fog,vec3(.19,.25,.294),night);
   water=mix(water,fog,haze);
   gl_FragColor=vec4(seaMist(water,ray,r),1.);
 }
`;

// Both cameras share the same polar mesh, including the lower levels.
// Only allocate reduced geometry when the frame budget calls for it.
const grids = [];
function seaGrid(level) {
  if (!grids[level]) {
    const [w, h] = [
      [104, 72],
      [168, 116],
      [244, 168],
    ][level];
    const grid = new T.PlaneGeometry(2, 1, w, h);
    grid.deleteAttribute('normal');
    grid.deleteAttribute('uv');
    grids[level] = grid;
  }
  return grids[level];
}
export function openSea(uniforms) {
  const mat = new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader, side: T.DoubleSide });
  const surface = new T.Mesh(seaGrid(2), mat);
  surface.detail = (level) => {
    surface.geometry = seaGrid(level);
  };
  surface.frustumCulled = false;
  surface.renderOrder = 3;
  return surface;
}
