import { seaMist } from './mist.js';
import T from './three.js';
import { openSea } from './sea.js';

// This compact lookup holds optical depth and light transport, not sky colours.
// The reproducible ray marcher is in tools/cloudbank.cpp. The GPU computes
// luminance, weather, air haze, sun and lightning for the current direction.
const bank = new T.TextureLoader().load(new URL('./cloudbank.webp', import.meta.url).href);
bank.flipY = false;
bank.wrapS = T.RepeatWrapping;
bank.anisotropy = 2;

const vertexShader = `
  varying vec3 direction;
  void main(){
    gl_Position=vec4(position.xy,1.,1.);
    vec3 ray=vec3(position.x/projectionMatrix[0][0],(position.y+projectionMatrix[2][1])/projectionMatrix[1][1],-1.);
    direction=(vec4(ray,0.)*viewMatrix).xyz;
  }
`;
const fragmentShader = `
 varying vec3 direction;
 uniform sampler2D field,clouds;
 uniform float time,night,storm,dawn,lightning,bolt,flight,quality;
 ${seaMist}
 float n(vec2 p){
   vec2 f=fract(p);
   return texture2D(field,(floor(p)+f*f*(3.-2.*f)+.5)/256.).r;
 }
 float relief(vec2 p){
   return .49*n(p)+.26*n(p*2.06)+.136*n(p*4.31)+.07*n(p*8.79)+.032*n(p*18.4)+.012*n(p*37.);
 }
 vec3 sky(vec3 ray,float a){
   float y=max(ray.y,0.);
   float e=asin(y);
   float up=.048+ .126*dawn;
   vec3 sun=normalize(vec3(-.164,up,-.987));
   float dist=length(ray-sun);
   float glow=exp(-2.9*dist);
   float peach=exp(-abs(a+.164)*2.5);
   float h=smoothstep(.01,.39,y);
   float bright=exp(-y*9.);
   vec3 horizon=mix(vec3(.76,.659,.571),vec3(1.29,.766,.336),peach);
   vec3 blue=mix(vec3(.514,.592,.658),vec3(.146,.267,.384),h);
   vec3 base=mix(blue,horizon,bright);
   base+=glow*vec3(.471,.163,.034)*exp(-y*4.2);
   // High, thin veils seen through gaps between cumulus.
   vec2 drift=ray.xz/(.09+y);
   float sheet=relief(drift*vec2(1.42,5.28)+vec2(time*.006,31.5));
   base+=vec3(.4,.335,.26)*(sheet-.36)*.72;
   float v=(sqrt(.1024+5.003184*e)-.32)/2.501592;
   vec2 uv=vec2(a*.15915494+.5+.0031*sin(.046*time)*(.31+y),v);
   uv+=vec2(.00093,.00162)*(n(drift*5.7+.04*time)-.5);
   vec3 cum=texture2D(clouds,uv).rgb;
   float depth=cum.r, light=cum.g, ambient=cum.b;
   vec3 underside=mix(vec3(.382,.352,.365),vec3(.125,.165,.228),smoothstep(.025,.27,y));
   vec3 diffuse=mix(vec3(.45,.47,.5),vec3(.44,.515,.632),h);
   vec3 rim=mix(vec3(.85,.433,.204),vec3(1.38,.594,.194),peach);
   vec3 col=base*(1.-depth)+depth*underside+ambient*diffuse*.84+light*rim;
   col+=vec3(.62,.285,.111)*glow*exp(-y*3.4)*(.35+.65*depth);
   col=mix(col,horizon,exp(-y*41.)*.73);
   float beam=exp(-dist*12.);
   col+=vec3(.44,.236,.084)*beam;
   col+=vec3(.72,.365,.14)*exp(-dist*28.);
   float shade=relief(drift*vec2(4.4,7.8)+vec2(.028*time,43.35));
   col+=(shade-.505)*depth*vec3(.235,.197,.172);
   col*=vec3(.981,.899,.896);
   col=mix(col,col*vec3(.95,.98,1.15)-vec3(.059,.052,.045),smoothstep(.085,.31,y));
   col=col/(1.+.29*max(vec3(0.),col-.79));
   float disk=1.-smoothstep(.0118,.0137,dist);
   col=mix(col,vec3(1.38,1.22,1.03),disk);
   vec3 darkSky=mix(vec3(.188,.251,.296),vec3(.025,.058,.103),smoothstep(.0,.31,y));
   darkSky=mix(darkSky,vec3(.038,.057,.085)+vec3(.162,.219,.253)*ambient,depth*.92);
   darkSky+=vec3(.245,.296,.334)*(1.-storm)*(glow*.6+light*.33);
   darkSky*=1.-.28*storm;
   col=mix(col,darkSky,night);
   col=mix(col,col*vec3(.96,1.12,1.28)+vec3(.019,.044,.052),dawn);
   // Offset, overlapping coastal ridges submerge into the sea fog.
   float headland=smoothstep(.22,.91,abs(a+.144));
   for(int i=0;i<2;i++){
     vec2 p=ray.xz*(3.45+float(i)*2.07)+float(i)*14.5;
     float peak=relief(p)*.75+relief(p*5.6)*.25;
     float height=headland*(peak-.31)*(.244-.117*float(i))-.005;
     vec3 cliff=mix(vec3(.264,.291,.325),vec3(.741,.51,.35),peach);
     cliff=mix(cliff,vec3(.046,.082,.122),night);
     col=mix(col,cliff,smoothstep(-.0008,.0006,height-y)*(.59+.22*float(i)));
   }
   // Distance haze softens the foot of the cliffs and the horizon seam.
   float depthFog=1.-smoothstep(-.006,.009,ray.y);
   col=mix(col,mix(horizon,vec3(.186,.253,.319),night),depthFog*.71);
   float seaFog=relief(ray.xz*8.2+vec2(.018*time,-y*22.));
   float pocket=exp(-abs(y-.005)*33.)*smoothstep(.19,.76,seaFog);
   vec3 mist=mix(mix(vec3(.704,.694,.675),vec3(1.1,.705,.386),peach),vec3(.265,.331,.41),night);
   col=mix(col,mist,pocket*(.43+.5*storm)*(1.-.93*dawn));
   if(lightning>.0){
     float dx=a-bolt+.18*y+.019*(n(vec2(y*62.,3.))-.5)+.009*(n(vec2(y*235.,9.))-.5);
     float arc=exp(-abs(dx)*1010.)+.15*exp(-abs(dx)*151.);
     arc+=.4*exp(-abs(dx+.26*y-.028+.007*n(vec2(y*345.,4.)))*1370.)*(1.-smoothstep(.07,.117,y));
     col+=lightning*vec3(.64,.821,1.)*(arc*(1.-smoothstep(.13,.298,y))*2.3+.11+.24*ambient+exp(-abs(dx)*7.)*.48);
   }
   return col;
 }
 void main(){
   vec3 ray=normalize(direction);
   float a=atan(ray.x,-ray.z);
   vec3 col=seaMist(sky(ray,a),ray,125.);
   float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
   gl_FragColor=vec4(col+(grain-.5)*.012,1.);
 }
`;

export function horizon(noise, impactZ = 0) {
  const uniforms = {
    night: { value: 0 },
    storm: { value: 0 },
    dawn: { value: 0 },
    bolt: { value: 0 },
    lightning: { value: 0 },
    quality: { value: 2 },
    field: { value: noise },
    clouds: { value: bank },
    time: { value: 0 },
    flight: { value: Number(impactZ !== 0) },
    impactZ: { value: impactZ },
    hotDeck: { value: Array.from({ length: 5 }, () => new T.Vector2()) },
    escorts: { value: Array.from({ length: 5 }, () => new T.Vector4()) },
  };
  const material = new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthWrite: false });
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  const sea = openSea(uniforms);
  mesh.add(sea);
  mesh.detail = sea.detail;
  return mesh;
}
