// HDR render target, soft bloom, colour grade, film grain and transitions in one small pipeline.
import * as THREE from 'three';
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const mat = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 v;' + fs, uniforms: u, depthTest: false, depthWrite: false });
export class Post {
  constructor(r, samples) {
    this.r = r; const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.main = new THREE.WebGLRenderTarget(4, 4, { ...o, samples }); this.chain = [0, 1, 2, 3, 4].map(() => new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false }));
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new THREE.Scene(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc.add(this.q);
    this.down = mat(`uniform sampler2D t;uniform vec2 p;uniform float k;void main(){vec3 c=texture2D(t,v).rgb*4.;c+=texture2D(t,v+p).rgb+texture2D(t,v-p).rgb+texture2D(t,v+vec2(p.x,-p.y)).rgb+texture2D(t,v+vec2(-p.x,p.y)).rgb;c/=8.;if(k>0.){c=min(c,vec3(12.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(k*.72,k*1.5,l);}gl_FragColor=vec4(c,1.);}`, { t: { value: null }, p: { value: new THREE.Vector2() }, k: { value: 0 } });
    this.up = mat(`uniform sampler2D t;uniform vec2 p;void main(){vec3 c=vec3(0);c+=texture2D(t,v+vec2(-2.*p.x,0)).rgb+texture2D(t,v+vec2(2.*p.x,0)).rgb+texture2D(t,v+vec2(0,2.*p.y)).rgb+texture2D(t,v-vec2(0,2.*p.y)).rgb;c+=2.*(texture2D(t,v+p).rgb+texture2D(t,v-p).rgb+texture2D(t,v+vec2(p.x,-p.y)).rgb+texture2D(t,v+vec2(-p.x,p.y)).rgb);gl_FragColor=vec4(c/12.*.85,1.);}`, { t: { value: null }, p: { value: new THREE.Vector2() } });
    this.up.blending = THREE.AdditiveBlending; this.up.transparent = true;
    this.u = { t: { value: null }, b: { value: null }, uB: { value: .5 }, uT: { value: 0 }, uFade: { value: 1 }, uFadeC: { value: new THREE.Color('#120804') }, uWarp: { value: 0 }, uAsp: { value: 1 }, uVig: { value: 1 }, uExp: { value: 1 } };
    this.fin = mat(`uniform sampler2D t,b;uniform float uB,uT,uFade,uWarp,uAsp,uVig,uExp;uniform vec3 uFadeC;
float h(vec2 p){p=fract(p*vec2(443.897,441.423));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}
vec3 neutral(vec3 c){float s=.8-.04,d=.15;float x=min(c.r,min(c.g,c.b));float o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<s)return c;float k=1.-s;float n=1.-k*k/(p+k-s);c*=n/p;float g=1.-1./(d*(p-n)+1.);return mix(c,vec3(n),g);}
void main(){vec2 q=v-.5;vec3 c;if(uWarp>.002){c=vec3(0);for(int i=0;i<8;i++){float s=1.-uWarp*.05*(float(i)+h(v+uT))*length(q)*2.;c+=texture2D(t,.5+q*s).rgb;}c/=8.;}else c=texture2D(t,v).rgb;
c+=texture2D(b,v).rgb*uB;c*=uExp;float l=dot(c,vec3(.3,.59,.11));c=mix(c,c*vec3(1.07,.955,.9),smoothstep(.5,0.,l)*.6);
vec2 e=q*vec2(mix(1.,uAsp,.35),1.);c*=mix(1.,smoothstep(1.02,.22,length(e)),.72*uVig);c=neutral(c);
c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));c+=(h(v*913.+fract(uT))-.5)*.035;
vec3 fc=mix(uFadeC*12.92,1.055*pow(uFadeC,vec3(1./2.4))-.055,step(.0031308,uFadeC));gl_FragColor=vec4(mix(c,fc,uFade),1.);}`, this.u);
  }
  setSize(w, h) { this.main.setSize(w, h); let a = w, b = h; for (const t of this.chain) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); t.setSize(a, b); } this.u.uAsp.value = w / h; }
  pass(m, to) { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }
  render(scene, cam, t) {
    const r = this.r; r.setRenderTarget(this.main); r.clear(); r.render(scene, cam); r.autoClear = false;
    let src = this.main; this.chain.forEach((c, i) => { this.down.uniforms.t.value = src.texture; this.down.uniforms.p.value.set(.5 / c.width, .5 / c.height); this.down.uniforms.k.value = i ? 0 : 1.05; this.pass(this.down, c); src = c; });
    for (let i = 4; i > 0; i--) { const a = this.chain[i], b = this.chain[i - 1]; this.up.uniforms.t.value = a.texture; this.up.uniforms.p.value.set(.5 / a.width, .5 / a.height); this.pass(this.up, b); }
    this.u.t.value = this.main.texture; this.u.b.value = this.chain[0].texture; this.u.uT.value = t % 97; this.pass(this.fin, null); r.autoClear = true;
  }
}
