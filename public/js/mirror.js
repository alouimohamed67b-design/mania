// Dark wet floor with a real planar reflection.
import * as THREE from 'three';
import { Reflector } from '../vendor/Reflector.js';
import { U, NOISE, FOG } from './kit.js';
export function mirrorFloor(geo, { res = 512, water = false, tint = '#1a0f09', strength = 1 } = {}) {
  const m = new Reflector(geo, { textureWidth: res, textureHeight: res, clipBias: .003, multisample: 0, shader: {
    name: 'floor', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTint: { value: new THREE.Color(tint) }, uStr: { value: strength }, ...U },
    vertexShader: 'uniform mat4 textureMatrix;varying vec4 q;varying vec3 vW;varying float vD;void main(){q=textureMatrix*vec4(position,1.);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 v=viewMatrix*w;vD=-v.z;gl_Position=projectionMatrix*v;}',
    fragmentShader: `uniform sampler2D tDiffuse;uniform vec3 uTint;uniform float uTime,uStr;uniform vec3 uRayO,uRayD;uniform float uGust;varying vec4 q;varying vec3 vW;varying float vD;${NOISE}${FOG}
void main(){vec2 u=q.xy/q.w;vec3 V=normalize(cameraPosition-vW);float fr=pow(1.-max(V.y,0.),${water ? '2.2' : '3.'});vec3 c;
${water ? `float t=uTime*.35;vec2 p=vW.xz;float hy=uRayD.y<-.02?-uRayO.y/uRayD.y:99.;vec2 hit=uRayO.xz+uRayD.xz*hy;float l=length(p-hit);float rip=sin(l*7.-uTime*6.)*exp(-l*.8)*min(uGust,1.);
vec2 n=vec2(vn(p*1.3+t)+vn(p*3.1-t*1.4)*.5-.75,vn(p*1.2-t+7.)+vn(p*2.9+t*1.2+3.)*.5-.75)*.05+rip*.03;vec3 r=texture2D(tDiffuse,u+n*vec2(.5,1.4)).rgb*.6+texture2D(tDiffuse,u+n*vec2(1.,2.6)).rgb*.4;c=uTint*.5+r*mix(.45,.95,fr)*uStr;c+=smoothstep(.93,1.,vn(p*9.+t*3.)*vn(p*4.-t))*vec3(1.,.7,.3)*1.5*fr;`
      : `vec2 p=vW.xz;float d=length(p),a=atan(p.x,p.y);float ring=min(abs(fract(d/2.35+.1)-.5)*2.35,9.);float k=floor(d/2.35+.6);float seg=max(6.,k*6.);float sp=abs(fract(a/6.2832*seg)-.5)/seg*6.2832*d;float line=1.-smoothstep(.0,.03,min(abs(ring-1.175),abs(sp-3.1416*d/seg)));
float n=fbm(p*1.7),n2=fbm(p*.45+9.);float vein=smoothstep(.035,.0,abs(fbm(p*.8+n)-.5));vec3 base=uTint*(.5+n*.9)+vein*vec3(.09,.052,.022);float cell=h21(vec2(k,floor(a/6.2832*seg)));base*=.75+.5*cell;base=mix(base,vec3(.42,.25,.08),line*.5);
float rough=.35+.65*smoothstep(.35,.62,n2);vec2 j=vec2(vn(p*23.),vn(p*21.+5.))-.5;vec3 r=vec3(0);for(int i=0;i<5;i++){float o=(float(i)-2.)*.006*rough;r+=texture2D(tDiffuse,u+j*.010*rough+vec2(o*.4,o)).rgb;}r/=5.;
float pool=exp(-dot(p-vec2(.9,.3),p-vec2(.9,.3))*.028);float dap=smoothstep(.36,.68,vn(p*1.15+vec2(sin(uTime*.4),cos(uTime*.33))*.18)*.6+vn(p*2.7+uTime*.06)*.4);
c=base*(.42+pool*(.7+3.6*dap)*vec3(1.25,.86,.5));c+=r*(.2+.75*fr)*mix(1.,.45,rough)*uStr;`}
gl_FragColor=vec4(fogged(c,vD),1.);}` } });
  return m;
}
