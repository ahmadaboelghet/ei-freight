// The planet: real coastlines and city lights, procedural water, clouds, atmosphere and stars.
import * as THREE from 'three';
import LAND from './earth/land.webp'; import LIGHTS from './earth/lights.webp'; import RELIEF from './earth/relief.webp'; import CLOUDS from './earth/clouds.webp';
import { R, TURN } from './places.js';
import { TAIL } from './surfaces.js';

const NOISE = `float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
export function loadMaps(renderer) {
  const one = (src, format) => new Promise((ok, no) => { const im = new Image(); im.onerror = () => no(new Error('Globe texture failed to load')); im.onload = () => { const t = new THREE.Texture(im); if (format) t.format = format; t.wrapS = THREE.RepeatWrapping; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; ok(t); }; im.src = src; });
  return Promise.all([one(LAND, THREE.RedFormat), one(LIGHTS, THREE.RedFormat), one(RELIEF), one(CLOUDS, THREE.RedFormat)]).then(([land, lights, relief, clouds]) => ({ land, lights, relief, clouds }));
}

export function makeEarth(maps, small) {
  const g = new THREE.Group(), shared = { sun: { value: new THREE.Vector3(1, 0, 0) }, time: { value: 0 }, cloudT: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    defines: small ? { SMALL: 1 } : {},
    uniforms: { ...shared, land: { value: maps.land }, lights: { value: maps.lights }, relief: { value: maps.relief }, clouds: { value: maps.clouds }, core: { value: new THREE.Vector3() }, coreI: { value: 1 }, day: { value: 1 }, city: { value: 1 }, eg: { value: 0 }, haze: { value: new THREE.Color('#3b82e6') }, cloudI: { value: 1 }, air0: { value: 1 } },
    vertexShader: `varying vec3 vO,vW;varying vec2 vU;void main(){vU=uv;vO=normalize(position);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform sampler2D land,lights,relief,clouds;uniform vec3 sun,core,haze;uniform float eg,air0,time,coreI,day,city,cloudT,cloudI;varying vec3 vO,vW;varying vec2 vU;${NOISE}
      void main(){
        vec3 N=normalize(vW),V=normalize(cameraPosition-vW),E=normalize(cross(vec3(0,1,0),N)),Q=cross(N,E);vec3 O=normalize(vO);
        float px=length(fwidth(vW))+1e-5,lat=abs(O.y);
        float cv=texture2D(land,vU).r,w=clamp(fwidth(cv)*.8,.03,.4),L=smoothstep(.5-w,.5+w,cv),shelf=textureLod(land,vU,4.5).r;
        vec3 rl=texture2D(relief,vU).rgb;
        // object space east / north, turned with the globe
        vec3 oe=normalize(cross(vec3(0,1,0),O)+1e-6),on=cross(O,oe);
        vec3 We=(modelTurn*vec4(oe,0.)).xyz,Wn=(modelTurn*vec4(on,0.)).xyz;
        vec2 sl=(rl.rg-.498)*2.;
        float f1=smoothstep(.35,.06,px*9.),f2=smoothstep(.35,.06,px*34.),f3=smoothstep(.4,.08,px*110.);
        #ifdef SMALL
          f3=0.;
        #endif
        float g1=0.,g2=0.;vec3 P=O*20.;
        if(f1>0.){float e=.05;g1=vn(P*9.);sl+=L*f1*.35*vec2(vn(P*9.+oe*e*9.)-g1,vn(P*9.+on*e*9.)-g1)*3.;}
        if(f2>0.){float e=.02;g2=vn(P*34.);sl+=L*f2*.22*vec2(vn(P*34.+oe*e*34.)-g2,vn(P*34.+on*e*34.)-g2)*3.;}
        vec3 n=N-We*sl.x*1.5*L-Wn*sl.y*1.5*L;
        // water
        float ph=0.;
        if(L<1.){vec2 q=vec2(0.);float t=time*.35;float a1=smoothstep(.5,.1,px*5.),a2=f2,a3=f3;
          if(a1>0.){float e=.08;vec3 p=P*5.+t*.4;float b=vn(p);q+=a1*.05*vec2(vn(p+oe*e*5.)-b,vn(p+on*e*5.)-b)*2.;}
          if(a2>0.){float e=.02;vec3 p=P*26.+vec3(t*1.3,-t,t*.6);float b=vn(p);q+=a2*.085*vec2(vn(p+oe*e*26.)-b,vn(p+on*e*26.)-b)*2.;ph=b;}
          if(a3>0.){float e=.006;vec3 p=P*90.+vec3(-t*2.6,t*2.,t*1.4);float b=vn(p);q+=a3*.1*vec2(vn(p+oe*e*90.)-b,vn(p+on*e*90.)-b)*2.;}
          n-=(We*q.x+Wn*q.y)*(1.-L)*4.;}
        n=normalize(n);
        float nl=dot(N,sun),sunl=smoothstep(-.1,.35,nl)*day,dif=max(dot(n,sun),0.)*smoothstep(-.06,.1,nl)*day,term=smoothstep(-.2,0.,nl)*smoothstep(.34,.02,nl)*day;
        float ice=smoothstep(.86,.95,lat+(g1-.5)*.05);
        vec3 green=mix(vec3(.028,.07,.034),vec3(.075,.105,.045),smoothstep(.1,.6,lat)),sand=vec3(.34,.225,.115),ground=mix(green,sand,rl.b);ground=mix(ground,vec3(.62,.7,.8),ice);ground*=.85+.3*(g1*f1+(1.-f1)*.5)+.2*(g2-.5)*f2;
        vec3 sea=mix(vec3(.004,.022,.06),vec3(.012,.12,.18),shelf*shelf*.9);
        // night side stays readable: moonlit blue land over darker water
        vec3 moon=normalize(V*.7+vec3(-.45,.6,.35));float ml=max(dot(n,moon),0.);
        vec3 nightLand=mix(vec3(.016,.045,.10),vec3(.03,.062,.115),rl.b)*(.25+ml*1.15)*(.8+.4*g1*f1),nightSea=vec3(.0022,.0085,.026)*(.5+ml*.8)+vec3(.004,.022,.05)*shelf;
        vec3 warm=mix(vec3(1.,.42,.16),vec3(1.,.95,.88),smoothstep(-.02,.4,nl));
        vec3 c=mix(nightSea,nightLand,L)+mix(sea,ground,L)*dif*warm*2.6+mix(sea,ground,L)*sunl*vec3(.25,.42,.75)*.5;
        // coast, a thin moonlit line
        float ed=(cv-.5)/max(w*1.1,.16),edge=exp(-ed*ed);c+=vec3(.05,.16,.34)*edge*.42*(1.-sunl);
        // reflections on water
        vec3 H=normalize(sun+V);float fr=pow(clamp(1.-dot(n,V),0.,1.),5.);
        c+=(1.-L)*(warm*(pow(max(dot(n,H),0.),90.)*1.6+pow(max(dot(n,H),0.),14.)*.12)*smoothstep(-.12,.1,nl)*day+haze*fr*(.10+.35*sunl)+vec3(.16,.3,.55)*pow(max(dot(n,normalize(moon+V)),0.),60.)*.18*(1.-sunl));
        // city lights; near the ground they break up into single lamps
        float lt=texture2D(lights,vU).r,near=smoothstep(.05,.012,px);float lamp=1.;
        if(near>0.){vec3 cq=P*46.,ci=floor(cq),cf=fract(cq)-.5;float r=h31(ci),r2=h31(ci+7.);float d=length(cf-(vec3(r,r2,fract(r*7.))-.5)*.5);float s1=smoothstep(.24,.0,d)*step(.35,r);
          cq=P*108.;ci=floor(cq);cf=fract(cq)-.5;r=h31(ci+3.);d=length(cf);float s2=smoothstep(.4,.0,d)*step(.55,r);lamp=mix(1.,s1*6.5+s2*2.4+.1,near);}
        float tw=.92+.08*sin(time*3.+h31(floor(P*30.))*40.);
        vec3 glow=mix(vec3(1.,.44,.12),vec3(1.,.80,.50),smoothstep(.12,.8,lt));
        c+=glow*pow(lt,1.35)*3.1*lamp*tw*city*(1.-smoothstep(-.12,.16,nl)*day)*(.35+.65*max(dot(N,V),0.));
        // cloud shadow and the orange light of the processor on the ground
        #ifndef SMALL
        c*=1.-.35*cloudI*texture2D(clouds,vU+vec2(cloudT,0.)+sl*0.).r*sunl;
        #endif
        vec3 dc=core-vW;float d2=dot(dc,dc);c+=mix(vec3(.05,.1,.2),vec3(.22,.24,.28),L)*vec3(1.,.6,.32)*coreI*max(dot(n,normalize(dc)),0.)*20./(d2+4.);
        // Egypt, where the platform starts: land between 25E, 22N, the coasts and Sinai
        if(eg>.01){float la=degrees(asin(O.y)),lo=degrees(atan(-O.z,O.x)),el=la>29.49?mix(34.9,34.27,clamp((la-29.49)/1.73,0.,1.)):mix(37.2,34.8,clamp((la-22.)/5.7,0.,1.)),bd=min(min((lo-25.)*.887,la-22.),min((el-lo)*.887,32.4-la)),pd=px*2.9;float ins=smoothstep(-pd,pd,bd)*L,bl=exp(-pow(bd/max(pd*1.1,.07),2.))*L,cl=edge*smoothstep(-pd,pd,bd);float wv=.75+.25*sin(time*1.6);
          c+=eg*(vec3(1.,.55,.22)*(ins*.075+exp(-max(-bd,0.)*1.6)*.03*L)+vec3(1.,.68,.36)*(bl*.45+cl*.6)*wv);}
        // air
        float rim=clamp(1.-dot(N,V),0.,1.);float air=pow(rim,3.2);vec3 ac=mix(haze*.5,haze*1.25,sunl)*(1.-.6*term)+vec3(1.,.42,.16)*term*1.1;c=mix(c,ac*(.22+.9*sunl+.7*term),clamp(air*air0*(.55+.4*sunl),0.,.92));
        gl_FragColor=vec4(c,1.);${TAIL}}`.replaceAll('modelTurn', 'turnM')
  });
  mat.uniforms.turnM = { value: new THREE.Matrix4().makeRotationFromQuaternion(TURN) }; mat.fragmentShader = 'uniform mat4 turnM;\n' + mat.fragmentShader;
  const globe = new THREE.Mesh(new THREE.SphereGeometry(R, small ? 192 : 384, small ? 96 : 192), mat); globe.quaternion.copy(TURN); g.add(globe);

  const cm = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...shared, clouds: { value: maps.clouds }, op: { value: 1 }, day: mat.uniforms.day },
    vertexShader: `varying vec3 vW;varying vec2 vU;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform sampler2D clouds;uniform vec3 sun;uniform float cloudT,op,day;varying vec3 vW;varying vec2 vU;
      void main(){vec3 N=normalize(vW),V=normalize(cameraPosition-vW);vec2 u=vU+vec2(cloudT,0.);float a=texture2D(clouds,u).r,b=texture2D(clouds,u+vec2(.0012,.0009)).r;float nl=dot(N,sun),s=smoothstep(-.12,.4,nl)*day,t=smoothstep(-.22,.02,nl)*smoothstep(.36,.04,nl)*day;
      float shade=clamp(.78+(a-b)*2.6,.35,1.25);vec3 c=(vec3(.02,.05,.11)+s*vec3(.95,.97,1.)*.95+t*vec3(1.,.46,.24)*.42)*shade;float rim=max(dot(N,V),0.);
      gl_FragColor=vec4(c,a*op*mix(.34,.9,clamp(s+t,0.,1.))*smoothstep(0.,.3,rim));${TAIL}}`
  });
  const cl = new THREE.Mesh(new THREE.SphereGeometry(R * 1.008, small ? 128 : 256, small ? 64 : 128), cm); cl.quaternion.copy(TURN); cl.renderOrder = 1; g.add(cl);

  // light scattered in the air, from how close each ray passes to the ground
  const am = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms: { ...shared, haze: mat.uniforms.haze, power: { value: 1 }, day: mat.uniforms.day },
    vertexShader: `varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform vec3 sun,haze;uniform float power,day;varying vec3 vW;
      void main(){vec3 D=normalize(vW-cameraPosition);float t=max(-dot(cameraPosition,D),0.);vec3 b=cameraPosition+D*t;float alt=length(b)-${R.toFixed(1)};vec3 n=normalize(b);float nl=dot(n,sun);
      float a=max(alt,0.),thin=exp(-a/.20),wide=exp(-a/.95),far=exp(-a/2.6)*smoothstep(${(R * 0.22).toFixed(2)},1.5,a);float lit=smoothstep(-.42,.35,nl)*day,term=smoothstep(-.5,-.05,nl)*smoothstep(.42,.0,nl)*day,look=max(dot(D,sun),0.);
      vec3 c=haze*(thin*.55+wide*.34+far*.12)*(.20+1.15*lit*(1.-.72*term));c+=vec3(1.,.40,.13)*(thin*1.3+wide*.42)*term*(.25+1.7*pow(look,5.));c+=vec3(.75,.88,1.)*thin*lit*.7;
      gl_FragColor=vec4(c*power,1.);${TAIL}}`
  });
  const air = new THREE.Mesh(new THREE.SphereGeometry(R * 1.24, 96, 48), am); air.renderOrder = -1; g.add(air);
  g.userData = { mat, cm, am, shared, cloud: cl }; return g;
}

export function makeSpace() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { sun: { value: new THREE.Vector3(0, 0, -1) }, sunI: { value: 0 }, time: { value: 0 }, base: { value: new THREE.Color('#030a1c') }, stars: { value: 1 } },
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `uniform vec3 sun,base;uniform float sunI,time,stars;varying vec3 d;${NOISE}
      float star(vec3 D,float k,float cut){vec3 p=D*k,i=floor(p),f=fract(p)-.5;float r=h31(i);if(r<cut)return 0.;vec3 o=(vec3(h31(i+1.),h31(i+2.),h31(i+3.))-.5)*.6;float l=length(f-o);return smoothstep(.11,.0,l)*(.35+.65*h31(i+5.))*(.75+.25*sin(time*1.7+r*600.));}
      void main(){vec3 D=normalize(d);float bd=dot(D,normalize(vec3(.35,.8,.3)))*3.,band=exp(-bd*bd),n=vn(D*4.)*.5+vn(D*9.)*.3+vn(D*21.)*.2;
      vec3 c=base*(.8+.5*n)+vec3(.018,.045,.10)*band*smoothstep(.3,.8,n);
      c+=stars*(vec3(.75,.86,1.)*star(D,90.,.955)*1.1+vec3(1.,.9,.78)*star(D,46.,.975)*1.7+vec3(.6,.75,1.)*star(D,190.,.93)*.5*(.4+band));
      float s=max(dot(D,sun),0.);c+=sunI*(vec3(1.,.93,.82)*smoothstep(.99955,.9998,s)*14.+vec3(1.,.72,.42)*pow(s,900.)*2.2+vec3(1.,.5,.22)*pow(s,60.)*.32+vec3(.35,.4,.7)*pow(s,8.)*.09);
      gl_FragColor=vec4(c,1.);${TAIL}}`
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), m); s.frustumCulled = false; s.renderOrder = -10; return s;
}
