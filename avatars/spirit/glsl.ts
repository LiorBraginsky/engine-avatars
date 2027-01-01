export const BODY_VERTEX = `#include <common>
#include <skinning_pars_vertex>
varying vec2 vUv;
varying vec3 vN,vV,vR;
uniform float dent;
uniform vec3 ears[2];
void main(){vUv=uv;
vR=position;
#include <skinbase_vertex>
#include <beginnormal_vertex>
#include <skinnormal_vertex>
#include <defaultnormal_vertex>
vN=normalize(transformedNormal);
#include <begin_vertex>
float hood=smoothstep(.04,.07,position.y)*dent;
for(int i=0;i<2;i++){vec3 q=position-ears[i];
q.y*=.8;
transformed.x-=sign(ears[i].x)*.062*hood*exp(-dot(q,q)*190.);
}
transformed.x-=(position.x+.02)*.03*hood;
transformed.y+=.014*hood*smoothstep(.12,.3,position.y);
#include <skinning_vertex>
#include <project_vertex>
vV=-mvPosition.xyz;
}`;
export const BODY_FRAGMENT = `uniform sampler2D map;
uniform vec3 glowC,tint;
uniform vec3 magC;
uniform vec3 ears[2];
uniform float dent;
uniform float glow,level,sat,trans,time,face,mag;
varying vec2 vUv;
varying vec3 vN,vV,vR;
void main(){vec3 c=texture2D(map,vUv).rgb,N=normalize(vN),V=normalize(vV);
float g=dot(c,vec3(.3,.59,.11));
c=mix(vec3(g),c,sat)*tint;
float nv=clamp(dot(N,V),0.,1.),up=N.y*.5+.5,key=clamp(dot(N,normalize(vec3(-.35,.75,.6))),0.,1.);
vec3 fq=(vR-vec3(-.03,.165,.07))/vec3(.13,.13,.09);
float skin=(1.-smoothstep(.46,.68,g))*(1.-smoothstep(.85,1.15,length(fq))),cloth=1.-skin;
c*=mix(vec3(.78,.84,.92),vec3(1.07,1.05,1.),mix(mix(.25*up,1.,key*.75+.25*up),.35,skin))*(1.-.3*skin);
float edge=pow(1.-nv,2.2)*cloth;
c+=edge*mix(vec3(.55,.68,.66),glowC,.35)*.34*(.6+trans);
vec3 q=vR-vec3(-.02,-.13,.03);
q.y*=.62;
float heart=exp(-dot(q,q)*46.);
vec3 hot=glowC*vec3(1.,.9,.8)*min(heart*cloth*(glow*.38+level*.62)*(.35+.65*g),.85);
c=1.-(1.-min(c,1.))*(1.-hot);
vec3 e=vR-vec3(-.035,.15,.13);
float lamp=exp(-dot(e,e)*85.)*face;
c+=glowC*c*lamp*(.18+glow*.3+level*.55)*mix(.16,1.,cloth);
vec3 mp=vR-vec3(-.02,-.1,.1);
float mr=exp(-dot(mp,mp)*26.)*mag;
c*=1.-.62*min(mr,1.);
c+=magC*mr*(edge*1.1+.16*clamp(N.z,0.,1.)+.05);
vec3 mf=vR-vec3(-.03,.06,.14);
c+=magC*exp(-dot(mf,mf)*70.)*mag*.22*clamp(.4-N.y,0.,1.);
for(int i=0;i<2;i++){vec3 q2=vR-ears[i];
c*=1.-.3*dent*exp(-dot(q2,q2)*170.)*smoothstep(.04,.07,vR.y);
}
float low=smoothstep(-.12,-.46,vR.y),a=1.-cloth*trans*(.16+.42*low+.25*edge);
a*=1.-trans*smoothstep(-.44,-.52,vR.y)*.7;
gl_FragColor=vec4(c*a,a);
}`;
export const EYE_VERTEX = `varying vec2 p;
void main(){p=position.xy;
gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
export const EYE_FRAGMENT = `varying vec2 p;
uniform vec3 col,halo;
uniform float open,smile,power,wide;
void main(){vec2 q=p;
q.x/=wide;
float lid=clamp(open,.1,1.2);
q.y-=smile*(.22-.42*q.x*q.x);
float hh=lid*mix(1.,.5,smile);
vec2 k=vec2(q.x,q.y/hh);
float f=length(k),d=(f-1.)*f/max(length(vec2(k.x,k.y/hh)),.001),aa=max(fwidth(p.y),.02)*1.1,core=1.-smoothstep(-aa,aa,d);
float h=exp(-max(d,0.)*2.3)*.42*power*(1.-smoothstep(1.9,2.9,length(p)));
vec3 c=mix(col,vec3(1.,.975,.88),smoothstep(1.,.2,f)*.8);
gl_FragColor=vec4(c*core+halo*h*(1.-core),core+h*.3*(1.-core));
}`;
export const DOT_VERTEX = `attribute vec2 k;
varying float al;
uniform float px;
void main(){al=k.y;
vec4 m=modelViewMatrix*vec4(position,1.);
gl_Position=projectionMatrix*m;
gl_PointSize=k.x*px;
}`;
export const SPARK_FRAGMENT = `varying float al;
uniform vec3 col;
void main(){float d=length(gl_PointCoord-.5)*2.,g=max(0.,1.-d);
float a=g*g*.8+smoothstep(.34,.1,d);
gl_FragColor=vec4(mix(col,vec3(1.,.97,.86),smoothstep(.4,0.,d))*a*al,a*al*.6);
}`;
export const FIGURE_FRAGMENT = `varying float al;
uniform vec3 col;
void main(){float d=length(gl_PointCoord-.5)*2.,g=max(0.,1.-d),h=smoothstep(.62,.22,d),a=min(1.,g*g*.55+h);
gl_FragColor=vec4(mix(col,vec3(1.,.99,.95),h*(.25+.6*al*al))*a*al,a*al*.9);
}`;
export const DUSK_VERTEX = `varying vec2 p;
void main(){p=uv*2.-1.;
gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
export const DUSK_FRAGMENT = `varying vec2 p;
uniform vec3 col;
uniform float a,f;
void main(){float d=length(p),s=smoothstep(1.,.15,d),n=s*.62*a;
float b=exp(-d*d*(26.-18.*f))*(.35+f*1.1)*a+s*s*.2*a;
gl_FragColor=vec4(vec3(.03,.05,.1)*n+mix(col,vec3(1.,.98,.92),clamp(b*.7,0.,1.))*b,min(1.,n+b*.7));
}`;
