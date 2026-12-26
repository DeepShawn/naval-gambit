import { seedRandom } from './geometry.js';

// Cracks grow with total damage and are stable across redraws and view changes.
export class Damage {
  level=-1;
  impactTime=-Infinity;
  constructor(){
    this.glass=document.getElementById('glass');
    this.layer=document.getElementById('damage');
    this.smoke=document.getElementById('smoke');
    this.alert=document.getElementById('alarm');
  }
  draw(level){
    const c=this.glass.getContext('2d');
    c.clearRect(0,0,1600,900);
    const rnd=seedRandom(532);
    function branch(x,y,angle,len,iteration) {
      if(!iteration||len<6)return;
      const x1=x+Math.cos(angle)*len,y1=y+Math.sin(angle)*len;
      c.beginPath(); c.moveTo(x,y);c.lineTo(x1,y1);
      c.lineWidth=iteration*.29;c.strokeStyle='#d4f5ffbd';c.stroke();
      if(rnd()<.47)branch(x1,y1,angle+(rnd()-.5)*1.9,len*.58,iteration-2);
      branch(x1,y1,angle+(rnd()-.5)*.74,len*(.76+rnd()*.28),iteration-1);
    }
    for(const [threshold,x,y] of [[1,180,295],[3,1440,180],[7,350,58],[10,1130,417],[13,692,136],[16,830,336]]){
      if(level<threshold)continue;
      for(let j=0;j<11;j++)branch(x,y,j*.579,11+rnd()*34,6);
    }
  }
  update(home){
    const level=home?.hits||0;
    if(level===this.level)return;
    this.level=level;
    this.draw(level);
    this.layer.hidden=!level;
    this.smoke.style.opacity=String(Math.min(.81,Math.max(0,(level-2)*.061)));
    this.glass.style.opacity=String(.52+.025*level);
    if(!level)this.impactTime=-Infinity;
  }
  hit(){
    this.impactTime=performance.now();
  }
  render(now,v,settings,bridge,chart){
    const dt=Math.max(0,now-this.impactTime);
    const power=Math.max(0,1-dt/1040);
    const force=settings.shake?power**2:0;
    const jiggle=force*Math.sin(dt*.075);
    bridge.shake=jiggle;
    chart.shake=jiggle;
    bridge.damage=this.level;
    bridge.dimming=settings.flash?power:0;
    if(!this.level)return;
    this.alert.style.opacity=String(power*(settings.flash?.85:.37));
    this.glass.style.height=(39+v*61)+'%';
  }
}
