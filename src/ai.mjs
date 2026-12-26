import { OPEN, point } from './battle.mjs';

export function chooseTarget({marks}, difficulty='easy', random=Math.random) {
  const open=[];
  marks.forEach((value,i)=>{if(value===OPEN)open.push(i);});
  return open.length?point(open[Math.floor(random()*open.length)]):null;
}
