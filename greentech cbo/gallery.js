/* ════════════════════════════════════════════════════════════════════════
   GREENTECH MAZINGIRA CBO: THE PHOTO SEA (gallery.js)
   You dive under the sea and swim through reefs, kelp forests, an underwater
   river and volcanoes. Every glass bubble holds one of our photos. Tap a bubble
   to open the photo. Everything is drawn with code (WebGL2), no video or images.

   SECTIONS
     1. Settings and helpers
     2. Shaders (water light, sea floor, corals, fish, bubbles, particles)
     3. Meshes built by code (terrain, corals, kelp, fish, rays, rocks)
     4. The world (where everything lives along the swim path)
     5. Photos: your files in photos.js, your Google Drive folder, sample pictures
     6. Camera path and drawing loop
     7. Page controls: zone card, photo viewer, albums, pop-up ad
   To add photos, open photos.js (not this file).
   ════════════════════════════════════════════════════════════════════════ */
(function () {
'use strict';
/* ── 1. SETTINGS AND HELPERS ── */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ALBUMS = (window.GALLERY_ALBUMS || []).filter(a => a && a.photos);
const DRIVE = window.GALLERY_DRIVE || {};
const MAX_BUBBLES = 60;                 /* photo bubbles in the sea (the atlas holds 64) */
const MIN_BUBBLES = 18;                 /* sample pictures fill up to this many until you add real photos */
const CELL = 256, GRID = 8;             /* each photo is stored as a 256 px tile */
const small = Math.min(innerWidth, innerHeight) < 700;
let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a);
const lerp = (a, b, t) => a + (b - a) * t, sm = t => t * t * (3 - 2 * t), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul4 = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const persp = (f, a, n, fa) => { const t = 1 / Math.tan(f / 2), m = new Float32Array(16); m[0] = t / a; m[5] = t; m[10] = (fa + n) / (n - fa); m[11] = -1; m[14] = 2 * fa * n / (n - fa); return m; };
function lookAt(e, t) {
  const f = norm(sub(t, e)), s = norm(cross(f, [0, 1, 0])), u = cross(s, f), m = new Float32Array(16);
  m[0] = s[0]; m[4] = s[1]; m[8] = s[2]; m[1] = u[0]; m[5] = u[1]; m[9] = u[2]; m[2] = -f[0]; m[6] = -f[1]; m[10] = -f[2];
  m[12] = -(s[0] * e[0] + s[1] * e[1] + s[2] * e[2]); m[13] = -(u[0] * e[0] + u[1] * e[1] + u[2] * e[2]); m[14] = f[0] * e[0] + f[1] * e[1] + f[2] * e[2]; m[15] = 1;
  return { m, f, s, u };
}
/* smooth value noise (same on CPU as the shaders use) */
const hsh = (x, y) => { let n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
function vnoise(x, y) { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return lerp(lerp(hsh(ix, iy), hsh(ix + 1, iy), u), lerp(hsh(ix, iy + 1), hsh(ix + 1, iy + 1), u), v); }
const fbm = (x, y) => vnoise(x, y) * .5 + vnoise(x * 2.1, y * 2.1) * .3 + vnoise(x * 4.3, y * 4.3) * .2;
function keyed(keys, v) { let i = 0; while (i < keys.length - 2 && v < keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1], t = clamp((a[0] - v) / (a[0] - b[0]), 0, 1); return lerp(a[1], b[1], sm(t)); }

/* ── 2. THE SWIM PATH AND THE SHAPE OF THE SEA FLOOR ── */
const pathX = z => Math.sin(z * .0042) * 46 + Math.sin(z * .0113 + 1) * 16;
const FLOOR = [[60, -11], [-60, -12], [-260, -15], [-520, -38], [-640, -46], [-900, -50], [-1080, -26]];
const riverX = z => pathX(z) + Math.sin(z * .031) * 7;
const VOLC = [{ z: -722, dx: -40, r: 54, h: 62 }, { z: -800, dx: 44, r: 50, h: 52 }, { z: -884, dx: -42, r: 54, h: 66 }].map(v => (v.x = pathX(v.z) + v.dx, v));
function H(x, z) {
  let y = keyed(FLOOR, z) + fbm(x * .02, z * .02) * 7 - 3.5 + (fbm(x * .09, z * .09) - .5) * 1.5;
  const dx = Math.abs(x - pathX(z)), canyon = sm(clamp((-z - 150) / 250, 0, 1)); y += Math.pow(Math.max(0, (dx - 48) / 100), 1.4) * 40 * canyon;
  const wz = sm(clamp((-z - 410) / 50, 0, 1)) * sm(clamp((680 + z) / 40, 0, 1)), d = Math.abs(x - riverX(z));
  y -= wz * 7.5 * Math.exp(-Math.pow(d / 9, 2)); y += wz * 1.8 * Math.exp(-Math.pow((d - 17) / 6, 2));
  for (const v of VOLC) { const r = Math.hypot(x - v.x, z - v.z); if (r < v.r) { const p = 1 - r / v.r; y += v.h * Math.pow(p, 1.7); const cr = v.r * .1; if (r < cr) y -= v.h * .16 * (1 - r / cr); } }
  return y;
}
const KEYS = [
  { p: 0, z: 40, y: -2.6, pitch: .04 }, { p: .07, z: -15, y: -8, pitch: -.08 }, { p: .22, z: -130, y: -11.5, pitch: -.04 }, { p: .36, z: -275, y: -18, pitch: -.06 },
  { p: .5, z: -430, y: -30, pitch: -.1 }, { p: .62, z: -560, y: -43, pitch: -.15 }, { p: .74, z: -690, y: -43, pitch: .1 }, { p: .86, z: -800, y: -33, pitch: .16 },
  { p: .94, z: -930, y: -30, pitch: .08 }, { p: 1, z: -1010, y: -14, pitch: .3 }
];
function hermite(f, p) {
  let i = 0; while (i < KEYS.length - 2 && p > KEYS[i + 1].p) i++;
  const k0 = KEYS[Math.max(0, i - 1)], k1 = KEYS[i], k2 = KEYS[i + 1], k3 = KEYS[Math.min(KEYS.length - 1, i + 2)], dt = k2.p - k1.p, t = clamp((p - k1.p) / dt, 0, 1), t2 = t * t, t3 = t2 * t;
  const m1 = (k2[f] - k0[f]) / (k2.p - k0.p) * dt, m2 = (k3[f] - k1[f]) / (k3.p - k1.p) * dt;
  return (2 * t3 - 3 * t2 + 1) * k1[f] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * k2[f] + (t3 - t2) * m2;
}
const zAt = p => hermite('z', p), pAtZ = z => { let a = 0, b = 1; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if (zAt(m) > z) a = m; else b = m; } return (a + b) / 2; };
const camYAt = z => { const p = pAtZ(z); return hermite('y', p); };

/* ═════════ 2. SHADERS: how light behaves under water ═════════
   Water swallows red light first, then green, so far things turn deep blue.
   Every shader uses the same fog and the same "sun that fades with depth". */
const HEAD = '#version 300 es\nprecision highp float;\n';
const COMMON = `
uniform mat4 uVP; uniform vec3 uCam; uniform float uTime; uniform vec3 uTint; uniform vec4 uLava[3]; uniform float uK;
const vec3 ABS = vec3(.050,.0175,.0105);
const vec3 SUN = vec3(.253,.936,-.2);
float h21(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm2(vec2 p){ return vn(p)*.5+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.2; }
float caust(vec2 uv){
  vec2 p=mod(uv*6.28318,6.28318)-250.; vec2 i=p; float c=1.; float it=.005;
  for(int n=0;n<4;n++){ float t=uTime*.5*(1.-(3.5/float(n+1))); i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x)); c+=1./length(vec2(p.x/(sin(i.x+t)/it),p.y/(cos(i.y+t)/it))); }
  c/=4.; c=1.17-pow(c,1.4); return pow(abs(c),8.);
}
vec3 fogCol(){ float d=clamp(-uCam.y/58.,0.,1.); return mix(vec3(.06,.46,.56),vec3(.008,.055,.12),pow(d,.7))*uTint; }
vec3 sunLight(float y){ return exp(-max(-y,0.)*ABS*.55); }
vec3 fog(vec3 c, vec3 wp){ float d=length(wp-uCam); vec3 t=exp(-d*ABS*uK); t*=1.-smoothstep(110.,175.,d); return c*t+fogCol()*(1.-t); }
vec3 lavaLit(vec3 wp, vec3 n){ vec3 s=vec3(0.); for(int i=0;i<3;i++){ vec3 L=uLava[i].xyz-wp; float d2=dot(L,L); s+=vec3(1.,.36,.07)*uLava[i].w*(.35+.65*max(dot(n,normalize(L)),0.))/(1.+d2*.0011); } return s; }
float riverXg(float z){ return sin(z*.0042)*46.+sin(z*.0113+1.)*16.+sin(z*.031)*7.; }
`;
const FOOT = '\nfloat dither(){ return (h21(gl_FragCoord.xy)-.5)/200.; }\n';

/* background: water colour, light shafts, and the surface seen from below */
const DOME_VS = HEAD + `in vec2 aP; out vec2 vP; void main(){ vP=aP; gl_Position=vec4(aP,.9999,1.); }`;
const DOME_FS = HEAD + COMMON + FOOT + `
in vec2 vP; out vec4 oc; uniform vec3 uR,uU,uF; uniform vec2 uT;
void main(){
  vec3 d=normalize(uF+uR*vP.x*uT.y*uT.x+uU*vP.y*uT.x);
  vec3 fc=fogCol(); float up=d.y;
  vec3 over=fc*vec3(1.25,1.6,1.8)+vec3(0.,.05,.06)*exp(uCam.y*.04);
  vec3 col=mix(fc,over,smoothstep(-.1,.9,up)*.75);
  col=mix(col,fc*.6,smoothstep(0.,-.8,up));
  if(up>.02){
    vec2 hp=uCam.xz+d.xz*(-uCam.y/up);
    float r=vn(hp*vec2(.05,.1)+vec2(uTime*.02,0.)); r=smoothstep(.35,.9,r)*(.6+.4*vn(hp*.5+uTime*.1));
    col+=vec3(.25,.55,.6)*r*smoothstep(.05,.6,up)*exp(uCam.y*.035)*.9*uTint;
  }
  float sv=smoothstep(-26.,-2.,uCam.y);
  if(up>0.&&sv>0.){
    vec2 hp=uCam.xz+d.xz*(-uCam.y/max(up,.001));
    float rip=vn(hp*.35+uTime*.15)+vn(hp*.9-uTime*.2)*.5; float w=.5+.5*sin(rip*9.);
    vec3 sky=vec3(.62,.95,1.)*(.78+.35*w), refl=fc*.9*(.8+.4*w);
    vec3 sc=mix(refl,sky,smoothstep(.5,.78,up)); sc+=pow(max(dot(d,SUN),0.),24.)*vec3(1.,.95,.8)*1.3;
    col=mix(col,sc,sv*smoothstep(0.,.14,up));
  }
  oc=vec4(col+dither(),1.);
}`;

/* sea floor: sand ripples, rock, river bed, ash and glowing lava */
const TER_VS = HEAD + COMMON + `in vec3 aP; in vec3 aN; out vec3 vWP; out vec3 vN; void main(){ vWP=aP; vN=aN; gl_Position=uVP*vec4(aP,1.); }`;
const TER_FS = HEAD + COMMON + FOOT + `
in vec3 vWP; in vec3 vN; out vec4 oc; uniform vec4 uV[3];
void main(){
  vec3 n=normalize(vN), p=vWP;
  float nz=fbm2(p.xz*.35), nz2=fbm2(p.xz*2.2), nz3=vn(p.xz*9.);
  vec3 sand=mix(vec3(.80,.72,.54),vec3(.62,.55,.42),nz);
  float rip=sin(p.x*.7+p.z*.35+nz*8.)*.5+.5; sand*=.86+.18*rip; sand*=.9+.2*nz2; sand*=.94+.1*nz3;
  vec3 rock=mix(vec3(.30,.29,.28),vec3(.17,.2,.2),nz2)*(.75+.5*nz);
  float slope=1.-n.y; vec3 base=mix(sand,rock,smoothstep(.28,.55,slope));
  float zz=-p.z; base=mix(base,base*vec3(.58,.66,.58),smoothstep(250.,420.,zz));
  float rd=abs(p.x-riverXg(p.z)); float rz=smoothstep(410.,450.,zz)*(1.-smoothstep(660.,690.,zz));
  base=mix(base,vec3(.15,.30,.30)*(.8+.4*nz2),rz*exp(-rd*rd/90.)*.8);
  float heat=0., ash=0.;
  for(int i=0;i<3;i++){
    vec2 d=p.xz-uV[i].xy; float r=length(d), pp=1.-r/uV[i].z; ash=max(ash,smoothstep(-.3,.12,pp));
    float ang=atan(d.y,d.x); float st=pow(vn(vec2(ang*5.,r*.09-uTime*.04)),3.)*smoothstep(.42,.9,pp)*(1.-smoothstep(.9,.93,pp));
    float cr=smoothstep(.9,.935,pp)*(.75+.25*vn(p.xz*1.2+uTime*.3));
    heat=max(heat,max(st*1.5,cr*1.6));
  }
  base=mix(base,vec3(.07,.065,.06)*(.7+.6*nz2),ash*.93);
  vec3 sun=sunLight(p.y)*(.22+.78*max(dot(n,SUN),0.));
  float ck=exp(p.y*.065)*smoothstep(.15,.9,n.y);
  vec3 amb=fogCol()*.55+.03;
  vec3 col=base*(sun+amb)+base*caust(p.xz*.035)*ck*1.5*vec3(.7,1.,1.);
  col+=base*lavaLit(p,n)*.9;
  col=fog(col,p);
  col+=vec3(1.,.32,.05)*heat*(1.9+.6*sin(uTime*2.+p.x))*exp(-length(p-uCam)*.006);
  oc=vec4(col+dither(),1.);
}`;

/* corals, kelp, grass, rocks (many copies of one shape) */
const ORG_VS = HEAD + COMMON + `
in vec3 aP; in vec3 aN; in vec4 aC; in vec4 iA; in vec4 iB; in vec4 iC;
uniform float uSway;
out vec3 vWP; out vec3 vN; out vec3 vC; out vec3 vL; out float vFlex;
void main(){
  float s=iA.w, cy=cos(iB.x), sy=sin(iB.x);
  vec3 lp=aP;
  float w=uSway*iB.y*lp.y*lp.y;
  vec2 dir=vec2(sin(uTime*.7+iB.z)+.45*sin(uTime*1.7+iB.z*2.), cos(uTime*.5+iB.z*1.3));
  lp.xz+=dir*w; lp.y-=w*w*.4;
  lp.xz+=vec2(sin(uTime*1.6+aP.x*9.+iB.z),cos(uTime*1.3+aP.z*8.+iB.z))*aC.a*.05*(.3+lp.y);
  vec3 wl=vec3(lp.x*cy+lp.z*sy,lp.y,-lp.x*sy+lp.z*cy)*s+iA.xyz;
  vec3 nn=vec3(aN.x*cy+aN.z*sy,aN.y,-aN.x*sy+aN.z*cy);
  vWP=wl; vN=nn; vC=aC.rgb*iC.rgb; vL=aP; vFlex=aC.a;
  gl_Position=uVP*vec4(wl,1.);
}`;
const ORG_FS = HEAD + COMMON + FOOT + `
in vec3 vWP; in vec3 vN; in vec3 vC; in vec3 vL; in float vFlex; out vec4 oc;
uniform float uPoly, uNet, uGlow;
void main(){
  if(uNet>.5){ vec2 pc=vL.xy-vec2(0.,-.1); float r=length(pc), a=atan(pc.x,pc.y); float rib=abs(fract(a*9.+.5)-.5)*r, bar=abs(fract(r*15.+.5)-.5)/15.; if(rib>.02&&bar>.0055) discard; }
  vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;
  vec3 c=vC;
  if(uPoly>0.){ vec3 f=fract(vL*17.)-.5; float d=length(f); c*=1.-uPoly*.25*smoothstep(.12,.45,d); c+=uPoly*.12*smoothstep(.22,.05,d); }
  float nzv=vn(vWP.xz*3.+vWP.y*2.); c*=.88+.24*nzv;
  float diff=max(dot(n,SUN),0.)*.85+.15;
  vec3 sl=sunLight(vWP.y);
  float back=pow(max(dot(-n,SUN),0.),1.5)*.4*uGlow;
  vec3 amb=fogCol()*.6+.035;
  vec3 col=c*(sl*(diff+back)+amb)+c*caust(vWP.xz*.035)*exp(vWP.y*.07)*.8*max(n.y,.2);
  col+=c*lavaLit(vWP,n)*.9;
  col+=c*c*uGlow*.12;
  col=fog(col,vWP);
  oc=vec4(col+dither(),1.);
}`;

/* fish, sharks and rays: bodies are lofted shapes, patterns are painted in the shader */
const FISH_VS = HEAD + COMMON + `
in vec3 aP; in vec3 aN; in vec3 aUV; in vec4 iA; in vec4 iB; in vec4 iC;
uniform float uKind;
out vec3 vWP; out vec3 vN; out vec3 vUV; out float vSp; out vec3 vL;
void main(){
  float R=iA.w, sp=iB.x, ph=iB.y, sc=iB.z; float spc=iB.w;
  float t=uTime*sp+ph; float cs=cos(iC.w), sn=sin(iC.w);
  vec2 e=vec2(cos(t)*R,sin(t)*R*.8), de=vec2(-sin(t)*R,cos(t)*R*.8);
  vec3 c=iA.xyz+vec3(e.x*cs-e.y*sn, sin(t*.7+ph)*R*.12, e.x*sn+e.y*cs)+iC.xyz;
  vec3 v=vec3(de.x*cs-de.y*sn, .7*cos(t*.7+ph)*R*.12, de.x*sn+de.y*cs);
  vec3 f=normalize(v), s=normalize(cross(vec3(0.,1.,0.),f)), u=cross(f,s);
  vec3 lp=aP*sc;
  float body=1., hgt=1.;
  if(uKind<.5){
    if(spc<.5){ hgt=.8; body=.8; } else if(spc<1.5){ hgt=1.05; body=1.1; } else if(spc<2.5){ hgt=1.45; body=.8; } else if(spc<3.5){ hgt=1.35; body=.75; }
    else if(spc<4.5){ hgt=1.7; body=.7; } else if(spc<5.5){ hgt=1.25; body=1.1; } else if(spc<6.5){ hgt=1.; body=1.; } else { hgt=.9; body=.8; }
    lp.y*=hgt; lp.z*=body;
    float tw=smoothstep(.05,-.5,aP.x);
    float wspd=(spc>5.5&&spc<6.5)?3.2:(7.+sp*4.);
    lp.z+=sin(uTime*wspd+ph*3.+aP.x*(spc>5.5&&spc<6.5?3.:5.))*tw*.2*sc*(spc>5.5&&spc<6.5?1.4:1.);
    lp.z+=sin(uTime*wspd*.5+ph)*.03*sc*smoothstep(0.,.5,aP.x);
  } else {
    float aw=abs(aP.z);
    lp.y+=sin(uTime*1.5+ph-aw*3.)*aw*aw*.5*sc;
    lp.z*=1.;
    lp.x+=sin(uTime*1.5+ph-aw*3.+1.)*.03*sc*aw;
  }
  vec3 wp=c+f*lp.x+u*lp.y+s*lp.z;
  vN=f*aN.x+u*aN.y+s*aN.z; vWP=wp; vUV=aUV; vSp=spc; vL=aP;
  gl_Position=uVP*vec4(wp,1.);
}`;
const FISH_FS = HEAD + COMMON + FOOT + `
in vec3 vWP; in vec3 vN; in vec3 vUV; in float vSp; in vec3 vL; out vec4 oc;
uniform float uKind;
vec3 pattern(float s,float u,float vy,float side,float fin){
  vec3 c;
  if(s<.5){ c=mix(vec3(.88,.92,.93),vec3(.14,.33,.45),smoothstep(-.1,.5,vy)); c*=1.-.4*smoothstep(.07,.0,abs(vy-.18))*step(.2,u)*step(u,.85); }
  else if(s<1.5){ c=vec3(.97,.42,.04); float b=min(min(abs(u-.3),abs(u-.58)),abs(u-.84)); c=mix(c,vec3(.96,.96,.92),smoothstep(.04,.03,b)); c=mix(c,vec3(.02),smoothstep(.062,.055,b)*(1.-smoothstep(.04,.03,b))); if(fin>.5) c=mix(c,vec3(.04),.45*smoothstep(.0,.2,fin)); }
  else if(s<2.5){ c=vec3(.05,.23,.9); float pal=smoothstep(.0,.1,vy+.1)*smoothstep(.2,.3,u)*smoothstep(.85,.7,u)*smoothstep(.5,.2,abs(vy-.25)*1.1+abs(u-.52)*.8); c=mix(c,vec3(.015,.02,.08),pal); if(u>.9) c=vec3(.95,.8,.05); }
  else if(s<3.5){ c=mix(vec3(1.,.84,.04),vec3(1.,.9,.35),smoothstep(0.,-1.,vy)*.6); }
  else if(s<4.5){ c=mix(vec3(.96,.78,.18),vec3(.4,.5,.85),smoothstep(.4,.9,vy)*.6); float bar=smoothstep(.03,.0,abs(u-.34)-.03)+smoothstep(.03,.0,abs(u-.56)-.025); c=mix(c,vec3(.1,.13,.28),clamp(bar,0.,1.)*.8); }
  else if(s<5.5){ c=mix(vec3(.95,.5,.6),vec3(.08,.6,.55),smoothstep(-.6,.3,vy)); c=mix(c,vec3(.2,.75,.4),smoothstep(.6,.9,u)*.5); }
  else if(s<6.5){ c=mix(vec3(.92,.94,.94),vec3(.30,.36,.42),smoothstep(-.28,-.08,vy)); c*=.92+.1*sin(u*9.); }
  else if(s<7.5){ float top=smoothstep(-.1,.2,vy); c=mix(vec3(.85,.87,.88),vec3(.05,.07,.1),top); float sh=smoothstep(.1,.0,length(vec2((u-.4)*3.,abs(vL.z)-.45)*1.)); c=mix(c,vec3(.9),sh*top*.9); float sp2=smoothstep(.07,.04,length(fract(vec2(u*7.,abs(vL.z)*5.))-.5)); c=mix(c,vec3(.25),sp2*(1.-top)*.5); }
  else { c=mix(vec3(.98,.72,.62),vec3(.96,.3,.5),smoothstep(-.3,.6,vy)); if(u>.88) c=vec3(.98,.8,.2); }
  return c;
}
void main(){
  vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;
  float u=vUV.x, v=vUV.y, fin=vUV.z; float vy=cos(v*6.28318), side=abs(sin(v*6.28318));
  vec3 c=pattern(vSp,u,vy,side,fin);
  vec2 g=vec2(u*64.+floor(v*24.)*.5,v*24.); float d=length(fract(g)-.5);
  if(uKind<.5 && fin<.5){ c*=.84+.22*smoothstep(.15,.5,d); }
  if(fin>.5){ c=mix(c,c*vec3(1.05,1.0,.95)+.05,.3); c*=.8+.25*sin(v*120.+u*40.); }
  if(uKind<.5){
    float dv=min(abs(v-.25),abs(v-.75)); float e=length(vec2((u-.16)*(vSp>5.5&&vSp<6.5?10.:6.5),dv*7.));
    c=mix(c,vec3(.9,.8,.4),smoothstep(.62,.55,e)); c=mix(c,vec3(.01),smoothstep(.42,.36,e));
  }
  vec3 V=normalize(uCam-vWP); vec3 sl=sunLight(vWP.y);
  float diff=max(dot(n,SUN),0.)*.8+.2;
  float spec=pow(max(dot(reflect(-SUN,n),V),0.),40.)*(vSp>5.5&&vSp<6.5?.2:.55)*(1.-fin);
  float sheen=pow(1.-max(dot(n,V),0.),3.)*.18;
  vec3 col=c*(sl*diff+fogCol()*.55+.04)+c*caust(vWP.xz*.035)*exp(vWP.y*.07)*.5*max(n.y,0.)+sl*spec+sheen*fogCol()*2.;
  col+=c*lavaLit(vWP,n)*.8;
  col=fog(col,vWP);
  oc=vec4(col+dither(),1.);
}`;

/* the glass bubbles that hold the photos */
const BUB_VS = HEAD + COMMON + `
in vec3 aP; in vec4 iP; in vec4 iQ;
out vec3 vN; out vec3 vWP; out vec4 vQ;
void main(){
  float wob=1.+.014*sin(uTime*2.1+iQ.z*6.+aP.y*3.)+.01*sin(uTime*1.7+iQ.z*9.+aP.x*4.);
  vec3 wp=iP.xyz+aP*iP.w*wob*(1.+iQ.y*.05);
  vN=aP; vWP=wp; vQ=iQ; gl_Position=uVP*vec4(wp,1.);
}`;
const BUB_FS = HEAD + COMMON + FOOT + `
in vec3 vN; in vec3 vWP; in vec4 vQ; out vec4 oc;
uniform sampler2D uAtlas; uniform vec3 uR,uU,uF;
void main(){
  vec3 N=normalize(vN), V=normalize(uCam-vWP);
  float ndv=max(dot(N,V),0.), fr=pow(1.-ndv,3.);
  vec3 nv=vec3(dot(N,uR),dot(N,uU),dot(N,-uF));
  vec2 q=nv.xy; float r2=dot(q,q);
  vec2 uv=vec2(.5+q.x*.47*(1.-.16*r2), .5-q.y*.47*(1.-.16*r2));
  uv=clamp(uv,.025,.975);
  float cell=floor(vQ.x+.5); vec2 cc=vec2(mod(cell,8.),floor(cell/8.));
  vec3 ph=texture(uAtlas,(cc+uv)/8.).rgb;
  float ao=smoothstep(1.,.2,r2)*.25+.78;
  vec3 col=ph*ao*vec3(.96,1.,1.04);
  float flow=vn(vWP.xy*.4+vWP.z*.3+uTime*.25);
  vec3 film=.5+.5*cos(6.28318*(vec3(0.,.33,.67)+(1.-nv.z)*1.7+flow*.6));
  col=mix(col,film*1.15,fr*.8)+film*.10*(1.-nv.z);
  vec3 Rf=reflect(-V,N);
  float spec=pow(max(dot(Rf,SUN),0.),70.)*1.6+pow(max(dot(Rf,normalize(vec3(-.6,.3,.5))),0.),90.)*.5;
  float h1=exp(-dot(q-vec2(-.42,.46),q-vec2(-.42,.46))*24.)*.8;
  float h2=exp(-dot(q-vec2(.5,-.52),q-vec2(.5,-.52))*70.)*.3;
  col+=vec3(spec+h1+h2);
  col*=1.+vQ.y*.35; col+=vQ.y*fr*vec3(.5,.9,1.);
  float dist=length(uCam-vWP);
  float k=uK; vec3 t=exp(-dist*ABS*.55*k); t*=1.-smoothstep(100.,160.,dist);
  col=col*t+fogCol()*(1.-t)*.9;
  float a=mix(.97,.45,fr)*vQ.w*smoothstep(1.2,6.,dist);
  oc=vec4(col+dither(),a);
}`;

/* floating specks: marine snow, rising bubble streams, volcano embers */
const PAR_VS = HEAD + COMMON + `
in vec3 aB; in vec4 aI; uniform float uPx;
out float vKind; out float vA; out vec3 vWP;
void main(){
  float kind=aI.x, size=aI.y, spd=aI.z, sd=aI.w; vec3 p;
  if(kind<.5){
    vec3 B=vec3(70.,34.,90.);
    p=uCam+mod(aB-uCam+vec3(sin(uTime*.07+sd*9.)*3.,-uTime*spd,cos(uTime*.06+sd*7.)*3.)+B*.5,B)-B*.5;
  } else {
    float H=kind<1.5?26.:70.; float lt=mod(uTime*spd+sd*H,H);
    p=aB+vec3(sin(lt*.6+sd*20.)*(.4+lt*.05)+(kind>1.5?(sd-.5)*lt*.9:0.), lt, cos(lt*.5+sd*13.)*(.4+lt*.05)+(kind>1.5?(fract(sd*37.)-.5)*lt*.9:0.));
    vA=1.-smoothstep(H*.6,H,lt);
  }
  if(kind<.5) vA=1.;
  vKind=kind; vWP=p;
  vec4 cp=uVP*vec4(p,1.); gl_Position=cp;
  gl_PointSize=clamp(size*uPx/max(cp.w,.5),1.,48.);
}`;
const PAR_FS = HEAD + COMMON + FOOT + `
in float vKind; in float vA; in vec3 vWP; out vec4 oc;
void main(){
  vec2 pc=gl_PointCoord*2.-1.; float d=length(pc); if(d>1.) discard;
  vec3 col; float a;
  if(vKind<.5){ col=vec3(.75,.9,.95)*sunLight(vWP.y)*.9; a=smoothstep(1.,.2,d)*.5; }
  else if(vKind<1.5){ float ring=smoothstep(.75,.95,d)*(1.-smoothstep(.95,1.,d)); float hi=smoothstep(.35,.0,length(pc-vec2(-.35,.35)))*.9; col=vec3(.7,.95,1.)*(.4+ring)+vec3(hi); a=(ring*.8+.08+hi*.5)*vA; }
  else { col=mix(vec3(1.,.55,.1),vec3(1.,.9,.5),smoothstep(.5,0.,d)); a=smoothstep(1.,0.,d)*vA*.95; oc=vec4(col*1.6,a); return; }
  col=fog(col,vWP);
  oc=vec4(col,a);
}`;

/* the underwater river: a bright, flowing layer above the river bed */
const RIV_VS = HEAD + COMMON + `in vec3 aP; in vec2 aUV; out vec3 vWP; out vec2 vUV; void main(){ vWP=aP; vUV=aUV; gl_Position=uVP*vec4(aP,1.); }`;
const RIV_FS = HEAD + COMMON + FOOT + `
in vec3 vWP; in vec2 vUV; out vec4 oc;
void main(){
  float edge=abs(vUV.x);
  vec2 q=vec2(vUV.x*3.,vWP.z*.06+uTime*.32);
  float f=vn(q*3.)*.55+vn(q*7.+4.)*.3+vn(q*15.)*.15;
  float streak=smoothstep(.55,.9,f);
  vec3 V=normalize(uCam-vWP); float fr=pow(1.-clamp(V.y,0.,1.),2.);
  vec3 base=mix(vec3(.02,.30,.34),vec3(.12,.75,.72),f);
  vec3 col=base*(.7+.5*sunLight(vWP.y).g*3.)+streak*vec3(.4,.9,.85)*.55+fr*vec3(.1,.3,.3);
  col+=caust(vWP.xz*.05)*.35;
  float foam=smoothstep(.8,1.,edge)*(.5+.5*vn(vWP.xz*1.4));
  col=mix(col,vec3(.8,.95,.95),foam*.6);
  col=fog(col,vWP);
  float a=(.55+.25*fr+streak*.15)*(1.-smoothstep(.92,1.,edge));
  oc=vec4(col+dither(),a);
}`;

/* ═════════ 3. MESHES BUILT BY CODE ═════════ */
class MB {
  constructor() { this.P = []; this.C = []; this.U = []; this.I = []; }
  v(x, y, z, c, u = 0, w = 0, f = 0) { this.P.push(x, y, z); this.C.push(c[0], c[1], c[2], c[3] || 0); this.U.push(u, w, f); return this.P.length / 3 - 1; }
  t(a, b, c) { this.I.push(a, b, c); }
  quad(a, b, c, d) { this.I.push(a, b, c, a, c, d); }
  done() {
    const n = this.P.length / 3, N = new Float32Array(n * 3), P = this.P;
    for (let i = 0; i < this.I.length; i += 3) {
      const a = this.I[i] * 3, b = this.I[i + 1] * 3, c = this.I[i + 2] * 3;
      const e1 = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], e2 = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]], f = cross(e1, e2);
      for (const k of [a, b, c]) { N[k] += f[0]; N[k + 1] += f[1]; N[k + 2] += f[2]; }
    }
    for (let i = 0; i < n; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] /= l; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l; }
    return { pos: new Float32Array(P), nor: N, col: new Float32Array(this.C), uv: new Float32Array(this.U), idx: new Uint32Array(this.I) };
  }
}
/* a round pipe that follows a list of points (branches, tentacles, stalks) */
function tube(mb, pts, rad, sides, col, cap) {
  const n = pts.length, rings = [];
  let T0 = norm(sub(pts[1], pts[0])), N = Math.abs(T0[1]) < .9 ? norm(cross(T0, [0, 1, 0])) : norm(cross(T0, [1, 0, 0]));
  for (let k = 0; k < n; k++) {
    const T = norm(sub(pts[Math.min(n - 1, k + 1)], pts[Math.max(0, k - 1)]));
    const d = N[0] * T[0] + N[1] * T[1] + N[2] * T[2]; N = norm([N[0] - T[0] * d, N[1] - T[1] * d, N[2] - T[2] * d]);
    const B = cross(T, N), ring = [], c = col(k / (n - 1));
    for (let s = 0; s < sides; s++) {
      const a = s / sides * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), r = rad[k];
      ring.push(mb.v(pts[k][0] + (N[0] * ca + B[0] * sa) * r, pts[k][1] + (N[1] * ca + B[1] * sa) * r, pts[k][2] + (N[2] * ca + B[2] * sa) * r, c));
    }
    rings.push(ring);
  }
  for (let k = 0; k < n - 1; k++) for (let s = 0; s < sides; s++) { const s2 = (s + 1) % sides; mb.quad(rings[k][s], rings[k][s2], rings[k + 1][s2], rings[k + 1][s]); }
  if (cap) { const e = mb.v(pts[n - 1][0], pts[n - 1][1], pts[n - 1][2], cap); for (let s = 0; s < sides; s++) mb.t(rings[n - 1][s], rings[n - 1][(s + 1) % sides], e); }
}
const rot = (d, a, b) => { /* turn direction d by angle a around a sideways axis and b around the up axis */ let x = d[0], y = d[1], z = d[2]; let c = Math.cos(a), s = Math.sin(a), y2 = y * c - z * s, z2 = y * s + z * c; y = y2; z = z2; c = Math.cos(b); s = Math.sin(b); return norm([x * c + z * s, y, -x * s + z * c]); };

/* staghorn coral: a tree of branches */
function mStaghorn(seed) {
  sd = seed; const mb = new MB();
  (function br(p, d, len, r, depth) {
    const q1 = [p[0] + d[0] * len * .5 + rr(-.03, .03) * len, p[1] + d[1] * len * .5, p[2] + d[2] * len * .5 + rr(-.03, .03) * len], q2 = [p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len];
    const tip = depth === 0, shade = 1 - depth * .06;
    tube(mb, [p, q1, q2], [r, r * .88, r * .68], 6, t => [shade, shade * (.95 + t * .05), shade * (.92 + t * .08), 0], tip ? [1.3, 1.25, 1.1, 0] : null);
    if (depth > 0) { const kids = depth > 2 ? 3 : 2 + (rnd() < .5 ? 1 : 0); for (let i = 0; i < kids; i++) { let nd = rot(d, rr(.35, .8), rr(0, 6.28)); nd = norm([nd[0], nd[1] + .5, nd[2]]); br(q2, nd, len * rr(.62, .8), r * .72, depth - 1); } }
  })([0, 0, 0], norm([rr(-.1, .1), 1, rr(-.1, .1)]), .3, .045, 3);
  /* extra stems from the base */
  for (let i = 0; i < 3; i++) { const d = rot([0, 1, 0], rr(.3, .7), i * 2.1 + rr(0, 1)); (function br(p, d, len, r, depth) { const q2 = [p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len]; tube(mb, [p, [(p[0] + q2[0]) / 2, (p[1] + q2[1]) / 2, (p[2] + q2[2]) / 2], q2], [r, r * .85, r * .65], 6, t => [.95, .95, .9, 0], depth === 0 ? [1.3, 1.25, 1.1, 0] : null); if (depth > 0) for (let k = 0; k < 2; k++) { let nd = rot(d, rr(.35, .8), rr(0, 6.28)); nd = norm([nd[0], nd[1] + .5, nd[2]]); br(q2, nd, len * .72, r * .72, depth - 1); } })([0, 0, 0], d, .3, .042, 2); }
  return fitMesh(mb.done(), 1, true);
}
/* scale a mesh so its height is h and it stands on y = 0, centred sideways */
function fitMesh(m, h, centre) {
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; const P = m.pos;
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], P[i + k]); mx[k] = Math.max(mx[k], P[i + k]); }
  const s = h / (mx[1] - mn[1] || 1), cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2;
  for (let i = 0; i < P.length; i += 3) { P[i] = (P[i] - (centre ? cx : 0)) * s; P[i + 1] = (P[i + 1] - mn[1]) * s; P[i + 2] = (P[i + 2] - (centre ? cz : 0)) * s; }
  return m;
}
/* brain coral: a dome covered in winding ridges */
function mBrain(seed) {
  sd = seed; const mb = new MB(), LAT = 16, LON = 30, ox = rr(0, 50);
  for (let i = 0; i <= LAT; i++) for (let j = 0; j <= LON; j++) {
    const th = i / LAT * Math.PI / 2, ph = j / LON * Math.PI * 2, dx = Math.sin(th) * Math.cos(ph), dy = Math.cos(th), dz = Math.sin(th) * Math.sin(ph);
    const g = Math.sin((fbm(dx * 3 + ox, dz * 3 + dy * 2) * 14)), ridge = Math.pow(Math.abs(g), .5), r = 1 + .045 * ridge;
    const c = .72 + .32 * ridge; mb.v(dx * r, Math.max(0, dy) * r * .8 - .02, dz * r, [c, c * .98, c * .92, 0]);
  }
  for (let i = 0; i < LAT; i++) for (let j = 0; j < LON; j++) { const a = i * (LON + 1) + j; mb.quad(a, a + 1, a + LON + 2, a + LON + 1); }
  return mb.done();
}
/* table coral: a flat plate on a short stem */
function mTable(seed) {
  sd = seed; const mb = new MB(), RINGS = 9, SEG = 40, ph = rr(0, 6);
  tube(mb, [[0, 0, 0], [0, .2, 0], [0, .38, 0]], [.14, .1, .09], 8, () => [.7, .66, .6, 0]);
  const base = mb.P.length / 3, c0 = mb.v(0, .4, 0, [.85, .85, .8, 0]);
  for (let i = 1; i <= RINGS; i++) for (let j = 0; j < SEG; j++) {
    const a = j / SEG * Math.PI * 2, rad = i / RINGS * (1 + .08 * Math.sin(a * 5 + ph)), y = .4 + .05 * Math.sin(a * 7 + ph) * rad * rad - rad * rad * .16;
    const sh = .82 + .3 * rad; mb.v(Math.cos(a) * rad, y, Math.sin(a) * rad, [sh, sh * .98, sh * .94, 0]);
  }
  for (let j = 0; j < SEG; j++) mb.t(c0, base + 1 + ((j + 1) % SEG), base + 1 + j);
  for (let i = 1; i < RINGS; i++) for (let j = 0; j < SEG; j++) { const a = base + 1 + (i - 1) * SEG + j, b = base + 1 + (i - 1) * SEG + (j + 1) % SEG, c = a + SEG, d = b + SEG; mb.quad(a, c, d, b); }
  return mb.done();
}
/* sea fan: a flat net on a stalk (the shader cuts the holes) */
function mFan(seed) {
  sd = seed; const mb = new MB(), NX = 18, NY = 14, bend = rr(-.15, .15);
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    const y = j / NY, hw = .1 + .9 * Math.pow(y, .8), x = (i / NX * 2 - 1) * hw, top = 1 - .25 * Math.pow(x, 2) - .02;
    const yy = Math.min(y, 1) * top; const c = .8 + .3 * y; mb.v(x, yy, bend * y * y + .04 * Math.sin(x * 3 + y * 4), [c, c * .95, c * .95, 0]);
  }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i; mb.quad(a, a + 1, a + NX + 2, a + NX + 1); }
  return mb.done();
}
/* a cluster of tube sponges */
function mTubes(seed) {
  sd = seed; const mb = new MB();
  for (let i = 0; i < 7; i++) {
    const a = rr(0, 6.28), d = rr(0, .35), h = rr(.5, 1), lean = rr(-.15, .15), p0 = [Math.cos(a) * d, 0, Math.sin(a) * d], r = rr(.07, .13);
    const pts = [0, 1, 2, 3].map(k => [p0[0] + lean * k * .3, h * k / 3, p0[2] + lean * k * .2]);
    tube(mb, pts, [r * .9, r, r * 1.1, r * 1.15], 10, t => [.85 + t * .25, .85 + t * .2, .85 + t * .15, 0], null);
    const top = pts[3], e = mb.v(top[0], top[1] - .12, top[2], [.12, .1, .12, 0]); const first = mb.P.length / 3 - 1 - 0;
    const ring = []; for (let s = 0; s < 10; s++) { const aa = s / 10 * 6.283; ring.push(mb.v(top[0] + Math.cos(aa) * r * 1.15, top[1], top[2] + Math.sin(aa) * r * 1.15, [.3, .25, .3, 0])); }
    for (let s = 0; s < 10; s++) mb.t(e, ring[s], ring[(s + 1) % 10]);
  }
  return fitMesh(mb.done(), 1, true);
}
/* sea anemone: a soft base with waving tentacles */
function mAnemone(seed) {
  sd = seed; const mb = new MB();
  tube(mb, [[0, 0, 0], [0, .15, 0], [0, .3, 0]], [.42, .4, .34], 14, () => [.75, .6, .55, 0], [.9, .8, .75, 0]);
  for (let i = 0; i < 46; i++) {
    const a = i / 46 * 6.28 * 3.1 + rr(0, .3), rad = rr(.04, .3), h0 = .28, len = rr(.45, .75), out = rr(.2, .6);
    const p0 = [Math.cos(a) * rad, h0, Math.sin(a) * rad], pts = [0, 1, 2, 3].map(k => [p0[0] + Math.cos(a) * out * k / 3 * .7, h0 + len * k / 3 * (1 - k * .05), p0[2] + Math.sin(a) * out * k / 3 * .7]);
    tube(mb, pts, [.034, .028, .02, .012], 5, t => [.85 + t * .15, .75 + t * .3, .8 + t * .2, t > .5 ? 1 : .3], [1.4, 1.1, 1.3, 1]);
  }
  return mb.done();
}
/* kelp: long ribbons that wave */
function mKelp(seed) {
  sd = seed; const mb = new MB(), blades = 5;
  tube(mb, [[0, 0, 0], [0, .25, 0], [0, .5, 0]], [.012, .01, .008], 5, () => [.28, .2, .07, 0]);
  for (let b = 0; b < blades; b++) {
    const lean = rr(-.09, .09), ph = rr(0, 6), hh = rr(.65, 1), N = 18, w0 = rr(.035, .055), yaw = rr(0, 6.28), cy = Math.cos(yaw), sy = Math.sin(yaw);
    const ids = [];
    for (let k = 0; k <= N; k++) {
      const t = k / N, y = .06 + t * hh, x = lean * t + .02 * Math.sin(t * 8 + ph) * t, w = w0 * (Math.sin(Math.min(1, t * 2.2) * Math.PI / 2) * (1 - .55 * t)) + .002;
      const c = [.32 + .35 * t, .24 + .34 * t, .07 + .08 * t, 0];
      ids.push([mb.v(x * cy - w * sy, y, x * sy + w * cy, c), mb.v(x * cy + w * sy, y, x * sy - w * cy, c)]);
    }
    for (let k = 0; k < N; k++) mb.quad(ids[k][0], ids[k][1], ids[k + 1][1], ids[k + 1][0]);
  }
  return mb.done();
}
/* seagrass: a bundle of thin blades */
function mGrass(seed) {
  sd = seed; const mb = new MB();
  for (let b = 0; b < 12; b++) {
    const a = rr(0, 6.28), d = rr(0, .2), lean = rr(-.12, .12), hh = rr(.55, 1), yaw = rr(0, 6.28), cy = Math.cos(yaw), sy = Math.sin(yaw), w0 = rr(.02, .035), N = 6, ids = [];
    for (let k = 0; k <= N; k++) { const t = k / N, x = lean * t * t, w = w0 * (1 - .8 * t * t), y = t * hh, c = [.18 + .25 * t, .4 + .3 * t, .12 + .08 * t, 0], bx = Math.cos(a) * d, bz = Math.sin(a) * d; ids.push([mb.v(bx + x * cy - w * sy, y, bz + x * sy + w * cy, c), mb.v(bx + x * cy + w * sy, y, bz + x * sy - w * cy, c)]); }
    for (let k = 0; k < N; k++) mb.quad(ids[k][0], ids[k][1], ids[k + 1][1], ids[k + 1][0]);
  }
  return mb.done();
}
/* rock: a lumpy stone */
function mRock(seed) {
  sd = seed; const mb = new MB(), LAT = 10, LON = 14, ox = rr(0, 90);
  for (let i = 0; i <= LAT; i++) for (let j = 0; j <= LON; j++) {
    const th = i / LAT * Math.PI, ph = j / LON * Math.PI * 2, dx = Math.sin(th) * Math.cos(ph), dy = Math.cos(th), dz = Math.sin(th) * Math.sin(ph);
    const r = .75 + .5 * fbm(dx * 2 + ox, dz * 2 + dy * 2 + ox), c = .55 + .5 * fbm(dx * 5, dz * 5 + dy * 5);
    mb.v(dx * r, Math.max(dy * r * .55, -.12), dz * r, [c, c, c * .97, 0]);
  }
  for (let i = 0; i < LAT; i++) for (let j = 0; j < LON; j++) { const a = i * (LON + 1) + j; mb.quad(a, a + LON + 1, a + LON + 2, a + 1); }
  return mb.done();
}
/* the sea floor as one big grid that follows the swim path */
const TER = { z0: 80, z1: -1110, dz: 3, dx: 3.4, hw: 150 };
function mTerrain() {
  const cols = Math.round(TER.hw * 2 / TER.dx) + 1, rows = Math.round((TER.z0 - TER.z1) / TER.dz) + 1, P = new Float32Array(rows * cols * 3), N = new Float32Array(rows * cols * 3), e = 1.6;
  for (let r = 0; r < rows; r++) { const z = TER.z0 - r * TER.dz, px = pathX(z); for (let c = 0; c < cols; c++) {
    const x = px - TER.hw + c * TER.dx, i = (r * cols + c) * 3, y = H(x, z);
    P[i] = x; P[i + 1] = y; P[i + 2] = z;
    const n = norm([H(x - e, z) - H(x + e, z), 2 * e, H(x, z - e) - H(x, z + e)]); N[i] = n[0]; N[i + 1] = n[1]; N[i + 2] = n[2];
  } }
  const I = new Uint32Array((rows - 1) * (cols - 1) * 6); let k = 0;
  for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) { const a = r * cols + c, b = a + 1, d = a + cols, f = d + 1; I[k++] = a; I[k++] = d; I[k++] = b; I[k++] = b; I[k++] = d; I[k++] = f; }
  return { pos: P, nor: N, idx: I, rows, cols };
}
/* fish: a body lofted from head (u=0) to tail (u=1), with fins built into the outline */
function mFish(kind) {
  const mb = new MB(), NU = 28, NR = 14, shark = kind === 'shark', H0 = shark ? .085 : .13;
  const hy = u => {
    if (u < .17) return H0 * Math.sqrt(Math.max(0, 1 - Math.pow((.17 - u) / .17, 2)));
    if (u < .3) return H0;
    if (u < .8) return H0 * (.2 + .8 * Math.pow(Math.cos((u - .3) / .5 * Math.PI / 2), 1.3));
    const t = (u - .8) / .2; return H0 * (.2 + (shark ? 1.5 : 1.35) * Math.sin(t * Math.PI * .5) * (1 - t * .25)) ;
  };
  const hz = u => u < .8 ? hy(u) * (shark ? .8 : .5) : Math.max(.008, hy(.8) * .5 * (1 - (u - .8) / .2 * .95));
  const dors = u => shark ? (u > .3 && u < .52 ? H0 * 1.6 * Math.sin((u - .3) / .22 * Math.PI * .8 + .3) : 0) : (u > .22 && u < .66 ? H0 * .9 * Math.sin((u - .22) / .44 * Math.PI) : 0);
  const vent = u => (u > .5 && u < .66 ? H0 * .45 * Math.sin((u - .5) / .16 * Math.PI) : 0);
  const pect = u => (u > .24 && u < .42 ? H0 * (shark ? 4.2 : 1.7) * Math.sin((u - .24) / .18 * Math.PI) : 0);
  const rings = [];
  for (let k = 0; k <= NU; k++) {
    const u = k / NU, ring = []; let ry = hy(u), rz = hz(u);
    for (let s = 0; s < NR; s++) {
      const a = s / NR * Math.PI * 2; let y = ry * Math.cos(a), z = rz * Math.sin(a), fin = 0;
      if (s === 0) { y += dors(u); fin = dors(u) > 0 ? 1 : 0; if (u > .8) { fin = 1; } }
      if (s === NR / 2) { y -= vent(u); fin = vent(u) > 0 ? 1 : 0; if (u > .8) fin = 1; }
      if (s === 3 || s === NR - 3) { const pf = pect(u); if (pf > 0) { z += Math.sign(z) * pf; y -= pf * .35; fin = 1; } }
      if (u > .8) fin = 1;
      ring.push(mb.v(.5 - u, y, z, [1, 1, 1, 0], u, s / NR, fin));
    }
    rings.push(ring);
  }
  for (let k = 0; k < NU; k++) for (let s = 0; s < NR; s++) { const s2 = (s + 1) % NR; mb.quad(rings[k][s], rings[k + 1][s], rings[k + 1][s2], rings[k][s2]); }
  const nose = mb.v(.5, 0, 0, [1, 1, 1, 0], 0, 0, 0); for (let s = 0; s < NR; s++) mb.t(nose, rings[0][(s + 1) % NR], rings[0][s]);
  return mb.done();
}
/* manta ray: a wide soft diamond with a thin tail */
function mRay() {
  const mb = new MB(), NU = 30, NR = 16, rings = [];
  for (let k = 0; k <= NU; k++) {
    const u = k / NU * 2.4, disc = Math.min(u, 1), w = u <= 1 ? .95 * Math.pow(Math.sin(Math.PI * Math.pow(disc, .72)), 1.05) : .02, th = u <= 1 ? .075 * Math.sin(Math.PI * Math.pow(disc, .8)) + .005 : .012, ring = [];
    for (let s = 0; s < NR; s++) { const a = s / NR * Math.PI * 2; ring.push(mb.v(.5 - u, th * Math.cos(a), w * Math.sin(a) + 1e-4, [1, 1, 1, 0], disc, s / NR, 0)); }
    rings.push(ring);
  }
  for (let k = 0; k < NU; k++) for (let s = 0; s < NR; s++) { const s2 = (s + 1) % NR; mb.quad(rings[k][s], rings[k + 1][s], rings[k + 1][s2], rings[k][s2]); }
  return mb.done();
}
function mSphere(LAT, LON) {
  const P = [], I = [];
  for (let i = 0; i <= LAT; i++) for (let j = 0; j <= LON; j++) { const th = i / LAT * Math.PI, ph = j / LON * Math.PI * 2; P.push(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)); }
  for (let i = 0; i < LAT; i++) for (let j = 0; j < LON; j++) { const a = i * (LON + 1) + j; I.push(a, a + LON + 1, a + 1, a + 1, a + LON + 1, a + LON + 2); }
  return { pos: new Float32Array(P), idx: new Uint32Array(I) };
}

/* ═════════ 4. THE WORLD: drawing set-up and everything that lives along the swim path ═════════ */
const canvas = $('#world');
const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
const NOGL = !gl;
const photoSlots = [];             /* one entry per glass bubble (filled in below) */
let world = null;                  /* the WebGL world; stays null when 3D is not available */
if (!NOGL) {
  gl.getExtension('EXT_color_buffer_float');
  const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + src.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n')); return s; };
  const prog = (vs, fs) => { const p = gl.createProgram(); gl.attachShader(p, compile(gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); p._u = {}; p.u = n => (n in p._u ? p._u[n] : (p._u[n] = gl.getUniformLocation(p, n))); p.a = n => gl.getAttribLocation(p, n); return p; };
  const PR = { dome: prog(DOME_VS, DOME_FS), ter: prog(TER_VS, TER_FS), org: prog(ORG_VS, ORG_FS), fish: prog(FISH_VS, FISH_FS), bub: prog(BUB_VS, BUB_FS), par: prog(PAR_VS, PAR_FS), riv: prog(RIV_VS, RIV_FS) };
  const buf = (data, target = gl.ARRAY_BUFFER, usage = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, usage); return b; };
  const attr = (p, name, size, stride = 0, off = 0, div = 0) => { const l = p.a(name); if (l < 0) return; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(l, div); };

  /* a mesh with its own vertex array */
  function meshVAO(p, m, opts = {}) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf(m.pos)); attr(p, 'aP', 3);
    if (m.nor) { gl.bindBuffer(gl.ARRAY_BUFFER, buf(m.nor)); attr(p, 'aN', 3); }
    if (m.col) { gl.bindBuffer(gl.ARRAY_BUFFER, buf(m.col)); attr(p, 'aC', 4); }
    if (m.uv && opts.uv) { gl.bindBuffer(gl.ARRAY_BUFFER, buf(m.uv)); attr(p, 'aUV', 3); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf(m.idx, gl.ELEMENT_ARRAY_BUFFER));
    gl.bindVertexArray(null);
    return { vao, n: m.idx.length, vbuf: null };
  }
  /* many copies of one mesh. Copies are sorted front to back along the path so only the ones near you are drawn. */
  const CH = 40;
  class Group {
    constructor(p, mesh, uni, fishLike) { this.p = p; this.m = meshVAO(p, mesh, { uv: fishLike }); this.uni = uni || {}; this.data = []; this.fishLike = fishLike; this.pad = fishLike ? 70 : 28; this.stride = 12; }
    add(...v) { for (const x of v) this.data.push(x); }
    seal() {
      const n = this.data.length / 12; if (!n) { this.n = 0; return; }
      const idx = Array.from({ length: n }, (_, i) => i).sort((a, b) => this.data[b * 12 + 2] - this.data[a * 12 + 2]), out = new Float32Array(n * 12);
      idx.forEach((s, d) => out.set(this.data.slice(s * 12, s * 12 + 12), d * 12));
      this.buf = buf(out); this.n = n; this.chunks = [];
      for (let i = 0; i < n; i += CH) { const e = Math.min(n, i + CH); this.chunks.push({ first: i, n: e - i, zmax: out[i * 12 + 2], zmin: out[(e - 1) * 12 + 2] }); }
      this.data = null;
    }
    draw(cz) {
      if (!this.n) return; const p = this.p; gl.bindVertexArray(this.m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
      for (const k in this.uni) gl.uniform1f(p.u(k), this.uni[k]);
      for (const c of this.chunks) {
        if (c.zmin - this.pad > cz + 30 || c.zmax + this.pad < cz - 175) continue;
        const o = c.first * 48;
        attr(p, 'iA', 4, 48, o, 1); attr(p, 'iB', 4, 48, o + 16, 1); attr(p, 'iC', 4, 48, o + 32, 1);
        gl.drawElementsInstanced(gl.TRIANGLES, this.m.n, gl.UNSIGNED_INT, 0, c.n);
      }
    }
  }
  const phone = small, sc = phone ? .55 : 1;
  const G = {};                      /* every kind of plant, coral and fish */
  const mk = (name, builder, seeds, uni) => { G[name] = seeds.map(s => new Group(PR.org, builder(s), uni)); };
  mk('stag', mStaghorn, [11, 23, 37, 51], { uSway: .5, uPoly: 1, uNet: 0, uGlow: 0 });
  mk('brain', mBrain, [3, 9], { uSway: 0, uPoly: 0, uNet: 0, uGlow: 0 });
  mk('table', mTable, [5, 15], { uSway: 0, uPoly: .6, uNet: 0, uGlow: 0 });
  mk('fan', mFan, [4, 8], { uSway: .25, uPoly: 0, uNet: 1, uGlow: .4 });
  mk('tubes', mTubes, [6, 13], { uSway: .12, uPoly: .5, uNet: 0, uGlow: .3 });
  mk('anem', mAnemone, [2, 7], { uSway: 0, uPoly: 0, uNet: 0, uGlow: 1 });
  mk('kelp', mKelp, [1, 2, 3, 4], { uSway: .16, uPoly: 0, uNet: 0, uGlow: 1 });
  mk('grass', mGrass, [1, 2], { uSway: .2, uPoly: 0, uNet: 0, uGlow: .6 });
  mk('rock', mRock, [1, 2, 3], { uSway: 0, uPoly: 0, uNet: 0, uGlow: 0 });
  const FG = { fish: new Group(PR.fish, mFish('fish'), { uKind: 0 }, true), shark: new Group(PR.fish, mFish('shark'), { uKind: 0 }, true), ray: new Group(PR.fish, mRay(), { uKind: 1 }, true) };
  FG.fish.pad = FG.shark.pad = FG.ray.pad = 90;

  const pick = a => a[Math.floor(rnd() * a.length)];
  const CORAL = [[1, .55, .45], [.95, .4, .6], [.92, .78, .42], [.62, .55, .95], [.5, .85, .8], [.98, .6, .2], [.88, .32, .36], [.9, .9, .8]];
  const FANC = [[.75, .25, .6], [.95, .45, .15], [.9, .2, .25], [.65, .4, .9]];
  const putOrg = (name, x, z, s, tint, amp, y0) => {
    const g = pick(G[name]), y = (y0 === undefined ? H(x, z) : y0) - s * .04;
    g.add(x, y, z, s, rr(0, 6.28), amp === undefined ? rr(.6, 1) : amp, rr(0, 6.28), 0, tint[0], tint[1], tint[2], 0);
  };
  const flat = (x, z) => Math.abs(H(x + 1.5, z) - H(x - 1.5, z)) + Math.abs(H(x, z + 1.5) - H(x, z - 1.5)) < 2.4;
  const around = (z, minD, spread) => { const side = rnd() < .5 ? -1 : 1; return pathX(z) + side * (minD + Math.pow(rnd(), 1.5) * spread); };

  /* coral reef patches: each patch is a little mound of mixed coral around a few rocks */
  function reefPatch(z, dx, size, hue, kinds) {
    const cx = pathX(z) + dx, n = Math.round((22 + size * 2.2) * sc);
    for (let i = 0; i < n; i++) {
      const a = rr(0, 6.28), d = Math.pow(rnd(), .8) * size, x = cx + Math.cos(a) * d, zz = z + Math.sin(a) * d;
      if (!flat(x, zz) || H(x, zz) > -2) continue;
      const k = pick(kinds), big = (1 - d / size * .5) * 1.5, c = hue ? CORAL[(hue + (rnd() < .3 ? 1 : 0)) % CORAL.length] : pick(CORAL), j = .88 + rnd() * .2, tint = [c[0] * j, c[1] * j, c[2] * j];
      if (k === 'stag') putOrg('stag', x, zz, rr(1.3, 3.2) * big, tint);
      else if (k === 'brain') putOrg('brain', x, zz, rr(.8, 2) * big, [tint[0] * .9 + .1, tint[1] * .9 + .1, tint[2] * .8]);
      else if (k === 'table') putOrg('table', x, zz, rr(1.5, 3.6) * big, [.8 + tint[0] * .2, .8 + tint[1] * .2, .6 + tint[2] * .3]);
      else if (k === 'fan') putOrg('fan', x, zz, rr(1.6, 3.4) * big, pick(FANC));
      else if (k === 'tubes') putOrg('tubes', x, zz, rr(.9, 1.9) * big, pick([[.95, .8, .2], [.7, .5, .95], [.95, .5, .55], [.9, .9, .85]]));
      else if (k === 'anem') putOrg('anem', x, zz, rr(.7, 1.4), pick([[.95, .6, .75], [.65, .9, .6], [.95, .8, .5], [.8, .6, 1]]));
      else if (k === 'rock') putOrg('rock', x, zz, rr(.8, 2.6), [.9, .88, .85], 0);
    }
  }
  const REEFK = ['stag', 'stag', 'brain', 'table', 'fan', 'tubes', 'anem', 'rock'];
  /* entrance: sand, a few stones and the first coral heads */
  for (let i = 0; i < 40 * sc; i++) { const z = rr(70, -30); putOrg('grass', around(z, 5, 50), z, rr(.8, 1.6), [.8, .95, .7]); }
  for (let i = 0; i < 24 * sc; i++) { const z = rr(60, -40), x = around(z, 6, 50); if (flat(x, z)) putOrg('rock', x, z, rr(.8, 2.4), [.9, .88, .85], 0); }
  for (let i = 0; i < 9; i++) reefPatch(rr(-8, -40), (rnd() < .5 ? -1 : 1) * rr(9, 38), rr(5, 9), (i * 2) % 8, REEFK);
  /* reef */
  for (let z = -45; z > -300; z -= 3) { const side = rnd() < .5 ? -1 : 1; reefPatch(z + rr(-3, 3), side * rr(7, 44), rr(5, 12), Math.floor(rnd() * 8), REEFK); if (rnd() < .55) reefPatch(z + rr(-3, 3), -side * rr(10, 50), rr(4, 10), Math.floor(rnd() * 8), REEFK); }
  for (let i = 0; i < 520 * sc; i++) { const z = rr(-20, -300), x = around(z, 3, 60); if (flat(x, z)) putOrg('grass', x, z, rr(.8, 1.8), [.75, .95, .65]); }
  /* kelp forest */
  for (let i = 0; i < 260 * sc; i++) { const z = rr(-235, -450), f = Math.min(1, Math.min((-z - 235) / 30, (450 + z) / 30)); if (rnd() > f) continue; const x = around(z, 3, 55); if (!flat(x, z)) continue; const g = rnd() * .3, tint = [.85 + g, .95 + g * .5, .55]; putOrg('kelp', x, z, rr(8, 22), tint, rr(.7, 1.2)); if (rnd() < .5) putOrg('kelp', x + rr(-1.5, 1.5), z + rr(-1.5, 1.5), rr(6, 16), tint, rr(.7, 1.2)); }
  for (let i = 0; i < 12; i++) reefPatch(rr(-235, -420), (rnd() < .5 ? -1 : 1) * rr(8, 40), rr(4, 8), Math.floor(rnd() * 8), ['rock', 'rock', 'brain', 'tubes', 'fan']);
  for (let i = 0; i < 380 * sc; i++) { const z = rr(-225, -450), x = around(z, 3, 60); if (flat(x, z)) putOrg('grass', x, z, rr(1, 2.2), [.55, .75, .5]); }
  /* river banks */
  for (let i = 0; i < 300 * sc; i++) { const z = rr(-400, -690), x = riverX(z) + (rnd() < .5 ? -1 : 1) * (14 + rnd() * 40); if (flat(x, z)) putOrg(rnd() < .7 ? 'grass' : 'rock', x, z, rnd() < .5 ? rr(1, 2.2) : rr(1, 3), [.65, .85, .8], .8); }
  for (let i = 0; i < 16; i++) reefPatch(rr(-420, -680), (rnd() < .5 ? -1 : 1) * rr(22, 55), rr(4, 7), Math.floor(rnd() * 8), ['rock', 'tubes', 'fan', 'brain']);
  /* volcano country: dark stones and pale worms near the vents */
  for (let i = 0; i < 260 * sc; i++) { const z = rr(-690, -920), x = pathX(z) + rr(-90, 90); if (!flat(x, z) && rnd() < .7) continue; putOrg('rock', x, z, rr(1, 4.2), [.45, .42, .4], 0); }
  for (const v of VOLC) for (let i = 0; i < 26 * sc; i++) { const a = rr(0, 6.28), d = v.r * rr(.35, .8), x = v.x + Math.cos(a) * d, z = v.z + Math.sin(a) * d; putOrg('tubes', x, z, rr(.8, 1.8), pick([[1, .35, .3], [.95, .9, .85], [1, .5, .4]])); }
  /* the clearing where the Google Drive bubbles rise, ringed with coral */
  for (let z = -905; z > -1085; z -= 5) { const side = rnd() < .5 ? -1 : 1; reefPatch(z, side * rr(14, 40), rr(5, 10), Math.floor(rnd() * 8), REEFK); }
  for (let i = 0; i < 160 * sc; i++) { const z = rr(-900, -1090), x = around(z, 4, 60); if (flat(x, z)) putOrg('grass', x, z, rr(.8, 1.8), [.8, .95, .7]); }

  /* fish: a school swims a slow loop around a point near the path */
  const yAbove = (x, z, y) => Math.max(y, H(x, z) + 3);
  function school(species, n, z, side, R, spd, size, up, kind) {
    const g = kind === 'shark' ? FG.shark : kind === 'ray' ? FG.ray : FG.fish, cx = pathX(z) + side, ph = rr(0, 6.28), yaw = rr(0, 3.14), cy = yAbove(cx, z, camYAt(z) + up);
    const col = rnd();
    for (let i = 0; i < n; i++) {
      const off = [rr(-3, 3) * (n > 4 ? 1 : .3), rr(-1.6, 1.6), rr(-3, 3) * (n > 4 ? 1 : .3)], s = size * rr(.85, 1.15);
      g.add(cx, cy, z, R, spd * rr(.93, 1.07), ph + rr(-.22, .22) * (n > 4 ? 1 : 4), s, species, off[0], off[1], off[2], yaw);
    }
    void col;
  }
  const sch = (sp, n, z0, z1, R, spd, size, up, count, kind) => { for (let i = 0; i < count; i++) { const z = rr(z0, z1); school(sp, n, z, (rnd() < .5 ? -1 : 1) * rr(0, 16), R * rr(.8, 1.2), spd, size, rr(up - 2, up + 3), kind); } };
  const fn = phone ? .65 : 1;
  /* the first schools are right at the entrance so you see fish straight away */
  school(0, 22, 4, 4, 9, .55, .5, 4); school(8, 12, -8, -8, 8, .5, .45, 2); school(3, 6, -30, 5, 7, .4, .6, 1);
  sch(0, Math.round(26 * fn), -30, -300, 12, .5, .5, 3, 5);
  sch(8, Math.round(18 * fn), -40, -300, 10, .45, .45, 1, 5);
  sch(2, Math.round(7 * fn), -40, -290, 9, .38, .62, 1, 4);
  sch(3, Math.round(8 * fn), -50, -290, 9, .36, .58, 0, 4);
  sch(4, 3, -50, -290, 6, .28, .7, 0, 5);
  sch(5, 3, -50, -300, 8, .3, .9, 0, 5);
  sch(1, 3, -30, -300, 2.2, .5, .32, -1, 0);
  sch(0, Math.round(40 * fn), -240, -440, 15, .45, .55, 5, 3);
  sch(7, 1, -60, -300, 30, .13, 5, 6, 2, 'ray'); sch(7, 1, -250, -450, 34, .12, 6.5, 6, 2, 'ray');
  sch(6, 1, -250, -460, 38, .1, 5, 5, 3, 'shark'); sch(6, 1, -80, -240, 36, .11, 4.2, 6, 1, 'shark');
  sch(2, Math.round(9 * fn), -410, -690, 11, .4, .62, 5, 4); sch(3, Math.round(10 * fn), -410, -690, 11, .38, .6, 5, 3); sch(8, Math.round(18 * fn), -410, -690, 11, .45, .45, 5, 3);
  sch(7, 1, -420, -680, 30, .12, 5.5, 8, 2, 'ray');
  sch(0, Math.round(26 * fn), -700, -900, 13, .4, .5, 5, 3); sch(8, Math.round(14 * fn), -700, -900, 10, .4, .45, 4, 2);
  sch(2, Math.round(8 * fn), -910, -1080, 9, .4, .62, 3, 3); sch(3, Math.round(8 * fn), -910, -1080, 9, .38, .6, 3, 3); sch(4, 3, -910, -1080, 6, .3, .7, 2, 4); sch(5, 3, -910, -1080, 8, .3, .9, 2, 3); sch(0, Math.round(30 * fn), -910, -1080, 12, .5, .5, 4, 3);
  sch(7, 1, -920, -1080, 30, .12, 6, 6, 2, 'ray'); sch(6, 1, -910, -1070, 36, .1, 5, 6, 1, 'shark');

  for (const k in G) G[k].forEach(g => g.seal()); for (const k in FG) FG[k].seal();

  /* sea floor */
  const T = mTerrain(), terVAO = gl.createVertexArray(); gl.bindVertexArray(terVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf(T.pos)); attr(PR.ter, 'aP', 3); gl.bindBuffer(gl.ARRAY_BUFFER, buf(T.nor)); attr(PR.ter, 'aN', 3);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf(T.idx, gl.ELEMENT_ARRAY_BUFFER)); gl.bindVertexArray(null);

  /* the river: a bright ribbon floating in the channel */
  const rivMB = [], rivIdx = []; { const RS = 150, RW = 12, z0 = -400, z1 = -695;
    for (let i = 0; i <= RS; i++) { const z = z0 + (z1 - z0) * i / RS, rx = riverX(z), y = keyed(FLOOR, z) - 1.9, fade = Math.min(1, Math.min((z0 - z) / 25, (z - z1) / 25 + 1)); for (let j = 0; j <= RW; j++) { const u = j / RW * 2 - 1; rivMB.push(rx + u * (13 + 2 * Math.sin(z * .07)) * (.3 + .7 * Math.max(0, fade)), y + Math.cos(u * 1.5) * .3, z, u, 0); } }
    for (let i = 0; i < RS; i++) for (let j = 0; j < RW; j++) { const a = i * (RW + 1) + j; rivIdx.push(a, a + RW + 1, a + 1, a + 1, a + RW + 1, a + RW + 2); } }
  const rivVAO = gl.createVertexArray(); gl.bindVertexArray(rivVAO);
  { const d = new Float32Array(rivMB); gl.bindBuffer(gl.ARRAY_BUFFER, buf(d)); attr(PR.riv, 'aP', 3, 20, 0); attr(PR.riv, 'aUV', 2, 20, 12); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf(new Uint32Array(rivIdx), gl.ELEMENT_ARRAY_BUFFER)); gl.bindVertexArray(null); }
  const rivN = rivIdx.length;

  /* sky-and-water background */
  const domeVAO = gl.createVertexArray(); gl.bindVertexArray(domeVAO); gl.bindBuffer(gl.ARRAY_BUFFER, buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]))); attr(PR.dome, 'aP', 2); gl.bindVertexArray(null);

  /* floating specks */
  const PAR = []; const addPar = (x, y, z, kind, size, spd, seed) => PAR.push(x, y, z, kind, size, spd, seed);
  for (let i = 0; i < (phone ? 700 : 1500); i++) addPar(rr(0, 100), rr(0, 100), rr(0, 100), 0, rr(.5, 1.5) * .12, rr(.15, .5), rnd());
  for (let i = 0; i < (phone ? 18 : 34); i++) { const z = rr(-5, -1080), x = pathX(z) + rr(-30, 30), y = H(x, z); for (let k = 0; k < 16; k++) addPar(x, y, z, 1, rr(.06, .2), rr(1.2, 2.4), (k + rnd()) / 16); }
  for (let i = 0; i < 60; i++) { const z = rr(-410, -690), x = riverX(z) + rr(-8, 8); for (let k = 0; k < 6; k++) addPar(x, keyed(FLOOR, z) - 2, z, 1, rr(.05, .14), rr(1.4, 2.4), (k + rnd()) / 6); }
  for (const v of VOLC) { const y = H(v.x, v.z); for (let k = 0; k < (phone ? 60 : 110); k++) addPar(v.x + rr(-3, 3), y + 1, v.z + rr(-3, 3), 2, rr(.18, .5), rr(2, 5), rnd()); }
  { const gz = -955, gx = pathX(gz), gy = H(gx, gz); for (let k = 0; k < 90; k++) addPar(gx + rr(-5, 5), gy, gz + rr(-9, 9), 1, rr(.08, .3), rr(2, 4), rnd()); }
  const parBuf = buf(new Float32Array(PAR)), parN = PAR.length / 7, parVAO = gl.createVertexArray();
  gl.bindVertexArray(parVAO); gl.bindBuffer(gl.ARRAY_BUFFER, parBuf); attr(PR.par, 'aB', 3, 28, 0); attr(PR.par, 'aI', 4, 28, 12); gl.bindVertexArray(null);

  /* ── glass bubbles with photos ── */
  const sph = mSphere(22, 34), bubVAO = gl.createVertexArray(); gl.bindVertexArray(bubVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf(sph.pos)); attr(PR.bub, 'aP', 3); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf(sph.idx, gl.ELEMENT_ARRAY_BUFFER));
  const NB = phone ? 34 : 46, NDRIVE = 10, GENERAL = NB - NDRIVE, bubData = new Float32Array(NB * 8), bubBuf = buf(bubData, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, bubBuf); attr(PR.bub, 'iP', 4, 32, 0, 1); attr(PR.bub, 'iQ', 4, 32, 16, 1); gl.bindVertexArray(null);
  const lat = phone ? .6 : 1;
  const starts = [14, -6, -24, -42, -62, -84];
  for (let i = 0; i < GENERAL; i++) {
    const z = i < starts.length ? starts[i] : -100 - (i - starts.length + rr(.1, .9)) / (GENERAL - starts.length) * 790;
    const side = i % 2 ? 1 : -1, dx = side * rr(5, 15) * lat * (i < 3 ? .8 : 1), r = i < starts.length ? rr(2, 3) : rr(1.4, 3.8), x = pathX(z) + dx;
    const y = Math.max(camYAt(z) + rr(-3, 5), H(x, z) + r + 2.5);
    photoSlots.push({ x, y, z, r, seed: rnd() * 10, drive: false });
  }
  for (let i = 0; i < NDRIVE; i++) {
    const t = i / (NDRIVE - 1), z = -915 - t * 85, a = i * 2.4, rad = (5 + (i % 3) * 2.2) * lat, x = pathX(z) + Math.cos(a) * rad, r = rr(2, 3), y = Math.max(camYAt(z) + Math.sin(a) * 4.5, H(x, z) + r + 3);
    photoSlots.push({ x, y, z, r, seed: rnd() * 10, drive: true });
  }
  photoSlots.forEach((s, i) => { s.i = i; s.hover = 0; s.px = s.x; s.py = s.y; s.pz = s.z; s.rec = null; });
  world = { gl, PR, G, FG, T, terVAO, rivVAO, rivN, domeVAO, parVAO, parN, bubVAO, sph, NB, bubData, bubBuf };
}

/* ═════════ 5. PHOTOS ═════════
   Every bubble always shows a picture. At first they show sample pictures drawn by code.
   As your real photos load (from photos.js and from your Google Drive folder) they
   replace the samples, one bubble at a time. */
const ATLAS = document.createElement('canvas'); ATLAS.width = ATLAS.height = CELL * GRID;
const actx = ATLAS.getContext('2d');
const SAMPLE_KINDS = ['plant', 'water', 'people', 'mountain', 'nursery', 'school', 'clean', 'garden', 'fruit', 'leaf'];
const SAMPLE_TITLES = { plant: 'Community tree planting', water: 'Chinga Falls visit', people: "Members' meeting", mountain: 'Mount Kenya foothills walk', nursery: 'Seedling nursery', school: 'School green day', clean: 'River bank clean-up', garden: 'Kitchen garden lesson', fruit: 'Fruit tree day', leaf: 'Forest walk' };
const cellXY = i => [(i % GRID) * CELL, Math.floor(i / GRID) * CELL];
let atlasDirty = true;
/* a little landscape painted with code, used until a real photo arrives */
function drawSample(i, kind, seed) {
  const [x0, y0] = cellXY(i), c = actx, keep = sd; sd = (seed * 7919 + 17) % 2147483647 || 17;
  c.save(); c.beginPath(); c.rect(x0, y0, CELL, CELL); c.clip(); c.translate(x0, y0);
  const mood = Math.floor(rnd() * 3), SKY = [['#f6c58a', '#a9d4e8'], ['#6fb9e6', '#e3f4fb'], ['#ee9a72', '#7f9fcf']][mood], S = CELL;
  let g = c.createLinearGradient(0, 0, 0, S * .65); g.addColorStop(0, SKY[1]); g.addColorStop(1, SKY[0]); c.fillStyle = g; c.fillRect(0, 0, S, S);
  c.fillStyle = 'rgba(255,250,220,.9)'; c.beginPath(); c.arc(S * rr(.2, .8), S * rr(.14, .3), S * .06, 0, 7); c.fill();
  const hills = (y, amp, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, S); const ph = rr(0, 6); for (let x = 0; x <= S; x += 8) c.lineTo(x, y + Math.sin(x / S * 5 + ph) * amp + Math.sin(x / S * 11 + ph * 2) * amp * .4); c.lineTo(S, S); c.fill(); };
  if (kind === 'mountain') { c.fillStyle = '#6f86a0'; c.beginPath(); c.moveTo(0, S * .7); c.lineTo(S * .35, S * .2); c.lineTo(S * .55, S * .5); c.lineTo(S * .75, S * .3); c.lineTo(S, S * .7); c.fill(); c.fillStyle = '#f2f6fa'; c.beginPath(); c.moveTo(S * .35, S * .2); c.lineTo(S * .27, S * .36); c.lineTo(S * .43, S * .34); c.fill(); }
  hills(S * .55, S * .05, '#5f9a53'); hills(S * .68, S * .05, '#3f7d3f');
  if (kind === 'water') { g = c.createLinearGradient(0, S * .5, 0, S); g.addColorStop(0, '#9fd8e8'); g.addColorStop(1, '#2d7f99'); c.fillStyle = g; c.fillRect(0, S * .6, S, S * .4); c.fillStyle = 'rgba(255,255,255,.75)'; for (let k = 0; k < 18; k++) c.fillRect(S * .38 + rr(0, S * .24), S * .18, 3, S * rr(.3, .5)); c.fillStyle = '#5b5148'; c.fillRect(S * .3, S * .16, S * .1, S * .5); c.fillRect(S * .6, S * .16, S * .1, S * .5); }
  const tree = (x, y, s, fruit) => { c.fillStyle = '#5a3d25'; c.fillRect(x - s * .04, y - s * .3, s * .08, s * .32); for (let k = 0; k < 5; k++) { c.fillStyle = ['#2f6b34', '#3d8340', '#4c9a49'][k % 3]; c.beginPath(); c.arc(x + rr(-.2, .2) * s, y - s * (.4 + rr(0, .3)), s * rr(.22, .3), 0, 7); c.fill(); } if (fruit) { c.fillStyle = '#e4572e'; for (let k = 0; k < 7; k++) { c.beginPath(); c.arc(x + rr(-.3, .3) * s, y - s * rr(.35, .7), s * .035, 0, 7); c.fill(); } } };
  if (kind !== 'water' && kind !== 'mountain') for (let k = 0; k < 4; k++) tree(S * rr(.08, .92), S * rr(.6, .78), S * rr(.28, .45), kind === 'fruit');
  g = c.createLinearGradient(0, S * .72, 0, S); g.addColorStop(0, '#4f8f3c'); g.addColorStop(1, '#2d5f2a'); c.fillStyle = g; if (kind !== 'water') c.fillRect(0, S * .78, S, S * .22);
  if (kind === 'nursery' || kind === 'garden' || kind === 'plant' || kind === 'clean') { c.fillStyle = '#6b4a2e'; c.fillRect(0, S * .82, S, S * .18); for (let r = 0; r < 3; r++) for (let k = 0; k < 9; k++) { const x = S * (k + .5) / 9 + r * 6, y = S * (.86 + r * .05); c.fillStyle = '#58b24a'; c.beginPath(); c.ellipse(x - 3, y, 4, 2, -.6, 0, 7); c.ellipse(x + 3, y, 4, 2, .6, 0, 7); c.fill(); } }
  if (kind === 'school') { c.fillStyle = '#d8c7a5'; c.fillRect(S * .22, S * .46, S * .56, S * .28); c.fillStyle = '#9a4b34'; c.beginPath(); c.moveTo(S * .18, S * .46); c.lineTo(S * .5, S * .3); c.lineTo(S * .82, S * .46); c.fill(); c.fillStyle = '#6b8fb0'; for (let k = 0; k < 4; k++) c.fillRect(S * (.28 + k * .12), S * .54, S * .07, S * .09); }
  if (kind === 'people' || kind === 'plant' || kind === 'clean' || kind === 'school' || kind === 'nursery') { const n = 4 + Math.floor(rnd() * 3); for (let k = 0; k < n; k++) { const x = S * (.15 + .7 * k / (n - 1)) + rr(-6, 6), y = S * rr(.8, .9), h = S * rr(.2, .26); c.fillStyle = ['#d94f3d', '#2f6fb5', '#f0b429', '#8e44ad', '#1fa37a'][k % 5]; c.fillRect(x - h * .16, y - h * .6, h * .32, h * .6); c.fillStyle = ['#5a3b24', '#8a5a3a', '#3b2616'][k % 3]; c.beginPath(); c.arc(x, y - h * .72, h * .14, 0, 7); c.fill(); } }
  g = c.createRadialGradient(S / 2, S / 2, S * .35, S / 2, S / 2, S * .75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,20,30,.35)'); c.fillStyle = g; c.fillRect(0, 0, S, S);
  c.restore(); sd = keep; atlasDirty = true;
}
function drawReal(i, img) {
  const [x0, y0] = cellXY(i), w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, s = Math.min(w, h), sx = (w - s) / 2, sy = (h - s) / 2;
  actx.save(); actx.beginPath(); actx.rect(x0, y0, CELL, CELL); actx.clip(); try { actx.drawImage(img, sx, sy, s, s, x0, y0, CELL, CELL); } catch (e) { /* an image the browser will not let us draw is skipped */ } actx.restore(); atlasDirty = true;
}
const REAL = { local: [], drive: [] };   /* photos that loaded for real */
const sampleRec = i => { const k = SAMPLE_KINDS[i % SAMPLE_KINDS.length]; return { kind: 'sample', icon: k, title: SAMPLE_TITLES[k], place: 'Sample picture', date: '', caption: 'This is a sample picture drawn by code. It is replaced by your real photos once they load.', src: '' }; };
function assignPhotos() {
  const interleave = (a, b) => { const o = []; for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i]) o.push(a[i]); if (b[i]) o.push(b[i]); } return o; };
  const pool = interleave(REAL.local, REAL.drive);
  let gi = 0, di = 0;
  photoSlots.forEach(s => {
    let rec;
    if (s.drive && REAL.drive.length) rec = REAL.drive[di++ % REAL.drive.length];
    else if (pool.length) rec = pool[gi++ % pool.length];
    else rec = null;
    if (rec) { if (s.rec !== rec) { s.rec = rec; drawReal(s.i, rec.img); } }
    else if (!s.rec) { s.rec = sampleRec(s.i); drawSample(s.i, s.rec.icon, s.i + 3); }
  });
}
const loadImg = (src, cors) => new Promise(res => { const im = new Image(); if (cors) im.crossOrigin = 'anonymous'; const t = setTimeout(() => res(null), 14000); im.onload = () => { clearTimeout(t); res(im); }; im.onerror = () => { clearTimeout(t); res(null); }; im.src = src; });
async function inBatches(items, n, fn) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const it = items[i++]; await fn(it); } })); }
const folderId = link => { const m = String(link || '').match(/folders\/([\w-]+)/) || String(link || '').match(/[?&]id=([\w-]+)/); return m ? m[1] : ''; };
let driveFolderUrl = DRIVE.folderLink || '';
async function loadLocal() {
  const list = []; for (let k = 0; k < 4; k++) ALBUMS.forEach(a => { const p = a.photos[k]; if (p && p.src) list.push({ kind: 'local', src: p.src, title: a.title, place: a.place || '', date: a.date || '', caption: p.caption || '', icon: a.icon }); });
  await inBatches(list.slice(0, 80), 6, async rec => { const im = await loadImg(rec.src, false); if (im && REAL.local.length < 40) { rec.img = im; REAL.local.push(rec); assignPhotos(); } });
}
async function loadDrive() {
  /* the folder link can also come from the admin page (Settings), saved for the members page too */
  let link = DRIVE.folderLink || '', key = DRIVE.apiKey || '';
  try { const cached = JSON.parse(localStorage.getItem('gt_settings_cache_v1') || 'null'); if (cached && cached.photoLink) link = cached.photoLink; } catch (e) { /* no saved settings */ }
  try {
    const c = window.GT_FIREBASE_CONFIG;
    if (window.firebase && c && c.projectId && !/PASTE/.test(c.projectId)) {
      if (!firebase.apps.length) firebase.initializeApp(c);
      const snap = await Promise.race([firebase.firestore().collection((window.GT_COLLECTIONS || {}).config || 'config').doc((window.GT_COLLECTIONS || {}).settingsDoc || 'settings').get(), new Promise((_, rj) => setTimeout(() => rj(new Error('slow')), 4000))]);
      if (snap.exists && snap.data().photoLink) { link = snap.data().photoLink; try { localStorage.setItem('gt_settings_cache_v1', JSON.stringify(snap.data())); } catch (e) { /* storage full */ } }
    }
  } catch (e) { /* offline: use what we have */ }
  driveFolderUrl = link || driveFolderUrl;
  const id = folderId(link); if (!id || !key || /PASTE|YOUR/i.test(key)) return;
  let files = [];
  try {
    const q = encodeURIComponent(`'${id}' in parents and mimeType contains 'image/' and trashed=false`);
    const r = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&pageSize=100&orderBy=createdTime desc&fields=files(id,name,thumbnailLink)&key=${encodeURIComponent(key)}`);
    if (!r.ok) throw new Error('Drive said ' + r.status); files = (await r.json()).files || [];
  } catch (e) { console.warn('Google Drive photos could not be listed:', e.message || e); return; }
  const max = DRIVE.max || 30; files = files.sort(() => Math.random() - .5).slice(0, max);
  await inBatches(files, 5, async f => {
    const url = f.thumbnailLink ? f.thumbnailLink.replace(/=s\d+$/, '=w1000') : `https://lh3.googleusercontent.com/d/${f.id}=w1000`;
    const im = await loadImg(url, true); if (!im) return;
    REAL.drive.push({ kind: 'drive', src: url, img: im, title: 'From our Google Drive', place: 'Shared group folder', date: '', caption: (f.name || '').replace(/\.[a-z0-9]+$/i, ''), icon: 'leaf' }); assignPhotos();
  });
}

/* ═════════ 6. CAMERA PATH AND DRAWING LOOP ═════════ */
const TINTS = [[40, [1, 1, 1]], [-240, [1, 1, 1]], [-300, [.9, 1.05, .9]], [-430, [.85, 1.05, .95]], [-470, [.9, 1.1, 1.1]], [-680, [.95, 1.05, 1.1]], [-740, [1.35, .85, .75]], [-890, [1.35, .85, .75]], [-940, [1.05, 1.05, 1.12]], [-1100, [1, 1.05, 1.1]]];
function tintAt(z) { let i = 0; while (i < TINTS.length - 2 && z < TINTS[i + 1][0]) i++; const a = TINTS[i], b = TINTS[i + 1], t = clamp((a[0] - z) / (a[0] - b[0]), 0, 1); return [0, 1, 2].map(k => lerp(a[1][k], b[1][k], t)); }
const cam = { p: 0, target: 0, y: -3, pos: [0, -3, 40], R: [1, 0, 0], U: [0, 1, 0], F: [0, 0, -1], tanY: Math.tan(.55), asp: 1, look: [0, 0] };
let manual = false;
const maxScroll = () => Math.max(1, document.documentElement.scrollHeight - innerHeight);
const getTarget = () => clamp(scrollY / maxScroll(), 0, 1);
function frameCam(p, t) {
  const z = zAt(p), x = pathX(z), wantY = Math.max(hermite('y', p), H(x, z) + 4.6, H(pathX(z - 12), z - 12) + 3);
  cam.y += (wantY - cam.y) * (cam.first ? 1 : .09); cam.first = false;
  const ex = x + Math.sin(t * .3) * .9, ey = cam.y + Math.sin(t * .42) * .35, ez = z, pitch = hermite('pitch', p) + cam.look[1] * .22;
  const ax = pathX(z - 16) - x + cam.look[0] * 7;
  const dir = norm([ax, Math.tan(pitch) * 16, -16]);
  const L = lookAt([ex, ey, ez], [ex + dir[0], ey + dir[1], ez + dir[2]]);
  cam.pos = [ex, ey, ez]; cam.R = L.s; cam.U = L.u; cam.F = L.f; cam.view = L.m;
}
let dpr = 1, quality = 1, fT = [];
function resize() {
  dpr = Math.min(devicePixelRatio || 1, 2) * quality; const w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  cam.asp = w / h; cam.fov = cam.asp < 1 ? 1.25 : 1.08; cam.tanY = Math.tan(cam.fov / 2);
}
const lavaPos = VOLC.map(v => [v.x, H(v.x, v.z) + 3, v.z]);
const bubTmp = [];
function bubblePos(s, t) { s.px = s.x + Math.sin(t * .4 + s.seed) * .5; s.py = s.y + Math.sin(t * .55 + s.seed * 3) * .8; s.pz = s.z + Math.cos(t * .33 + s.seed * 2) * .4; }
function pickBubble(cx, cy) {
  const nx = cx / innerWidth * 2 - 1, ny = 1 - cy / innerHeight * 2;
  const d = norm([cam.F[0] + cam.R[0] * nx * cam.tanY * cam.asp + cam.U[0] * ny * cam.tanY, cam.F[1] + cam.R[1] * nx * cam.tanY * cam.asp + cam.U[1] * ny * cam.tanY, cam.F[2] + cam.R[2] * nx * cam.tanY * cam.asp + cam.U[2] * ny * cam.tanY]);
  let best = null, bt = 1e9;
  for (const s of photoSlots) {
    const o = [cam.pos[0] - s.px, cam.pos[1] - s.py, cam.pos[2] - s.pz], b = o[0] * d[0] + o[1] * d[1] + o[2] * d[2], r = s.r * 1.12, c = o[0] * o[0] + o[1] * o[1] + o[2] * o[2] - r * r, disc = b * b - c;
    if (disc < 0) continue; const t = -b - Math.sqrt(disc); if (t > 1.5 && t < 90 && t < bt) { bt = t; best = s; }
  }
  return best;
}
let lastT = performance.now(), simT = 0, boot = true, atlasTex = null, lastUp = 0;
function uploadAtlas() {
  const fresh = !atlasTex; if (fresh) atlasTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, atlasTex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  if (fresh) gl.texStorage2D(gl.TEXTURE_2D, 11, gl.RGBA8, ATLAS.width, ATLAS.height);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, ATLAS); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  atlasDirty = false; lastUp = performance.now();
}
function setCommon(p, t, tint, k) {
  gl.uniformMatrix4fv(p.u('uVP'), false, cam.vp); gl.uniform3fv(p.u('uCam'), cam.pos); gl.uniform1f(p.u('uTime'), t); gl.uniform3fv(p.u('uTint'), tint); gl.uniform1f(p.u('uK'), k);
  gl.uniform4fv(p.u('uLava'), cam.lava);
}
function render(now) {
  const dt = Math.min(.1, (now - lastT) / 1000); lastT = now; simT += dt; const t = simT;
  fT.push(dt); if (fT.length > 50) { const avg = fT.reduce((a, b) => a + b) / fT.length; fT = []; if (avg > .034 && quality > .55) { quality = Math.max(.55, quality - .15); } else if (avg < .019 && quality < 1) quality = Math.min(1, quality + .05); }
  resize();
  if (!manual) cam.target = getTarget();
  cam.p += (cam.target - cam.p) * (1 - Math.exp(-dt * 4.5));
  frameCam(cam.p, t);
  const proj = persp(cam.fov, cam.asp, .25, 420); cam.vp = mul4(proj, cam.view);
  const z = cam.pos[2], tint = tintAt(z), kk = z < -690 && z > -900 ? 1.35 : 1;
  cam.lava = new Float32Array(lavaPos.flatMap((l, i) => [l[0], l[1], l[2], 2.2 * (.85 + .15 * Math.sin(t * 3 + i * 2))]));
  if (atlasDirty && now - lastUp > 250) uploadAtlas();
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clearColor(0, .1, .15, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
  const { PR, G, FG, T } = world;
  /* background */
  gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
  let p = PR.dome; gl.useProgram(p); setCommon(p, t, tint, kk);
  gl.uniform3fv(p.u('uR'), cam.R); gl.uniform3fv(p.u('uU'), cam.U); gl.uniform3fv(p.u('uF'), cam.F); gl.uniform2f(p.u('uT'), cam.tanY, cam.asp);
  gl.bindVertexArray(world.domeVAO); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  /* sea floor: only the rows near you */
  p = PR.ter; gl.useProgram(p); setCommon(p, t, tint, kk);
  gl.uniform4fv(p.u('uV'), new Float32Array(VOLC.flatMap(v => [v.x, v.z, v.r, v.h])));
  gl.bindVertexArray(world.terVAO);
  { const r0 = clamp(Math.floor((TER.z0 - (z + 40)) / TER.dz), 0, T.rows - 2), r1 = clamp(Math.ceil((TER.z0 - (z - 185)) / TER.dz), 0, T.rows - 2), per = (T.cols - 1) * 6; gl.drawElements(gl.TRIANGLES, (r1 - r0 + 1) * per, gl.UNSIGNED_INT, r0 * per * 4); }
  p = PR.org; gl.useProgram(p); setCommon(p, t, tint, kk); for (const k in G) G[k].forEach(g => g.draw(z));
  p = PR.fish; gl.useProgram(p); setCommon(p, t, tint, kk); for (const k in FG) FG[k].draw(z);
  /* river, specks, bubbles: see-through, so drawn last */
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
  if (z < -380 && z > -720) { p = PR.riv; gl.useProgram(p); setCommon(p, t, tint, kk); gl.bindVertexArray(world.rivVAO); gl.drawElements(gl.TRIANGLES, world.rivN, gl.UNSIGNED_INT, 0); }
  p = PR.par; gl.useProgram(p); setCommon(p, t, tint, kk); gl.uniform1f(p.u('uPx'), canvas.height / (2 * cam.tanY)); gl.bindVertexArray(world.parVAO); gl.drawArrays(gl.POINTS, 0, world.parN);
  /* photo bubbles, far to near */
  photoSlots.forEach(s => { bubblePos(s, t); s.hover += ((s.hoverT || 0) - s.hover) * Math.min(1, dt * 8); s.dist = Math.hypot(s.px - cam.pos[0], s.py - cam.pos[1], s.pz - cam.pos[2]); });
  bubTmp.length = 0; photoSlots.forEach(s => bubTmp.push(s)); bubTmp.sort((a, b) => b.dist - a.dist);
  const bd = world.bubData; bubTmp.forEach((s, i) => { bd.set([s.px, s.py, s.pz, s.r, s.i, s.hover, s.seed, 1], i * 8); });
  gl.bindBuffer(gl.ARRAY_BUFFER, world.bubBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, bd);
  if (atlasTex) {
    p = PR.bub; gl.useProgram(p); setCommon(p, t, tint, kk); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, atlasTex); gl.uniform1i(p.u('uAtlas'), 0);
    gl.uniform3fv(p.u('uR'), cam.R); gl.uniform3fv(p.u('uU'), cam.U); gl.uniform3fv(p.u('uF'), cam.F);
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CW); gl.bindVertexArray(world.bubVAO); gl.drawElementsInstanced(gl.TRIANGLES, world.sph.idx.length, gl.UNSIGNED_INT, 0, world.NB); gl.frontFace(gl.CCW); gl.disable(gl.CULL_FACE);
  }
  gl.depthMask(true); gl.bindVertexArray(null);
  ui.frame(cam.p, dt);
  if (boot) { boot = false; document.body.classList.remove('opening'); const b = $('#boot'); if (b) { b.classList.add('gone'); setTimeout(() => b.remove(), 900); } }
  requestAnimationFrame(render);
}

/* ═════════ 7. PAGE CONTROLS: zone card, photo viewer, album list, pop-up ad ═════════ */
const ICONS = {
  leaf: '<path d="M5 19C4 10 9 4 20 4c0 10-5 16-13 15z"/><path d="M5 19c3-5 6-8 10-11"/>',
  plant: '<path d="M12 21V10"/><path d="M12 13C7 13 4 10 4 5c5 0 8 3 8 8z"/><path d="M12 11c0-4 3-7 8-7 0 5-3 8-8 8z"/>',
  water: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/><path d="M9.5 15a2.8 2.8 0 0 0 2.5 2"/>',
  school: '<path d="M3 9l9-5 9 5-9 5z"/><path d="M7 11.5V16c3 2 7 2 10 0v-4.5"/>',
  clean: '<path d="M5 7h14"/><path d="M9 7V4h6v3"/><path d="M7 7l1 13h8l1-13"/>',
  nursery: '<path d="M7 13h10l-1.5 8h-7z"/><path d="M12 13V8"/><path d="M12 9C9 9 8 7 8 5c3 0 4 2 4 4zm0 0c0-2 1-4 4-4 0 2-1 4-4 4z"/>',
  mountain: '<path d="M2 20l7-12 4 6 3-4 6 10z"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-4 3-6 6-6s6 2 6 6"/><circle cx="17" cy="9" r="2.2"/><path d="M16 14c3 0 5 2 5 5"/>',
  garden: '<path d="M3 20h18"/><path d="M6 20c0-5 2-8 6-8M12 20c0-6 2-9 6-9M9 20c-1-3-1-5 0-8"/>',
  fruit: '<circle cx="12" cy="14" r="6"/><path d="M12 8c0-2 1-4 3-5"/><path d="M12 8c-1-1-3-1-4 0"/>',
};
const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[n] || ICONS.leaf}</svg>`;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const WA = 'https://wa.me/254705455312';

/* the zones you swim through: name, text, and where each starts (0 = start of the dive, 1 = the surface again) */
const ZONES = [
  { k: 'surface', a: 0, t: 'Just below the surface', x: 'Sunlight ripples overhead. Each glass bubble holds one of our photos. Tap a bubble to open it.' },
  { k: 'reef', a: .07, t: 'The coral garden', x: 'Corals and fish make a home here the way trees do on land. Clean rivers and green hills keep reefs alive.' },
  { k: 'kelp', a: .34, t: 'The kelp forest', x: 'Kelp grows tall and sways with the current. Like our trees, it shelters young fish and stores carbon.' },
  { k: 'river', a: .52, t: 'The underwater river', x: 'Heavy salty water can pool on the sea floor and flow like a river under the sea. Fish follow its banks.' },
  { k: 'volcano', a: .70, t: 'Volcano country', x: 'Underwater volcanoes warm the water and build new land. Life moves in soon after, just as it does on bare ground we plant.' },
  { k: 'folder', a: .88, t: 'Photos from our Google Drive', x: '' },
  { k: 'end', a: .97, t: 'Back to the light', x: '' },
];
const DIAL = [['reef', .14, 'Reef'], ['kelp', .42, 'Kelp'], ['river', .6, 'River'], ['volcano', .79, 'Volcano'], ['folder', .92, 'Drive photos']];
const ui = (function () {
  let zone = '', openList = [], openIdx = 0;
  const zEl = $('#zone'), dial = $('#dial'), bar = $('#dial i'), intro = $('#intro'), fin = $('#finale'), viewer = $('#viewer'), drawer = $('#drawer');
  /* the menu button on phones */
  const mb = $('.menu-btn'), nav = $('#nav'); if (mb) mb.addEventListener('click', () => { const o = nav.classList.toggle('open'); mb.setAttribute('aria-expanded', o); });
  /* dial buttons */
  if (dial) { DIAL.forEach(([k, p, label]) => { const b = document.createElement('button'); b.dataset.k = k; b.textContent = label; b.addEventListener('click', () => jump(p)); dial.insertBefore(b, bar); }); }
  function jump(p) { scrollTo(0, p * maxScroll()); if (manual) { cam.target = p; } }
  const driveText = () => (REAL.drive.length ? `These ${REAL.drive.length > 9 ? 'bubbles rise' : 'bubbles rise'} from the group's shared Google Drive folder. Photos added to the folder appear here.` : 'This clearing is linked to the group\'s Google Drive folder. Once the folder link and key are set in photos.js, photos from it rise here as bubbles.');
  function setZone(k) {
    if (k === zone) return; zone = k; const z = ZONES.find(q => q.k === k);
    if (zEl) { zEl.querySelector('.kicker').textContent = 'Photo sea'; zEl.querySelector('h2').textContent = z.t; zEl.querySelector('p:last-child').textContent = k === 'folder' ? driveText() : z.x; zEl.classList.remove('swap'); void zEl.offsetWidth; zEl.classList.add('swap'); zEl.style.display = k === 'end' ? 'none' : ''; }
    $$('#dial button').forEach(b => b.classList.toggle('on', b.dataset.k === k));
  }
  function frame(p) {
    let k = ZONES[0].k; for (const z of ZONES) if (p >= z.a) k = z.k; setZone(k);
    if (bar) bar.style.transform = `scaleX(${p})`;
    if (intro) intro.style.opacity = String(clamp(1 - p / .035, 0, 1));
    if (fin) { const o = clamp((p - .96) / .03, 0, 1); fin.style.opacity = o; fin.style.pointerEvents = o > .5 ? 'auto' : 'none'; }
  }
  /* photo viewer: used for bubbles and for the album list */
  const vi = $('#v-img');
  function show(i) {
    openIdx = (i + openList.length) % openList.length; const r = openList[openIdx];
    $('#v-title').innerHTML = icon(r.icon) + '<span>' + esc(r.title) + '</span>';
    $('#v-meta').textContent = [r.place, r.date].filter(Boolean).join(' · ');
    $('#v-cap').textContent = r.caption || '';
    $('#v-count').textContent = (openIdx + 1) + ' of ' + openList.length;
    vi.classList.remove('missing'); vi.style.backgroundImage = '';
    if (r.src) { const im = new Image(); im.onload = () => { if (openList[openIdx] === r) vi.style.backgroundImage = `url("${r.src}")`; }; im.onerror = () => { if (openList[openIdx] === r) vi.classList.add('missing'); }; im.src = r.src; }
    else if (r.kind === 'sample') { const c = document.createElement('canvas'); c.width = c.height = CELL; const [sx, sy] = cellXY(r.cell || 0); c.getContext('2d').drawImage(ATLAS, sx, sy, CELL, CELL, 0, 0, CELL, CELL); vi.style.backgroundImage = `url(${c.toDataURL('image/jpeg', .9)})`; }
    else vi.classList.add('missing');
  }
  let lastFocus = null;
  function openViewer(list, i, x, y) {
    openList = list; lastFocus = document.activeElement; show(i);
    const f = $('#viewer figure'); f.style.transformOrigin = (x || innerWidth / 2) + 'px ' + (y || innerHeight / 2) + 'px';
    viewer.hidden = false; document.documentElement.classList.add('locked'); requestAnimationFrame(() => viewer.classList.add('show')); $('#v-x').focus();
  }
  function closeViewer() { viewer.classList.remove('show'); document.documentElement.classList.remove('locked'); setTimeout(() => { viewer.hidden = true; }, 220); if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  $('#v-x').addEventListener('click', closeViewer); $('#v-prev').addEventListener('click', () => show(openIdx - 1)); $('#v-next').addEventListener('click', () => show(openIdx + 1));
  viewer.addEventListener('click', e => { if (e.target === viewer) closeViewer(); });
  $('#v-share').addEventListener('click', () => { const b = $('#v-share'); try { navigator.clipboard.writeText(location.href.split('#')[0]).then(() => { b.textContent = 'Link copied'; setTimeout(() => b.textContent = 'Copy link', 1600); }); } catch (e) { b.textContent = 'Copy not allowed'; } });
  addEventListener('keydown', e => { if (viewer.hidden) { if (e.key === 'Escape') drawer.classList.remove('open'); return; } if (e.key === 'Escape') closeViewer(); if (e.key === 'ArrowLeft') show(openIdx - 1); if (e.key === 'ArrowRight') show(openIdx + 1); });
  /* tapping the sea: find the bubble under the finger */
  const bubbleList = () => photoSlots.slice().sort((a, b) => b.z - a.z).map(s => { const r = s.rec || sampleRec(s.i); if (r.kind === 'sample') r.cell = s.i; return r; });
  if (!NOGL) {
    let down = null;
    addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now(), el: e.target }; });
    addEventListener('pointerup', e => {
      if (!down || down.el !== canvas && !(down.el === document.body || down.el === document.documentElement || down.el.id === 'walk')) { down = null; return; }
      const mv = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null; if (mv > 10 || !viewer.hidden) return;
      const s = pickBubble(e.clientX, e.clientY); if (!s) return; const list = bubbleList(), r = s.rec || sampleRec(s.i); openViewer(list, Math.max(0, list.findIndex(q => q === r)), e.clientX, e.clientY);
    });
    addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return; const s = viewer.hidden && e.target === canvas ? pickBubble(e.clientX, e.clientY) : null;
      photoSlots.forEach(q => q.hoverT = q === s ? 1 : 0); canvas.style.cursor = s ? 'pointer' : ''; cam.look = [e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight * 2 - 1)];
    });
  }
  /* album list */
  function drawerHTML() {
    const rows = ALBUMS.map((a, i) => `<li><button data-a="${i}">${icon(a.icon)}<span><b>${esc(a.title)}</b><small>${esc(a.place || '')} · ${a.photos.length} photos</small></span></button></li>`);
    const drv = driveFolderUrl ? `<li><a class="drive-link" href="${esc(driveFolderUrl)}" target="_blank" rel="noopener">${icon('leaf')}<span><b>Open the Google Drive folder</b><small>All photos and videos</small></span></a></li>` : '';
    drawer.innerHTML = `<div class="drawer-head"><h2>All albums</h2><button class="x" id="drawer-x">Close</button></div><ul>${drv}${rows.join('') || '<li><p>No albums yet. Add them in photos.js.</p></li>'}</ul>`;
    $('#drawer-x').addEventListener('click', () => drawer.classList.remove('open'));
    $$('#drawer button[data-a]').forEach(b => b.addEventListener('click', () => { const a = ALBUMS[+b.dataset.a]; drawer.classList.remove('open'); openViewer(a.photos.map(p => ({ kind: 'local', src: p.src, caption: p.caption || '', title: a.title, place: a.place, date: a.date, icon: a.icon })), 0); }));
  }
  drawerHTML();
  const ab = $('#albums-btn'); if (ab) ab.addEventListener('click', () => { drawerHTML(); const o = drawer.classList.toggle('open'); ab.setAttribute('aria-expanded', o); });
  return { frame, jump, drawerHTML, openViewer, bubbleList, setZone };
})();

/* ── the pop-up card: a sponsor if there is one, otherwise the next event ── */
(function popup() {
  const ad = $('#ad'); if (!ad) return;
  const P = Object.assign({ enabled: true, delaySec: 20, showSec: 10 }, window.GALLERY_POPUP || {});
  let events = (window.GALLERY_EVENTS || []).slice(), sponsors = (window.GALLERY_SPONSORS || []).slice(), db = null, closed = false;
  try { closed = sessionStorage.getItem('gt_gal_ad_closed') === '1'; } catch (e) { /* private mode */ }
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const fmt = s => { try { return new Date(s + 'T00:00').toLocaleDateString('en-KE', { weekday: 'short', day: 'numeric', month: 'short' }); } catch (e) { return s; } };
  async function fromFirebase() {
    const c = window.GT_FIREBASE_CONFIG; if (!(window.firebase && c && c.projectId && !/PASTE/.test(c.projectId))) return;
    try {
      if (!firebase.apps.length) firebase.initializeApp(c); db = firebase.firestore(); const C = window.GT_COLLECTIONS || {}, slow = q => Promise.race([q, new Promise((_, r) => setTimeout(() => r(new Error('slow')), 4000))]);
      try { const s = await slow(db.collection(C.config || 'config').doc(C.popupDoc || 'popup').get()); if (s.exists) Object.assign(P, s.data()); } catch (e) { /* keep defaults */ }
      try { const s = await slow(db.collection(C.sponsors || 'sponsors').get()); sponsors = s.docs.map(d => Object.assign({ id: d.id }, d.data())); } catch (e) { /* keep defaults */ }
      try { const s = await slow(db.collection(C.events || 'events').get()); events = s.docs.map(d => Object.assign({ id: d.id }, d.data())); } catch (e) { /* keep defaults */ }
    } catch (e) { db = null; }
  }
  const countClick = (kind, ref) => { if (!db) return; try { db.collection((window.GT_COLLECTIONS || {}).clicks || 'clicks').add({ kind, refId: ref || '', page: 'gallery', at: new Date().toISOString() }); } catch (e) { /* counting is best effort */ } };
  function content() {
    const t = today(), live = sponsors.filter(s => s.active !== false && (!s.start || s.start <= t) && (!s.end || s.end >= t)).sort((a, b) => (a.order || 99) - (b.order || 99));
    const sp = (P.sponsorId && live.find(s => s.id === P.sponsorId)) || (P.sponsorId === '' ? null : live[0]);
    if (sp || (P.title && P.sponsorId)) {
      const s = sp || {}, link = P.link || s.link || '', phone = P.phone || s.phone || '';
      return { tag: 'Featured sponsor', title: P.title || s.name || '', text: P.text || s.tagline || '', label: P.buttonLabel || 'Learn more', href: link || (phone ? 'tel:' + phone.replace(/\s/g, '') : ''), kind: 'sponsor', ref: s.id || '', img: P.image || s.logoUrl || '' };
    }
    const ev = events.filter(e => e.date >= t).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')))[0];
    if (!ev) return null;
    return { tag: 'Coming up', title: ev.title, text: [fmt(ev.date), ev.time, ev.place].filter(Boolean).join(' · ') + (ev.description ? '. ' + ev.description : ''), label: 'Ask on WhatsApp', href: ev.link || WA + '?text=' + encodeURIComponent('Hello GreenTech Mazingira CBO, I would like to know more about: ' + ev.title), kind: 'event', ref: ev.id || '', img: '' };
  }
  const hide = () => { ad.classList.remove('show'); setTimeout(() => { ad.hidden = true; }, 400); };
  (async () => {
    await fromFirebase(); if (P.enabled === false || closed) return;
    const c = content(); if (!c) return;
    ad.innerHTML = `<button class="ad-x" aria-label="Close this card">&times;</button><span class="kicker">${esc(c.tag)}</span>${c.img ? `<img src="${esc(c.img)}" alt="" loading="lazy">` : ''}<h3>${esc(c.title)}</h3><p>${esc(c.text)}</p>${c.href ? `<a class="btn" href="${esc(c.href)}" target="_blank" rel="noopener">${esc(c.label)}</a>` : ''}`;
    $('.ad-x', ad).addEventListener('click', () => { try { sessionStorage.setItem('gt_gal_ad_closed', '1'); } catch (e) { /* ok */ } hide(); });
    const a = $('a.btn', ad); if (a) a.addEventListener('click', () => countClick(c.kind, c.ref));
    setTimeout(() => { if (!viewer_open()) { ad.hidden = false; requestAnimationFrame(() => ad.classList.add('show')); setTimeout(hide, Math.max(3, +P.showSec || 10) * 1000); } }, Math.max(0, +P.delaySec || 0) * 1000);
  })();
  const viewer_open = () => !$('#viewer').hidden;
})();

/* ── start ── */
(function start() {
  cam.first = true;
  if (NOGL) { document.documentElement.classList.add('nogl'); document.body.classList.remove('opening'); const b = $('#boot'); if (b) b.remove(); loadLocal(); loadDrive().then(() => ui.drawerHTML()); return; }
  const n = Math.max(1, ALBUMS.length); void n;
  const walk = $('#walk'); walk.style.height = (small ? 4800 : 5600) + 'px';
  assignPhotos(); uploadAtlas(); resize();
  addEventListener('resize', () => resize());
  window.GT_SEA = { jump: p => { manual = true; cam.target = cam.p = p; cam.first = true; }, auto: () => { manual = false; }, ATLAS, slots: photoSlots, pick: pickBubble, cam, ui, REAL };
  loadLocal(); loadDrive();
  requestAnimationFrame(render);
})();
})();