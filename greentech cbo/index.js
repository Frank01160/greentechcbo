/* GreenTech Mazingira: every landscape on this page is generated here, in code.
   No photos or videos are used for the worlds.
   Parts: 1 maths, 2 shaders, 3 textures, 4 shapes, 5 engine, 6 worlds, 7 page. */
(() => {
'use strict';

const canvas = document.getElementById('world');
const gl = canvas && canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
const PHONE = matchMedia('(max-width: 820px), (pointer: coarse)').matches;
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ───────── 1. maths ───────── */
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

/* smooth value noise used for terrain heights */
function hash2(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return mix(mix(hash2(xi, yi), hash2(xi + 1, yi), u), mix(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v);
}
function fbm(x, y, o = 4) { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 5.7; a *= .5; } return s; }

/* 4x4 matrices, column major */
function perspective(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; }
function ortho(r, n, f) { return [1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]; }
function lookAt(eye, at, up = [0, 1, 0]) {
  const z = norm(sub(eye, at)), x = norm(cross(up, z)), y = cross(z, x);
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
}
function mmul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
function project(m, p) {
  const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  return { x: x / w * .5 + .5, y: .5 - y / w * .5, w };
}

/* ───────── 2. shaders ───────── */
const HEAD = `#version 300 es
precision highp float; precision highp int;
`;
/* sky colour shared by the sky itself, water reflections and fog */
const SKY_FN = `
uniform int uSky; uniform vec3 uSun, uSunCol, uFog; uniform float uTime; uniform sampler2D uNoise;
vec3 skyColor(vec3 d){
  float h=clamp(d.y,0.,1.), s=max(dot(d,uSun),0.);
  vec3 c;
  if(uSky==0){ /* rain forest: bright misty cloud */
    float cl=texture(uNoise,d.xz/(d.y+.35)*.12+uTime*.002).r;
    c=mix(uFog,vec3(.62,.74,.78),smoothstep(0.,.7,h)); c+=(cl-.5)*.22; c+=uSunCol*(pow(s,6.)*.35+pow(s,60.)*.5);
  } else if(uSky==1){ /* polar day */
    float cl=smoothstep(.48,.75,texture(uNoise,d.xz/(d.y+.12)*.09+uTime*.003).g);
    c=mix(uFog,vec3(.18,.42,.74),pow(h,.55)); c=mix(c,vec3(.93,.95,.98),cl*.7*smoothstep(0.,.15,h));
    c+=uSunCol*(pow(s,800.)*3.+pow(s,12.)*.22);
  } else if(uSky==2){ /* desert noon */
    c=mix(uFog,vec3(.22,.45,.72),pow(h,.45)); c+=uSunCol*(pow(s,1400.)*6.+pow(s,40.)*.45+pow(s,4.)*.18);
  } else if(uSky==3){ /* open water */
    c=mix(uFog,vec3(.10,.55,.66),smoothstep(-.05,.9,d.y)); c=mix(c,vec3(.0,.045,.09),smoothstep(0.,-.7,d.y));
    c+=vec3(.25,.5,.5)*pow(s,5.)*.5;
  } else if(uSky==4){ /* smoke from forest fires */
    float sm=texture(uNoise,d.xz/(d.y+.25)*.18+vec2(uTime*.006,0.)).r;
    c=mix(uFog,vec3(.36,.45,.55),smoothstep(.02,.55,h)); c=mix(c,vec3(.23,.17,.15),smoothstep(.45,.75,sm)*(1.-h)*.85);
    c+=uSunCol*(pow(s,500.)*2.+pow(s,8.)*.3);
  } else { /* night over Mount Kenya: stars and the milky way */
    c=mix(vec3(.050,.075,.14),vec3(.004,.008,.028),smoothstep(0.,.6,h));
    vec3 ax=normalize(vec3(.55,.55,-.62)); float band=exp(-pow(dot(d,ax)*4.2,2.));
    vec2 q=vec2(atan(d.z,d.x),asin(clamp(d.y,-1.,1.)));
    float n1=texture(uNoise,q*.55).r, n2=texture(uNoise,q*1.7+.3).g;
    c+=band*(vec3(.24,.23,.40)*n1*2.1+vec3(.55,.34,.30)*pow(n2,3.)*2.2);
    c*=1.-band*smoothstep(.5,.7,texture(uNoise,q*1.1+.7).b)*.55;
    for(int i=0;i<2;i++){ float sc=i==0?150.:320.; vec3 g=floor(d*sc);
      float r=fract(sin(dot(g,vec3(12.9898,78.233,37.719)))*43758.5453);
      float t=.93-band*.06; if(r>1.-(1.-t)*.12){ float f=length(fract(d*sc)-.5);
        c+=vec3(.8,.86,1.)*smoothstep(.55,.05,f)*(i==0?1.1:.6)*(.75+.25*sin(uTime*2.+r*90.)); } }
    float east=pow(max(dot(normalize(d.xz),normalize(uSun.xz)),0.),1.5);
    c=mix(c,vec3(.22,.20,.38),exp(-h*5.)*.85);
    c+=vec3(.95,.38,.14)*exp(-h*9.)*(.18+.82*east);
    float wisp=smoothstep(.52,.75,texture(uNoise,vec2(d.x/(h+.2)*.07+uTime*.002,h*1.6)).g)*smoothstep(.05,.14,h)*(1.-smoothstep(.2,.4,h));
    c=mix(c,vec3(.75,.36,.34),wisp*.55);
  }
  return c;
}`;

const VS = HEAD + `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec2 aUv;
layout(location=3) in vec4 aCol; layout(location=4) in vec4 iA; layout(location=5) in vec4 iB;
uniform mat4 uVP, uLight; uniform float uTime, uWind; uniform int uAnim;
out vec3 vW, vN, vC; out vec2 vUv; out vec4 vL; out float vTint;
vec3 rotY(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}
void main(){
  vec3 p=aPos, n=aNrm; float sc=iA.w;
  if(uAnim==2){ p.x+=sin(uTime*9.+p.z*7.+iB.z)*aCol.a*.16; }          /* fish tail */
  if(uAnim==3){ float f=sin(uTime*13.+iB.z)*1.1; p=vec3(p.x*cos(f),p.y+abs(p.x)*sin(f),p.z); } /* wings */
  if(uAnim==4){ sc*=mix(.05,1.,smoothstep(0.,1.,(uTime-iB.w)/22.)); }  /* growing sapling */
  vec3 w=rotY(p*sc,iB.x)+iA.xyz;
  if(uAnim<2||uAnim==4){ float g=sin(uTime*1.4+w.x*.31+w.z*.23+iB.z)+.5*sin(uTime*3.1+w.x*.9+iB.z);
    w.x+=g*aCol.a*uWind; w.z+=g*aCol.a*uWind*.6; }
  vW=w; vN=rotY(n,iB.x); vC=aCol.rgb; vUv=aUv; vTint=iB.y; vL=uLight*vec4(w,1.);
  gl_Position=uVP*vec4(w,1.);
}`;

const FS = HEAD + `
precision highp sampler2DShadow;
in vec3 vW, vN, vC; in vec2 vUv; in vec4 vL; in float vTint;
uniform int uMat; uniform vec3 uCam, uAmbSky, uAmbGnd; uniform float uFogDen, uBurn, uCaustic, uShadowTexel;
uniform sampler2D uTex; uniform sampler2DShadow uShadow;
${SKY_FN}
out vec4 o;
vec4 nz(vec2 p){ return texture(uNoise,p); }
float shadow(){
  vec3 s=vL.xyz/vL.w*.5+.5; if(s.x<0.||s.x>1.||s.y<0.||s.y>1.||s.z>1.) return 1.;
  s.z-=.0016; float a=0.;
  for(int x=0;x<2;x++) for(int y=0;y<2;y++) a+=texture(uShadow,s+vec3((vec2(x,y)-.5)*uShadowTexel*1.6,0.));
  return a*.25;
}
vec3 bump(vec3 n,vec2 p,float k){ const float e=.004;
  float h=nz(p).r, hx=nz(p+vec2(e,0)).r, hz=nz(p+vec2(0,e)).r;
  return normalize(n+vec3(h-hx,0.,h-hz)*k); }
void main(){
  vec3 n=normalize(vN), V=normalize(uCam-vW); vec3 alb=vC; float alpha=1., spec=0., gloss=40., thru=0., emit=0.;
  if(uMat==2||uMat==8){ /* leaves, fronds, fans, wings */
    vec4 t=texture(uTex,vUv); vec2 dx=fwidth(vUv*512.); float mip=max(0.,log2(max(dx.x,dx.y)));
    alpha=clamp((t.a*(1.+mip*.28)-.45)/max(fwidth(t.a),.06)+.5,0.,1.); if(alpha<.05) discard;
    alb=t.rgb/max(t.a,.001)*vC; thru=uMat==2?.75:.2;
    if(uMat==2){ if(dot(n,V)<0.) n=normalize(n+V*.8); alb*=mix(vec3(1.),vec3(1.22,1.08,.62),vTint); }
  } else {
    if(!gl_FrontFacing) n=-n;
    if(uMat==0){ /* forest floor: soil, leaf litter, moss */
      vec4 a=nz(vW.xz*.045), b=nz(vW.xz*.31);
      alb=mix(vec3(.11,.065,.033),vec3(.27,.17,.07),smoothstep(.45,.65,b.g));
      alb=mix(alb,vec3(.07,.17,.035),smoothstep(.42,.62,a.r));
      alb*=.65+.7*nz(vW.xz*1.4).b;
      float burn=uBurn>0.?smoothstep(uBurn-4.,uBurn+3.,length(vW.xz)+(a.g-.5)*16.):0.;
      vec3 ash=mix(vec3(.035,.028,.026),vec3(.24,.21,.19),smoothstep(.5,.75,b.r));
      ash=mix(ash,vec3(.30,.16,.07),smoothstep(.55,.7,a.b));
      vec4 big=nz(vW.xz*.0075); ash=mix(ash,vec3(.38,.25,.13),smoothstep(.5,.62,big.r)); ash*=mix(.45,1.15,smoothstep(.38,.6,big.g));
      alb=mix(alb,ash,burn);
      emit=burn*smoothstep(.73,.82,nz(vW.xz*.11+uTime*.004).g)*smoothstep(.6,.8,b.b)*1.6;
      n=bump(n,vW.xz*.22,2.2);
    } else if(uMat==1){ /* bark */
      vec2 q=vec2(vUv.x*3.,vUv.y*.16); float f=nz(q*vec2(1.,.6)).g, g=nz(q*4.).r;
      alb*=.45+1.1*f*(.5+g); alb=mix(alb,vec3(.09,.15,.05),smoothstep(.55,.7,nz(vW.xy*.09).r)*.7);
      n=normalize(n+vec3(f-.5,0.,g-.5)*1.3);
    } else if(uMat==3){ /* rock and coral skin */
      vec2 q=vW.xz*.2+vW.y*.13; alb*=.6+.8*nz(q).r; n=bump(n,q*2.,1.4);
    } else if(uMat==4){ /* glacier ice */
      float band=nz(vec2(vW.x*.012,vW.y*.085)).g, crack=nz(vec2(vW.x*.16+vW.z*.11,vW.y*.02)).r;
      float top=smoothstep(.55,.85,n.y);
      alb=mix(vec3(.20,.52,.72),vec3(.82,.92,.98),smoothstep(.3,.68,band));
      alb*=mix(.62,1.08,smoothstep(.34,.56,crack)); alb=mix(alb,vec3(.93,.95,.98),top);
      n=bump(n,vec2(vW.x+vW.z,vW.y*.4)*.06,2.4); spec=.6; gloss=60.; thru=.25;
    } else if(uMat==5){ /* dune sand with wind ripples */
      float warp=nz(vW.xz*.03).r*9.; float rip=sin(vW.x*3.1+vW.z*1.7+warp*3.);
      float near=1.-smoothstep(12.,55.,length(uCam-vW));
      alb*=.9+.2*nz(vW.xz*.12).g; alb*=1.+(nz(vW.xz*2.3).b-.5)*.35*near;
      n=normalize(n+vec3(.87,0.,.48)*rip*.28*near); spec=.25*smoothstep(.72,.9,nz(vW.xz*3.7).g)*near; gloss=20.;
    } else if(uMat==9){ /* fresh snow */
      alb*=.93+.1*nz(vW.xz*.05).r; n=bump(n,vW.xz*.09,1.1); spec=.5*smoothstep(.7,.9,nz(vW.xz*2.9).g); gloss=14.;
    } else if(uMat==10){ /* mountain */
      float r=nz(vW.xz*.011).r, m=nz(vW.xz*.052).g, f=nz(vW.xz*.23).b;
      vec2 face=vec2(vW.x+vW.z*.6,vW.y*1.5);
      float crag=smoothstep(14.,34.,vW.y);
      n=bump(n,vW.xz*.035,5.); n=bump(n,face*.022,3.5*crag);
      float hh=vW.y+(r-.5)*22.+(m-.5)*9.;
      vec3 wood=mix(vec3(.010,.032,.020),vec3(.035,.085,.035),smoothstep(.35,.65,f));
      vec3 moor=mix(vec3(.13,.10,.045),vec3(.07,.085,.04),smoothstep(.4,.62,m));
      vec3 rock=mix(vec3(.075,.065,.068),vec3(.23,.18,.16),smoothstep(.34,.66,nz(vec2(vW.x*.016+vW.z*.009,vW.y*.075)).r));
      rock*=.65+.7*nz(face*.06).g;
      alb=mix(wood,moor,smoothstep(11.,19.,hh)); alb=mix(alb,rock,max(smoothstep(27.,40.,hh),(1.-smoothstep(.45,.7,n.y))*crag));
      float snow=smoothstep(52.,72.,hh+(f-.5)*18.)*smoothstep(.38,.66,n.y+(m-.5)*.6);
      snow=max(snow,smoothstep(.66,.74,m)*smoothstep(48.,62.,hh)*.85);
      alb=mix(alb,vec3(.80,.84,.92),snow); spec=snow*.25; gloss=18.;
    } else if(uMat==11){ /* sea floor */
      float r=sin(vW.x*2.2+nz(vW.xz*.05).r*14.);
      alb=mix(vec3(.55,.46,.30),vec3(.20,.24,.19),smoothstep(.45,.68,nz(vW.xz*.07).g));
      alb*=.75+.5*nz(vW.xz*.8).b; n=normalize(n+vec3(r*.18,0.,0.));
    } else if(uMat==13){ /* brain coral grooves */
      float g=sin(nz(vW.xz*.22+vW.y*.1).r*70.); alb*=.62+.45*smoothstep(-.3,.5,g); n=normalize(n+vec3(g*.25));
    }
  }
  float sh=shadow(), ndl=dot(n,uSun);
  if(uSky==5) sh*=uMat==10?smoothstep(10.,44.,vW.y):.10;
  float wrap=thru>0.?max(0.,(ndl+.45)/1.45):max(ndl,0.);
  vec3 amb=mix(uAmbGnd,uAmbSky,n.y*.5+.5);
  vec3 c=alb*(amb+uSunCol*wrap*sh);
  c+=alb*uSunCol*thru*pow(max(dot(-V,uSun),0.),3.)*(.35+.65*sh)*1.4;
  c+=uSunCol*spec*pow(max(dot(n,normalize(uSun+V)),0.),gloss)*sh;
  if(uCaustic>0.){ vec2 q=vW.xz*.11;
    float a=nz(q+vec2(uTime*.018,uTime*.011)).g, b=nz(q*1.3-vec2(uTime*.015,-uTime*.02)).g;
    c+=alb*vec3(.5,.9,.85)*pow(clamp(1.-abs(a-b)*5.,0.,1.),4.)*uCaustic*clamp(n.y+.4,0.,1.); }
  c+=vec3(1.,.28,.03)*emit;
  if(uMat==6||uMat==12){
    vec2 q=vW.xz; float t=uTime;
    vec2 g=(nz(q*.021+vec2(t*.010,t*.006)).rg-.5)+(nz(q*.083-vec2(t*.021,0.)).gb-.5)*.6;
    vec3 wn=normalize(vec3(g.x*.7,1.,g.y*.7));
    if(uMat==6){ vec3 r=reflect(-V,wn); r.y=abs(r.y); float f=.04+.96*pow(1.-max(dot(wn,V),0.),5.);
      c=mix(vC*(uAmbSky+uSunCol*.25),skyColor(r),f); c+=uSunCol*pow(max(dot(r,uSun),0.),220.)*2.*sh; alpha=1.; }
    else { float up=max(-V.y,0.); float win=smoothstep(.55,.8,up+g.x*.35);
      c=mix(vec3(.01,.17,.24),vec3(.55,.92,.95),win); c+=pow(max(.0,1.-abs(g.x-g.y)*4.),5.)*.28; }
  }
  float dist=length(uCam-vW);
  float fog=1.-exp(-pow(dist*uFogDen,1.35));
  vec3 fc=uFog+uSunCol*pow(max(dot(-V,uSun),0.),7.)*.22*(uSky==5?0.:1.);
  if(uSky==3) fc=skyColor(-V);
  c=mix(c,fc,fog);
  if(uSky==5&&uMat==10){ float mist=smoothstep(.35,.7,nz(vW.xz*.006+vec2(uTime*.004,0.)).r)*(1.-smoothstep(6.,24.,vW.y))*smoothstep(70.,150.,dist);
    c=mix(c,vec3(.34,.30,.44),mist*.85); }
  o=vec4(c,alpha);
}`;

const SHADOW_VS = VS;
const SHADOW_FS = HEAD + `
in vec2 vUv; uniform int uMat; uniform sampler2D uTex; out vec4 o;
void main(){ if((uMat==2||uMat==8) && texture(uTex,vUv).a<.4) discard; o=vec4(1.); }`;

const FULL_VS = HEAD + `
out vec2 vUv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); vUv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;

const SKY_FS = HEAD + `
in vec2 vUv; uniform vec3 uF, uR, uU; out vec4 o;
${SKY_FN}
void main(){ vec2 q=vUv*2.-1.; o=vec4(skyColor(normalize(uF+uR*q.x+uU*q.y)),1.); }`;

/* the invented planet, computed for every pixel */
const PLANET_FS = HEAD + `
in vec2 vUv; uniform vec3 uCam, uF, uR, uU, uSun; uniform float uTime; out vec4 o;
float h31(vec3 p){ p=fract(p*.3183099+vec3(.1,.2,.3)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fb(vec3 p,int n){ float s=0.,a=.5; for(int i=0;i<n;i++){ s+=a*vn(p); p=p*2.07+vec3(11.3,5.1,7.7); a*=.5; } return s; }
const vec3 DES=vec3(.82,.42,.39), SEA=vec3(-.30,.10,.95), JUN=vec3(-.93,.05,-.36);
float elev(vec3 p,int oct){
  vec3 w=vec3(fb(p*2.+3.,3),fb(p*2.+9.,3),fb(p*2.+15.,3));
  float e=fb(p*1.7+w*1.6,oct)-.50;
  e+=.19*smoothstep(.80,.99,dot(p,normalize(DES))) + .19*smoothstep(.80,.99,dot(p,normalize(JUN)));
  e-=.28*smoothstep(.72,.98,dot(p,normalize(SEA)));
  return e;
}
void main(){
  vec2 q=vUv*2.-1.; vec3 rd=normalize(uF+uR*q.x+uU*q.y), ro=uCam;
  float b=dot(ro,rd), c2=dot(ro,ro)-1., disc=b*b-c2;
  vec3 col=vec3(.004,.007,.018);
  float neb=fb(rd*2.6,5); col+=vec3(.05,.03,.10)*pow(neb,3.)*2.2+vec3(.0,.05,.07)*pow(fb(rd*4.+7.,4),4.)*2.;
  for(int i=0;i<2;i++){ float s=i==0?170.:420.; vec3 g=floor(rd*s); float r=h31(g);
    if(r>.985) col+=vec3(.85,.9,1.)*smoothstep(.6,.0,length(fract(rd*s)-.5))*(i==0?1.2:.6); }
  float closest=length(ro-rd*b);
  if(disc>0. && -b>0.){
    float t=-b-sqrt(disc); vec3 p=ro+rd*t;
    float alt=length(ro)-1.; int oct=alt<.5?9:7;
    float e=elev(p,oct);
    float eps=max(.0012,t*.0022);
    vec3 tx=normalize(cross(p,vec3(0,1,.001))), ty=cross(p,tx);
    float ex=elev(normalize(p+tx*eps),oct)-e, ey=elev(normalize(p+ty*eps),oct)-e;
    float land=smoothstep(-.003,.003,e);
    vec3 n=normalize(p-(tx*ex+ty*ey)/eps*.11*land);
    float detail=fb(p*38.,4), fine=fb(p*190.,3);
    float lat=abs(p.y)+(detail-.5)*.16;
    float moist=fb(p*3.1+20.,5);
    vec3 green=mix(vec3(.015,.085,.028),vec3(.10,.19,.045),smoothstep(.35,.65,detail));
    vec3 dry=mix(vec3(.42,.25,.11),vec3(.66,.47,.23),smoothstep(.3,.7,fb(p*14.,4)));
    float arid=smoothstep(.50,.40,moist)*(1.-smoothstep(.45,.7,lat));
    arid=max(arid,smoothstep(.91,.98,dot(p,normalize(DES))+(detail-.5)*.08));
    arid*=1.-smoothstep(.86,.97,dot(p,normalize(JUN)));
    vec3 g=mix(green,dry,arid);
    g=mix(g,vec3(.17,.12,.09),smoothstep(.10,.19,e));
    g*=.75+.5*fine;
    float snow=max(smoothstep(.74,.81,lat),smoothstep(.20,.25,e+(detail-.5)*.08)*(1.-arid));
    g=mix(g,vec3(.82,.86,.92),snow);
    float depth=clamp(-e*7.,0.,1.);
    vec3 sea=mix(vec3(.02,.26,.30),vec3(.004,.030,.11),sqrt(depth));
    sea=mix(sea,vec3(.72,.82,.90),smoothstep(.83,.86,lat+(fine-.5)*.1)); /* sea ice */
    vec3 surf=mix(sea,g,land);
    float dif=max(dot(n,uSun),0.), dayf=smoothstep(-.15,.3,dot(p,uSun));
    vec3 lit=surf*(vec3(.06,.10,.18)+vec3(1.35,1.22,1.05)*dif*dayf);
    float wave=fb(p*260.+uTime*.4,2);
    vec3 wn=normalize(p+(vec3(wave)-.5)*.05);
    lit+=vec3(1.,.85,.6)*pow(max(dot(reflect(rd,wn),uSun),0.),90.)*(1.-land)*.9;
    /* clouds and their shadows */
    float tt=uTime*.006; vec3 cp=vec3(p.x*cos(tt)-p.z*sin(tt),p.y,p.x*sin(tt)+p.z*cos(tt));
    vec3 cw=cp+vec3(fb(cp*3.,3),fb(cp*3.+5.,3),fb(cp*3.+9.,3))*.55;
    float cl=smoothstep(.50,.72,fb(cw*3.6,6));
    float csh=smoothstep(.50,.72,fb((cw+uSun*.025)*3.6,5));
    lit*=1.-.42*csh;
    lit=mix(lit,vec3(1.02,1.0,.98)*(.10+.95*max(dot(p,uSun),0.)),cl*.92*smoothstep(.03,.45,alt));
    float rim=pow(1.-max(dot(p,-rd),0.),3.);
    col=mix(lit,vec3(.22,.50,.95)*(.15+dayf),rim*.85);
  }
  float glow=exp(-max(closest-1.,0.)*26.)*step(1.,closest)*step(b,0.);
  col+=vec3(.20,.52,1.)*glow*(.25+smoothstep(-.3,.6,dot(normalize(ro-rd*b),uSun)));
  col=col/(1.+col*.18); o=vec4(pow(max(col,0.),vec3(.4545)),1.);
}`;

/* rain, snow, blown sand, bubbles, embers and fireflies */
const PART_VS = HEAD + `
layout(location=0) in vec4 aS; uniform mat4 uVP; uniform vec3 uCam; uniform float uTime, uPx; uniform int uKind;
out float vA;
void main(){
  float t=uTime; vec3 box=vec3(30.,18.,30.), vel=vec3(0.);
  if(uKind==0){ box=vec3(26.,16.,26.); vel=vec3(.6,-17.,0.); }
  if(uKind==1){ vel=vec3(.9,-1.5-aS.w,.2); }
  if(uKind==2){ box=vec3(40.,6.,40.); vel=vec3(9.+aS.w*5.,0.,2.); }
  if(uKind==3){ vel=vec3(0.,1.1+aS.w,0.); }
  if(uKind==4){ box=vec3(90.,45.,90.); vel=vec3(1.4,2.5+aS.w*2.,0.); }
  if(uKind==5){ box=vec3(26.,7.,26.); vel=vec3(0.,.12,0.); }
  vec3 p=aS.xyz*box+vel*t;
  if(uKind==1||uKind==3||uKind==5) p.xz+=vec2(sin(t*.8+aS.w*30.),cos(t*.7+aS.w*20.))*.5;
  vec3 c=uCam; if(uKind==2) c.y=3.; if(uKind==4) c=vec3(uCam.x,23.,uCam.z-30.);
  p=mod(p-c+box*.5,box)-box*.5+c;
  if(uKind==0 && gl_VertexID%2==1) p-=vel*.035;
  gl_Position=uVP*vec4(p,1.);
  float size=uKind==1?.075:uKind==3?.11:uKind==4?.22:uKind==5?.07:.05;
  gl_PointSize=clamp(size*(.5+aS.w)*uPx/max(gl_Position.w,.1),1.,26.);
  vA=clamp(gl_Position.w*.45,0.,1.)*(uKind==5?.5+.5*sin(t*2.+aS.w*40.):1.);
}`;
const PART_FS = HEAD + `
uniform int uKind; in float vA; out vec4 o;
void main(){
  if(uKind==0){ o=vec4(.80,.88,.95,.30*vA); return; }
  vec2 q=gl_PointCoord-.5; float r=length(q)*2.; if(r>1.) discard;
  float a=smoothstep(1.,.2,r); vec3 c=vec3(1.);
  if(uKind==2){ c=vec3(.90,.72,.45); a*=.5; }
  if(uKind==3){ a=smoothstep(.55,.85,r)*smoothstep(1.,.85,r)*.8+smoothstep(.3,.0,length(q+.16)*2.); c=vec3(.8,.95,1.); }
  if(uKind==4){ c=vec3(1.,.45,.08); }
  if(uKind==5){ c=vec3(.85,1.,.35); }
  o=vec4(c,a*vA);
}`;

/* flames and smoke that always face the camera */
const BILL_VS = HEAD + `
layout(location=4) in vec4 iA; layout(location=5) in vec4 iB; uniform mat4 uVP; uniform vec3 uRight; uniform float uTime; uniform int uKind;
out vec2 vUv; out float vS;
void main(){
  vec2 q=vec2(gl_VertexID&1, gl_VertexID>>1); vec3 p=iA.xyz; float s=iA.w, fade=1.;
  if(uKind==2){ p.x+=sin(uTime*.03+iB.x*20.)*12.; }
  if(uKind==1){ float k=fract(uTime*.045+iB.x); p+=vec3(k*16.,k*26.,0.); s*=.35+k*1.4; fade=sin(k*3.14159); }
  p+=uRight*(q.x-.5)*s+vec3(0.,(q.y-(uKind>0?.5:0.))*s*(uKind==0?1.7:uKind==2?.34:1.),0.);
  vUv=q; vS=iB.x*10.+(uKind==1?fade:0.); gl_Position=uVP*vec4(p,1.);
}`;
const BILL_FS = HEAD + `
uniform sampler2D uNoise; uniform float uTime; uniform int uKind; in vec2 vUv; in float vS; out vec4 o;
void main(){
  if(uKind==0){
    float n=texture(uNoise,vec2(vUv.x*.6+vS*.13,vUv.y*.5-uTime*.55)).r;
    float m=(1.-abs(vUv.x-.5)*2.)*(1.-vUv.y)+(n-.5)*1.5; float a=smoothstep(.12,.55,m);
    o=vec4(mix(vec3(.9,.16,.01),vec3(1.,.85,.35),smoothstep(.45,.95,m)),a);
  } else if(uKind==2){
    float n=texture(uNoise,vUv*vec2(.9,.45)+vS*.11).g*.65+texture(uNoise,vUv*vec2(2.4,1.2)+vS*.3).b*.35;
    float a=smoothstep(.5,.08,length(vUv-.5))*smoothstep(.36,.66,n);
    o=vec4(mix(vec3(.24,.23,.38),vec3(.72,.48,.50),smoothstep(.35,.85,vUv.y+n*.3)),a*.8);
  } else {
    float n=texture(uNoise,vUv*.45+vS*.07-vec2(0.,uTime*.02)).g;
    float a=smoothstep(.5,.05,length(vUv-.5))*smoothstep(.2,.7,n)*fract(vS);
    o=vec4(mix(vec3(.10,.085,.08),vec3(.42,.37,.34),n),min(1.,a*1.6));
  }
}`;

/* final pass: light shafts, heat haze, water wobble, vignette, fades */
const POST_FS = HEAD + `
in vec2 vUv; uniform sampler2D uTex, uNoise; uniform float uTime, uRays, uHeat, uWater, uFade, uAsp; uniform vec2 uSunP; uniform vec3 uFadeCol; out vec4 o;
void main(){
  vec2 uv=vUv;
  if(uHeat>0.){ float m=smoothstep(.75,.3,uv.y)*uHeat;
    uv.x+=(texture(uNoise,vec2(uv.x*2.,uv.y*5.-uTime*.35)).r-.5)*.012*m;
    uv.y+=(texture(uNoise,vec2(uv.x*3.+.4,uv.y*6.-uTime*.4)).g-.5)*.009*m; }
  if(uWater>0.) uv+=vec2(sin(uv.y*17.+uTime*1.6),cos(uv.x*13.+uTime*1.3))*.0035*uWater;
  vec3 c=texture(uTex,uv).rgb;
  if(uRays>0.){ vec2 d=(uSunP-uv)/28.; vec2 p=uv; float acc=0., w=1.;
    for(int i=0;i<28;i++){ p+=d; vec3 s=texture(uTex,p).rgb; acc+=max(dot(s,vec3(.3,.6,.1))-.55,0.)*w; w*=.94; }
    float shaft=1.;
    if(uWater>0.){ float ang=atan(uv.y-1.25,(uv.x-uSunP.x)*uAsp);
      shaft=0.; c+=vec3(.12,.34,.36)*smoothstep(.5,.75,texture(uNoise,vec2(ang*.9,uTime*.02)).r)*smoothstep(.1,.95,uv.y)*uRays; }
    c+=vec3(1.,.92,.70)*acc*.105*uRays*shaft; }
  c=c/(1.+c*.22)*1.16; c=pow(max(c,0.),vec3(.92));
  vec2 v=vUv-.5; c*=1.-dot(v,v)*.55;
  c+=(fract(sin(dot(vUv+uTime,vec2(12.9898,78.233)))*43758.5453)-.5)*.018;
  c=mix(c,uFadeCol,uFade);
  o=vec4(c,1.);
}`;

/* ───────── 3. textures drawn in code ───────── */
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }

/* one leaf with midrib, two-tone halves and veins */
function leaf(g, x, y, len, wid, ang, hue, sat, lit) {
  g.save(); g.translate(x, y); g.rotate(ang);
  for (const side of [1, -1]) {
    g.fillStyle = `hsl(${hue} ${sat}% ${lit + side * 3.5}%)`;
    g.beginPath(); g.moveTo(0, 0);
    g.bezierCurveTo(len * .25, side * wid, len * .65, side * wid * .8, len, 0);
    g.closePath(); g.fill();
  }
  g.strokeStyle = `hsl(${hue + 8} ${sat}% ${lit + 16}%)`; g.lineWidth = Math.max(1, wid * .09);
  g.beginPath(); g.moveTo(0, 0); g.lineTo(len * .92, 0); g.stroke();
  g.lineWidth = .8;
  for (let k = .2; k < .75; k += .17) for (const s of [1, -1]) { g.beginPath(); g.moveTo(len * k, 0); g.lineTo(len * (k + .17), s * wid * .42); g.stroke(); }
  g.restore();
}
function leafClusterTex() {
  const [c, g] = makeCanvas(512, 512), r = rng(7);
  g.strokeStyle = '#3a2b17'; g.lineCap = 'round';
  for (let i = 0; i < 11; i++) {
    const a = i / 11 * TAU + r() * .4, L = 120 + r() * 90;
    g.lineWidth = 5; g.beginPath(); g.moveTo(256, 256);
    g.quadraticCurveTo(256 + Math.cos(a + .25) * L * .5, 256 + Math.sin(a + .25) * L * .5, 256 + Math.cos(a) * L, 256 + Math.sin(a) * L); g.stroke();
  }
  for (let i = 0; i < 230; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * 195, x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d, depth = i / 230;
    leaf(g, x, y, 38 + r() * 26, 11 + r() * 8, a + (r() - .5) * 1.7, 82 + r() * 42, 48 + r() * 22, 15 + depth * 20 + r() * 8);
  }
  return c;
}
function fernTex() {
  const [c, g] = makeCanvas(512, 512), r = rng(11);
  for (let i = 0; i < 30; i++) {
    const t = i / 30, y = 505 - t * 490, len = 40 + Math.sin(Math.min(1, t * 1.15) * Math.PI) * 190 * (1 - t * .35);
    for (const s of [-1, 1]) leaf(g, 256, y, len, 13 * (1 - t * .5), s > 0 ? -.35 : Math.PI + .35, 95 + r() * 20, 55, 22 + t * 14 + r() * 5);
  }
  g.strokeStyle = '#41601f'; g.lineWidth = 7; g.beginPath(); g.moveTo(256, 510); g.lineTo(256, 20); g.stroke();
  return c;
}
function grassTex() {
  const [c, g] = makeCanvas(512, 512), r = rng(5);
  for (let i = 0; i < 90; i++) {
    const x = 256 + (r() - .5) * 250, h = 190 + r() * 310, bend = (r() - .5) * 260 + (x - 256) * .6, w = 6 + r() * 9;
    g.fillStyle = `hsl(${78 + r() * 42} ${40 + r() * 30}% ${17 + r() * 24}%)`;
    g.beginPath(); g.moveTo(x - w, 512); g.quadraticCurveTo(x + bend * .2, 512 - h * .75, x + bend, 512 - h); g.quadraticCurveTo(x + bend * .2 + w, 512 - h * .7, x + w, 512); g.fill();
  }
  return c;
}
function fanTex() {
  const [c, g] = makeCanvas(512, 512), r = rng(23);
  const grow = (x, y, a, len, w, d) => {
    const nx = x + Math.cos(a) * len, ny = y + Math.sin(a) * len;
    g.strokeStyle = `hsl(0 0% ${70 + r() * 30}%)`; g.lineWidth = w; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
    if (d > 0) { grow(nx, ny, a - .28 - r() * .25, len * .83, w * .72, d - 1); grow(nx, ny, a + .28 + r() * .25, len * .83, w * .72, d - 1); }
  };
  for (const a of [-2.1, -1.57, -1.05]) grow(256, 505, a, 100, 18, 6);
  return c;
}
function wingTex() {
  const [c, g] = makeCanvas(512, 512);
  for (const s of [-1, 1]) {
    g.save(); g.translate(256, 256); g.scale(s, 1);
    const wing = () => { g.beginPath(); g.moveTo(4, -30); g.bezierCurveTo(60, -250, 270, -240, 236, -70); g.bezierCurveTo(215, 5, 90, 0, 8, 10); g.bezierCurveTo(140, 20, 210, 120, 130, 200); g.bezierCurveTo(70, 245, 20, 130, 4, 30); g.closePath(); };
    wing(); g.fillStyle = '#1a1208'; g.fill(); g.save(); g.translate(8, -4); g.scale(.86, .86); wing();
    const gr = g.createRadialGradient(0, 0, 10, 0, 0, 250); gr.addColorStop(0, '#fff6c8'); gr.addColorStop(.45, '#ffb21e'); gr.addColorStop(1, '#e4520a'); g.fillStyle = gr; g.fill(); g.restore();
    g.strokeStyle = '#2a1a08'; g.lineWidth = 6; for (const [x, y] of [[200, -170], [215, -90], [190, -30], [140, 130], [90, 180]]) { g.beginPath(); g.moveTo(5, 0); g.quadraticCurveTo(x * .6, y * .4, x * .92, y * .92); g.stroke(); }
    g.fillStyle = '#fff'; for (const [x, y] of [[212, -150], [222, -115], [220, -80], [125, 190], [155, 160]]) { g.beginPath(); g.arc(x, y, 8, 0, TAU); g.fill(); }
    g.restore();
  }
  g.fillStyle = '#140d05'; g.beginPath(); g.ellipse(256, 262, 12, 95, 0, 0, TAU); g.fill();
  return c;
}
/* tiling noise in three channels, sampled by the shaders */
function noiseData(size) {
  const data = new Uint8Array(size * size * 4);
  const layer = (seed, base) => {
    const out = new Float32Array(size * size);
    let amp = .5;
    for (let f = base; f <= size / 2; f *= 2) {
      const r = rng(seed + f), grid = Float32Array.from({ length: f * f }, r);
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const gx = x / size * f, gy = y / size * f, xi = gx | 0, yi = gy | 0, xf = gx - xi, yf = gy - yi;
        const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), at = (a, b) => grid[(b % f) * f + (a % f)];
        out[y * size + x] += amp * mix(mix(at(xi, yi), at(xi + 1, yi), u), mix(at(xi, yi + 1), at(xi + 1, yi + 1), u), v);
      }
      amp *= .52;
    }
    return out;
  };
  const l = [layer(101, 4), layer(202, 8), layer(303, 16)];
  for (let i = 0; i < size * size; i++) { for (let k = 0; k < 3; k++) data[i * 4 + k] = clamp(l[k][i] * 1.05) * 255; data[i * 4 + 3] = 255; }
  return data;
}

/* ───────── 4. shapes ───────── */
class Geo {
  constructor() { this.v = []; this.i = []; this.n = 0; }
  vert(p, n, u, v, c, a = 0) { this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], u, v, c[0], c[1], c[2], a); return this.n++; }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  /* tube along a list of points, used for trunks, branches, coral, palms */
  tube(pts, radius, col, sides = 7, sway = () => 0, rib = 0) {
    const base = this.n; let dist = 0;
    for (let s = 0; s < pts.length; s++) {
      const dir = norm(sub(pts[Math.min(s + 1, pts.length - 1)], pts[Math.max(s - 1, 0)]));
      const side = norm(cross(dir, Math.abs(dir[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), up = cross(side, dir);
      if (s) dist += Math.hypot(...sub(pts[s], pts[s - 1]));
      const t = s / (pts.length - 1);
      for (let k = 0; k <= sides; k++) {
        const a = k / sides * TAU, nn = add(mul(side, Math.cos(a)), mul(up, Math.sin(a)));
        const r = radius(t) * (rib && k % 2 ? 1 - rib : 1);
        this.vert(add(pts[s], mul(nn, r)), nn, k / sides, dist, col, sway(t));
      }
    }
    for (let s = 0; s < pts.length - 1; s++) for (let k = 0; k < sides; k++) {
      const a = base + s * (sides + 1) + k; this.quad(a, a + 1, a + sides + 2, a + sides + 1);
    }
  }
  /* flat card with a texture on it */
  card(centre, ax, ay, normal, col, sway = 0) {
    const p = (x, y) => add(add(centre, mul(ax, x)), mul(ay, y));
    this.quad(this.vert(p(-1, -1), normal, 0, 1, col, sway), this.vert(p(1, -1), normal, 1, 1, col, sway),
      this.vert(p(1, 1), normal, 1, 0, col, sway), this.vert(p(-1, 1), normal, 0, 0, col, sway));
  }
  /* bent strip: fern fronds and palm leaves */
  frond(start, dir, length, width, droop, col, seg = 7) {
    const side = norm(cross(dir, [0, 1, 0])), base = this.n;
    for (let s = 0; s <= seg; s++) {
      const t = s / seg, p = add(add(start, mul(dir, length * t)), [0, -droop * t * t * length, 0]);
      const nrm = norm(add([0, 1, 0], mul(dir, droop * t * 1.5)));
      for (const k of [-1, 1]) this.vert(add(add(p, mul(side, k * width)), [0, -.18 * width, 0]), nrm, (k + 1) / 2, 1 - t, col, t * t * .9);
      this.vert(p, nrm, .5, 1 - t, col, t * t * .9);
    }
    for (let s = 0; s < seg; s++) { const a = base + s * 3, b = a + 3; this.quad(a, a + 2, b + 2, b); this.quad(a + 2, a + 1, b + 1, b + 2); }
  }
  /* lumpy ball: rocks, icebergs, brain coral, bushes of stone */
  blob(centre, size, lump, col, seed = 1, cols = 18, rows = 12) {
    const base = this.n, pts = [];
    for (let y = 0; y <= rows; y++) for (let x = 0; x <= cols; x++) {
      const th = y / rows * Math.PI, ph = x / cols * TAU, d = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
      const r = 1 + (fbm(d[0] * 2.3 + seed + d[1], d[2] * 2.3 - d[1] * 1.7, 3) - .45) * lump;
      pts.push([centre[0] + d[0] * size[0] * r, centre[1] + d[1] * size[1] * r, centre[2] + d[2] * size[2] * r]);
    }
    const at = (x, y) => pts[y * (cols + 1) + x];
    for (let y = 0; y <= rows; y++) for (let x = 0; x <= cols; x++) {
      const a = sub(at((x + 1) % cols, y), at((x + cols - 1) % cols, y)), b = sub(at(x, Math.min(y + 1, rows)), at(x, Math.max(y - 1, 0)));
      let n = cross(a, b); if (y === 0) n = [0, 1, 0]; if (y === rows) n = [0, -1, 0];
      this.vert(at(x, y), norm(n), x / cols, y / rows, col, 0);
    }
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const a = base + y * (cols + 1) + x; this.quad(a, a + 1, a + cols + 2, a + cols + 1); }
  }
  /* heightfield ground */
  ground(x0, x1, z0, z1, nx, nz, h, col) {
    const base = this.n, dx = (x1 - x0) / nx, dz = (z1 - z0) / nz;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = x0 + i * dx, z = z0 + j * dz, y = h(x, z);
      const n = norm([h(x - dx * .5, z) - h(x + dx * .5, z), dx, h(x, z - dz * .5) - h(x, z + dz * .5)]);
      this.vert([x, y, z], n, i / nx, j / nz, typeof col === 'function' ? col(x, y, z) : col);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i; this.quad(a, a + nx + 1, a + nx + 2, a + 1); }
  }
}

/* a whole tree: returns separate wood and leaf meshes */
function makeTree(seed, o) {
  const r = rng(seed), wood = new Geo(), leaves = new Geo(), bark = o.bark || [.24, .16, .10];
  const H = o.h, trunk = [];
  let x = 0, z = 0;
  for (let i = 0; i <= 8; i++) { const t = i / 8; x += (r() - .5) * H * .022; z += (r() - .5) * H * .022; trunk.push([x, t * H * o.trunk - .2, z]); }
  wood.tube(trunk, t => o.r * (1 - t * .55) * (1 + Math.pow(1 - t, 9) * 1.4), bark, o.sides || 9, t => t * t * .15);
  const top = trunk[8], centre = [top[0], H * o.crownY, top[2]];
  const card = (p, size) => {
    const out = norm(add(sub(p, centre), [0, o.flat ? H * .2 : H * .06, 0]));
    const ax = norm([r() - .5, (r() - .5) * .5, r() - .5]), ay = norm(cross(ax, norm([r() - .5, 1.2, r() - .5])));
    const shade = .62 + .55 * clamp((p[1] - centre[1]) / (H * .22) * .5 + .5) + r() * .15;
    leaves.card(p, mul(ax, size), mul(cross(ay, ax), size), out, [shade, shade, shade], .35 + r() * .4);
  };
  for (let b = 0; b < o.branches; b++) {
    const k = .55 + .45 * (b / o.branches), from = trunk[Math.floor(k * 8)];
    const a = b * 2.4 + r(), reach = o.spread * (.55 + r() * .55), rise = (o.flat ? .10 : .22) * H * (.5 + r());
    const end = [from[0] + Math.cos(a) * reach, from[1] + rise, from[2] + Math.sin(a) * reach];
    const mid = [mix(from[0], end[0], .5), mix(from[1], end[1], .75), mix(from[2], end[2], .5)];
    if (!o.noWood) wood.tube([from, mid, end], t => o.r * .34 * (1 - t * .75), bark, 5, t => .15 + t * .25);
    if (o.bare) continue;
    for (let n = 0; n < o.cards; n++) {
      const t = .5 + r() * .5, base = lerp3(mid, end, clamp(t * 1.5 - .5));
      const d = norm([r() - .5, r() - .5, r() - .5]), rad = o.clump * Math.cbrt(r());
      card([base[0] + d[0] * rad, base[1] + d[1] * rad * (o.flat ? .3 : .75), base[2] + d[2] * rad], o.leaf * (.7 + r() * .6));
    }
  }
  if (!o.bare) for (let n = 0; n < o.cards * 3; n++) {
    const d = norm([r() - .5, r() - .5, r() - .5]), rad = o.spread * .6 * Math.cbrt(r());
    card([top[0] + d[0] * rad, H * o.crownY + d[1] * rad * (o.flat ? .25 : .6) + H * .04, top[2] + d[2] * rad], o.leaf);
  }
  return { wood, leaves };
}
function makeFern(seed) {
  const g = new Geo(), r = rng(seed);
  for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + r(), up = .5 + r() * .9, s = .75 + r() * .4; g.frond([0, .05, 0], norm([Math.cos(a), up, Math.sin(a)]), 1.25 * s, .34 * s, .75 + r() * .3, [s, s, s], 6); }
  return g;
}
function makeTuft() {
  const g = new Geo();
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI, ax = [Math.cos(a) * .42, 0, Math.sin(a) * .42], base = g.n;
    for (const [sx, sy] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) g.vert(add(mul(ax, sx), [0, sy * .65, 0]), [0, 1, 0], (sx + 1) / 2, 1 - sy, [.66, .72, .6], sy * .5);
    g.quad(base, base + 1, base + 2, base + 3);
  }
  return g;
}
function makePalm(seed, H = 8) {
  const r = rng(seed), wood = new Geo(), leaves = new Geo(), pts = [], lean = (r() - .5) * 3;
  for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([lean * t * t, t * H - .3, lean * .3 * t * t]); }
  wood.tube(pts, t => .30 - t * .12, [.34, .24, .14], 10, t => t * t * .2, .16);
  const top = pts[10];
  for (let i = 0; i < 15; i++) { const a = i / 15 * TAU + r() * .3, up = -.1 + (i % 3) * .5; leaves.frond(top, norm([Math.cos(a), up, Math.sin(a)]), 3.6 + r(), .75, .5 + r() * .25, [1.15, 1.05, .8], 8); }
  for (let i = 0; i < 6; i++) wood.blob([top[0] + Math.cos(i) * .3, top[1] - .3, top[2] + Math.sin(i) * .3], [.17, .22, .17], .1, [.35, .14, .04], i, 8, 6);
  return { wood, leaves };
}
function makeCactus(seed) {
  const g = new Geo(), r = rng(seed), col = [.13, .27, .12];
  const column = (pts, rad) => g.tube(pts, t => rad * (t > .9 ? Math.sqrt(Math.max(.02, 1 - Math.pow((t - .9) / .1, 2))) : 1), col, 20, () => 0, .17);
  const line = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp3(a, b, i / n));
  const H = 3 + r() * 2; column(line([0, -.2, 0], [0, H, 0], 14), .34);
  for (let i = 0; i < 2 + (r() > .5 ? 1 : 0); i++) {
    const s = i % 2 ? -1 : 1, y = H * (.35 + r() * .2), x = s * (.8 + r() * .3), z = (r() - .5) * .6;
    column([[s * .2, y, 0], [x * .75, y + .05, z * .7], [x, y + .35, z], ...line([x, y + .7, z], [x, y + 1.3 + r(), z], 10)], .21);
  }
  return g;
}
function makeFish(col, stripe) {
  const g = new Geo(), seg = 12, sides = 10;
  for (let s = 0; s <= seg; s++) {
    const t = s / seg, z = .55 - t * 1.1, r = Math.sin(Math.pow(t, .72) * Math.PI) * .2 + .012;
    const c = stripe && (s === 3 || s === 4 || s === 8) ? stripe : col;
    for (let k = 0; k <= sides; k++) { const a = k / sides * TAU, n = [Math.cos(a), Math.sin(a), 0]; g.vert([n[0] * r * .55, n[1] * r, z], n, 0, 0, n[1] < -.4 ? [.8, .82, .78] : c, t * t); }
  }
  for (let s = 0; s < seg; s++) for (let k = 0; k < sides; k++) { const a = s * (sides + 1) + k; g.quad(a, a + 1, a + sides + 2, a + sides + 1); }
  const fin = (a, b, c) => g.tri(g.vert(a, [1, 0, 0], 0, 0, col, 1), g.vert(b, [1, 0, 0], 0, 0, col, 1.3), g.vert(c, [1, 0, 0], 0, 0, col, 1.3));
  fin([0, 0, -.5], [0, .25, -.82], [0, 0, -.68]); fin([0, 0, -.5], [0, 0, -.68], [0, -.25, -.82]);
  g.tri(g.vert([0, .17, .15], [1, 0, 0], 0, 0, col, .1), g.vert([0, .33, -.15], [1, 0, 0], 0, 0, col, .2), g.vert([0, .12, -.25], [1, 0, 0], 0, 0, col, .3));
  for (const s of [-1, 1]) g.blob([s * .075, .04, .37], [.032, .032, .032], 0, [.02, .02, .02], 1, 6, 4);
  return g;
}

/* ───────── 5. engine ───────── */
let R = null;
function createEngine() {
  const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const program = (vs, fs) => {
    const p = gl.createProgram(); gl.attachShader(p, compile(gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  };
  const P = { main: program(VS, FS), shadow: program(SHADOW_VS, SHADOW_FS), sky: program(FULL_VS, SKY_FS), planet: program(FULL_VS, PLANET_FS), part: program(PART_VS, PART_FS), bill: program(BILL_VS, BILL_FS), post: program(FULL_VS, POST_FS) };

  const texture = (source, size, repeat) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    if (source instanceof Uint8Array) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
    else { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); }
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const w = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
    return t;
  };
  const T = { noise: texture(noiseData(256), 256, true), leaf: texture(leafClusterTex()), fern: texture(fernTex()), grass: texture(grassTex()), fan: texture(fanTex()), wing: texture(wingTex()) };

  /* geometry + instance list ready to draw */
  const draw = (geo, mat, inst, opt = {}) => {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.v), gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 4, 32]].forEach(([l, n, off]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 48, off); });
    const data = new Float32Array((inst || [[0, 0, 0, 1, 0, 0, 0, 0]]).flat());
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, data, opt.dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    for (const [l, off] of [[4, 0], [5, 16]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, off); gl.vertexAttribDivisor(l, 1); }
    const eb = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, eb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(geo.i), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, ib, data, count: geo.i.length, n: data.length / 8, mat, tex: opt.tex ? T[opt.tex] : T.leaf, anim: opt.anim || 0, cast: opt.cast !== false, a2c: mat === 2 || mat === 8 };
  };
  const bill = inst => {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(inst.flat()), gl.STATIC_DRAW);
    for (const [l, off] of [[4, 0], [5, 16]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, off); gl.vertexAttribDivisor(l, 1); }
    gl.bindVertexArray(null); return { vao, n: inst.length };
  };
  const particles = (kind, count) => {
    const r = rng(kind * 99 + 3), lines = kind === 0, data = [];
    for (let i = 0; i < count; i++) { const s = [r() - .5, r() - .5, r() - .5, r()]; data.push(...s); if (lines) data.push(...s); }
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0); gl.bindVertexArray(null);
    return { vao, kind, n: lines ? count * 2 : count, mode: lines ? gl.LINES : gl.POINTS };
  };

  /* shadow map, drawn once per world because the sun does not move */
  const SHADOW = PHONE ? 1024 : 2048;
  const shadowFor = scene => {
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    for (const [k, v] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
    const c = scene.shadowCentre, rad = scene.shadowRadius, eye = add(c, mul(scene.sun, rad * 2));
    scene.light = mmul(ortho(rad, 1, rad * 4), lookAt(eye, c));
    gl.viewport(0, 0, SHADOW, SHADOW); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    const s = P.shadow; gl.useProgram(s.p);
    gl.uniformMatrix4fv(s.u.uVP, false, scene.light); gl.uniform1f(s.u.uWind, 0); gl.uniform1f(s.u.uTime, 30);
    for (const d of scene.draws) {
      if (!d.cast) continue;
      gl.uniform1i(s.u.uMat, d.mat); gl.uniform1i(s.u.uAnim, d.anim); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, d.tex); gl.uniform1i(s.u.uTex, 0);
      gl.bindVertexArray(d.vao); gl.drawElementsInstanced(gl.TRIANGLES, d.count, gl.UNSIGNED_INT, 0, d.n);
    }
    gl.deleteFramebuffer(fb); scene.shadowTex = tex;
  };

  /* off-screen target */
  let W = 0, H = 0, msFB, msColor, msDepth, outFB, outTex;
  const samples = Math.min(PHONE ? 2 : 4, gl.getParameter(gl.MAX_SAMPLES));
  let scale = PHONE ? .8 : 1;
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, PHONE ? 1.5 : 1.25);
    const w = Math.max(2, Math.round(canvas.clientWidth * dpr * scale)), h = Math.max(2, Math.round(canvas.clientHeight * dpr * scale));
    if (w === W && h === H) return;
    W = canvas.width = w; H = canvas.height = h;
    [msFB, outFB].forEach(f => f && gl.deleteFramebuffer(f)); [msColor, msDepth].forEach(b => b && gl.deleteRenderbuffer(b)); outTex && gl.deleteTexture(outTex);
    msFB = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, msFB);
    msColor = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, msColor); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA8, W, H);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, msColor);
    msDepth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, msDepth); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, W, H);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, msDepth);
    outTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, outTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, W, H);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    outFB = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, outFB); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, outTex, 0);
  };
  const bindTex = (unit, tex, loc) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(loc, unit); };

  const post = (t, o) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST);
    const q = P.post; gl.useProgram(q.p); gl.bindVertexArray(null);
    bindTex(0, outTex, q.u.uTex); bindTex(1, T.noise, q.u.uNoise);
    gl.uniform1f(q.u.uTime, t % 100); gl.uniform1f(q.u.uRays, o.rays || 0); gl.uniform1f(q.u.uHeat, o.heat || 0); gl.uniform1f(q.u.uWater, o.water || 0);
    gl.uniform1f(q.u.uFade, o.fade || 0); gl.uniform1f(q.u.uAsp, W / H); gl.uniform2f(q.u.uSunP, o.sunP ? o.sunP[0] : .5, o.sunP ? o.sunP[1] : 1.2);
    gl.uniform3fv(q.u.uFadeCol, o.fadeCol || [0, 0, 0]); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const camBasis = (eye, at, fov) => {
    const f = norm(sub(at, eye)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), th = Math.tan(fov / 2);
    return { f, r: mul(r, th * W / H), u: mul(u, th), right: r };
  };

  /* draw one world */
  const renderScene = (scene, t, p, o) => {
    resize();
    if (!scene.light) shadowFor(scene);
    const cam = scene.camera(p, t);
    let { eye, at, fov = 1.0 } = cam;
    if (W < H) fov = Math.min(1.45, fov * 1.3);
    if (scene.update) scene.update(t, p);
    const view = lookAt(eye, at), VP = mmul(perspective(fov, W / H, .15, 900), view);
    const basis = camBasis(eye, at, fov);
    gl.bindFramebuffer(gl.FRAMEBUFFER, msFB); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    const common = prog => { gl.useProgram(prog.p); gl.uniform1i(prog.u.uSky, scene.sky); gl.uniform3fv(prog.u.uSun, scene.sun); gl.uniform3fv(prog.u.uSunCol, scene.sunCol); gl.uniform3fv(prog.u.uFog, scene.fog); gl.uniform1f(prog.u.uTime, t); };
    const sk = P.sky; common(sk); bindTex(0, T.noise, sk.u.uNoise); gl.uniform3fv(sk.u.uF, basis.f); gl.uniform3fv(sk.u.uR, basis.r); gl.uniform3fv(sk.u.uU, basis.u); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    const m = P.main; common(m);
    gl.uniformMatrix4fv(m.u.uVP, false, VP); gl.uniformMatrix4fv(m.u.uLight, false, scene.light);
    gl.uniform3fv(m.u.uCam, eye); gl.uniform3fv(m.u.uAmbSky, scene.ambSky); gl.uniform3fv(m.u.uAmbGnd, scene.ambGnd);
    gl.uniform1f(m.u.uFogDen, scene.fogDen * (cam.fogScale || 1)); gl.uniform1f(m.u.uBurn, scene.burn || 0); gl.uniform1f(m.u.uCaustic, scene.caustic || 0);
    gl.uniform1f(m.u.uWind, scene.wind ?? .09); gl.uniform1f(m.u.uShadowTexel, 1 / SHADOW);
    bindTex(1, T.noise, m.u.uNoise); bindTex(2, scene.shadowTex, m.u.uShadow);
    for (const d of scene.draws) {
      gl.uniform1i(m.u.uMat, d.mat); gl.uniform1i(m.u.uAnim, d.anim); bindTex(0, d.tex, m.u.uTex);
      d.a2c ? gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE) : gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      gl.bindVertexArray(d.vao); gl.drawElementsInstanced(gl.TRIANGLES, d.count, gl.UNSIGNED_INT, 0, d.n);
    }
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    const bl = P.bill;
    for (const b of scene.bills || []) {
      gl.useProgram(bl.p); gl.uniformMatrix4fv(bl.u.uVP, false, VP); gl.uniform3fv(bl.u.uRight, basis.right); gl.uniform1f(bl.u.uTime, t); gl.uniform1i(bl.u.uKind, b.kind); bindTex(0, T.noise, bl.u.uNoise);
      gl.bindVertexArray(b.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, b.n);
    }
    const pa = P.part;
    for (const s of scene.parts || []) {
      gl.useProgram(pa.p); gl.uniformMatrix4fv(pa.u.uVP, false, VP); gl.uniform3fv(pa.u.uCam, eye); gl.uniform1f(pa.u.uTime, t); gl.uniform1f(pa.u.uPx, H * 1.2); gl.uniform1i(pa.u.uKind, s.kind);
      gl.bindVertexArray(s.vao); gl.drawArrays(s.mode, 0, s.n);
    }
    gl.depthMask(true); gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, msFB); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, outFB); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    const sp = project(VP, add(eye, mul(scene.sun, 200)));
    post(t, { ...scene.post, ...o, sunP: sp.w > 0 ? [sp.x, 1 - sp.y] : [.5, 1.3], rays: sp.w > 0 || scene.post.water ? scene.post.rays : 0 });
    return VP;
  };

  /* draw the planet from a viewing direction and height */
  const renderPlanet = (t, dir, dist, lift, o) => {
    resize();
    const eye = mul(norm(dir), dist), f = mul(norm(dir), -1);
    const r = norm(cross(f, [0, 1, .02])), u = cross(r, f), th = Math.tan(.42);
    const sun = norm(add(add(mul(r, -.55), mul(u, .35)), mul(f, -.68)));
    const at = add(f, mul(u, lift * th)), at2 = add(at, mul(r, -(o.shift || 0) * th * W / H));
    gl.bindFramebuffer(gl.FRAMEBUFFER, outFB); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    const q = P.planet; gl.useProgram(q.p); gl.bindVertexArray(null);
    gl.uniform3fv(q.u.uCam, eye); gl.uniform3fv(q.u.uF, at2); gl.uniform3fv(q.u.uR, mul(r, th * Math.max(1, W / H))); gl.uniform3fv(q.u.uU, mul(u, th * Math.max(1, H / W)));
    gl.uniform3fv(q.u.uSun, sun); gl.uniform1f(q.u.uTime, t); gl.drawArrays(gl.TRIANGLES, 0, 3);
    post(t, o);
    const VP = mmul(perspective(.84, W / H, .01, 20), lookAt(eye, add(eye, at2), u));
    return { eye, VP };
  };

  return { draw, bill, particles, renderScene, renderPlanet, lower() { if (scale > .5) { scale -= .1; } }, raise() { if (scale < 1) scale += .05; } };
}

/* ───────── 6. the worlds ───────── */
const inst = (x, y, z, s, rot = 0, tint = 0, phase = 0, grow = 0) => [x, y, z, s, rot, tint, phase, grow];
function scatter(r, n, make) { const out = []; for (let i = 0, tries = 0; out.length < n && tries < n * 8; tries++) { const v = make(r, i); if (v) { out.push(v); i++; } } return out; }

/* shared tree kinds, built once */
let KIT = null;
function kit() {
  if (KIT) return KIT;
  const hi = { h: 15, r: .42, trunk: .74, crownY: .78, spread: 4.6, branches: 11, cards: PHONE ? 20 : 30, clump: 1.7, leaf: .62 };
  const lo = { h: 13, r: .34, trunk: .7, crownY: .74, spread: 3.8, branches: 7, cards: 6, clump: 1.8, leaf: 1.35, sides: 5 };
  KIT = {
    hi: [makeTree(3, hi), makeTree(14, { ...hi, h: 19, r: .5, trunk: .8, crownY: .82 }), makeTree(29, { ...hi, h: 11, r: .26, spread: 3.4 })],
    lo: [makeTree(41, lo), makeTree(57, { ...lo, h: 17, trunk: .78, crownY: .8 })],
    young: makeTree(73, { h: 5, r: .14, trunk: .7, crownY: .76, spread: 1.7, branches: 8, cards: 16, clump: .75, leaf: .34, sides: 6 }),
    fern: makeFern(4), tuft: makeTuft(),
  };
  return KIT;
}
const treeDraws = (tree, list, anim = 0, cast = true) => [R.draw(tree.wood, 1, list, { anim, cast }), R.draw(tree.leaves, 2, list, { anim, cast, tex: 'leaf' })];

const WORLDS = {
  /* opening page: walk into a rain forest while saplings grow */
  grove() {
    const r = rng(2024), K = kit();
    const path = z => Math.sin(z * .06) * 3;
    const h = (x, z) => (fbm(x * .07, z * .07) - .5) * 2.6 * smooth(1.5, 8, Math.abs(x - path(z))) + fbm(x * .5, z * .5, 2) * .18;
    const g = new Geo(); g.ground(-70, 70, -140, 30, 130, 150, h, [1, 1, 1]);
    const near = [[], [], []], far = [[], []];
    const spots = [];
    scatter(r, PHONE ? 170 : 240, () => {
      const x = (r() - .5) * 105, z = 18 - r() * 140, d = Math.abs(x - path(z));
      if (d < 4.2 || spots.some(q => Math.hypot(q[0] - x, q[1] - z) < 3.6)) return null;
      spots.push([x, z]);
      const v = inst(x, h(x, z), z, .75 + r() * .55, r() * TAU, r() * r(), r() * 9);
      (d < 17 ? near[Math.floor(r() * 3)] : far[Math.floor(r() * 2)]).push(v); return v;
    });
    const rocks = new Geo(); rocks.blob([0, 0, 0], [1, .65, .85], .9, [.20, .21, .16], 4);
    const under = (n, sMin, sMax, gap, spread = 46) => scatter(r, n, () => {
      const z = 16 - r() * 92, x = path(z) + (r() - .5) * spread; if (Math.abs(x - path(z)) < gap) return null;
      return inst(x, h(x, z) - .03, z, mix(sMin, sMax, r()), r() * TAU, r() * .5, r() * 9);
    });
    const young = [2, -4.5, -11, -18, -25, -31].map((z, i) => inst(path(z) + (i % 2 ? 2.5 : -2.6), h(path(z), z), z, .95 + (i % 3) * .2, i * 2, .25, i, 1 + i * 2.2));
    const draws = [R.draw(g, 0, null, { cast: false })];
    K.hi.forEach((t, i) => draws.push(...treeDraws(t, near[i])));
    K.lo.forEach((t, i) => draws.push(...treeDraws(t, far[i])));
    draws.push(...treeDraws(K.young, young, 4, false));
    draws.push(R.draw(K.fern, 2, under(PHONE ? 380 : 650, .5, 1.35, 2.2), { tex: 'fern' }));
    draws.push(R.draw(K.tuft, 2, under(PHONE ? 1100 : 2400, .45, 1.1, 1.1, 34), { tex: 'grass', cast: false }));
    draws.push(R.draw(rocks, 3, under(70, .25, 1.1, 2.0)));
    /* butterflies */
    /* two halves per butterfly so the wings can fold */
    const fly = new Geo();
    for (const s of [-1, 1]) { const b = fly.n; [[0, -1], [1, -1], [1, 1], [0, 1]].forEach(([x, y]) => fly.vert([s * x * .16, 0, y * .13], [0, 1, 0], .5 + s * x * .5, .5 - y * .5, [1.15, 1.15, 1.15])); fly.quad(b, b + 1, b + 2, b + 3); }
    const flies = Array.from({ length: 14 }, (_, i) => ({ z: 6 - i * 3.4, x: (i % 2 ? 1 : -1) * (.6 + r() * 2.2), y: 1.1 + r() * 1.8, s: r() * 9 }));
    const flyDraw = R.draw(fly, 8, flies.map(f => inst(f.x, f.y, f.z, 1)), { tex: 'wing', anim: 3, dynamic: true, cast: false });
    draws.push(flyDraw);
    return {
      sky: 0, sun: norm([.28, .62, -.72]), sunCol: [1.75, 1.5, 1.05], fog: [.46, .57, .52], fogDen: .022,
      ambSky: [.50, .66, .72], ambGnd: [.14, .17, .09], shadowCentre: [0, 0, -34], shadowRadius: 62,
      draws, parts: [R.particles(0, PHONE ? 900 : 2000), R.particles(5, 90)], post: { rays: 1 },
      update(t) {
        flies.forEach((f, i) => {
          const a = t * .5 + f.s, x = f.x + Math.sin(a * 1.3) * 1.2, z = f.z + Math.cos(a) * 1.4, y = f.y + Math.sin(t * 2 + f.s) * .25 + h(f.x, f.z) * .5;
          flyDraw.data.set(inst(x, y, z, 1.15, Math.atan2(Math.cos(a * 1.3) * 1.56, -Math.sin(a) * 1.4), 0, f.s), i * 8);
        });
        gl.bindBuffer(gl.ARRAY_BUFFER, flyDraw.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, flyDraw.data);
      },
      camera(p, t) {
        const z = mix(15, -34, p), x = path(z);
        return { eye: [x, 2.5 + Math.sin(t * .5) * .05 + h(x, z) * .5, z], at: [path(z - 9), mix(4.6, 2.6, smooth(0, .4, p)), z - 9], fov: 1.02 };
      },
    };
  },

  /* Arctic: a calving glacier, icebergs, open sea and falling snow */
  arctic() {
    const r = rng(77), draws = [];
    const shelf = (x, z) => -2.5 + smooth(-12, 2, z + fbm(x * .08, 3) * 12) * 3.6 + fbm(x * .06, z * .06) * 1.2;
    const g = new Geo(); g.ground(-80, 80, -22, 60, 150, 80, shelf, [.92, .95, .99]); draws.push(R.draw(g, 9, null));
    const sea = new Geo(); sea.ground(-500, 500, -500, 40, 4, 4, () => 0, [.03, .16, .22]); draws.push(R.draw(sea, 6, null, { cast: false }));
    /* ice cliff with deep vertical crevasses */
    const wall = new Geo(), nx = 300, ny = 34;
    const top = x => 13 + fbm(x * .05, 1) * 11 + (noise(x * .45, 7) - .5) * 4;
    const depth = (x, k) => -54 + Math.sin(x * .03) * 8 + (fbm(x * .13 + k * 1.7, k * 3.5) - .5) * 14 + Math.pow(noise(x * .42 + noise(k * 5, x * .1) * 2, k * 4), 2) * 5 - Math.floor(k * 3.5 + noise(x * .09, 2)) * 1.3;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const x = -110 + i * 220 / nx, k = j / ny, y = k * top(x) - 1;
      const z = depth(x, k), dzx = depth(x + .5, k) - depth(x - .5, k), dzk = depth(x, k + .03) - depth(x, k - .03);
      wall.vert([x, y, z], norm([-dzx, -dzk / (.06 * top(x)), 1]), i / nx, k, [1, 1, 1]);
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; wall.quad(a, a + 1, a + nx + 2, a + nx + 1); }
    wall.ground(-110, 110, -110, -52, 90, 30, (x, z) => top(x) - 1 + (depth(x, 1) - z) * .12 + (fbm(x * .08, z * .08) - .5) * 5 * smooth(0, 14, depth(x, 1) - z), [1, 1, 1]);
    draws.push(R.draw(wall, 4, null));
    const berg = new Geo(); berg.blob([0, 0, 0], [1, .8, .9], 1.15, [1, 1, 1], 9, 30, 20);
    draws.push(R.draw(berg, 4, [inst(-14, .4, -14, 3.4, 1), inst(16, .2, -24, 5, 2.4), inst(7, -.1, -3, 1.3, 4), inst(-25, .5, -30, 6, 5), inst(31, 0, -9, 2.6, .5), inst(-7, -.2, -32, 2, 3), inst(2, -.25, -19, 1, 2)]));
    const rubble = new Geo(); rubble.blob([0, 0, 0], [1, .35, .8], .9, [1, 1, 1], 3, 10, 7);
    draws.push(R.draw(rubble, 4, scatter(r, 90, () => inst((r() - .5) * 90, -.05, -46 + r() * 50, .25 + r() * r() * 1.2, r() * TAU))));
    /* chunks that break off the face and drop into the sea */
    const chunk = new Geo(); chunk.blob([0, 0, 0], [1, 1.5, .8], .8, [1, 1, 1], 21, 12, 9);
    const falls = [{ x: -6, s: 2.2, o: 0 }, { x: 14, s: 1.6, o: 3.1 }, { x: -27, s: 2.8, o: 5.4 }];
    const fall = R.draw(chunk, 4, falls.map(f => inst(f.x, 12, -48, f.s)), { dynamic: true, cast: false }); draws.push(fall);
    const spray = new Geo(); spray.blob([0, 0, 0], [1, .6, 1], .7, [1.1, 1.1, 1.1], 5, 8, 6);
    const drops = R.draw(spray, 9, Array.from({ length: 90 }, () => inst(0, -9, 0, .1)), { dynamic: true, cast: false }); draws.push(drops);
    const upload = d => { gl.bindBuffer(gl.ARRAY_BUFFER, d.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d.data); };
    return {
      sky: 1, sun: norm([.62, .46, .35]), sunCol: [1.25, 1.14, .98], fog: [.70, .80, .88], fogDen: .0062,
      ambSky: [.36, .50, .72], ambGnd: [.30, .40, .50], shadowCentre: [0, 0, -30], shadowRadius: 80, wind: 0,
      draws, parts: [R.particles(1, PHONE ? 900 : 2200)], post: { rays: .25 },
      update(t) {
        falls.forEach((f, i) => {
          const k = (t + f.o) % 8, y = k < 2 ? 12 : 12 - (k - 2) * (k - 2) * 4.9, z = -49 + smooth(1, 3.5, k) * 7;
          fall.data.set(inst(f.x, Math.max(y, -6), z, f.s * (k > 7 ? 0 : 1), k > 2 ? (k - 2) : 0), i * 8);
          const hit = k - 3.6;
          for (let j = 0; j < 30; j++) {
            const a = j * 2.4, v = 2 + (j % 7) * .7, up = 5 + (j % 5) * 1.8, on = hit > 0 && hit < 2;
            drops.data.set(inst(f.x + Math.cos(a) * v * hit, on ? up * hit - 4.9 * hit * hit : -9, -42 + Math.sin(a) * v * hit * .6, on ? (.45 - hit * .18) * f.s * .6 : 0, a), (i * 30 + j) * 8);
          }
        });
        upload(fall); upload(drops);
      },
      camera(p, t) { return { eye: [mix(-6, 6, p) + Math.sin(t * .15) * .4, mix(5.2, 3.6, p), mix(26, 8, p)], at: [mix(2, -3, p), mix(8, 9, p), -50], fov: .98 }; },
      labels: [{ at: [-6, 17, -48], text: 'Ice breaking off the glacier' }, { at: [16, 4.5, -24], text: 'Iceberg: most of it is under water' }, { at: [-14, 1, -12], text: 'Meltwater raising the sea' }],
    };
  },

  /* desert: glide down off the dunes into an oasis */
  desert() {
    const r = rng(31), K = kit(), OZ = -62;
    const dune = (x, z) => {
      const w = fbm(x * .011, z * .011, 3) * 4.5, a = x * .032 + z * .017 + w;
      const ridge = Math.pow(.5 - .5 * Math.cos(TAU * a + .85 * Math.sin(TAU * a)), 1.35);
      return ridge * (3 + fbm(x * .012 + 9, z * .012) * 9) + fbm(x * .05, z * .05) * 1.4;
    };
    const basin = (x, z) => Math.hypot(x, (z - OZ) * 1.15);
    const h = (x, z) => {
      const d = basin(x, z), k = smooth(17, 52, d);
      return mix(-1.5 + smooth(6, 13, d) * 2.0, dune(x, z), k);
    };
    const col = (x, y, z) => lerp3([.10, .20, .06], [.80, .50, .22], smooth(11, 19, basin(x, z) + (noise(x * .5, z * .5) - .5) * 7));
    const g = new Geo(); g.ground(-150, 150, -210, 90, PHONE ? 220 : 300, PHONE ? 220 : 300, h, col);
    const draws = [R.draw(g, 5, null)];
    const pond = new Geo(); pond.ground(-14, 14, OZ - 14, OZ + 14, 2, 2, () => -.55, [.02, .17, .16]); draws.push(R.draw(pond, 6, null, { cast: false }));
    const ring = (n, inner, outer, sMin, sMax) => scatter(r, n, () => {
      const a = r() * TAU, d = mix(inner, outer, r()), x = Math.cos(a) * d, z = OZ + Math.sin(a) * d / 1.15;
      return inst(x, h(x, z) - .08, z, mix(sMin, sMax, r()), r() * TAU, r() * .5, r() * 9);
    });
    for (const seed of [8, 19]) { const palm = makePalm(seed, seed === 8 ? 9 : 7); const list = ring(11, 10, 19, .8, 1.25); draws.push(R.draw(palm.wood, 1, list), R.draw(palm.leaves, 2, list, { tex: 'fern' })); }
    draws.push(R.draw(K.tuft, 2, ring(PHONE ? 500 : 1100, 8.6, 15, .6, 1.7), { tex: 'grass' }));
    draws.push(R.draw(K.fern, 2, ring(120, 9, 17, .4, .9), { tex: 'fern' }));
    const acacia = makeTree(91, { h: 6.5, r: .24, trunk: .55, crownY: .86, spread: 3.8, branches: 9, cards: 26, clump: 1.2, leaf: .42, flat: true, bark: [.2, .13, .08] });
    const rare = [[-18, -34], [24, -48], [-32, -70], [16, -16], [38, -88], [-9, 2]].map(([x, z], i) => inst(x, h(x, z) - .2, z, .9 + (i % 3) * .15, i * 2.1, .55, i));
    draws.push(...treeDraws(acacia, rare));
    for (const seed of [2, 6, 13]) draws.push(R.draw(makeCactus(seed), 3, scatter(r, 9, () => {
      const x = (r() - .5) * 90, z = 25 - r() * 120; if (basin(x, z) < 17 || Math.abs(x) < 5) return null;
      return inst(x, h(x, z) - .1, z, .7 + r() * .7, r() * TAU);
    })));
    const rock = new Geo(); rock.blob([0, 0, 0], [1.3, .7, 1], 1.0, [.45, .24, .13], 6);
    draws.push(R.draw(rock, 3, scatter(r, 45, () => { const x = (r() - .5) * 100, z = 30 - r() * 130; return basin(x, z) < 12 ? null : inst(x, h(x, z), z, .2 + r() * r() * 2, r() * TAU); })));
    return {
      sky: 2, sun: norm([.66, .50, -.32]), sunCol: [1.85, 1.45, .95], fog: [.90, .72, .50], fogDen: .0058,
      ambSky: [.34, .42, .58], ambGnd: [.42, .27, .15], shadowCentre: [0, 0, -45], shadowRadius: 85, wind: .07,
      draws, parts: [R.particles(2, PHONE ? 700 : 1800)], post: { rays: .35, heat: 1 },
      camera(p, t) {
        const k = smooth(0, 1, p);
        const eye = [mix(16, 3, k) + Math.sin(t * .12) * .3, 0, mix(52, OZ + 19, k)];
        eye[1] = Math.max(mix(34, 3.6, Math.pow(k, .65)), h(eye[0], eye[2]) + 2.6);
        return { eye, at: [mix(0, -1, k), mix(2, 1.6, k), mix(-30, OZ - 2, k)], fov: 1.0 };
      },
      labels: [{ at: [0, -.4, OZ], text: 'Oasis: water held by roots and shade' }, { at: [-18, 7, -34], text: 'Acacia, built for dry land' }, { at: [24, 12, -110], text: 'Moving dunes swallow farmland' }],
    };
  },

  /* under the sea: coral reef, fish, then rubbish blocking the light */
  ocean() {
    const r = rng(505), draws = [];
    const h = (x, z) => (fbm(x * .07, z * .07) - .5) * 3.4 + fbm(x * .3, z * .3, 2) * .35;
    const g = new Geo(); g.ground(-70, 70, -100, 40, 140, 140, h, [1, 1, 1]); draws.push(R.draw(g, 11, null, { cast: false }));
    const place = (n, sMin, sMax, spread = 38) => scatter(r, n, () => {
      const x = (r() - .5) * spread, z = 14 - r() * 52; if (Math.abs(x) < 1.6 && r() < .8) return null;
      return inst(x, h(x, z) - .08, z, mix(sMin, sMax, r()), r() * TAU, r(), r() * 9);
    });
    /* branching coral */
    const coral = (seed, col) => {
      const geo = new Geo(), q = rng(seed);
      const grow = (from, dir, len, rad, d) => {
        const end = add(from, mul(dir, len)), mid = add(lerp3(from, end, .5), [(q() - .5) * .15, 0, (q() - .5) * .15]);
        geo.tube([from, mid, end], t => rad * (1 - t * .3), d ? col : mul(col, 1.7), 6, () => 0);
        if (d > 0) for (let i = 0; i < 3; i++) grow(end, norm(add(dir, [(q() - .5) * 1.5, q() * .5, (q() - .5) * 1.5])), len * .74, rad * .66, d - 1);
      };
      for (let i = 0; i < 4; i++) grow([(q() - .5) * .4, 0, (q() - .5) * .4], norm([(q() - .5), 1, (q() - .5)]), .5 + q() * .25, .11, 3);
      return geo;
    };
    [[1, [.85, .14, .10]], [2, [.95, .45, .07]], [3, [.55, .12, .52]], [4, [.92, .78, .50]]].forEach(([s, c]) => draws.push(R.draw(coral(s, c), 3, place(PHONE ? 20 : 30, .5, 1.45, 30))));
    const brain = new Geo(); brain.blob([0, .35, 0], [.9, .65, .9], .35, [.62, .50, .16], 12, 26, 18);
    draws.push(R.draw(brain, 13, place(34, .4, 1.6)));
    const rock = new Geo(); rock.blob([0, 0, 0], [1.3, .9, 1.1], 1.2, [.17, .20, .19], 8);
    draws.push(R.draw(rock, 3, place(60, .4, 2.1, 46)));
    for (const [col, n] of [[[.90, .10, .22], 26], [[.95, .55, .10], 20], [[.45, .20, .80], 18]]) {
      const fan = new Geo(); fan.card([0, .9, 0], [.9, 0, 0], [0, .9, 0], [0, .2, 1], col, .06);
      draws.push(R.draw(fan, 8, place(n, .5, 1.5), { tex: 'fan' }));
    }
    const tubes = new Geo();
    for (let i = 0; i < 9; i++) { const x = Math.cos(i * 2.4) * .06 * i, z = Math.sin(i * 2.4) * .06 * i, hh = .5 + r() * .8; tubes.tube([[x, 0, z], [x * 1.3, hh * .5, z * 1.3], [x * 1.7, hh, z * 1.7]], t => .09 + t * .04, [.12, .55, .62], 9, t => t * .08); }
    draws.push(R.draw(tubes, 3, place(28, .6, 1.4)));
    const weed = new Geo();
    for (let i = 0; i < 9; i++) {
      const x = (r() - .5) * .9, z = (r() - .5) * .9, H = 1.4 + r() * 2.2, base = weed.n, seg = 8, a = r() * TAU;
      for (let s = 0; s <= seg; s++) { const t = s / seg, w = .09 * (1 - t * .85); for (const k of [-1, 1]) weed.vert([x + Math.cos(a) * w * k + Math.sin(t * 5 + i) * .12 * t, t * H, z + Math.sin(a) * w * k], [-Math.sin(a), .3, Math.cos(a)], 0, 0, [.08 + t * .14, .24 + t * .22, .05], t * t * 2.4); }
      for (let s = 0; s < seg; s++) { const q = base + s * 2; weed.quad(q, q + 1, q + 3, q + 2); }
    }
    draws.push(R.draw(weed, 7, place(PHONE ? 80 : 130, .6, 1.4, 44)));
    /* three kinds of fish moving in schools */
    const schools = [
      { col: [.98, .68, .05], stripe: null, n: PHONE ? 45 : 80, c: [-4, 3.4, -6], rx: 5.5, rz: 4, sp: .35, s: .55 },
      { col: [.05, .28, .75], stripe: [.95, .85, .1], n: PHONE ? 30 : 55, c: [6, 5.2, -12], rx: 7, rz: 5, sp: -.27, s: .75 },
      { col: [.95, .32, .04], stripe: [.95, .96, .95], n: 14, c: [1.5, 1.7, 1], rx: 3, rz: 2, sp: .5, s: .62 },
    ].map(sc => {
      const fish = Array.from({ length: sc.n }, () => ({ a: r() * 1.5, dr: .7 + r() * .6, dy: (r() - .5) * 2.2, s: sc.s * (.7 + r() * .6), ph: r() * 9 }));
      const d = R.draw(makeFish(sc.col, sc.stripe), 7, fish.map(() => inst(0, 0, 0, 1)), { anim: 2, dynamic: true, cast: false });
      draws.push(d); return { ...sc, fish, d };
    });
    /* rubbish floating on the surface */
    const bottle = new Geo(); bottle.tube([[0, 0, -.6], [0, 0, -.55], [0, 0, .2], [0, 0, .38], [0, 0, .5], [0, 0, .62]], t => [.12, .2, .2, .08, .08, .09][Math.round(t * 5)], [.45, .75, .70], 10);
    const bag = new Geo(); bag.blob([0, 0, 0], [.7, .25, .55], 1.7, [.75, .77, .80], 33, 14, 10);
    const crate = new Geo(); crate.blob([0, 0, 0], [.55, .35, .4], .3, [.55, .12, .08], 44, 8, 6);
    const tyre = new Geo(); tyre.tube(Array.from({ length: 21 }, (_, i) => [Math.cos(i / 20 * TAU) * .55, 0, Math.sin(i / 20 * TAU) * .55]), () => .2, [.025, .025, .028], 9);
    [[bottle, 260], [bag, 170], [crate, 60], [tyre, 34]].forEach(([geo, n]) => draws.push(R.draw(geo, 7, scatter(r, n, () => {
      const a = r() * TAU, d = Math.sqrt(r()) * 17; return inst(Math.cos(a) * d, 14.3 - r() * r() * 1.6, -17 + Math.sin(a) * d, .6 + r() * 1.1, r() * TAU);
    }), { cast: false })));
    const surf = new Geo(); surf.ground(-200, 200, -200, 200, 2, 2, () => 15, [0, 0, 0]); draws.push(R.draw(surf, 12, null, { cast: false }));
    return {
      sky: 3, sun: norm([.15, .93, -.3]), sunCol: [.85, 1.12, 1.08], fog: [.015, .24, .33], fogDen: .030,
      ambSky: [.22, .52, .66], ambGnd: [.05, .16, .22], shadowCentre: [0, 0, -12], shadowRadius: 34, wind: .16, caustic: 1.1,
      draws, parts: [R.particles(3, PHONE ? 110 : 220)], post: { rays: 1, water: 1 },
      update(t) {
        for (const sc of schools) {
          sc.fish.forEach((f, i) => {
            const a = t * sc.sp + f.a, x = sc.c[0] + Math.cos(a) * sc.rx * f.dr, z = sc.c[2] + Math.sin(a) * sc.rz * f.dr;
            const y = sc.c[1] + f.dy + Math.sin(t * .9 + f.ph) * .25, s = Math.sign(sc.sp);
            sc.d.data.set(inst(x, y, z, f.s, Math.atan2(-Math.sin(a) * sc.rx * s, Math.cos(a) * sc.rz * s), 0, f.ph), i * 8);
          });
          gl.bindBuffer(gl.ARRAY_BUFFER, sc.d.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, sc.d.data);
        }
      },
      camera(p, t) {
        const up = smooth(.55, .92, p), z = mix(16, -1, p);
        return {
          eye: [Math.sin(p * 4) * 2 + Math.sin(t * .4) * .25, mix(mix(6.5, 2.8, smooth(0, .35, p)), 3.4, up) + Math.sin(t * .7) * .18, z],
          at: [Math.sin(t * .3) * .4, mix(1.8, 14, up), mix(z - 12, -15, up)], fov: 1.05,
        };
      },
      labels: [{ at: [6, 5.4, -11], text: 'Fish that feed coastal families', max: .5 }, { at: [-5, .9, -4], text: 'Coral reef: the nursery of the sea', max: .5 }, { at: [0, 13.8, -16], text: 'Floating rubbish blocking the sunlight', min: .6 }],
    };
  },

  /* from the forest floor up to a drone view ringed by burned land */
  canopy() {
    const r = rng(909), K = kit(), EDGE = 46;
    const h = (x, z) => (fbm(x * .03, z * .03) - .5) * 5;
    const g = new Geo(); g.ground(-260, 260, -300, 180, 180, 170, h, [1, 1, 1]);
    const draws = [R.draw(g, 0, null, { cast: false })];
    const green = [[], []], close = [];
    const step = PHONE ? 4.4 : 3.8;
    for (let x = -EDGE; x <= EDGE; x += step) for (let z = -EDGE; z <= EDGE; z += step) {
      const px = x + (r() - .5) * 3, pz = z + (r() - .5) * 3, d = Math.hypot(px, pz) + (noise(px * .09, pz * .09) - .5) * 14;
      if (d > EDGE - 2 || (Math.abs(px) < 3.5 && pz > 4 && pz < 26)) continue;
      const v = inst(px, h(px, pz), pz, .55 + r() * r() * .95, r() * TAU, noise(px * .07, pz * .07) * r() * 1.5, r() * 9);
      if (Math.abs(px) < 12 && pz > -8 && pz < 30) close.push(v); else green[r() > .5 ? 1 : 0].push(v);
    }
    K.lo.forEach((t, i) => draws.push(...treeDraws(t, green[i])));
    draws.push(...treeDraws(K.hi[2], close), ...treeDraws(K.hi[0], close.filter((_, i) => i % 2).map(v => [v[0] + 2, v[1], v[2] - 2, v[3] * .8, v[4], v[5], v[6], 0])));
    const under = (n, a, b) => scatter(r, n, () => { const x = (r() - .5) * 30, z = 30 - r() * 34; if (Math.abs(x) < 1.2) return null; return inst(x, h(x, z), z, mix(a, b, r()), r() * TAU, r() * .4, r() * 9); });
    draws.push(R.draw(K.fern, 2, under(PHONE ? 160 : 300, .6, 1.4), { tex: 'fern' }), R.draw(K.tuft, 2, under(700, .5, 1.2), { tex: 'grass', cast: false }));
    /* the burned land around it */
    const dead = makeTree(66, { h: 10, r: .3, trunk: .8, crownY: .8, spread: 2.6, branches: 6, cards: 0, clump: 1, leaf: 1, bare: true, bark: [.035, .026, .022], sides: 5 });
    const burnedAt = (n, inner, outer, s0, s1, sink = 0) => scatter(r, n, () => {
      const a = r() * TAU, d = mix(inner, outer, Math.pow(r(), 1.3)), x = Math.cos(a) * d, z = Math.sin(a) * d;
      return inst(x, h(x, z) - sink, z, mix(s0, s1, r()), r() * TAU, 0, r() * 9);
    });
    draws.push(R.draw(dead.wood, 1, burnedAt(PHONE ? 300 : 560, EDGE + 5, 170, .3, .9, .2)));
    const stump = new Geo(); stump.tube([[0, -.2, 0], [0, .35, 0], [0, .7, 0]], t => .5 - t * .18, [.20, .11, .05], 9); stump.blob([0, .7, 0], [.34, .05, .34], .2, [.46, .28, .13], 2, 9, 4);
    draws.push(R.draw(stump, 1, burnedAt(800, EDGE + 3, 130, .5, 1.5)));
    const log = new Geo(); log.tube([[-2.6, .2, 0], [0, .3, .2], [2.6, .2, 0]], () => .3, [.06, .04, .03], 7);
    draws.push(R.draw(log, 1, burnedAt(280, EDGE + 4, 130, .5, 1.3)));
    const fires = scatter(r, 16, () => { const a = r() * TAU, d = EDGE + 8 + r() * 62; return [Math.cos(a) * d, 0, Math.sin(a) * d]; });
    const flames = [], smoke = [];
    fires.forEach(([x, , z], i) => {
      for (let k = 0; k < 16; k++) { const fx = x + (r() - .5) * 11, fz = z + (r() - .5) * 7; flames.push(inst(fx, h(fx, fz) - .3, fz, 1 + r() * 2.6, r())); }
      for (let k = 0; k < 9; k++) smoke.push(inst(x, h(x, z) + 3, z, 11 + r() * 8, k / 9 + i * .07));
    });
    return {
      sky: 4, sun: norm([-.5, .55, .42]), sunCol: [1.65, 1.32, .90], fog: [.58, .48, .40], fogDen: .0046,
      ambSky: [.56, .70, .86], ambGnd: [.24, .25, .13], shadowCentre: [0, 0, 0], shadowRadius: 75, burn: EDGE,
      draws, bills: [{ kind: 0, ...R.bill(flames) }, { kind: 1, ...R.bill(smoke) }], parts: [R.particles(4, 500)], post: { rays: .55 },
      camera(p, t) {
        const k = smooth(.12, .95, p);
        const eye = [Math.sin(k * 1.1) * 40 * k + Math.sin(t * .2) * .2, mix(2.4, 98, Math.pow(k, 1.5)), mix(24, 112, k)];
        const look = smooth(0, .35, p);
        return { eye, at: [0, mix(mix(5, 14, look), -4, k), mix(4, 0, k)], fov: mix(1.05, .95, k), fogScale: mix(2.2, .75, smooth(.1, .5, p)) };
      },
      labels: [{ at: [0, 14, 0], text: 'Living forest: cool, wet, full of life', min: .7 }, { at: [62, 4, 18], text: 'Burning land', min: .72 }, { at: [-58, 3, 30], text: 'Cleared: stumps and bare soil', min: .72 }],
    };
  },

  /* home: Mount Kenya at first light, with the milky way still out */
  kenya() {
    const r = rng(1234), K = kit(), MX = -20, MZ = -290;
    /* sharp-crested noise gives rock ridges and gullies */
    const ridged = (x, z, o) => { let s = 0, a = .5, w = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(noise(x, z) * 2 - 1); n *= n; s += n * a * w; w = clamp(n * 1.8); x = x * 2.07 + 13.3; z = z * 2.07 + 7.1; a *= .52; } return s; };
    /* Batian and Nelion stand side by side, Point Lenana a little apart, then lower towers */
    const summits = [[-6, 0, 34, 33], [8, 2, 30, 27], [31, 9, 19, 34], [-34, 6, 16, 33], [16, -14, 16, 24], [-16, 16, 13, 26]];
    const height = (x, z) => {
      const dx = x - MX, dz = z - MZ;
      const wx = dx + (fbm(x * .02, z * .02, 3) - .5) * 34, wz = dz + (fbm(x * .02 + 31, z * .02, 3) - .5) * 34;
      const d = Math.hypot(wx, wz * 1.15), ang = Math.atan2(wz, wx);
      const flank = smooth(12, 80, d) * (1 - smooth(190, 290, d));
      const gully = ridged(ang * 4.2 + fbm(x * .018, z * .018, 3) * 3.5, d * .012, 4);
      /* broad old volcano: long gentle skirt that steepens towards the middle */
      let h = 54 * Math.pow(clamp(1 - d / 310), 1.9) + 15 * Math.exp(-d * d / 2600);
      h += (gully - .42) * 13 * flank;
      const core = Math.exp(-d * d / 3400);
      let top = 0;
      for (const [sx, sz, tall, wide] of summits) {
        const q = Math.hypot(wx - sx, wz - sz) / (wide * (.7 + .6 * noise(x * .09, z * .09)));
        top = Math.max(top, tall * Math.pow(clamp(1 - q), 1.15));
      }
      h += top + (ridged(x * .065, z * .065, 5) - .45) * (21 * core + 2.5) + (fbm(x * .25, z * .25, 3) - .45) * 3.4 * core;
      return mix((fbm(x * .03, z * .03) - .5) * 5, h, smooth(20, 100, -z));
    };
    const g = new Geo(); g.ground(MX - 330, MX + 330, -480, 40, PHONE ? 330 : 440, PHONE ? 270 : 360, height, [1, 1, 1]);
    const draws = [R.draw(g, 10, null)];
    const lists = [[], []];
    scatter(r, 1100, () => {
      const x = (r() - .5) * 230, z = 4 - r() * 130; if (Math.abs(x) < 5 && z > -28) return null;
      const v = inst(x, height(x, z) - .35, z, .13 + r() * .2, r() * TAU, 0, r() * 9); lists[r() > .5 ? 1 : 0].push(v); return v;
    });
    K.lo.forEach((t, i) => draws.push(...treeDraws(t, lists[i], 0, false)));
    draws.push(R.draw(K.tuft, 2, scatter(r, 900, () => { const x = (r() - .5) * 44, z = 24 - r() * 36; return inst(x, height(x, z) - .05, z, .6 + r(), r() * TAU); }), { tex: 'grass', cast: false }));
    /* drifting cloud that wraps the middle slopes */
    const cloud = [];
    for (let i = 0; i < 70; i++) { const x = MX + (r() - .5) * 420, z = -150 - r() * 60; cloud.push(inst(x, 10 + r() * 9, z, 24 + r() * 30, r())); }
    return {
      sky: 5, sun: norm([.82, .34, .42]), sunCol: [2.3, 1.28, .80], fog: [.17, .17, .30], fogDen: .0017,
      ambSky: [.17, .24, .46], ambGnd: [.07, .06, .09], shadowCentre: [MX, 30, -285], shadowRadius: 175, wind: .05,
      draws, bills: [{ kind: 2, ...R.bill(cloud) }], parts: [R.particles(5, 90)], post: { rays: 0 },
      camera(p, t) { return { eye: [Math.sin(t * .07) * .8, mix(11, 17, p), mix(30, -12, p)], at: [mix(-12, -18, p), mix(56, 62, p), -290], fov: .80 }; },
      labels: [{ at: [MX - 5, height(MX - 5, MZ) + 7, MZ], text: 'Batian, 5,199 m', max: .75 }],
    };
  },
};

/* ───────── 7. page ───────── */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

/* photo bubbles that drift underwater, bounce off each other and the walls */
function initSea() {
  const sea = $('.sea'); if (!sea) return;
  const list = $$('.bubble', sea).map((el, i) => {
    const img = new Image();
    img.onload = () => { el.style.backgroundImage = `url("${img.src}"), radial-gradient(circle,#0003,#0003)`; el.classList.add('has-photo'); };
    img.src = el.dataset.src;
    return { el, i, x: 0, y: 0, vx: 0, vy: 0, r: 60, held: false };
  });
  let W = 0, H = 0, ready = false, run = false, last = 0;
  const layout = () => {
    W = sea.clientWidth; H = sea.clientHeight;
    const rnd = rng(17);
    list.forEach((b, k) => {
      b.r = b.el.offsetWidth / 2;
      if (!ready) {
        const cols = W < 640 ? 2 : 4, cw = W / cols, rh = (H - 150) / Math.ceil(list.length / cols);
        b.x = clamp(cw * (k % cols + .5) + (rnd() - .5) * cw * .3, b.r, W - b.r);
        b.y = clamp(rh * (Math.floor(k / cols) + .5) + 20 + (rnd() - .5) * 30, b.r, H - 90 - b.r);
        const a = rnd() * TAU, sp = .25 + rnd() * .35; b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp;
      } else { b.x = clamp(b.x, b.r, W - b.r); b.y = clamp(b.y, b.r, H - 90 - b.r); }
    });
    ready = true; draw();
  };
  const draw = () => list.forEach(b => { b.el.style.transform = `translate(${(b.x - b.r).toFixed(1)}px,${(b.y - b.r).toFixed(1)}px)`; });
  const step = now => {
    if (!run) return;
    requestAnimationFrame(step);
    const dt = Math.min(2.5, (now - last) / 16.7); last = now;
    for (const b of list) {
      if (b.held) { b.x += (W / 2 - b.x) * .12 * dt; b.y += (Math.min(H / 2, H - 90 - b.r * 2.05) - b.y) * .12 * dt; continue; }
      b.x += (b.vx + Math.sin(now * .0009 + b.i * 2) * .22) * dt; b.y += (b.vy + Math.cos(now * .0011 + b.i * 3) * .2) * dt - .04 * dt;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); } if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx); }
      if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy); } if (b.y > H - 90 - b.r) { b.y = H - 90 - b.r; b.vy = -Math.abs(b.vy); }
    }
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], c = list[j]; if (a.held || c.held) continue;
      const dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy) || 1, m = a.r + c.r;
      if (d < m) { const nx = dx / d, ny = dy / d, p = (m - d) / 2; a.x -= nx * p; a.y -= ny * p; c.x += nx * p; c.y += ny * p;
        const va = a.vx * nx + a.vy * ny, vc = c.vx * nx + c.vy * ny; a.vx += (vc - va) * nx; a.vy += (vc - va) * ny; c.vx += (va - vc) * nx; c.vy += (va - vc) * ny; }
    }
    for (const b of list) { const v = Math.hypot(b.vx, b.vy); if (v > .7) { b.vx *= .7 / v; b.vy *= .7 / v; } if (v < .18) { b.vx *= 1.4; b.vy *= 1.4; } }
    draw();
  };
  list.forEach(b => b.el.addEventListener('click', () => {
    const on = !b.held; list.forEach(o => { o.held = false; o.el.classList.remove('big'); });
    if (on) { b.held = true; b.el.classList.add('big'); b.el.parentNode.appendChild(b.el); } else { const a = Math.random() * TAU; b.vx = Math.cos(a) * .4; b.vy = Math.sin(a) * .4; }
  }));
  layout(); addEventListener('resize', layout);
  if (CALM || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(es => { const v = es[0].isIntersecting; if (v && !run) { run = true; last = performance.now(); requestAnimationFrame(step); } run = v; }, { threshold: .05 }).observe(sea);
}

function initPage() {
  const nav = $('.nav'), menu = $('.menu-btn');
  menu.addEventListener('click', () => { const open = nav.classList.toggle('open'); menu.setAttribute('aria-expanded', open); });
  $$('.nav a').forEach(a => a.addEventListener('click', () => { nav.classList.remove('open'); menu.setAttribute('aria-expanded', 'false'); }));
  initSea();
  $('#copy-phone').addEventListener('click', e => {
    const done = () => { e.target.textContent = 'Number copied'; };
    navigator.clipboard?.writeText('0705455312').then(done).catch(() => { e.target.textContent = 'Call 0705455312'; });
  });
}

/* the big snowflake that drifts up to the screen in the Arctic */
function drawFlake() {
  const c = $('#flake'); if (!c) return;
  const g = c.getContext('2d'), m = c.width / 2;
  g.translate(m, m); g.strokeStyle = '#fff'; g.lineCap = 'round'; g.shadowColor = '#9fdcff'; g.shadowBlur = 18;
  for (let i = 0; i < 6; i++) {
    g.save(); g.rotate(i * TAU / 6);
    const arm = (x, y, a, len, w, d) => {
      const nx = x + Math.cos(a) * len, ny = y + Math.sin(a) * len;
      g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
      if (d > 0) for (const f of [.38, .66]) for (const s of [-1, 1]) arm(x + (nx - x) * f, y + (ny - y) * f, a + s * TAU / 6, len * (.46 - f * .22), w * .55, d - 1);
    };
    arm(0, 0, 0, m * .9, 8, 2); g.restore();
  }
}

function start() {
  initPage(); drawFlake();
  if (!gl) return fallback();
  try { R = createEngine(); } catch (err) { console.error(err); return fallback(); }

  const chapters = $$('[data-scene]').map(el => ({ el, name: el.dataset.scene, labels: $('.labels', el) }));
  const cache = {};
  const loader = $('#loading');
  const need = name => cache[name] || (cache[name] = WORLDS[name]());
  /* where each world sits on the planet */
  const SPOTS = { arctic: [.05, .93, .36], desert: [.82, .42, .39], ocean: [-.30, .10, .95], canopy: [-.93, .05, -.36] };
  const NAMES = { arctic: 'The frozen north', desert: 'The dry lands', ocean: 'The deep blue', canopy: 'The green belt' };
  const FADE = { grove: [.02, .05, .03], arctic: [.90, .94, .98], desert: [.93, .78, .55], ocean: [.01, .20, .30], canopy: [.05, .10, .05], kenya: [.01, .02, .05], planet: [.01, .015, .03] };

  const FACTS = {
    grove: ['Mount Kenya and the Aberdares feed rivers that millions of Kenyans drink from.', 'Trees cool the air around them as water evaporates from their leaves.', 'Forests help rivers keep flowing through dry months.', 'Nyeri sits between Mount Kenya and the Aberdares range.', 'A tree only counts when it is alive. We water, mulch and check ours.'],
    planet: ['Four worlds are waiting. Keep scrolling and we will dive into each one.', 'Heat in one place can become drought in another and flood in a third.', 'Planting trees is one small, real part of the answer.'],
    arctic: ['The Arctic is warming about four times faster than the world average.', 'Summer Arctic sea ice has been shrinking for decades.', 'Greenland is losing hundreds of billions of tonnes of ice a year.', 'White ice reflects sunlight. Dark water absorbs it, so melting speeds up.', 'Melting land ice raises the sea along coasts such as Lamu and Mombasa.', 'Trees are our share of the work, alongside cutting pollution.'],
    desert: ['Dry lands cover about two fifths of the world\'s land.', 'About 80% of Kenya is dry or semi-dry.', 'Roots hold soil in place so wind cannot carry it away.', 'Mulch keeps soil cool and slows water loss around a seedling.', 'Native dry-land trees send roots deep and lose little water.', 'Washing water can give a young tree its next drink.'],
    ocean: ['Coral reefs shelter about a quarter of ocean species.', 'Millions of tonnes of plastic reach the sea every year.', 'Many plastic items start as litter on streets and river banks.', 'Warm water can turn corals white and starve them.', 'The Tana River starts in the highlands and ends at the Indian Ocean.', 'Clean-ups before the rains stop litter flowing downstream.'],
    canopy: ['A mature tree can absorb around 20 kg of carbon dioxide a year.', 'Leaves, roots and soil together hold rain and release it slowly.', 'Birds, bees, monkeys and countless insects live in a healthy forest.', 'Many Kenyan homes cook with firewood or charcoal, so clean cooking matters.', 'Fire takes minutes. A forest takes decades to return.'],
    kenya: ['Mount Kenya is a UNESCO World Heritage Site.', 'Its glaciers have lost most of their ice in the last hundred years.', 'Streams from its slopes water farms and fill taps.', 'Batian, the highest peak, reaches 5,199 metres.', 'We plant, return, care and report.'],
  };
  const factEl = $('#fact'); let factKey = '';
  const setFact = (name, p) => {
    const l = FACTS[name]; if (!l || !factEl) return;
    const i = Math.min(l.length - 1, Math.floor(clamp(p) * l.length)), key = name + i;
    if (key === factKey) return; factKey = key; factEl.classList.remove('in');
    setTimeout(() => { factEl.innerHTML = '<b>Did you know?</b> ' + l[i]; factEl.classList.add('in'); }, 160);
  };
  let smoothP = 0, lastName = '', last = performance.now(), clock = 0, slow = 0, fast = 0, failed = false;

  const placeLabels = (ch, list, VP, p, test) => {
    if (!ch.labels) return;
    if (ch.built !== list) { ch.built = list; ch.labels.innerHTML = ''; ch.nodes = (list || []).map(l => { const s = document.createElement('span'); s.textContent = l.text; ch.labels.appendChild(s); return s; }); }
    (list || []).forEach((l, i) => {
      const q = project(VP, l.at), n = ch.nodes[i];
      const show = q.w > 0 && q.x > .04 && q.x < .96 && q.y > .12 && q.y < .9 && p >= (l.min || 0) && p <= (l.max || 1) && (!test || test(l));
      n.style.opacity = show ? 1 : 0;
      if (show) { n.style.transform = `translate(${(q.x * innerWidth).toFixed(1)}px,${(q.y * innerHeight).toFixed(1)}px)`; n.classList.toggle('left', q.x > .58); }
    });
  };

  const frame = now => {
    if (failed) return;
    requestAnimationFrame(frame);
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (document.hidden) return;
    const mid = innerHeight * .5;
    const ch = chapters.find(c => { const b = c.el.getBoundingClientRect(); return b.top <= mid && b.bottom > mid; });
    document.body.classList.toggle('reading', !ch);
    chapters.forEach(c => c.el.classList.toggle('live', c === ch));
    if (!ch) return;
    const box = ch.el.getBoundingClientRect();
    const raw = clamp(-box.top / Math.max(1, box.height - innerHeight));
    if (ch.name !== lastName) { smoothP = raw; lastName = ch.name; }
    smoothP += (raw - smoothP) * (navigator.webdriver ? 1 : Math.min(1, dt * 7));
    const p = smoothP;
    setFact(ch.name, p);
    clock += dt * (CALM ? .25 : 1);
    const edge = 1 - smooth(0, .05, p), end = smooth(.95, 1, p);
    let dive = 0;
    try {
      const spot = SPOTS[ch.name];
      dive = spot ? Math.min(.17, innerHeight * .9 / Math.max(1, box.height - innerHeight)) : 0;
      if (ch.name === 'planet') {
        const order = ['arctic', 'desert', 'ocean', 'canopy'];
        const a = clock * .06 + p * 4.2;
        const dir = norm([Math.sin(a) * .9, .42, Math.cos(a) * .9]);
        const wide = innerWidth > 820;
        const out = R.renderPlanet(clock, dir, mix(4.4, 2.9, smooth(0, 1, p)), wide ? 0 : -.25, { fade: Math.max(edge, end * .4), fadeCol: FADE.planet, shift: wide ? .34 : 0 });
        placeLabels(ch, order.map(k => ({ at: norm(SPOTS[k]), text: NAMES[k], dir: norm(SPOTS[k]) })), out.VP, p, l => dot(l.dir, norm(out.eye)) > .45);
      } else if (spot && p < dive) {
        const k = p / dive;
        const dir = norm(lerp3(norm(add(spot, [.9, .35, .5])), spot, smooth(0, .7, k)));
        R.renderPlanet(clock, dir, mix(3.2, 1.07, smooth(0, 1, k)), 0, { fade: smooth(.74, 1, k), fadeCol: FADE[ch.name] });
        placeLabels(ch, ch.built || [], new Array(16).fill(0), p);
      } else {
        if (!cache[ch.name]) { loader.hidden = false; if (!ch.asked) { ch.asked = 1; return; } }
        const scene = need(ch.name);
        loader.hidden = true;
        const q = spot ? (p - dive) / (1 - dive) : p;
        const inFade = spot ? 1 - smooth(0, .07, q) : ch.name === 'grove' ? 0 : edge;
        const VP = R.renderScene(scene, clock, q, { fade: Math.max(inFade, end), fadeCol: FADE[ch.name] });
        placeLabels(ch, scene.labels, VP, q);
      }
    } catch (err) { console.error(err); failed = true; fallback(); return; }
    ch.el.classList.toggle('diving', p < dive);
    if (ch.name !== 'arctic') $('#flake-wrap').style.opacity = 0;
    else {
      const f = $('#flake-wrap'), q = (p - dive) / (1 - dive), k = smooth(.5, .66, q);
      f.style.opacity = q > .5 && q < .72 ? 1 : 0;
      f.style.transform = `translate(-50%,-50%) scale(${.08 + k * .92})`;
      $('#flake').style.transform = `rotate(${(1 - k) * 160}deg)`;
      ch.el.classList.toggle('flaking', q > .58 && q < .72);
    }
    /* drop the resolution if the device struggles, raise it again if it copes */
    if (dt > .045) { slow++; fast = 0; } else if (dt < .022) { fast++; slow = 0; }
    if (slow > 20) { R.lower(); slow = 0; } if (fast > 240) { R.raise(); fast = 0; }
  };
  requestAnimationFrame(frame);
}

function fallback() {
  document.documentElement.classList.add('nogl');
  const l = document.getElementById('loading'); if (l) l.hidden = true;
}

start();
})();