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
  uniform vec2 hotDeck[5];
  uniform float night,storm,dawn,lightning,bolt,quality;
  vec3 sun;
  float noise(vec2 x) {
    vec2 i=floor(x), f=fract(x);
    return texture2D(field,(i+f*f*(3.-2.*f)+.5)/256.).r;
  }
  float fbm(vec2 p) {
    float result=0.;
    mat2 stepper=mat2(1.64,1.23,-1.23,1.64);
    float amp=.515;
    for(int i=0;i<6;i++) {
      if(i>3 && quality<.5)break;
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
    vec3 twilight=mix(vec3(.17,.255,.374),vec3(.04,.079,.143),smoothstep(0.,.28,y));
    vec3 overcast=mix(vec3(.19,.252,.286),vec3(.034,.06,.097),smoothstep(.29,.64,cover));
    twilight=mix(twilight,overcast,.22+.64*storm);
    twilight+=vec3(.16,.17,.19)*glow*(1.-storm);
    twilight*=1.-.36*smoothstep(-.001,.001,farHill-y);
    color=mix(color,twilight,night);
    color=mix(color,color*vec3(.93,1.08,1.21)+vec3(.021,.058,.093),dawn);
    float mist=exp(-abs(y)*52.)*(.49+.35*stream)*(1.-dawn);
    color=mix(color,mix(vec3(.936,.66,.524),vec3(.224,.304,.37),night),mist*.58);
    if(lightning>.0){
      float dx=angle-bolt;
      float boltX=.17*y+.015*(noise(vec2(y*65.,5.))-.5)+.006*(noise(vec2(y*248.,9.))-.5);
      float arc=exp(-abs(dx+boltX)*703.)*(1.-smoothstep(.14,.29,y));
      color+=lightning*vec3(.69,.84,1.)*(arc*2.64+.39*cover+exp(-abs(dx)*6.)*.61);
    }
    return color;
  }

  vec3 ocean(vec3 dir,float angle,float beam) {
    float down = -dir.y;
    vec2 p = cameraPosition.xz + cameraPosition.y * dir.xz/max(.001,down);
    float distanceToEye = length(p-cameraPosition.xz);
    float t = time*.66;
    // Two wave trains with different speeds carry the small ripples with them.
    // Reduce parallax on the distant horizon where many crests share a pixel.
    float swellA=sin(dot(p,vec2(.158,.072))+time*1.31);
    float swellB=sin(dot(p,vec2(-.076,.295))-time*1.72);
    float swellC=sin(dot(p,vec2(.246,.329))+time*2.05+.41*swellA);
    float elevation=(.57*swellA+.28*swellB+.15*swellC)*(.29+storm*1.12);
    p-=dir.xz*elevation/max(.083,down);
    t+=storm*.41*sin(.55*time);
    vec2 u=p*vec2(.128,.207);
    // Wave trains of different wavelengths travel across the surface.
    u+=vec2(.45,.63)*sin(u.yx*vec2(.71,.58)+vec2(.33,.64)*t)+.48*noise(u*.46+t*.17);
    float a = noise(u+vec2(.29*t,-.51*t));
    float b = noise(u*2.45 + vec2(-.5*t,.64*t)+a);
    float c = noise(u*vec2(5.4,6.7) + vec2(.19*t,-.67*t)+b);
    float d = texture2D(field,(u*vec2(13.,19.)+vec2(t,-t)+a+c)/256.).a;
    float micro = texture2D(field,(u*vec2(34.,53.)+vec2(-t,-t)+a+c)/256.).b;
    float detail=texture2D(field,(u*vec2(59.,95.)+vec2(t,-t)+d+c)/256.).g;
    float swell = .39*a+.34*b+.22*c+.115*d+.03*micro;
    float rough = b*.26+.37*c+.26*d+.11*micro;
    float bright = smoothstep(.39,.74,swell);
    vec3 base = mix(vec3(.015,.078,.137),vec3(.231,.337,.428),bright);
    base += (rough-.48)*vec3(.28,.34,.37);
    base += vec3(.14,.113,.114)*beam*bright;
    float crest=smoothstep(.17,1.1,elevation+.39*(rough-.5));
    base+=crest*vec3(.095,.133,.147);
    float path=angle+.15+.006*sin(distanceToEye*.32+t);
    float light = exp(-abs(path)*(8.-min(down*34.,5.)));
    float glitter=1.-smoothstep(.025,.16+down*.74,abs(path + (rough-.5)*.365));
    base += vec3(.71,.23,.072)*light*(.25+bright*.83);
    base += vec3(1.,.65,.269)*glitter*smoothstep(.41,.74,rough)*1.55;
    base += vec3(.26,.295,.326)*smoothstep(.72,.88,rough);
    vec3 haze=mix(vec3(.553,.506,.51),vec3(1.12,.54,.27),beam);
    base=mix(base,haze,clamp(.83*exp(-down*154.)+.17*exp(-down*23.),0.,1.));
    float fine=.52*micro+.48*detail-.5;
    base+=fine*vec3(.146,.142,.16)*(.4+down*1.6);
    vec3 dusk=mix(vec3(.009,.037,.063),vec3(.132,.24,.335),bright);
    dusk+=vec3(.13,.22,.287)*(fine+rough-.5)*.47;
    dusk+=vec3(.36,.51,.63)*light*smoothstep(.51,.77,rough)*(.55-.36*storm);
    dusk=mix(dusk,vec3(.17,.235,.316),.92*exp(-down*56.));
    float breaking=smoothstep(.65,.845,swell+fine*.128);
    base=mix(base,dusk,night);
    base+=vec3(.56,.66,.72)*breaking*(.08+.7*storm);
    base+=vec3(.49,.66,.73)*storm*crest*smoothstep(.34,.69,rough+fine*.37);
    base+=vec3(.52,.68,1.)*lightning*(bright*.57+exp(-abs(angle-bolt)*7.)*rough);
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
          vec2 source=hotDeck[i];
          if(source.y>0.){
            float offset=u-source.x+(.47-rough)*.19;
            float scatter=exp(-abs(offset)*(16.-source.y*2.1)-under*.31);
            base+=vec3(1.4,.39,.039)*scatter*smoothstep(.27,.77,rough+fine)*(.42+.49*night);
          }
        }
      }
    }
    return base;
  }
  void main(){
    sun=normalize(vec3(-.14925,.037+.128*dawn,-.98797));
    vec3 dir=normalize(direction);
    float angle=atan(dir.x,-dir.z);
    float dist=length(dir-sun);
    float beam=exp(-abs(angle+.15)*2.6);
    vec3 col = dir.y > 0. ? sky(dir,dist,angle,beam) : ocean(dir,angle,beam);
    // A drifting fog bank beyond the friendly formation. Directional noise,
    // independent of the enemy chart, also keeps the bank fixed while panning.
    if(abs(dir.y)<.109 && dawn<.999){
      vec2 drift=dir.xz*6.8+vec2(-time*.014,time*.005);
      float fogRise=noise(drift)+.45*noise(drift*3.64+dir.y*13.);
      float bank=1.-smoothstep(.002,.09,abs(dir.y-.019)+.41*max(0.,-dir.y));
      bank*=smoothstep(.24,1.17,fogRise-dir.y*3.);
      vec3 mist=mix(vec3(.81,.72,.69)+beam*vec3(.29,.015,-.18),vec3(.21,.28,.349),night);
      col=mix(col,mist+lightning*.38,bank*(.43+.47*storm)*(1.-dawn));
    }
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    gl_FragColor=vec4(col+(grain-.5)*.014,1.);
  }
`;

export function horizon(noise) {
  const material = new T.ShaderMaterial({
    uniforms: {
      night: { value: 0 },
      storm: { value: 0 },
      dawn: { value: 0 },
      bolt: { value: 0 },
      lightning: { value: 0 },
      quality: { value: 2 },
      field: { value: noise },
      time: { value: 0 },
      hotDeck: { value: Array.from({ length: 5 }, () => new T.Vector2()) },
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
