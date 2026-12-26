// Integrate the sea fog along the view ray, stopping at the actual surface.
// The same field is evaluated on the sky and the ocean. It never takes ship
// or hit data, so flying into a bank cannot reveal a target.
export const seaMist = `
 vec3 seaMist(vec3 color, vec3 ray, float range){
   if(flight<.5)return color;
   float k=clamp(range*.009,0.,1.);
   float width=mix(5.,14.,k);
   float thick=0.,lit=0.;
   float count=quality<.5?5.:10.;
   float stepSize=min(range,125.)/count;
   for(int i=0;i<10;i++){
     if(float(i)>=count)break;
     float distance=(float(i)+.5)*stepSize;
     vec3 p=cameraPosition+ray*distance;
     float nearEdge=smoothstep(57.,151.,-p.z);
     vec2 axis=vec2(p.x+.43*p.z-time*.98,p.y*1.21-.17*p.z);
     float n=texture2D(field,axis*.00034).r;
     n+=.48*texture2D(field,axis*.00079+.37).y;
     n+=.21*texture2D(field,axis*.00196-.1).z;
     float roof=24.+n*22.;
     float h=1.-smoothstep(roof-16.,roof+width,p.y);
     float fog=nearEdge*h*(.33+.8*smoothstep(.48,1.11,n));
     float d=(1.-thick)*(1.-exp(-stepSize*fog*(.026+.015*storm)));
     thick+=d;
     lit+=d*(.6+.23*n+.22*smoothstep(.0,43.,p.y));
   }
   vec3 hue=mix(vec3(.606,.668,.717),vec3(.17,.239,.29),night);
   hue+=vec3(.381,.16,.055)*exp(-length(ray-vec3(-.164,.05,-.987))*2.)*(1.-night);
   return (1.-thick)*color+hue*lit;
 }
`;
