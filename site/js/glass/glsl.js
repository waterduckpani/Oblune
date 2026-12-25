/* Behind the glass: everything drawn on the graphics card, in the order it is drawn.
   PERSON  the body, a real mesh. drawn twice: the torso small (nobody sees it sharp), the arms at screen size
   BLUR    softer and softer copies of both
   ROOM    the light behind them, on a tiny canvas that eases from one set of colours to the next, starting where they stand
   MIST    what has been wiped off the misted glass, and the water it pushed aside: palms, fingertips, your pointer, running drops. it mists over again
   GRAIN   the pressed pattern of the sheet, made once
   BACK    room, torso and mist, at one pixel per point
   PANE    the sheet itself at full size: what is held against it, the hands, the clear letters, the relief */
export const QUAD = `#version 300 es
in vec2 a; out vec2 v; void main(){ v = a*.5+.5; gl_Position = vec4(a,0.,1.); }`;
const H = `#version 300 es
precision highp float;
`;

export const PERSON_V = `#version 300 es
precision highp float;
in vec3 aP; in vec3 aN; in float aM; in float aAo; in vec2 aUv; in uvec4 aJ; in vec4 aW;
uniform vec4 uJ[JOINTS]; uniform vec3 uQs,uQo; uniform vec2 uView,uEye; uniform float uD,uUv;
out vec3 vP,vN; out vec2 vUv; out float vAo,vPen; flat out int vM;
void main(){
  vec4 p=vec4(aP*uQs+uQo,1.); vec4 r0=vec4(0),r1=vec4(0),r2=vec4(0); vec4 w=aW/max(dot(aW,vec4(1)),1e-4);
  for(int i=0;i<4;i++){ int j=int(aJ[i])*3; r0+=uJ[j]*w[i]; r1+=uJ[j+1]*w[i]; r2+=uJ[j+2]*w[i]; }
  vec3 q=vec3(dot(r0,p),dot(r1,p),dot(r2,p)); vN=normalize(vec3(dot(r0.xyz,aN),dot(r1.xyz,aN),dot(r2.xyz,aN)));
  // skin gives when it meets the glass: it flattens, and spreads a little
  const float K=.011; float pen=max(q.z+K,0.); if(pen>0.){ q.z=-K*exp(-pen/K); q.xy+=vN.xy*min(pen,.05)*.40; vN=normalize(mix(vN,vec3(0,0,1),clamp(pen/.05,0.,.85))); }
  vP=q; vPen=pen; vUv=aUv*uUv; vAo=aAo; vM=int(aM+.5);
  float n=uD-.2,f=uD+9.,z=uD-q.z; gl_Position=vec4((q.xy*uD-uEye*q.z)/uView,(f+n)/(f-n)*z-2.*f*n/(f-n),z);
}`;
export const PERSON_F = H + `
in vec3 vP,vN; in vec2 vUv; in float vAo,vPen; flat in int vM; layout(location=0) out vec4 oC; layout(location=1) out vec4 oZ;
uniform vec3 uSky,uKey,uDeep; uniform float uD,uFar,uFine; uniform vec4 uBd; uniform vec3 uBz; uniform sampler2D uSkin; uniform vec2 uEye;
// board: x, y, half w, half h | how far behind the glass, its turn, is there one
float wave(float x,float w){ float f=fwidth(x); return sin(x)*smoothstep(2.2,.6,f)*w; }
void main(){
  if(uBz.z>.5){ vec2 q=(vP.xy*uD-uEye*vP.z)/(uD-vP.z)-uBd.xy; float c=cos(uBz.y),s=sin(uBz.y); q=vec2(c*q.x+s*q.y,-s*q.x+c*q.y); if(vP.z<uBz.x-.004&&abs(q.x)<uBd.z&&abs(q.y)<uBd.w) discard; }
  vec3 N=normalize(vN), V=normalize(vec3(uEye,uD)-vP); if(!gl_FrontFacing) N=-N; float ao=vAo, cav=1.; int m=vM;
  if(uFine>.5&&(m==0||m==5)){ vec4 t=texture(uSkin,vUv); vec3 dp1=dFdx(vP),dp2=dFdy(vP); vec2 d1=dFdx(vUv),d2=dFdy(vUv); vec3 a=cross(dp2,N),b=cross(N,dp1),T=a*d1.x+b*d2.x,B=a*d1.y+b*d2.y; float iv=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20)); vec2 g=(t.rg*2.-1.)*1.5; N=normalize(N+T*iv*g.x+B*iv*g.y); cav=mix(1.,t.b,.85); }
  vec3 alb, sss=vec3(0); float rough=1.;
  if(m==0){ alb=vec3(.760,.540,.425); sss=vec3(.42,.13,.07); }
  else if(m==5){ alb=vec3(.800,.600,.510); sss=vec3(.32,.11,.07); }
  else if(m==3) alb=vec3(.060,.056,.064);
  else if(m==4) alb=vec3(.045,.058,.095);
  else if(m==6){ int k=int(vUv.x*100.+.5); alb=k==2?vec3(.60,.55,.52):k==3?vec3(.585,.300,.255):k==4?vec3(.20,.085,.075):k==1?vec3(.075,.042,.034):vec3(.105,.060,.052); if(k==3) sss=vec3(.30,.09,.06); }
  else { alb=vec3(.092,.178,.408); // knit: wales up the garment, tiny vees between them; the ribs of cuff and collar are deeper
    float u=vUv.x*(m==2?1450.:2300.), w=vUv.y*2700.; float r=wave(u,m==2?.34:.13), st=wave(w+cos(u)*1.4,.09); alb*=1.+r+st; N=normalize(N+vec3(wave(u+1.57,m==2?.42:.16),wave(w+1.57,.07),0.)); }
  alb*=mix(.55,1.,cav);
  // pressed flat, the blood leaves the skin and every line of it shows
  float ct=(m==0||m==5)?smoothstep(.001,.019,vPen):0.; alb=mix(alb,mix(alb,vec3(dot(alb,vec3(.4,.4,.2))),.16)*1.13+vec3(.030,.020,.016),ct*mix(.4,1.,cav));
  // the light: a window behind and above them, the pale sheet in front
  float nz=clamp(N.z,0.,1.), up=N.y*.5+.5, fr=pow(1.-clamp(dot(N,V),0.,1.),2.6); vec3 K=normalize(vec3(-.55,.62,.30)); float kd=dot(N,K);
  vec3 dif=uKey*clamp(kd*.62+.38,0.,1.)*.58+uSky*(.18+.42*nz)+mix(uDeep,uSky,up)*.28;
  if(m==0||m==5||m==6){ float l=dot(dif,vec3(.35,.45,.20)); dif=mix(dif,vec3(l),.62)*mix(1.04,.93/max(dot(uSky,vec3(.35,.45,.20)),.18),.62)+vec3(.070,.062,.056); } // skin keeps its own colour in any light: the board and the sheet throw white back at it
  vec3 col=alb*dif*mix(.42,1.,ao)+uSky*fr*(m==3?.10:m==0||m==5?.16:.13)*ao;
  col+=sss*uKey*(clamp(kd*.5+.62,0.,1.)-clamp(kd*.62+.38,0.,1.))*.50*ao+sss*fr*.14*uKey; // light through the thin edges of the fingers
  col+=ct*uSky*.012*cav;
  // air between them and the glass
  float dz=max(-vP.z,0.), haze=1.-exp(-max(dz-.8,0.)*uFar); col=mix(col,uSky*.94,haze); float al=1.-smoothstep(4.4,6.2,dz);
  oC=vec4(col,1.)*al; oZ=vec4(clamp(dz/1.6,0.,1.),ct,0.,1.)*al;
}`;

export const BLUR = H + `in vec2 v; layout(location=0) out vec4 oC; layout(location=1) out vec4 oZ;
uniform sampler2D uC,uZ; uniform vec2 uS; // step for one sigma
void main(){ // nine bilinear taps cover seventeen pixels
  vec4 c=texture(uC,v)*.2042,z=texture(uZ,v)*.2042; const vec2 T[4]=vec2[](vec2(.5385,.1720),vec2(1.2569,.1216),vec2(1.9756,.0620),vec2(2.6954,.0423));
  for(int i=0;i<4;i++){ vec2 d=uS*T[i].x; c+=(texture(uC,v+d)+texture(uC,v-d))*T[i].y; z+=(texture(uZ,v+d)+texture(uZ,v-d))*T[i].y; }
  oC=c; oZ=z; }`;

// the light behind them. every spot eases towards the new colours once the wave from the person has reached it
export const ROOM = H + `in vec2 v; out vec4 o;
uniform sampler2D uP; uniform vec3 uAim[3]; uniform float uDay,uA,uDt,uT; uniform vec3 uWave;
float bar(float x,float c,float w,float s){ return smoothstep(w+s,w-s,abs(x-c)); }
vec3 day(vec2 u){ // a tall window a few steps behind them, the sky in it, and a low sun coming in from the left
  vec3 c=mix(vec3(.742,.805,.862),vec3(.805,.905,.975),smoothstep(-.1,.95,u.y));
  float x=u.x-.62, w=smoothstep(.46,.30,abs(x))*smoothstep(-.12,.22,u.y); float frame=max(max(bar(x,0.,.012,.030),bar(x,-.34,.02,.035)),max(bar(x,.34,.02,.035),bar(u.y,.40,.014,.040)));
  c=mix(c,vec3(.930,.968,.992),w*.80); c=mix(c,vec3(.700,.775,.845),frame*w*.42);
  c=mix(c,vec3(.690,.755,.815),.50*smoothstep(.62,1.08,u.x)*smoothstep(.75,.0,u.y));
  vec2 q=(u-vec2(-.02,.15))*vec2(1.,1.75); float s=exp(-dot(q,q)*8.6),cl=.5+.5*sin(u.y*46.+sin(u.x*5.+uT*.03)*1.6+u.x*3.); s*=.88+.16*cl;
  c=mix(c,vec3(1.,.812,.655),clamp(s*.92,0.,1.)); q=(u-vec2(-.03,.18+.012*sin(uT*.21)))*vec2(1.25,2.3); c=mix(c,vec3(1.,.968,.800),clamp(exp(-dot(q,q)*19.)*(1.02+.12*cl),0.,1.));
  return c; }
vec3 room(vec2 u){
  float d=.035*sin(uT*.17),e=.03*cos(uT*.13),nar=step(uA,1.); // on a phone the words lie over the light, so it is turned down
  vec3 c=mix(uAim[0],uAim[1],smoothstep(.12,.78,u.x+.18*(u.y-.4)+d)); vec2 q=(u-vec2(.78+d,.80))*vec2(1.15,1.05);
  c=mix(c,uAim[2],mix(.95,.66,nar)*exp(-dot(q,q)*3.4)); q=(u-vec2(.60+e,.95))*vec2(1.6,1.3); c=mix(c,uAim[2],.35*exp(-dot(q,q)*4.));
  return c*mix(.72,1.,smoothstep(-.25,.6,u.y))*mix(.40,1.,smoothstep(1.06,.80,u.y))*mix(1.,.76,nar); }
void main(){ vec3 to=mix(room(v),day(v),uDay),was=texture(uP,v).rgb; float r=distance(v*vec2(uA,1.),uWave.xy*vec2(uA,1.));
  o=vec4(mix(was,to,uDt<0.?1.:1.-exp(-uDt*5.2*smoothstep(0.,.35,uWave.z-r*.62))),1.); }`;

/* r: how clear the glass has been wiped. g: the water that was pushed aside, in beads along the edge. b: drops running down it now.
   a stroke's strength says what made it: up to 1.5 a fingertip or your pointer, 2 to 3.5 the flat of a hand, 4 a running drop, 5 one that has stopped */
export const MIST = H + `in vec2 v; out vec4 o;
uniform sampler2D uP,uTouch; uniform vec2 uView,uPx; uniform float uDt,uLife,uStamp; uniform vec4 uSg[12]; uniform vec2 uSr[12];
float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
// fine drops, each its own size, strung along the edge where the hand left them
float beads(vec2 s,float d,float w){ if(d>w*1.8) return 0.; vec2 g=s*62.,i=floor(g); float o=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=i+vec2(x,y); float a=h1(c),b=h1(c+19.7); if(a<.42) continue; o=max(o,smoothstep(.12+.52*a*b,.0,length(g-c-vec2(.25)-.5*vec2(b,fract(a*7.3))))*(.45+.55*b)); } return o*smoothstep(w*1.8,w*.3,d); }
void main(){ vec2 s=(v*2.-1.)*uView; vec2 p=texture(uP,v).rg; float c=p.r,w=p.g,b=0.;
  float a=(texture(uP,v+vec2(uPx.x,0)).r+texture(uP,v-vec2(uPx.x,0)).r+texture(uP,v+vec2(0,uPx.y)).r+texture(uP,v-vec2(0,uPx.y)).r)*.25;
  float un=.55+.9*n2(s*9.); c=mix(c,a,clamp(uDt*.25,0.,.1)); c=max(c-uDt/uLife*un,0.); w=max(w-uDt/(uLife*.7)*un,0.); // it mists over again unevenly, the way breath settles
  for(int i=0;i<12;i++){ float k=uSr[i].y,R=uSr[i].x; if(k<=0.) continue; vec2 A=uSg[i].xy,e=uSg[i].zw-A,q=s-A;
    if(k>3.5){ float d=length(q-e*clamp(dot(q,e)/max(dot(e,e),1e-6),0.,1.)); vec2 h=s-uSg[i].zw; h.y=h.y>0.?h.y*.55:h.y; float bead=smoothstep(R*1.55,R*.2,length(h)); c=max(c,1.1*smoothstep(R,R*.45,d)); w*=1.-.8*smoothstep(R*1.6,R,d); b=max(b,bead); if(k>4.5) w=max(w,bead); }
    else if(k>1.9){ // the flat of a hand: taller than wide, ragged at the edge, with lines in it that the skin missed
      vec2 hs=vec2(R*.62,R); q=(q-vec2(0.,R*.366))/hs; e/=hs; float ee=dot(e,e),l=sqrt(ee); vec2 dir=l>1e-3?e/l:vec2(1,0),d=q-e*(ee>1e-6?clamp(dot(q,e)/ee,0.,1.):1.);
      float r=length(d); if(r>1.4) continue; r+=(n2(s*7.)-.5)*.15+(n2(s*23.)-.5)*.07; float ac=dot(q,vec2(-dir.y,dir.x)),al=dot(s,dir),ms=smoothstep(1.,.80,r);
      float st=n2(vec2(ac*15.,al*.7))*.62+n2(vec2(ac*5.5+9.,al*.5))*.38, miss=smoothstep(.54,.80,st)*smoothstep(.30,.66,n2(vec2(al*3.3,ac*4.+5.)));
      float was=c; c=max(c,(k-2.)*ms*(1.-.60*miss)); w*=1.-ms; w=max(w,beads(s,abs(r-1.),.10)*(1.-smoothstep(.12,.5,was))); }
    else { float d=length(q-e*clamp(dot(q,e)/max(dot(e,e),1e-6),0.,1.)),was=c; c=max(c,k*smoothstep(R,R*(k>1.?.55:0.),d)); if(k>1.){ w*=1.-smoothstep(R,R*.7,d); w=max(w,.7*beads(s,abs(d/R-.96),.30)*(1.-smoothstep(.12,.5,was))); } } }
  float t=min(texture(uTouch,v).g*1.6,1.)*uStamp; c+=max(t-c,0.)*(1.-exp(-uDt*2.2)); // a print takes a moment to form: only a hand that stays leaves one
  o=vec4(c,w,b,1); }`;

// rg = slope, b = height
export const GRAIN = H + `in vec2 v; out vec4 o;
vec2 h2(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return -1.+2.*fract(sin(p)*43758.5453); }
float gn(vec2 p,float per){ vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
  #define G(o) dot(h2(mod(i+o,per)),f-o)
  return mix(mix(G(vec2(0,0)),G(vec2(1,0)),u.x),mix(G(vec2(0,1)),G(vec2(1,1)),u.x),u.y); }
float H(vec2 p){ vec2 w=vec2(gn(p*40.,40.),gn(p*40.+7.,40.))*.012; p+=w;
  float a=gn(p*62.,62.),b=gn(p*118.,118.),c=gn(p*210.,210.); return (.5-abs(a))*.46+b*.55+c*.46; }
void main(){ float e=1./1024.; float h=H(v); vec2 g=vec2(H(v+vec2(e,0))-H(v-vec2(e,0)),H(v+vec2(0,e))-H(v-vec2(0,e))); o=vec4(clamp(g*1.35*.5+.5,0.,1.),clamp(h*.5+.5,0.,1.),1); }`;

/* room, torso, mist */
export const BACK = H + `in vec2 v; layout(location=0) out vec4 oC; layout(location=1) out vec4 oM;
uniform vec2 uView,uRes,uEye; uniform float uTile,uDark,uFog; uniform sampler2D uRoom,uMistT,uB,uC,uE,uZ,uGrain; uniform vec4 uPuff;
void main(){
  vec2 s=(v*2.-1.)*uView; vec4 g=texture(uGrain,v*uRes/uTile); vec2 n=(g.rg-.5)*2., toUv=.5/uView;
  vec2 mp=1./vec2(textureSize(uMistT,0)), mu=v+n*toUv*.003; const vec3 hi=vec3(-.05,.62,1.15); float m=texture(uMistT,mu).r; vec2 gm=vec2(dot(texture(uMistT,mu+vec2(mp.x,0)).rgb-texture(uMistT,mu-vec2(mp.x,0)).rgb,hi),dot(texture(uMistT,mu+vec2(0,mp.y)).rgb-texture(uMistT,mu-vec2(0,mp.y)).rgb,hi)); // how the water stands up from the sheet
  float wet=smoothstep(.05,.92,m), puff=uPuff.w>0.?uPuff.w*smoothstep(uPuff.z,uPuff.z*.42,length((s-uPuff.xy)*vec2(1.,1.12))+n.x*.05):0., lay=max(uFog,puff), fog=lay*(1.-wet); wet*=lay;
  vec2 lens=gm*lay*toUv*.055; vec2 far=uEye*toUv*.42; vec3 back=texture(uRoom,v-far+n*.012*(1.-.6*wet)+lens*3.).rgb; float cl=wet*(1.-uDark); if(cl>.01){ // through clean glass the room has its real depth, and the frame of the window behind them has an edge
    vec2 f=v-far+lens*3.; vec3 d=abs(f.x-vec3(.62,.28,.96)); float w=smoothstep(.40,.36,d.x)*smoothstep(-.12,.22,f.y),fr=max(max(smoothstep(.0105,.0065,d.x),smoothstep(.0135,.0090,min(d.y,d.z))),smoothstep(.0150,.0100,abs(f.y-.40))*step(d.x,.345));
    back=mix(back,mix(pow(back,vec3(1.46,1.28,1.15))*.965,vec3(.600,.690,.780),fr*w*.46),cl); }
  vec4 zc=texture(uZ,v+n*.004); float cz0=(zc.r*1.6+.012)/(zc.a+.020), cz=clamp(cz0*(1.-.70*wet)+fog*mix(.10,.30,smoothstep(.05,.45,cz0)),0.,1.); vec2 j=n*toUv*(.020+.130*cz)*(1.-.80*wet)+lens;
  vec4 f1=texture(uB,v+j),f2=texture(uC,v+j),f3=texture(uE,v+j), f=cz<.46?mix(f1,f2,smoothstep(.10,.46,cz)):mix(f2,f3,smoothstep(.46,1.,cz));
  float shade=mix(1.,mix(.74,1.,smoothstep(1.02,.80,v.y)),uDark); vec3 col=(back*(1.-f.a)+mix(f.rgb,back*f.a,mix(.13,.08,uDark)))*shade; // the top of the pane is in shade when the room is dark, so the names on it can be read
  float edge=clamp(length(vec2(dFdx(f3.a),dFdy(f3.a)))*uRes.y*.10,0.,1.);
  oC=vec4(col,edge); oM=vec4(fog,wet,clamp(.5+dot(gm,vec2(-.55,.83))*lay*.85,0.,1.),clamp(length(gm)*1.6,0.,1.)*lay); }`;

export const PANE = H + `in vec2 v; out vec4 o;
uniform vec2 uView,uRes,uEye; uniform float uTile,uDark,uClear,uFoot,uFootH;
uniform sampler2D uRoom,uBack,uM,uGrain,uA0,uA1,uA2,uA3,uA4,uAz,uAzw,uTxA,uTxB,uCut0,uCut1;
uniform vec4 uBox;                           // where the arms are on the screen
uniform vec4 uBd; uniform vec4 uBe; uniform vec4 uBs; // board: x, y, half w, half h | turn, how soft, how solid, corner | how far the pictures have slid, gap, shade, lift
uniform vec4 uCr[2]; uniform vec2 uCk[2];    // clear letters: left, top, width, height in pixels | how much, how far they have been read
uniform vec4 uRip[2]; uniform vec3 uTint; uniform vec4 uPtr;
const vec2 P[8]=vec2[](vec2(-.33,-.94),vec2(.76,-.61),vec2(-.95,.05),vec2(.2,-.27),vec2(-.45,.38),vec2(.93,.33),vec2(.35,.84),vec2(-.38,.92));
float ppu; vec2 s,n;
vec4 lay(sampler2D a,sampler2D b,vec2 q,float k){ return mix(texture(a,q),texture(b,q),k); }
void main(){
  ppu=uRes.y/(2.*uView.y); vec2 px=v*uRes; s=(v*2.-1.)*uView; vec4 g=texture(uGrain,px/uTile); n=(g.rg-.5)*2.; vec2 toUv=.5/uView, rip=vec2(0);
  for(int i=0;i<2;i++) if(uRip[i].w>0.){ vec2 d=s-uRip[i].xy; float r=length(d),f=r-uRip[i].z*1.5; rip+=d/max(r,.02)*exp(-f*f*70.)*sin(f*30.)*exp(-uRip[i].z*3.2)*uRip[i].w; }
  s+=rip*.030; n+=rip*.9; vec2 u=v+rip*toUv*.06;
  vec4 bk=texture(uBack,u+n*toUv*.004), mm=texture(uM,u); float fog=mm.r,wet=mm.g; vec3 room=texture(uRoom,u).rgb, col=bk.rgb;
  float inBoard=0.;
  if(uBe.z>.004){ // what they are holding
    vec2 q=s-uBd.xy; float ca=cos(uBe.x),sa=sin(uBe.x); q=vec2(ca*q.x+sa*q.y,-sa*q.x+ca*q.y); float soft=uBe.y;
    if(abs(q.x)<uBd.z+.30&&abs(q.y)<uBd.w+.36){ vec2 jj=n*soft*.06,d=abs(q+jj)-uBd.zw+uBe.w; float sd=length(max(d,0.))+min(max(d.x,d.y),0.)-uBe.w,e=max(soft*.095,.9/ppu),a=smoothstep(e,-e,sd)*uBe.z;
      col*=1.-exp(-max(sd,0.)*(15.+20.*soft))*.24*uBe.z*(1.-a);
      if(a>0.){ vec2 uv=vec2(q.x/uBd.z*.5+.5,.5-q.y/uBd.w*.5); float span=1.+uBs.y, y=uv.y+uBs.x*span; bool B=y>1.+uBs.y*.5; vec2 tx=vec2(uv.x,B?y-span:y); float gap=step(1.,tx.y)+step(tx.y,0.); tx.y=clamp(tx.y,0.,1.);
        vec2 sz=vec2(textureSize(uTxA,0)); float base=max(0.,log2(sz.x/(2.*uBd.z*ppu))); vec3 c;
        if(soft<.012) c=B?textureLod(uTxB,tx,base).rgb:textureLod(uTxA,tx,base).rgb;
        else { c=vec3(0); float r=soft*.055/uBd.z,l=max(log2(max(r*sz.x*.55,1.)),base); vec2 rr=vec2(r,r*uBd.z/uBd.w); for(int i=0;i<8;i++){ vec2 t=clamp(tx+jj/uBd.z*.6+P[i]*rr,.002,.998); c+=B?textureLod(uTxB,t,l).rgb:textureLod(uTxA,t,l).rgb; } c*=.125; }
        c=mix(c,vec3(.02,.03,.05),gap); vec2 k=abs(q)-uBd.zw; float rim=smoothstep(-2.2/ppu,-.6/ppu,max(k.x,k.y)); c+=rim*.10*(1.-soft);
        // the hands throw a soft shade on it, so they are touching it and not lying on a picture
        float sh=texture(uA3,u+vec2(-.004,.010)).a; c*=1.-.40*sh*(1.-soft); c=mix(c,c*uBs.z+room*.12,min(soft*1.4,.85)); col=mix(col,c,a); inBoard=a; } } }
  // the hands: crisp where they touch, softer with every bit of distance
  float ha=0.,touch=0.,hz=1.;
  if(s.x>uBox.x&&s.x<uBox.z&&s.y>uBox.y&&s.y<uBox.w){
    vec4 z1=texture(uAz,u),z2=texture(uAzw,u); float w=z1.a+.10*z2.a; if(w>.0015){ float z=(z1.r+.10*z2.r)/w*1.6, d=max(z-uClear,0.), sg=.066*(1.-exp(-d*2.5)); sg+=fog*.008*smoothstep(.02,.2,z); vec2 q=u+n*toUv*(sg*1.35+.0012); vec4 c;
      if(sg<.0045) c=lay(uA0,uA1,q,sg/.0045); else if(sg<.012) c=lay(uA1,uA2,q,(sg-.0045)/.0075); else if(sg<.027) c=lay(uA2,uA3,q,(sg-.012)/.015); else c=lay(uA3,uA4,q,min((sg-.027)/.025,1.));
      c*=1.-inBoard*smoothstep(.120,.190,z); hz=z; touch=z1.g; col=mix(col,min(col*1.05+.020,1.),smoothstep(.0,.35,touch)*(1.-c.a)*.6); // the glass goes wet around a hand
      vec3 cc=c.rgb*mix(uTint,vec3(1),.75); cc+=c.a*n.y*.010; cc=mix(cc,c.a*room,.13*(1.-exp(-d*4.))); col=col*(1.-c.a)+cc; ha=c.a; } }
  // breath on the sheet: paler, flatter, with a wet rim wherever it was wiped. what is close shows through it
  col=mix(col,room*.46+.53,uFoot*(1.-.45*wet)*smoothstep(uFootH,uFootH*.30,v.y+n.y*.012)); // breath climbs from the foot of the sheet, over everything behind it, so words down there can be read
  float keep=0.,ink=0.,thru=max(ha*(1.-smoothstep(.012,.19,hz)),inBoard*.8); vec3 pale=mix(room,vec3(1.),mix(.62,.20,uDark));
  // the lettering: ink on the sheet. under mist it is only a soft shape, and it is sharp wherever the glass has been wiped
  vec3 dk=mix(vec3(.030,.062,.140),vec3(.046,.100,.215),smoothstep(.1,1.,v.y)); dk=mix(dk,mix(vec3(.90,.945,1.),room,.10),uDark); // by night the words are the brightest thing on the sheet
  float wiped=mm.g/max(mm.r+mm.g,.05);
  for(int i=0;i<2;i++){ if(uCk[i].x<=.002) continue; vec2 q=vec2((px.x-uCr[i].x)/uCr[i].z,(uRes.y-px.y-uCr[i].y)/uCr[i].w); if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) continue;
    vec2 kk=i==0?textureLod(uCut0,q,0.).rg:textureLod(uCut1,q,0.).rg,ed=min(q,1.-q)*uCr[i].zw; float rd=1.,ry=uCk[i].y; bool big=ry<-1.; if(big) ry+=4.; // the name of the studio stands in no cloud of its own
    if(ry<1.15){ rd=max(smoothstep(ry+(big?.05:.010),ry-(big?.05:.010),kk.g),smoothstep(.20,.62,wiped)); if(rd<1.) { float gk=0.; for(int t=0;t<8;t++){ vec2 b=q+(P[t]*.011+n*.004)*ppu/uCr[i].zw; gk+=i==0?textureLod(uCut0,b,2.4).r:textureLod(uCut1,b,2.4).r; } col=mix(col,dk,gk*.125*(big?.30:.62)*(1.-rd)*uCk[i].x); } }
    // where somebody dark stands behind the words, their breath hangs there, broad and even, so the ink still reads
    if(!big&&(ry<1.15||ry>1.5)){ float near=i==0?textureLod(uCut0,q,5.6).r:textureLod(uCut1,q,5.6).r; near=smoothstep(.0,.26,near)*smoothstep(0.,34.,min(ed.x,ed.y)); col=mix(col,mix(room,vec3(1.),.40),near*.62*rd*(1.-uDark)*uCk[i].x*smoothstep(.56,.16,dot(col,vec3(.3,.59,.11)))); }
    col=mix(col,mix(dk,col,mix(.07,.14,uDark)),kk.r*rd*uCk[i].x); ink=max(ink,kk.r*rd*uCk[i].x); if(uCk[i].y<1.5) keep=ink; }
  col=mix(col,pale,fog*(.62+.16*(g.b-.5)*2.)*(1.-.60*thru)*(1.-keep)); col+=((mm.b-.5)*2.*.36+mm.a*.020)*(1.-.8*keep); col=mix(col,col*1.035+.004,wet);
  // the sheet catches a little light of its own, most where dark meets light behind it
  float sharp=(1.-.70*ink)*(1.-.65*wet)*(1.-.80*inBoard)*(1.-.35*ha), lum=dot(col,vec3(.3,.59,.11)); col+=(n.x*(-.55+uEye.x*1.6)+n.y*(.83+uEye.y*1.4))*(.017+.150*bk.a+.013*uDark)*mix(1.,1.3,lum)*sharp;
  col+=uPtr.z*exp(-dot(s-uPtr.xy,s-uPtr.xy)*9.)*(.020+.05*max(n.x*-.5+n.y,0.));
  col+=dot(rip,vec2(-.55,.83))*.07; col+=(fract(sin(dot(px,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
  o=vec4(col,1.); }`;
