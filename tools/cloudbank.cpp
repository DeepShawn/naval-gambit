// Optional offline atmospheric scattering table. The game ships the result.
// The RGB channels store optical depth, sun visibility and ambient light.
// g++ -O3 -ffast-math -fopenmp tools/cloudbank.cpp -o /tmp/cloudbank
// /tmp/cloudbank | ffmpeg -f rawvideo -pix_fmt rgb24 -s 4096x1024 -i - -frames:v 1 -q:v 92 src/cloudbank.webp
#include <cmath>
#include <cstdio>
#include <cstdint>
#include <cstdlib>
#include <vector>
#include <algorithm>

const int N=128;
static float field[N*N*N];
inline float mix(float a,float b,float t){return a+(b-a)*t;}
inline float sat(float x){return std::min(1.f,std::max(0.f,x));}
inline float ease(float t){return (3-2*t)*t*t;}
inline float hash(int x,int y,int z){return field[((x&127)<<14)+((y&127)<<7)+(z&127)];}
inline float noise(float x,float y,float z){
  int i=floorf(x),j=floorf(y),k=floorf(z);
  float a=ease(x-i),b=ease(y-j),c=ease(z-k);
  auto n=[&](int d){
    return mix(mix(hash(d,j,k),hash(d,j,k+1),c),
               mix(hash(d,j+1,k),hash(d,j+1,k+1),c),b);
  };
  return mix(n(i),n(i+1),a);
}

float density(float x,float y,float z,int octaves){
  const float level=y+.0018f*(x*x+z*z);
  if(level<.93f||level>2.69f)return 0;
  float shape=noise(x*.21f+14.2f,7.1f,z*.21f+31.7f);
  float f=0,w=.53f;
  x=x*.53f+13.4f;y=y*1.32f+37.2f;z=z*.53f+37.62f;
  for(int k=0;k<octaves;k++){
    f+=(noise(x,y,z)-.5f)*w;
    const float old=x;
    x=1.71f*x+1.19f*z-2.6f;
    y=y*2.047f+31.93f;
    z=z*1.71f-1.19f*old;
    w*=.507f;
  }
  float envelope=sat((level-.93f)*3.54f)*sat((2.69f-level)*1.13f);
  return sat((f+.316f*(shape-.5f)+envelope*.36f-.438f)*5.3f);
}
int main(int argc,char**argv){
  uint32_t state=39534;
  for(auto &v:field){state=state*1664525u+1013904223u;v=state/4294967296.f;}
  int W=argc>1?atoi(argv[1]):4096,H=W/4;
  std::vector<uint8_t> out(size_t(W)*H*3);
  #pragma omp parallel for schedule(dynamic)
  for(int j=0;j<H;j++){
    float t=(j+.5f)/H, e=.32f*t+1.250796f*t*t;
    float dx=cosf(e),dy=sinf(e),k=.0018f*dx*dx;
    auto at=[&](float h){return 2*h/(dy+sqrtf(dy*dy+4*k*h));};
    float lo=at(.93f),hi=at(2.69f);
    int steps=46+(hi-lo)*6;
    float step=(hi-lo)/steps;
    for(int i=0;i<W;i++){
      float theta=(i+.5f)*6.2831853f/W-3.14159265f;
      float sx=sinf(theta)*dx,sz=-cosf(theta)*dx;
      float trans=1,sun=0,ambient=0;
      const float jitter=hash(i,j,92);
      for(int l=0;l<steps && trans>.005f;l++){
        float r=lo+step*(l+jitter);
        float x=sx*r,y=dy*r,z=sz*r;
        float den=density(x,y,z,8);
        float gap=sat(1.f-std::abs(theta+.164f)*4.f);
        den=std::max(0.f,den-.82f*gap*sat(1.6f-9.f*e));
        if(den<.001f)continue;
        float a=1-expf(-den*step*6.6f);
        float d=.037f,shadow=0;
        for(int m=0;m<6;m++){
          shadow+=d*density(x-d*.164f,y+d*.057f,z-d*.985f,4);
          d*=2.28f;
        }
        float lit=expf(-shadow*3.2f);
        float h=sat((y+k*r*r-.92f)*.6f);
        sun+=trans*a*(.035f+.96f*lit);
        ambient+=trans*a*(.12f+h*.76f+.17f*(1-den));
        trans*=1-a;
      }
      int index=3*(W*j+i);
      out[index]=roundf(sat(1-trans)*255);
      out[index+1]=roundf(sat(sun)*255);
      out[index+2]=roundf(sat(ambient)*255);
    }
  }
  fwrite(out.data(),1,out.size(),stdout);
}
