import T from './three.js';
import { Parts, canvasTexture, seedRandom } from './geometry.js';
import { horizon } from './horizon.js';
import { fleetModel } from './ships.js';
import { coordinate } from './rules.mjs';

const clamp = x => T.MathUtils.clamp(x,0,1);
const ease = (v,lo,hi) => T.MathUtils.smoothstep(v,lo,hi);
const axis=new T.Vector3(0,1,0);
const range=232, height=39, muzzle=6;
function trajectory(u) {
  return new T.Vector3(0,(1-u)*(muzzle+4*height*u),-range*u);
}
function tangent(u) {
  return new T.Vector3(0,4*height*(1-2*u)-muzzle,-range).normalize();
}

function gunBattery() {
  const base=new Parts(), barrels=new Parts();
  base.box(0x425468,0,-1,9,23,4.4,13);
  base.cylinder(0x263c50,0,1.49,7.8,4,.76,32);
  base.cylinder(0x8593a1,0,2.58,7.8,3.84,1.62,8,.8);
  base.box(0x1c2833,0,2.68,5.14,5.33,1.3,.66);
  for(const x of [-1.63,0,1.63]){
    if(x!==0)base.box(0xc48d43,x,3.43,8,.58,.078,1.73);
    for(const [length,z,r,c] of [[3.8,6.1,.648,0x384b5b],[3.8,3.16,.489,0x526778],[.68,.95,.53,0x25384b],[.76,.38,.467,0x738595],[.042,0,.346,0x08121e]]){
      barrels.cylinder(c,x,-z,0,r,length,24);
    }
    for(const d of [1.5,1.64,4.4,4.6,5.55])barrels.cylinder(0x192935,x,-d,0,.545,.082,24);
  }
  return [base,barrels].map(p=>new T.Mesh(p.finish(),new T.MeshPhongMaterial({vertexColors:true,shininess:31})));
}
function shell(){
  const p=new Parts();
  p.cylinder(0x354459,0,0,0,.335,1.26,32);
  p.cylinder(0xb68645,0,.634,0,.338,.092,32);
  p.cylinder(0x665241,0,.93,0,.334,.534,32,.5);
  p.cylinder(0xcca568,0,1.29,0,.169,.233,32,0);
  for(const y of [-.63,-.5,.284])p.cylinder(0xf3b54d,0,y,0,.346,.078,32);
  p.cylinder(0xf27426,0,-.709,0,.344,.082,32);
  const object=new T.Mesh(p.finish(),new T.MeshPhongMaterial({vertexColors:true,shininess:57,specular:0x988563}));
  const tracer=new T.Mesh(new T.CircleGeometry(.23,24),new T.MeshBasicMaterial({color:0xffec93,side:T.DoubleSide}));
  tracer.rotation.x=Math.PI/2;tracer.position.y=-.757;
  object.add(tracer);return object;
}

function glow(){
  return canvasTexture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#fffed7');g.addColorStop(.18,'#fff480e6');g.addColorStop(.38,'#ff861cba');
    g.addColorStop(.64,'#f7360068');g.addColorStop(1,'#ff270000');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
}

function plume(){
  return canvasTexture(256,256,c=>{
    const rand=seedRandom(41);
    for(let i=0;i<250;i++){
      const x=128+(rand()-.5)*155, y=128+(rand()-.5)*135, r=14+rand()*35;
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,'#ffffff49');g.addColorStop(1,'#ffffff00');
      c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
    }
  });
}

// Only the committed public result reaches this scene. There is no enemy
// fleet in the water during the approach or an ordinary hit.
export class ShellCamera {
  scene=new T.Scene();
  camera=new T.PerspectiveCamera(55,1,.06,1200);
  constructor(ships,noise) {
    const scene=this.scene;
    this.overlay=document.getElementById('flight');
    this.caption=document.getElementById('flightText');
    this.backdrop=horizon(noise);
    scene.add(this.backdrop);
    scene.add(new T.HemisphereLight(0xe8f6ff,0x445665,1.6));
    const lamp=new T.DirectionalLight(0xffc690,2.76);lamp.position.set(6,4,-6);scene.add(lamp);
    this.flash=new T.PointLight(0xffbf58,0,31);
    this.flash.position.set(.07,muzzle,-1.6);scene.add(this.flash);
    const [deck,barrels]=gunBattery();this.gun=barrels;
    barrels.quaternion.setFromUnitVectors(axis,tangent(0));
    this.shell=shell();scene.add(deck,barrels,this.shell);
    this.wrecks=ships.map(geo=>{
      const ship=fleetModel(geo);
      ship.material.color.setHex(0x71585a);
      ship.scale.setScalar(2.38);scene.add(ship);return ship;
    });
    const flareMap=glow(),fogMap=plume();
    const sprite=(map,additive=false)=>{
      const s=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,
        blending:additive?T.AdditiveBlending:T.NormalBlending}));
      scene.add(s);return s;
    };
    this.muzzle=sprite(flareMap,true);
    this.tracer=sprite(flareMap,true);
    const random=seedRandom(878);
    this.fog=Array.from({length:32},(_,i)=>{
      const puff=sprite(fogMap);
      puff.position.set((random()-.5)*117,random()*42,-90-i*5.65);
      puff.scale.set(78+random()*72,36+random()*32,1);
      puff.material.rotation=(random()-.5)*.37;
      return puff;
    });
    this.cloud=Array.from({length:34},(_,i)=>{
      const p=sprite(i<17?flareMap:fogMap,i<17);
      p.userData={x:(random()-.5)*15,y:random()*13,z:(random()-.5)*9,delay:random()*.24};
      return p;
    });
    this.ring=new T.Mesh(new T.RingGeometry(.92,1,120),new T.MeshBasicMaterial({
       color:0xb3ecff,transparent:true,depthWrite:false,side:T.DoubleSide}));
    this.ring.rotation.x=-Math.PI/2;
    this.ring.position.set(0,.08,-range);scene.add(this.ring);
    const count=360;
    this.velocity=Array.from({length:count},()=>{
      const a=random()*Math.PI*2, r=2+random()*23;
      return [Math.cos(a)*r,random()*35+7,Math.sin(a)*r];
    });
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(count*3),3));
    this.spray=new T.Points(geo,new T.PointsMaterial({size:.148,transparent:true,depthWrite:false}));
    this.spray.frustumCulled=false;scene.add(this.spray);
  }
  render(renderer,time,shot,elapsed,{flash,shake,quality=2,night=0,storm=0}) {
    const start=230, u=clamp((elapsed-start)/(shot.impact-start)), after=Math.max(0,(elapsed-shot.impact)/1000);
    const c=this.camera;
    c.aspect=renderer.domElement.clientWidth/renderer.domElement.clientHeight;
    const pos=trajectory(u), dir=tangent(u), follow=ease(u,0,.16), dive=ease(u,.54,1);
    const recoil=clamp((elapsed-start)/110)*Math.exp(-u*17);
    const ignition=elapsed<start?0:Math.exp(-(elapsed-start)/105);
    this.gun.position.set(0,muzzle,0).addScaledVector(tangent(0),-recoil*1.2);
    this.muzzle.position.set(0,muzzle,-.5);this.muzzle.scale.setScalar(9+2*ignition);
    this.muzzle.material.opacity=flash?ignition:0;
    this.flash.intensity=flash?ignition*190:0;
    this.shell.visible=this.tracer.visible=u>0&&u<1;
    this.shell.position.copy(pos);
    this.shell.quaternion.setFromUnitVectors(axis,dir);
    this.tracer.position.copy(pos).addScaledVector(dir,-.82);
    this.tracer.scale.setScalar(1.32);
    this.tracer.material.opacity=.74;
    c.position.copy(pos).addScaledVector(dir,-3.4-1.35*follow-2.15*dive);
    c.position.x=5.52*(1-follow)+1.63*follow+5*dive;
    c.position.y+=1.72+2.53*(1-follow)+dive*13+after*5;
    c.position.z+=4.8*(1-follow)+13*dive+after*6;
    const aim=pos.clone().addScaledVector(dir,follow*1.3*(1-dive));
    aim.y+=.08*follow+.97*dive+after*4-2.23*(1-follow);
    c.lookAt(aim);
    if(shake)c.rotateZ(.045*recoil);
    c.fov=55+9*(1-follow)+Math.max(0,.94-c.aspect)*42;c.updateProjectionMatrix();
    const result=shot.result,hit=result?.hit||false;
    this.wrecks.forEach((ship,i)=>{
      ship.visible=result?.sunk===i;
      if(!ship.visible)return;
      ship.position.set(0,-after*1.89,-range);
      ship.rotation.set(.23+after*.635,.38,-.22*after);
    });
    this.fog.forEach((s,i)=>{
      s.visible=quality>0||i%2===0;
      s.material.color.setRGB(.68-night*.42,.745-night*.391,.8-night*.29);
      s.material.opacity=(quality===0?.7:.51)*(1-ease(u,.77,1)*.76);
    });
    this.explosion(after,!!result,hit,quality);
    const uniforms=this.backdrop.material.uniforms;
    uniforms.time.value=time;
    if(uniforms.night){uniforms.night.value=night;uniforms.storm.value=storm;uniforms.quality.value=quality;}
    const label=coordinate(shot.cell)+'  ·  '+(result?shot.message:elapsed<start?'主炮发射':u<.42?'炮弹追踪':'穿越雾区');
    if(this.caption.textContent!==label)this.caption.textContent=label;
    renderer.render(this.scene,c);
  }
  explosion(t,visible,hit,quality){
    this.ring.visible=this.spray.visible=visible;
    this.ring.scale.setScalar(.2+t*19);
    this.ring.material.opacity=clamp(1-t*1.4);
    this.cloud.forEach((p,i)=>{
      const flame=i<17;
      const {x,y,z,delay}=p.userData;
      const a=t-delay*.72;
      p.visible=visible && a>0 && (!flame||hit) && (quality>0||i%2===0);
      if(!p.visible)return;
      const f=1-Math.exp(-a*6);
      p.position.set(x*f*(hit?.86:.4),Math.max(0,y*f-a*a*5)+(hit?1:0),-range+z*f);
      p.scale.setScalar((flame?10:15)*(.23+f));
      if(!hit)p.scale.set(3*f+1,12*f+1,1);
      p.material.opacity=flame?clamp(1.1-a*1.4):clamp(.61-a*.54);
      if(!flame)p.material.color.setHex(hit?0x403333:0xcbeaff);
    });
    if(!visible)return;
    const positions=this.spray.geometry.attributes.position;
    const count=[84,190,360][quality];
    for(let i=0;i<count;i++){
      const [x,y,z]=this.velocity[i];
      positions.setXYZ(i,x*t,Math.max(0,t*y-33*t*t),-range+z*t);
    }
    this.spray.geometry.setDrawRange(0,count);
    positions.needsUpdate=true;
    this.spray.material.color.setHex(hit?0xffaf43:0xf2fbff);
    this.spray.material.opacity=clamp(1.38-t*1.5);
  }
}
