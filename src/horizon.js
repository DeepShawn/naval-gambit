import T from './three.js';

// View rays hit the sea at world height zero. The sky, islands, horizon haze
// and sunset reflection therefore stay aligned while looking around or zooming.
const vertexShader = `
  varying vec3 direction;
  void main() {
    gl_Position=vec4(position.xy,1.,1.);
    vec3 ray=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.);
    direction=(vec4(ray,0.)*viewMatrix).xyz;
  }
`;
const fragmentShader = `
  varying vec3 direction;
  uniform float time;
  uniform sampler2D field;
  uniform vec4 escorts[5];
  const vec3 sun = vec3(-.14925,.037,-.98797);
  float noise(vec2 x) {
    vec2 i=floor(x), f=fract(x);
    return texture2D(field,(i+f*f*(3.-2.*f)+.5)/256.).r;
  }
  float fbm(vec2 p) {
    float result=0.;
    mat2 stepper=mat2(1.64,1.23,-1.23,1.64);
    float amp=.515;
    for(int i=0;i<6;i++) {
      result += amp*noise(p);
      p = stepper*p + vec2(5.4,-13.1);
      amp *= .493;
    }
    return result;
  }
  float sNoise(float x) {
    return texture2D(field,vec2(x/256.,.513)).b;
  }
  float ridge(float a) {
    return .52*sNoise(a*12.)+.26*sNoise(a*25.)+.117*sNoise(a*64.)+.06*sNoise(a*137.)+.035*sNoise(a*311.)+.016*sNoise(a*623.);
  }

  vec3 sky(vec3 dir, float dist, float angle, float beam) {
    float y=max(0.,dir.y);
    float glow=exp(-dist*3.2);
    vec3 horizon = mix(vec3(.753,.52,.443),vec3(1.165,.53,.199),beam);
    vec3 mid = mix(vec3(.149,.301,.44),vec3(.855,.356,.242),beam*.69);
    vec3 color = mix(horizon,mid,smoothstep(-.03,.257,y));
    color = mix(color,vec3(.061,.166,.267),smoothstep(.088,.51,y));
    color += vec3(.48,.218,.123)*glow*exp(-y*3.6);
    // Project streaks onto a shallow cloud deck. Direction-space noise is
    // continuous across the aft bearing.
    vec2 uv = dir.xz/(y+.095);
    float c=fbm(uv*vec2(1.72,2.95)+vec2(.005*time,4.83));
    float stream = fbm(uv*vec2(1.5,5.9)+vec2(.003*time,2.87));
    float cover=.63*c+.37*stream+.075*(noise(uv*vec2(10.,28.))-.5);
    float depth=smoothstep(.39,.63,cover);
    float alpha=smoothstep(.395,.57,cover)*smoothstep(.003,.08,y+.01);
    vec3 shadow=mix(vec3(.17,.209,.309),vec3(.046,.113,.203),smoothstep(.13,.33,y));
    shadow+=vec3(.265,.092,.037)*beam;
    vec3 flame=mix(vec3(.91,.52,.367),vec3(1.45,.752,.358),beam);
    vec3 cloud = mix(flame,shadow,clamp(depth*.87+smoothstep(.06,.32,y)*.36,0.,1.));
    cloud += (stream-.5)*.248+glow*vec3(.44,.217,.091);
    color=mix(color,cloud,alpha);
    float streak=smoothstep(.48,.82,stream)*exp(-7.*y);
    color=mix(color,flame,streak*.47);
    color+=vec3(1.,.381,.187)*exp(-dist*14.)*.74;
    color+=vec3(1.,.83,.60)*exp(-dist*36.)*.5;
    color=mix(color,vec3(1.52,1.42,1.),1.-smoothstep(.017,.0185,dist));
    // Two independent layers of coastal silhouettes fading into sea mist.
    float coast=smoothstep(.11,.83,abs(angle+.09));
    float farHill=(ridge(angle+1.41)-.235)*.135*coast-.003;
    float nearHill=(ridge(angle+4.7)-.32)*.093*coast-.007;
    color=mix(color, mix(vec3(.338,.352,.43),vec3(.87,.52,.334),beam),smoothstep(-.001,.0005,farHill-y)*.84);
    color=mix(color, mix(vec3(.16,.238,.328),vec3(.74,.391,.237),beam),smoothstep(-.001,.0005,nearHill-y)*.86);
    return color;
  }

  vec3 ocean(vec3 dir,float angle,float beam) {
    float down = -dir.y;
    vec2 p = cameraPosition.xz + cameraPosition.y * dir.xz/max(.001,down);
    float distanceToEye = length(p-cameraPosition.xz);
    float t = time*.66;
    vec2 u=p*vec2(.128,.207);
    // Wave trains of different wavelengths travel across the surface.
    float a = noise(u+vec2(.29*t,-.51*t));
    float b = noise(u*2.45 + vec2(-.5*t,.64*t)+a);
    float c = noise(u*vec2(5.4,6.7) + vec2(.19*t,-.67*t)+b);
    float d = texture2D(field,(u*vec2(13.,19.)+vec2(t,-t)+a+c)/256.).a;
    float micro = texture2D(field,(u*vec2(34.,53.)+vec2(-t,-t)+a+c)/256.).b;
    float swell = .39*a+.34*b+.22*c+.115*d+.03*micro;
    float rough = b*.26+.37*c+.26*d+.11*micro;
    float bright = smoothstep(.39,.74,swell);
    vec3 base = mix(vec3(.015,.078,.137),vec3(.231,.337,.428),bright);
    base += (rough-.48)*vec3(.28,.34,.37);
    base += vec3(.14,.113,.114)*beam*bright;
    float path=angle+.15+.006*sin(distanceToEye*.32+t);
    float light = exp(-abs(path)*(8.-min(down*34.,5.)));
    float glitter=1.-smoothstep(.025,.16+down*.74,abs(path + (rough-.5)*.365));
    base += vec3(.71,.23,.072)*light*(.25+bright*.83);
    base += vec3(1.,.65,.269)*glitter*smoothstep(.41,.74,rough)*1.55;
    base += vec3(.26,.295,.326)*smoothstep(.72,.88,rough);
    vec3 haze=mix(vec3(.553,.506,.51),vec3(1.12,.54,.27),beam);
    base=mix(base,haze,clamp(.83*exp(-down*154.)+.17*exp(-down*23.),0.,1.));
    // Approximate only the visible friendly hulls in the wave reflections.
    // Each vector encodes centre X, range, projected length, and hull slope.
    if(dir.z<-.55 && down<.17){
      float bearing=dir.x/(-dir.z);
      for(int i=0;i<5;i++){
        vec4 hull=escorts[i];
        if(hull.z<.01)continue;
        float dx=(bearing*(hull.y+cameraPosition.z)-hull.x)/(1.-bearing*hull.w);
        float u=dx/hull.z;
        float z=hull.y+cameraPosition.z+dx*hull.w;
        float under=down*z/(-dir.z)-cameraPosition.y;
        if(abs(u)<.69 && under>-.52 && z>0.){
          float shape=1.-smoothstep(.41,.52,abs(u+.052*(a-.5)));
          float ripple=(rough-.5)*1.74+.214*(b-.5);
          float shadow=shape*exp(-abs(under*.36+ripple)*1.23);
          base=mix(base,vec3(.04,.09,.144),shadow*.82);
          float foam=(1.-smoothstep(.1,.63,abs(under+.05+ripple)))*(1.-smoothstep(.44,.69,abs(u)));
          base+=vec3(.5,.48,.423)*foam*smoothstep(.27,.71,rough);
        }
      }
    }
    return base;
  }
  void main(){
    vec3 dir=normalize(direction);
    float angle=atan(dir.x,-dir.z);
    float dist=length(dir-sun);
    float beam=exp(-abs(angle+.15)*2.6);
    vec3 col = dir.y > 0. ? sky(dir,dist,angle,beam) : ocean(dir,angle,beam);
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    gl_FragColor=vec4(col+(grain-.5)*.014,1.);
  }
`;

export function horizon(noise) {
  const material = new T.ShaderMaterial({
    uniforms: {
      field: { value: noise },
      time: { value: 0 },
      escorts: { value: Array.from({ length: 5 }, () => new T.Vector4()) },
    },
    vertexShader,
    fragmentShader,
    depthWrite: false,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}
