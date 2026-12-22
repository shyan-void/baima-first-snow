

const $=s=>document.getElementById(s),loader=$('load'),T=THREE,touch=gameView.mobile;
onerror=(e)=>{loader.style.opacity=1;loader.textContent='无法加载场景，请用支持 WebGL 2 的浏览器打开'};
const V=(...args)=>new T.Vector3(...args),pi=Math.PI,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),smooth=x=>(x=clamp(x,0,1),x*x*(3-2*x));
let seed=74629;const rand=()=>((seed=seed*16807%2147483647)/2147483647),rnd=(a,b)=>a+rand()*(b-a),pick=arr=>arr[Math.floor(arr.length*rand())];
const r=new T.WebGLRenderer({powerPreference:"high-performance",alpha:false,antialias:false}),canvas=r.domElement;
gameView.stage.prepend(canvas);r.autoClear=false;
const scene=new T.Scene,cam=new T.PerspectiveCamera(47,1,.16,325),mirror=cam.clone(),RT=(w,h,opt={})=>new T.WebGLRenderTarget(w,h,opt),wet=RT(512,288,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter}),color=RT(8,8,{depthTexture:new T.DepthTexture(8,8),samples:r.capabilities.isWebGL2?4:0});
function tex(n,fn){let c=document.createElement('canvas');c.width=c.height=n;fn(c.getContext('2d'),n);let t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t}
const noise=tex(512,(q,n)=>{let data=q.createImageData(n,n);for(let k=0;k<n*n*4;k+=4){data.data[k]=rand()*255;data.data[k+1]=rand()*255;data.data[k+2]=rand()*255;data.data[k+3]=255}q.putImageData(data,0,0)});noise.anisotropy=1;
const common=`
${winterShader}
uniform sampler2D noiseMap;
float n(vec2 p){return texture2D(noiseMap,(p+.5)/512.).r;}
float fb(vec2 p){return n(p)*.54+n(p*2.13)*.25+n(p*4.23)*.14+n(p*9.67)*.07;}
vec3 air(vec3 c,vec3 p){
  float d=distance(cameraPosition,p);
  if(twilight>.5)return evening(c,p,d);
  float fog=1.-exp(-.00345*d-.000018*d*d);
  return mix(c,mix(vec3(.669,.749,.865),vec3(.892,.913,.947),smoothstep(88.,265.,d))+.023*smoothstep(5.,26.,p.y),fog);
}
float edge(vec2 p){
 vec2 a=abs(fract(p-.5)-.5)/max(fwidth(p),vec2(.001));
 return 1.-smoothstep(.15,.95,min(a.x,a.y));
}
`;
const uniforms={twilight:winter.dark,poolMap:{value:null},noiseMap:{value:noise},refl:{value:wet.texture},viewSize:{value:new T.Vector2},eyes:{value:cam.position}};
function shader(v,f,options={}){return new T.ShaderMaterial({uniforms,vertexShader:v,fragmentShader:common+f,...options})}

const sky=new T.Mesh(new T.SphereGeometry(282,48,28),shader(`
varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,`
varying vec3 ray;
void main(){
 vec3 d=normalize(ray);vec2 uv=d.xz/(max(d.y,0.)+.18);
 float cloud=(fb(uv*2.5)+.4*fb(uv*7.)-.71);
 float glow=pow(max(0.,dot(d,normalize(vec3(.28,.235,-1.)))),16.);
 vec3 c=mix(vec3(.875,.901,.953),vec3(.462,.552,.689),smoothstep(-.05,.75,d.y+.3*cloud));
 c+=vec3(.137,.105,.071)*glow+.204*cloud*smoothstep(0.,.26,d.y);
 if(twilight>.5)c=nightSky(d,cloud);
 gl_FragColor=vec4(c,1.);}`,{side:T.BackSide,depthWrite:false}));sky.renderOrder=-9;sky.frustumCulled=false;scene.add(sky);
const box=new T.BoxGeometry(),rod=new T.CylinderGeometry(.68,1,1,7,1,true),round=new T.CylinderGeometry(1,1,1,12),sprig=new T.PlaneGeometry(),tmp=new T.Object3D,up=V(0,1,0),batches=new Map(),collide=[];
function batch(geo,col,kind){let id=kind+'_'+geo.id+'_'+Math.floor(tmp.position.z/52);if(!batches.has(id))batches.set(id,{geo,kind,data:[]});tmp.updateMatrix();batches.get(id).data.push(tmp.matrix.clone(),col)}
function B(x,y,z,w,h,l,c,k=0,rot=0){tmp.position.set(x,y,z);tmp.rotation.set(0,rot,0);tmp.scale.set(w,h,l);batch(box,c,k)}
function line(a,b,w,c,k=0,t=round){tmp.position.lerpVectors(a,b,.5);tmp.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize());tmp.scale.set(w,a.distanceTo(b),w);batch(t,c,k)}
function pole(x,z,y,h,w,c){line(V(x,y,z),V(x,y+h,z),w,c)}
const steel=0x414a59,silver=0xabb3c3,stone=0xc0c4ca,black=0x232a35,white=0xeff6ff;
function clip(x,z,w,d){collide.push([x-w/2-.29,x+w/2+.29,z-d/2-.29,z+d/2+.29])}
const vertex=`
varying vec3 p,N,C;varying vec2 st;
#ifdef GLASS
varying vec3 originPane;varying vec2 sizePane;
#endif

void main(){
vec4 world=instanceMatrix*vec4(position,1.);
p=world.xyz;st=uv;C=instanceColor;
mat3 m=mat3(instanceMatrix);
#ifdef GLASS
originPane=instanceMatrix[3].xyz;
sizePane=vec2(max(length(m[0]),length(m[2])),length(m[1]));
#endif

N=normalize(m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
gl_Position=projectionMatrix*viewMatrix*world;
}`;
const fragment=`
varying vec3 p,N,C;varying vec2 st;
#ifdef GLASS
varying vec3 originPane;varying vec2 sizePane;
#endif

uniform sampler2D leaves,twigs;
void main(){
vec3 nor=normalize(N),v=normalize(cameraPosition-p);
vec2 uv=vec2(abs(nor.z)>.5?p.x:p.z,p.y);
vec3 col=C;
float d=distance(cameraPosition,p);
float shade=.738+.242*nor.y+.077*nor.z-.043*nor.x;
float base=smoothstep(.42,3.5,p.y)*.26+.74;
#ifdef PANEL
float seam=edge(uv/vec2(1.12,.85));
float tile=n(floor(uv/vec2(1.12,.85)));
col*=1.+.065*(tile-.5)-seam*.105*(1.-smoothstep(24.,69.,d));
col+=.018*(fb(uv*vec2(6.,.8))-.5)+.022*(n(uv*137.)-.5);
#endif
#ifdef BRICK
vec2 b=uv/vec2(.295,.081);b.x+=.5*mod(floor(b.y),2.);
col+=((n(floor(b))-.5)*.058+edge(b)*.029)*(1.-smoothstep(16.,43.,d))+.033*(fb(uv*vec2(3.,.45))-.5);
col-=.022*edge(uv/vec2(2.1,4.1));
#endif
#ifdef GLASS
${litPane}
vec3 rr=reflect(-v,nor);float fres=pow(1.-abs(dot(v,nor)),3.);
vec2 w=uv+rr.xy*.37;
float level=C.r;
float curtain=smoothstep(.15,.26,level)*(.5+.32*sin(w.x*53.)+.15*sin(w.x*31.));
float frame=min(min(st.x,1.-st.x),min(st.y,1.-st.y));
vec3 inside=C*.41+vec3(.078,.069,.063)*curtain;
float sky=smoothstep(21.,23.,p.y+rr.y*25./max(.08,abs(rr.x)));
float strip=smoothstep(.45,.55,fract((p.z+rr.z*26.)*.37));
float panel=smoothstep(.5,.62,fract((p.y+rr.y*27.)*.23));
vec3 reflection=mix(vec3(.12,.155,.214)+(.041+.083*panel)*strip,vec3(.53,.625,.756),sky);
col=inside+reflection*(.42+.36*fres);
col*=.62+.38*smoothstep(.0,.152,frame);
col*=.81+.19*(1.-smoothstep(.56,1.,st.y));
shade=.93;
#endif
#ifdef TREE
float bark=fb(vec2((p.x+.77*p.z)*52.+sin(4.*p.y)*.46,p.y*4.));
float nearBark=1.-smoothstep(8.,25.,d);
col+=(.108+.089*nearBark)*(bark-.5);
float frost=smoothstep(.055,.45,nor.y+.43*bark-.197);
frost+=nearBark*.31*smoothstep(.61,.79,bark)*max(0.,nor.x*.61+nor.z*.6);
col=mix(col,vec3(.91,.95,1.),min(frost,1.));
shade=.82+.143*nor.y+.106*nor.z-.074*nor.x;
#endif
#ifdef TWIG
vec4 bough=texture2D(twigs,st);
if(bough.a<.36)discard;
col=mix(vec3(.765,.80,.86),bough.rgb,smoothstep(.28,1.,bough.a))*C;
shade=.99;
#endif
#ifdef LEAF
vec4 a=texture2D(leaves,st);
if(a.a<.33)discard;
col=mix(vec3(.776,.815,.89),a.rgb,smoothstep(.3,1.,a.a))*C;shade=1.;
#endif
#ifdef POWDER
shade=.9+.09*nor.y;
col+=.045*(n(p.xz*88.)-.5);
#endif
float dark=.95+.05*smoothstep(1.,21.,p.y)+.023*sin(.173*p.z+.3*p.y);
col*=shade*base*dark;
col*=vec3(.953,.996,1.05);col+=vec3(.021,.033,.062);
gl_FragColor=vec4(air(col,p),1.);}
`;

const P=1,G=2,R=3,S=4,L=5,F=6;
const glass=()=>pick([0x314158,0x465870,0x1a2839,0x202d40,0x54617a,0x2c3645]),terra=()=>pick([0xc97055,0xcc7456,0xbb6048,0xc7684a,0xc8684d]);

const W=960,unit=4,span=W/unit;
function spline(nodes,closed=false){return new T.CatmullRomCurve3(nodes.map(([x,z])=>V(x,0,z)),closed,'centripetal')}
const basins=[
[[-21,34],[-18,26],[-10,21],[-1,19],[7,22],[17,23],[26,22],[34,17],[37,9],[39,-1],[47,-8],[56,-1],[54,8],[49,13],[41,21],[38,34],[35,41],[27,46],[15,44],[3,39],[-6,39],[-16,42],[-21,40]],
[[-20,-18],[-21,-30],[-15,-41],[4,-50],[22,-51],[32,-44],[31,-34],[24,-30],[9,-27],[-2,-25],[-15,-21],[-18,-16]],
[[86,30],[89,16],[101,9],[115,29],[105,54],[93,58],[88,45]]];
let shores=basins.map(a=>spline(a,true).getSpacedPoints(540));
function distanceMap(){
 let c=document.createElement('canvas');c.width=c.height=W;let q=c.getContext('2d');q.translate(W/2,W/2);q.scale(unit,unit);
 for(let outline of shores){q.beginPath();for(let a of outline)q.lineTo(a.x,a.z);q.closePath();q.fill()}
 let m=q.getImageData(0,0,W,W).data,map=new Float32Array(W*W);
 map.fill(400);
 for(let i=W+1;i<map.length-W-1;i++){let a=4*i+3;
 if((m[a]>127)!==(m[a-4]>127)||(m[a]>127)!==(m[a-W*4]>127))map[i]=.1;
 map[i]=Math.min(map[i],map[i-1]+1,map[i-W]+1,map[i-W-1]+1.414,map[i-W+1]+1.414)}
 for(let i=map.length-W-2;i>W;i--)map[i]=Math.min(map[i],map[i+1]+1,map[i+W]+1,map[i+W+1]+1.414,map[i+W-1]+1.414);
 for(let i=0;i<map.length;i++)map[i]*=(m[i*4+3]>127?-1:1)/unit;
 return map
}
const distances=distanceMap();
function dist(x,z){
 const u=clamp(x*unit+W*.5-.5,2,W-3),v=clamp(z*unit+W*.5-.5,2,W-3),a=u|0,b=v|0,d=u-a,e=v-b,i=a+b*W;
 return (1-e)*(distances[i]*(1-d)+distances[i+1]*d)+e*(distances[i+W]*(1-d)+distances[i+W+1]*d)
}
function road(z){return -34.8+3.6*Math.sin(z*.029+.98)+3.2*smooth((z+41)/37)}
const fixed=(x,z)=>Math.sin(.39*x+.21*z)*Math.cos(.53*z-.26*x);
function bank(x,z,d=dist(x,z)){
 let edge=d+.092*Math.sin(x*3.77+z*4.1)+.12*fixed(x*2,z*2);
 let h=-.29+.95*smooth((edge+.55)/2.42)+.115*smooth(edge/6.2)+.023*Math.sin(x*.25+z*.16)+.035*fixed(x,z)+.014*fixed(x*3,z*3);
 h+=smooth((x-30)/16)*smooth(d/15)*(.61+.84*Math.cos(x*.154+z*.063)+.32*Math.sin(z*.146));
 h+=smooth((z-53)/14)*smooth(d/15)*.32*Math.sin(.15*x+.042*z);
 let a=Math.abs(x-road(z));
 let v=smooth((a-4.52)/1.1);
 h=h*v+(1-v)*(.669+.018*smooth(a-3.7));
 if(x>15&&x<22&&z>55&&z<85){let sc=smooth((3.32-Math.abs(x-18.5))/2)*smooth((15.-Math.abs(z-70))/3);h+=sc*(.805-h)}
 return h
}
const terrain=new T.BufferGeometry(),pos=[],idx=[],D=[],N=365,M=546;
for(let j=0;j<=M;j++)for(let i=0;i<=N;i++){
 const x=-57+.4*i,z=-103+.4*j,d=dist(x,z);let a=pos.length/3;
 pos.push(x,bank(x,z,d),z);D.push(d);
 if(i&&j)idx.push(a-N-2,a-1,a,a,a-N-1,a-N-2)
}
function outer(x,z,x1,z1){
 let i=pos.length/3;pos.push(x,.57,z,x1,.57,z,x1,.57,z1,x,.57,z1);D.push(28,28,28,28);idx.push(i,i+2,i+1,i,i+3,i+2)
}
outer(-320,-320,320,-102.62);outer(-320,115.11,320,320);outer(-320,-103,-56.98,115.4);outer(88.92,-103,320,115.4);
terrain.setAttribute('position',new T.Float32BufferAttribute(pos,3));terrain.setAttribute('shore',new T.Float32BufferAttribute(D,1));terrain.setIndex(idx);terrain.computeVertexNormals();
pos.length=idx.length=D.length=0;
const stains=tex(1536,(q,n)=>{q.fillStyle='white';q.fillRect(0,0,n,n)});stains.flipY=false;
function stain(x,z,w,h,a){
 if(Math.abs(x)>99||Math.abs(z)>99)return;let q=stains.image.getContext('2d');
 q.save();q.translate(768+x*7.68,768+z*7.68);q.scale(w*7.68,h*7.68);
 let g=q.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'rgba(0,0,0,'+a+')');g.addColorStop(.45,'rgba(0,0,0,'+a*.43+')');g.addColorStop(1,'rgba(0,0,0,0)');q.fillStyle=g;q.fillRect(-1,-1,2,2);q.restore()
}
const trackSize=touch?3072:4096;
let footprints=tex(trackSize,(q,n)=>{q.fillStyle='black';q.fillRect(0,0,n,n);q.translate(n/2,n*.375);q.scale(n/128,n/128)});
footprints.flipY=false;footprints.anisotropy=4;
const ink=footprints.image.getContext('2d');
function print(q,x,z,angle,s,alpha){
 q.save();q.translate(x,z);q.rotate(angle);q.scale(s,s);q.fillStyle='white';
 q.globalAlpha=alpha*.154;q.beginPath();q.ellipse(0,0,.122,.209,0,0,2*pi);q.fill();
 q.globalAlpha=alpha;q.beginPath();q.roundRect?q.roundRect(-.061,-.148,.122,.182,[.055,.055,.036,.036]):q.ellipse(0,-.057,.061,.091,0,0,pi*2);q.fill();q.beginPath();q.roundRect?q.roundRect(-.049,.046,.098,.104,.029):q.ellipse(0,.098,.049,.052,0,0,pi*2);q.fill();q.restore()
}
function path(nodes,power=1,weight=1){
 let curve=spline(nodes),arr=curve.getSpacedPoints(Math.ceil(curve.getLength()/.39));
 if(power>.67){
 ink.globalAlpha=power*.45;ink.lineJoin='round';ink.lineCap='round';ink.lineWidth=weight*.31;ink.strokeStyle='#97a2b5';ink.beginPath();for(let p of arr)ink.lineTo(p.x+rnd(-.063,.063),p.z+rnd(-.063,.063));ink.stroke();ink.globalAlpha=1;
 }
 for(let k=1;k<arr.length;k++){
 let p=arr[k],l=arr[k-1],a=Math.atan2(p.x-l.x,l.z-p.z),s=k%2?1:-1;
 if(dist(p.x,p.z)<.34)continue;
 for(let j=0;j<(power>.68?5:1);j++){
 let shift=(s*.075+rnd(-.119,.119))*weight;
 print(ink,p.x+Math.cos(a)*shift+rnd(-.06,.06),p.z+Math.sin(a)*shift+rnd(-.095,.095),a+rnd(-.36,.36),rnd(1.,1.56)*weight,power*rnd(.56,1.))
 }}
}
const shapes=[
[[-27,-9],[-24,-7],[-19,-9],[-16,-8],[-17,-6],[-21,-6],[-20,-5],[-17,-4],[-13,-9],[-9,-10],[-7,-7],[-4,-6],[0,-7],[-2,-3],[-8,-2],[-13,-2],[-12,1],[-17,1],[-16,-3],[-14,-4]],
[[-1,-6],[3,-7],[6,-6],[6,-8],[4,-8],[6,-9],[9,-8],[8,-6],[7,-5],[9,-4],[8,-2],[6,-2],[4,0],[7,0],[10,3],[8,6],[5,4],[4,1],[2,0],[3,-2],[6,-3],[4,-5],[2,-4],[1,-6]],
[[14,-4],[11,-1],[14,1],[18,0],[20,3],[16,4],[15,1]],
[[-4,5],[-6,3],[-9,4],[-7,7],[-4,7],[-6,10],[-3,11],[-1,8],[-4,5]],
[[21,7],[19,5],[21,4],[23,6],[24,10],[21,10],[20,8],[21,7]],
[[21,0],[23,-3],[25,-2],[22,-2],[22,0]],
[[2,-15],[5,-16],[10,-17],[15,-14],[17,-10],[16,-9],[13,-12],[15,-14],[19,-14],[21,-12],[24,-9],[22,-9],[20,-13]],
[[-23,-21],[-20,-17],[-16,-15],[-9,-16],[-4,-19],[1,-19],[3,-21],[6,-19],[10,-20],[16,-24]],
[[26,-16],[28,-13],[31,-14],[30,-12],[29,-9]]
];
shapes.forEach((s,i)=>path(s,i===7?.71:1,i===1?1.17:.96));
for(let j=0;j<61;j++){
 let a=pick(shapes),b=pick(shapes),p=pick(a),q=pick(b);if(p===q)continue;
 path([p,[(p[0]+q[0])*.5+rnd(-4,4),(p[1]+q[1])*.5+rnd(-4,4)],q],rnd(.18,.5),rnd(.79,1.24))
}
path([[-24,4],[-19,3],[-13,8],[-5,14],[6,10],[13,9],[25,4],[32,0]],.51);
path([[-25,17],[-22,12],[-21,2],[-25,-8],[-25,-25],[-22,-33],[-23,-44],[-31,-58]],.89,1.29);
path([[-2,63],[4,69],[10,70],[17,70]],.55,1.08);
path([[2,65],[6,67],[8,63],[8,68],[13,70],[8,71],[8,76],[6,72],[2,74],[5,69],[2,65]],.54);
path([[-24,51],[-11,49],[-3,52],[2,60],[14,63],[18,70]],.61);
path([[-20,48],[-17,49],[-4,49],[11,48],[28,51],[42,43],[49,33]],.46);
path([[-24,-41],[-17,-47],[-3,-53],[13,-56],[24,-56],[36,-46],[39,-35],[31,-27],[16,-24]],.64);

const personal=tex(1024,(q,n)=>{q.fillStyle='black';q.fillRect(0,0,n,n);q.translate(n/2,n/2);q.scale(n/160,n/160)});personal.flipY=false;personal.anisotropy=2;
const marks=Array.from({length:22},()=>new T.Vector4(-500,-500,0,1));uniforms.solestep={value:marks};let feet=1,stepCount=0;
function step(p,dx,dz){
 const l=Math.hypot(dx,dz);
 let a=Math.atan2(dx,-dz);
 if(Math.abs(road(p.z)-p.x)>4.93&&dist(p.x,p.z)>.54){
 feet*=-1;
 let x=p.x-.25*dx/l+Math.cos(a)*feet*.115,z=p.z-.25*dz/l+Math.sin(a)*feet*.115;
 marks[stepCount%marks.length].set(x,z,Math.sin(a+.11*feet),Math.cos(a+.11*feet));let q=personal.image.getContext('2d');
 print(q,x,z,a+.11*feet,1.41,.65);personal.needsUpdate=true;stepCount++
 }

}
function monoTracks(){
 let n=footprints.image.width,red=new Uint8Array(n*n);
 for(let row=0;row<n;row+=128){
 let a=ink.getImageData(0,row,n,128).data;
 for(let i=0;i<n*128;i++)red[row*n+i]=a[i*4]
 }
 footprints.image.width=footprints.image.height=1;
 const t=new T.DataTexture(red,n,n,T.RedFormat);
 t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=4;t.needsUpdate=true;return t
}
Object.assign(uniforms,{foot:{value:monoTracks()},myFoot:{value:personal},stains:{value:stains},clock:{value:0},zMap:{value:color.depthTexture}});
const groundMat=shader(`
 attribute float shore;varying vec3 p,N;varying float dEdge;
 void main(){N=normal;p=position;dEdge=shore;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,`
 varying vec3 p,N;varying float dEdge;
 uniform sampler2D foot,myFoot,stains;uniform vec4 solestep[22];
 float band(float dist,float rad){float f=max(.005,fwidth(dist)*.74);return 1.-smoothstep(rad-f,rad+f,abs(dist));}
 float depression(vec2 tex){
 vec2 f=(tex-.5)*1.25+vec2(.5,.375);float step0=texture2D(foot,clamp(f,.001,.999)).r;
 return max(step0,texture2D(myFoot,tex).r*.89);}
float rect(vec2 p,vec2 halfsize,float radius){
 vec2 q=abs(p)-halfsize+radius;return length(max(q,0.))+min(max(q.x,q.y),.0)-radius;
}
 void main(){
 if(cameraPosition.y<0.&&p.y<0.)discard;
 vec2 u=p.xz;float x=p.x,z=p.z;
 vec3 nor=normalize(N);
 float d=distance(cameraPosition,p);
 vec3 view=normalize(cameraPosition-p);
 float road=-34.8+3.6*sin(z*.029+.98)+3.2*smoothstep(-41.,-4.,z);
 float w=abs(x-road);
 float n0=fb(u*.205),n1=fb(u*3.1),n2=n(u*14.3),n3=n(u*93.);
 float grain=n2*.28+n3*.51+n1*.21-.5;
 float macro=(fb(u*.081)-.5);
 float grit=(n1-.5)*.41+(n2-.5)*.32+.32*(n0-.5);
 float ao=texture2D(stains,u/200.+.5).r;
 if(max(abs(x),abs(z))>99.)ao=.96;
 float bright=clamp(dot(nor,normalize(vec3(.33,.61,-.7))),.0,1.);
 vec3 ice=vec3(.83,.875,.937)+.24*(bright-.6)+grain*.115+.073*macro+.036*(n0-.5);
 ice+=vec3(.058,.042,.024)*smoothstep(.62,.89,bright);
 ice*=1.-.065*(1.-smoothstep(.15,1.65,dEdge));
 float field=smoothstep(23.,38.,x)*(1.-smoothstep(34.,54.,z))+smoothstep(55.,73.,z)*(1.-smoothstep(0.,19.,x-20.));
 float rim=(1.-smoothstep(-.3,.81,dEdge))*.85;
 float dirt=smoothstep(.61,.87,.235*field+rim*.49+.84*grit+.27+n3*.14);
 dirt=max(dirt,smoothstep(.0,.14,.044+grit*.26-p.y));
 ice=mix(ice,vec3(.245,.248,.26)+grain*.31,dirt*.87);
 float path=abs(x-(road+8.4+1.6*sin(z*.24+.35)));
 ice=mix(ice,vec3(.34,.39,.447)+grain*.26,(1.-smoothstep(.12,.39,path-grit))*(1.-smoothstep(29.,42.,abs(z)))*.55);
 if(abs(x)<79.&&abs(z)<79.){
 vec2 st=(u+.017*(texture2D(noiseMap,u*.2).rg-.5))/160.+.5;
 float cavity=depression(st);
 float at=depression(st+vec2(.00016,-.00024));
 float front=depression(st-vec2(.00016,-.00024));
 float depth=smoothstep(.043,.81,cavity+grit*cavity*.38);
 ice=mix(ice,vec3(.19,.218,.262)+.28*n2+.26*grain,depth*.87);
 ice+=.259*(at-front)+.077*(max(front,at)-cavity);
 if(d<15.){
 for(int i=0;i<22;i++){
 vec4 a=solestep[i];
 vec2 du=u-a.xy;
 if(dot(du,du)<.06){
 vec2 q=vec2(dot(du,a.wz),dot(du,vec2(-a.z,a.w)));
 float dst=min(rect(q-vec2(0.,-.058),vec2(.062,.102),.052),rect(q-vec2(0.,.096),vec2(.054,.057),.029))+.012*(n(u*158.)-.5);
 float w2=.006+.001*d;
 float comp=1.-smoothstep(-w2,w2,dst);
 float tread=smoothstep(.36,.62,fract((q.y+abs(q.x)*.47)*29.));
 vec3 packed=vec3(.335,.407,.512)+.095*grain+.052*tread+.083*(q.x*8.-q.y*3.);
 float crust=smoothstep(-.01,.005,dst)*(1.-smoothstep(.009,.042,dst));
 ice=mix(ice,packed,.872*comp)+crust*(.03+q.x*.65+grain*.32);
 }
 }
 }

 }
 float lane=1.-smoothstep(4.1,4.33,w+grit*.85);
 if(w<4.82){
 vec3 asphalt=vec3(.13,.168,.23)+.21*grain+.1*macro;
 float dash=band(w,.072)*band(mod(z+2.5,5.)-2.5,.94);
 asphalt=mix(asphalt,vec3(.775,.803,.835),dash*.83+band(w-3.91,.056)*.9);
 asphalt+=.086*pow(1.-abs(view.y),3.);
 ice=mix(ice,asphalt,lane);
 }
 if(p.y<.04)ice=mix(ice,vec3(.079,.121,.156),1.-smoothstep(-.04,.04,p.y));
 ice*=.19+.81*ao;
 gl_FragColor=vec4(air(ice,p),1.);
 }`);
scene.add(new T.Mesh(terrain,groundMat));
const waterScene=new T.Scene;
const waterMat=shader(`varying vec3 p;varying float dep;
void main(){p=position;vec4 v=viewMatrix*vec4(p,1.);dep=-v.z;gl_Position=projectionMatrix*v;}`,`
uniform float clock;
uniform vec2 viewSize;
uniform sampler2D refl,zMap;
varying vec3 p;varying float dep;
float drop(vec2 p,float t){
 vec2 a=floor(p),h=texture2D(noiseMap,(a+.5)/512.).rg;
 vec2 dir=fract(p)-.23-.54*h;
 float cycle=fract((t*.56+h.x*9.)*.5)*2.;
 float x=length(dir)-cycle*.29;
 return sin(x*104.)*exp(-abs(x)*31.)*smoothstep(.0,.14,cycle)*(1.-smoothstep(.28,1.,cycle));
}
void main(){
 vec2 sc=gl_FragCoord.xy/viewSize;
 float land=52./(325.-texture2D(zMap,sc).r*324.84);
 if(land+0.002<dep)discard;
 vec3 v=normalize(cameraPosition-p);
 vec2 u=p.xz;float d=length(cameraPosition-p);
 float t=clock;
 vec2 wind=u*vec2(1.26,3.5)+vec2(.37,.29)*t;
 vec2 big=texture2D(noiseMap,wind/512.).rg-.5;
 vec2 fine=texture2D(noiseMap,(u*vec2(4.8,18.5)+vec2(-.62,1.39)*t)/512.).gr-.5;
 vec2 wisps=texture2D(noiseMap,(u*vec2(12.3,41.)+vec2(.97,-1.43)*t)/512.).gr-.5;
 float ring=.49*drop(u*1.69,t)*(1.-smoothstep(7.,37.,d));
 vec2 slope=.42*big+.66*fine+.28*wisps+.39*ring;
 vec2 uv=vec2(sc.x,1.-sc.y);
 vec2 delta=(vec2(.011,.028)*slope)*(1.-.62*smoothstep(14.,87.,d));
 vec3 reflected=texture2D(refl,clamp(uv+delta,.002,.998),.72).rgb;
 float edge=max(.0,(land-dep)*abs(v.y));
 float f=pow(1.-max(0.,dot(v,normalize(vec3(slope.x*.078,1.,slope.y*.061)))),3.);
 vec3 base=vec3(.033,.109,.194)+.05*fb(u*.72)+.038*slope.y;
 float percent=.139+.66*f;
 vec3 col=mix(base,reflected,percent);
 if(twilight>.5)emission+=max(reflected-vec3(.23,.30,.43),vec3(0.))*vec3(.77,.57,.27)*(.46+percent);
 col+=vec3(.036,.046,.055)*slope.y+.073*ring;
 col+=vec3(.103,.089,.070)*pow(max(.0,dot(reflect(-v,normalize(vec3(slope.x*.11,1.,slope.y*.09))),normalize(vec3(.32,.19,-1.)))),27.);
 col*=.71+.29*smoothstep(.0,.23,edge);
 float jagged=n(u*29.)*.041+fb(u*3.8)*.046;
 col=mix(col,vec3(.71,.785,.855),.7*(1.-smoothstep(jagged*.32,jagged*.83,edge)));
 gl_FragColor=vec4(air(col,p),1.);}
`,{depthTest:false,depthWrite:false});
for(let shape of basins){
 let x=shape.map(a=>a[0]),z=shape.map(a=>a[1]);
 let geo=new T.PlaneGeometry(Math.max(...x)-Math.min(...x)+8,Math.max(...z)-Math.min(...z)+8);
 geo.rotateX(-pi/2);geo.translate((Math.max(...x)+Math.min(...x))*.5,0,(Math.max(...z)+Math.min(...z))*.5);
 waterScene.add(new T.Mesh(geo,waterMat))
}


// 楼群采用航拍可见的外轮廓
function apartments(x,z,length,storeys,front=1){
 const height=storeys*3.48+1.55;
 B(x,height*.5,z,16,height,length,0xc4c7cc,P);
 B(x,height+.08,z,16.2,.22,length+.22,white,S);
 for(let i=0;i<3;i++){
 B(x+3,height+.78,z+length*(-.35+.32*i),4.4,1.51,4.25,0xb3b7c1,P);
 B(x+3,height+1.58,z+length*(-.35+.32*i),4.6,.16,4.38,white,S)}
 for(let k=0;k<storeys;k++){
 let y=2.35+k*3.48,a=x+8.1;
 B(a,y,z,.33,2.76,length-3,0x293040,G);
 if(!front){
 B(a+.21,y-.94,z,.26,.71,length-3.4,0x526074,P);B(a+.41,y-.53,z,.24,.061,length-3.4,0xb5c3d4);
 for(let q=-length*.5+2;q<length*.5-2;q+=3.64){B(a+.3,y+.21,z+q,.14,1.91,1.78,glass(),G);B(a+.38,y+.21,z+q-.83,.17,1.91,.27,0x6b7080)}
 }
 B(a+.24,y-1.41,z,.63,.31,length-3,0xbfc6cd,P);
 B(a+.25,y-1.24,z,.66,.052,length-3,white,S);
 if(front){
 for(let b=-length*.5+3;b<length*.5-2;b+=3.8){
 B(a+.288,y,z+b,.19,2.82,3.17,0xc67a66,P);
 B(a+.44,y+.2,z+b,.2,1.91,2.2,glass(),G);B(a+.56,y+.2,z+b+.42,.12,1.91,.091,steel)
 }}else for(let b=-length*.5+3;b<length*.5-2;b+=2.95)B(a+.41,y,z+b,.4,2.79,.18,0x6c727b);
 for(let f of [-1,1]){
 let zz=z+f*(.5*length+.08);
 B(x+3.6,y,zz,1.4,1.7,.15,steel,G);if(front)B(x-6.6,y,zz,1.07,1.7,.15,steel,G)}
 }
 for(let k=-1;k<=1;k+=2)B(x+8.46,height*.5,z+k*(length/2-1.02),.98,height,2.42,stone,P)
}
apartments(-53,-74,62,8,0);apartments(-76,-48,51,8,1);apartments(-57,-137,47,7,1);
function academic(x,z,w,d,h,pattern){
 B(x,h/2,z,w,h,d,0xb05d42,R);
 B(x,h*.215,z+d*.5,w-.7,h*.43,.32,0xbac3ce,P);
 B(x,h+.1,z,w+.21,.24,d+.26,white,S);
 for(let k of [-1,1])B(x+w*.31*k,h+.59,z+2,7.8,1.2,4,0xb6bdc5,P);
 for(let j=0;j<5;j++){
 let y=2.62+j*(h-.3)/5;
 for(let i=-w*.5+2.3;i<w*.5-1.7;i+=2.17){
 B(x+i,y,z+d*.5+.21,j<2?1.45:1.1,h*.123,.21,glass(),G);
 B(x+i,y+.33,z+d*.5+.335,j<2?1.42:1.12,.077,.075,steel);if(j>=2)B(x+i+.75,y,z+d*.5+.43,.137,h*.17,.83,0x9b4636,R);else B(x+i+.954,y,z+d*.5+.31,.33,h*.2,.45,stone,P)}
 for(let s of [-1,1]){
 B(x+s*(w*.5+.07),y,z+2,.18,2.18,d-6.,0x293748,G);
 for(let i=-d*.5+6;i<d*.5-2;i+=2.27)B(x+s*(w*.5+.18),y,z+i,.37,2.78,.48,0xb45c4b,R)}
 }
 if(pattern){
 let t=z+d/2;
 B(x-4,h*.634,t+.41,w*.66,h*.405,1.38,0x263240,G);
 for(let k=0;k<w*.66;k+=.62)B(x-4-w*.33+k,h*.634,t+1.43,.12,h*.45,.82,0x223046);
 for(let k of [-1,1])B(x-4+w*.33*k,h*.634,t+.46,.59,h*.46,2.31,0xc6cbd3,P)
 }else{
 B(x-6,h*.53,z+d/2+.48,w*.63,2.27,.47,0x273343,G);for(let k=0;k<17;k++)B(x-18.34+k*1.52,h*.53,z+d/2+.77,.083,2.29,.23,0x323745);
 B(x+w*.28,h*.23,z+d/2+.41,9,h*.46,.72,0x212735,G);
 for(let k=0;k<3;k++)B(x+w*.28+k*4-4,h*.23,z+d/2+.94,.55,h*.46,.52,stone,P)
 }
}
academic(3,-103,41,20,21,false);academic(41,-120,24,59,21,true);academic(8,-147,52,20,21,true);
academic(-93,-137,25,35,22,false);academic(2,-186,67,23,22,false);
B(20.2,5.8,-94,32,1.14,4.82,stone,P);B(20.2,6.5,-94,32,.32,4.93,white,S);
for(let a=0;a<5;a++)B(13+a*5.4,3.1,-94,.5,5.44,1.,0x9ca3ac,P);
// 远处的起伏山线
for(let k=0;k<3;k++){
 let a=[],b=[];
 for(let i=0;i<=240;i++){
 let p=2*pi*i/240,dist=200+k*22,H=(7+4*Math.cos(7*p+2*k)+2*Math.sin(18*p)+1.23*Math.cos(41*p)+k*3.9)*(.86-.4*Math.cos(p));
 for(let h of [-20,H])a.push(Math.sin(p)*dist,h,Math.cos(p)*dist);
 if(i)b.push(i*2-2,i*2-1,i*2,i*2-1,i*2,i*2+1)}
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(a,3));geo.setIndex(b);
 let mat=shader(`varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,`varying vec3 p;void main(){gl_FragColor=vec4(air(vec3(.452,.547,.655)+.024*fb(p.xz*.4),p),1.);}`,{side:T.DoubleSide});
 scene.add(new T.Mesh(geo,mat))
}
const branches=tex(512,(q,n)=>{
q.lineCap='round';function branch(x,y,a,l,w,depth){
 let b=x+Math.cos(a)*l,h=y+Math.sin(a)*l;
 q.beginPath();q.moveTo(x,y);q.lineTo(b,h);q.strokeStyle='#655e60';q.lineWidth=w;q.stroke();
 if(rand()>.13){q.beginPath();q.moveTo(x,y-w*.4);q.lineTo(b,h-w*.4);q.strokeStyle=pick(['#f1f5ff','#dbe5f5','#c3cee2']);q.lineWidth=w*.87+.85;q.stroke()}
 if(depth>0){for(let s of [-1,0,1]){let u=rnd(.52,1);
 branch(x+(b-x)*u,y+(h-y)*u,a+s*rnd(.28,1.13)+rnd(-.25,.25),l*rnd(.54,.86),w*.67,depth-1)}}
 else{for(let i=0;i<6;i++){
 let k=rnd(1,5);q.fillStyle=pick(['#f4f6ff','#e6ecff','#d1d9ed','#d3def1']);q.beginPath();q.ellipse(b+rnd(-7,7),h+rnd(-7,6),k*1.28,k*.74,rnd(-1,1),0,pi*2);q.fill()}}
}
for(let i=-3;i<=3;i++)branch(256,476,-pi*.5+i*.31,rnd(94,155),5.5,4);
q.clearRect(0,0,512,2);q.clearRect(0,510,512,2);q.clearRect(0,0,2,512);q.clearRect(510,0,2,512)
});
uniforms.leaves={value:branches};
const twigs=tex(768,(q,n)=>{
q.lineCap='round';
function grow(x,y,a,len,w,i){
 let b=x+Math.sin(a)*len,h=y-Math.cos(a)*len;
 let m=.5*(x+b)+rnd(-1,1)*len*.093,g=.5*(y+h)+rnd(-1,1)*len*.092;
 function stroke(offset,col,width){q.strokeStyle=col;q.lineWidth=width;q.beginPath();q.moveTo(x,y+offset);q.lineTo(m,g+offset);q.lineTo(b,h+offset);q.stroke()}
 stroke(0,pick(['#575255','#524d52','#685f62']),w);
 if(rand()>.17)stroke(-w*.67,pick(['#fdfdff','#dfeafa','#f6faff']),w*1.17+.45);
 if(i===0)return;
 let count=i>2?4:3;
 for(let t=0;t<count;t++){
 let u=(t+1)/count,an=t===count-1?a*.78+rnd(-.19,.19):a+(t%2===0?-1:1)*rnd(.29,.94);
 grow(x+(b-x)*u,y+(h-y)*u,an,len*rnd(.49,.74),w*.6,i-1)
 }
}
for(let j=-1;j<=1;j++)grow(n*.5,n-19,j*.25+rnd(-.09,.09),rnd(175,242),5.6,4);
q.clearRect(0,0,n,3);q.clearRect(0,0,2,n);q.clearRect(n-2,0,2,n)
});uniforms.twigs={value:twigs};
function crown(b,dir,s,light){
 let tangent=dir.clone().add(V(rnd(-.5,.5),.37,rnd(-.5,.5))).normalize();
 tmp.position.copy(b).addScaledVector(tangent,s*.43);
 tmp.quaternion.setFromUnitVectors(up,tangent);tmp.rotateY(rand()*pi);
 tmp.scale.set(s*.92,s,1);batch(sprig,light,7)
}
function leaves(x,y,z,w,h,c,pitch=0){tmp.position.set(x,y,z);tmp.rotation.set(pitch,rand()*pi*2,rnd(-.53,.53),'YXZ');tmp.scale.set(w,h,1);batch(sprig,c,L)}
const shoreTrunk=new T.CylinderGeometry(.72,1,1,14,12,false);
{
 const pos=shoreTrunk.attributes.position;
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i)+.5,z=pos.getZ(i),angle=Math.atan2(x,z);
  const flare=Math.exp(-y*12)*(.48+.19*Math.cos(5*angle))+.244*Math.pow(y,10);
  const r=1+flare+.047*Math.cos(angle*3+y*4)+.034*Math.sin(6*angle-y*8);
  pos.setXYZ(i,x*r+.39*Math.sin(5.9*y)*Math.sin(pi*y),y-.5,z*r-.33*Math.sin(pi*y))
 }
 shoreTrunk.computeVertexNormals()
}
const crust=new T.SphereGeometry(1,10,6);
function snowPatch(x,y,z,a,b,c,angle){
 tmp.position.set(x,y,z);tmp.rotation.set(0,angle,0);tmp.scale.set(a,b,c);batch(crust,0xf5f9ff,S)
}
function tree(x,z,size,slender,detail=true){
let foot=bank(x,z),u=rnd(-.22,.22),v=rnd(-.16,.16),origin=V(x,foot-.085,z),base=origin.clone().add(V(u,1.68*size,v)),bark=pick([0x544942,0x594f4a,0x514744,0x403c38]);
stain(x,z,1.6*size,1.8*size,.31);stain(x,z,.43,.4,.54);clip(x,z,.23,.28);
const closeTree=!slender&&detail;
line(origin,base,.084*size,bark,F,closeTree?shoreTrunk:rod);
if(closeTree){
 for(let j=0;j<5;j++){
  let phi=j*2.4+x, r=(.17+.06*Math.cos(j*13.4+z))*size;
  let a=x+r*Math.sin(phi),b=z+r*Math.cos(phi),h=bank(a,b);
  line(origin.clone().lerp(base,.16),V(a,h-.028,b),.046*size,bark,F,rod);
  snowPatch(a,h-.043,b,.16*size,.084*size,.204*size,phi)
 }
}
function limb(p,dir,len,w,n){
 let a=p.clone().addScaledVector(dir,len*.5).add(V(rnd(-.11,.11)*len,0,rnd(-.1,.1)*len));
 let b=p.clone().addScaledVector(dir,len);
 line(p,a,w,bark,F,rod);
 line(a,b,w*.77,bark,F,rod);
 if(n>0){
 let k=3;
 for(let i=0;i<k;i++){let phi=rnd(0,pi*2),unit=slender?.48:1.04,child=V(Math.cos(phi)*unit,rnd(-.22,.84),Math.sin(phi)*unit).addScaledVector(dir,1.19).normalize();
 if(child.y<.06)child.y+=.41;
 limb(i===1?a:b,child,len*rnd(.56,.82),w*.51,n-1)}
 }else{
 let l=(slender?1.12:1.45)*rnd(.71,1.36)*size;
 if(!slender||rand()<.45)crown(b,dir,l,slender?0xe1e4f1:0xffffff);
 if(!slender&&rand()<.46)leaves(b.x,b.y+l*.16,b.z,l*.67,l*.78,0xffffff,rnd(-.8,.8))
 }
}
let num=slender?4:6;
for(let i=0;i<num;i++){
 let phi=2*pi*i/num+rnd(-.33,.33),ang=(slender?.285:.85)*rnd(.58,1.3);
 let direction=V(Math.sin(ang)*Math.sin(phi),Math.cos(ang),Math.cos(phi)*Math.sin(ang));
 let join=closeTree?origin.clone().lerp(base,1-.062*i-.018*Math.sin(i*2.47)):base;
 if(closeTree&&i>0)join.x+=.031*size*Math.sin((1-.062*i)*5.9);
 limb(join,direction,rnd(1.05,1.63)*size,(closeTree&&i<2?.052:.043)*size,detail?2:1)
}
if(slender){for(let a=0;a<3;a++){
let phi=a*2*pi/3;
line(V(x+.67*Math.sin(phi),foot,z+.67*Math.cos(phi)),origin.clone().lerp(base,.82),.029,0x846950);
}
pole(x+.82*u,z+.82*v,foot+1.29*size,.12,.083,0x324848)}
}
function shrubs(x,z,l,w,h){
 stain(x,z,w*.97,l*.87,.49);
 for(let i=0;i<l*w*4;i++){
 let a=x+rnd(-.4,.4)*w,b=z+rnd(-.5,.5)*l,hh=h*rnd(.65,1.1),f=bank(a,b);
 leaves(a,f+hh*.4,b,.89,hh*1.26,pick([0x666772,0x898d9c,0x9899ad]),rnd(-.6,.6));
 leaves(a,f+hh*.83,b,.93,hh*1.31,pick([0xeaf1fd,0xdfe9fb,0xffffff]),rnd(.8,1.72))
 }
}

for(let z=-94;z<106;z+=7.5){
 let x=road(z);
 tree(x+5.62,z,rnd(.83,1.29),true,Math.abs(z)<70);
 if(z>-43)tree(x-5.37,z+.45,rnd(.89,1.25),true,false);
}
for(let z=-91;z<102;z+=22.5){
 let x=road(z)+4.65;
 pole(x,z,.68,6.2,.068,steel);pole(x,z,.68,.76,.101,black);stain(x,z,1,1,.42);clip(x,z,.17,.17);
 line(V(x,6.85,z),V(x-1.81,7.17,z),.055,steel);
 winter.lamp(x-1.86,7.07,z);
 B(x-1.86,7.16,z,1.19,.11,.33,steel);B(x-1.86,7.24,z,1.19,.047,.35,white,S);
 for(let k of [-1,1]){
 B(x+.31*k,4.86,z,.5,1.57,.038,0x964343);
 B(x+.31*k,4.18,z,.5,.24,.046,0xe7d5b7);
 B(x+.31*k,5.7,z,.64,.047,.07,silver)
 }
}
for(let i=0;i<38;i++){
 let x=rnd(-27,52),z=rnd(-83,-63);
 tree(x,z,rnd(.89,1.73),false,false)
}
for(let i=0;i<37;i++){
 let phi=rnd(-.2,2.45),x=56+Math.sin(phi)*rnd(2.,11.),z=18+Math.cos(phi)*rnd(7.,17.);
 if(dist(x,z)>1.3)tree(x,z,rnd(.57,1.4),false,false)
}
for(let [x,z,s] of [[-21,-16,1.25],[-23,27,1.1],[-22,46,1.1],[-14,51,.85],[36,-31,1.26],[38,-38,.74],[32,-50,1.17],[23,-55,1.28],[-15,-47,1.14],[-8,-50,.83],[3,-54,1.1],[48,8,1.1],[34,47,1.01],[49,58,.89],[45,51,1.42],[52,66,1.35],[56,76,1.03],[-3,91,1.1],[9,99,.89],[36,94,1.15],[13,54,.96],[8,50,1.02]]){
 if(dist(x,z)>1.35)tree(x,z,s,false)
}
for(let [x,z,l,w] of [[38,-31,3,3],[20,-55,6,6],[-14,-46,5,3],[-5,-52,3,4],[48,24,9,8],[55,27,11,7],[60,12,8,4],[35,48,3,3],[-22,46,3,2]]){
 shrubs(x,z,l,w,.89)
}

for(let z=-85;z<43;z+=6.9){
 let x=-41.+1.4*Math.sin(z*.25);
 tree(x,z,rnd(.85,1.4),false,false);
 if(z<-37)shrubs(x,z,4,1.6,.75)
}
for(let i=0;i<8;i++){
 let x=-22+i*8.2;
 shrubs(x,-82,4.1,5.2,.86);
}
for(let [x,z,s] of [[-20,47.5,1.3],[-21.5,49.1,.98],[37.2,40.1,1.11],[48,41,1.27],[44.2,47.1,1.16],[41.9,45.1,1.52],[-11,51.2,1.13],[35,-43,1.6],[-21,-37,1.46]]){
 if(dist(x,z)>1.)tree(x,z,s,false)
}


// 冬季岸边的细芦苇，宽度按真实世界尺度衰减
let rx=[],rc=[],ri=[];
function stem(x,y,z,h,w,dx,dz,c){
 let i=rx.length/3,col=new T.Color().setHex(c,T.LinearSRGBColorSpace);
 for(let t of [0,.62,1]){
 let a=t*t,xx=x+dx*a,zz=z+dz*a;
 for(let s of [-1,1]){
 let r=w*s*(1.-t*.86);
 rx.push(xx+r,y+t*h,zz+r*.49);
 rc.push(col.r*(.64+.4*t),col.g*(.66+.4*t),col.b*(.7+.44*t))
 }}
 ri.push(i,i+1,i+2,i+2,i+1,i+3,i+2,i+3,i+4,i+4,i+3,i+5)
}
for(let line of shores.slice(0,2)){
 for(let j=0;j<line.length;j++){
 let p=line[j],d=dist(p.x,p.z),s=.64+.25*Math.sin(.71*p.x+p.z*.61)+.37*Math.cos(1.32*p.z);
 if(s<.64||rand()<.23)continue;
 for(let b=0;b<rnd(3,8);b++){
 let x=p.x+rnd(-.76,.86),z=p.z+rnd(-.77,.82),h=bank(x,z);
 if(h<-.25||h>.51)continue;
 for(let i=0;i<7;i++){
 let height=rnd(.15,.78)*s,r=rnd(.007,.021);
 stem(x+rnd(-.09,.09),h-.095,z+rnd(-.098,.098),height,r,rnd(-.25,.3),rnd(-.21,.2),pick([0x776651,0x98846c,0x564d46,0xa49279,0xd5d7d9]))
 }
 }
 if(rand()<.2){
 let x=p.x+rnd(-1,1),z=p.z+rnd(-1,1),h=bank(x,z);
 if(h>.02)leaves(x,h+.05,z,.61,.36,0xbcc0c5,1.13)
 }
}}
for(let i=0;i<1700;i++){
 let x=rnd(-23,52),z=rnd(-58,55);
 if(x<30&&rand()<.78||dist(x,z)<.31)continue;
 let h=bank(x,z);
 for(let j=0;j<4;j++)stem(x+rnd(-.05,.05),h-.043,z+rnd(-.03,.03),rnd(.063,.165),.008,rnd(-.084,.08),rnd(-.082,.082),0x898065)
}
// 近水的枯苇，迎风方向覆有薄霜
for(let line of shores.slice(0,2)){
 for(let j=3;j<line.length;j+=5){
  let p=line[j];
  if(Math.cos(.85*p.z+.27*p.x)<.18)continue;
  for(let k=1;k<7;k++){
   let a=2.399*k+j,x=p.x+.49*Math.sin(a),z=p.z+.53*Math.cos(a);
   let y=bank(x,z)-.047;
   if(y<-.19||y>.38)continue;
   let h=.48+.29*Math.sin(a*3)+.135*Math.cos(j*2.08+k),dx=h*(.19+.32*Math.cos(a)),dz=h*.38*Math.sin(a);
   stem(x,y,z,h,.012,dx,dz,0x82735e);
   if(h<.49)continue;
   let tx=x+dx,tz=z+dz,ty=y+h-.016;
   stem(tx,ty,tz,h*.182,.026,dx*.44,dz*.41,0xb7ac9f);
   stem(tx-.004,ty+.027,tz+.005,h*.162,.021,dx*.48,dz*.43,0xf2f5fc)
  }
 }
}
let reedGeo=new T.BufferGeometry;reedGeo.setAttribute('position',new T.Float32BufferAttribute(rx,3));reedGeo.setAttribute('color',new T.Float32BufferAttribute(rc,3));reedGeo.setIndex(ri);
rx.length=rc.length=ri.length=0;
scene.add(new T.Mesh(reedGeo,shader(`varying vec3 p,c;void main(){p=position;c=color;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,`varying vec3 p,c;void main(){if(p.y<-.01)discard;gl_FragColor=vec4(air(c,p),1.);}`,{vertexColors:true,side:T.DoubleSide})));
const grove=tex(512,(q,n)=>{
 q.lineCap='round';function split(x,y,a,l,w,k){
 let X=x+l*Math.sin(a),Y=y-l*Math.cos(a);
 q.lineWidth=w;q.strokeStyle=pick(['#5b5f68','#374150','#4a505c']);q.beginPath();q.moveTo(x,y);q.lineTo(X,Y);q.stroke();
 if(k<3){q.fillStyle=pick(['#69768555','#9fabbccc','#cad1df99']);q.beginPath();q.ellipse(X,Y,rand()*10+1,rand()*7+1,a,0,pi*2);q.fill()}
 if(k>0)for(let i=-1;i<=1;i++)split(X,Y,a*.81+i*rnd(.31,.95),l*rnd(.52,.82),w*.64,k-1)
 }
 for(let j=0;j<11;j++){let a=rnd(48,n-48);split(a,n,rnd(-.31,.31),rnd(58,130),8,5)}q.clearRect(0,0,n,9);q.clearRect(0,0,4,n);q.clearRect(n-4,0,4,n)
});grove.wrapT=grove.wrapS=T.ClampToEdgeWrapping;uniforms.grove={value:grove};
let back=new T.InstancedMesh(sprig,shader(`
 varying vec2 st;varying vec3 p;void main(){st=uv;p=(instanceMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,`
 varying vec2 st;varying vec3 p;uniform sampler2D grove;
 void main(){vec4 a=texture2D(grove,st);if(a.a<.27||st.y>.989)discard;gl_FragColor=vec4(air(mix(a.rgb,vec3(.45,.54,.65),.54),p),1.);}`,{side:T.DoubleSide}),202);
for(let i=0;i<202;i++){
 let theta=i*2.4,d=rnd(122,183),h=rnd(7.2,21.);
 tmp.position.set(Math.sin(theta)*d,h*.48,Math.cos(theta)*d);tmp.rotation.set(0,theta+rnd(-.43,.44),0);tmp.scale.set(rnd(17,37),h,1);tmp.updateMatrix();back.setMatrixAt(i,tmp.matrix)
}
scene.add(back);
function emblem(){
 let whiteMark=0xe9ecf0,redMark=0xc22f46;
 const style=shader(`varying vec3 p,N;void main(){p=(modelMatrix*vec4(position,1.)).xyz;N=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 `uniform vec3 tint;varying vec3 p,N;void main(){vec3 nn=normalize(N);vec3 c=tint*(.72+.13*nn.y-.117*nn.x+.06*nn.z);c+=.16*smoothstep(.35,.94,nn.y);c*=.72+.28*smoothstep(.75,1.5,p.y);gl_FragColor=vec4(air(c,p),1.);}`);
 function letter(shape,x,z,c){
 let g=new T.ExtrudeGeometry(shape,{depth:.32,curveSegments:20,bevelEnabled:true,bevelSegments:3,bevelSize:.033,bevelThickness:.045});
 let mat=style.clone();mat.uniforms={noiseMap:uniforms.noiseMap,tint:{value:new T.Color().setHex(c,T.LinearSRGBColorSpace)}};
 let m=new T.Mesh(g,mat);m.rotation.y=-pi/2;m.position.set(x,.81,z);scene.add(m);
 }
 function poly(points){return new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))}
 function make(points,z,c){letter(poly(points),18.62,z,c)}
 make([[0,0],[.47,0],[.47,2.63],[0,2.63]],62.6,whiteMark);
 let heart=new T.Shape;
 function outline(h,f){let pt=(x,y)=>[2+(x-2)*f,1.51+(y-1.51)*f];h.moveTo(...pt(.74,.04));h.bezierCurveTo(...pt(.29,1.24),...pt(-.77,2.78),...pt(.84,3.13));h.bezierCurveTo(...pt(1.63,3.29),...pt(2.04,2.7),...pt(2.11,2.34));h.bezierCurveTo(...pt(3.26,2.89),...pt(4.14,1.79),...pt(3.33,1.07));h.bezierCurveTo(...pt(2.85,.62),...pt(1.63,.48),...pt(.74,.04));h.closePath()}
 outline(heart,1.);let hole=new T.Path;outline(hole,.704);heart.holes.push(hole);letter(heart,18.62,64.05,redMark);
 make([[0,0],[.45,0],[.45,1.87],[1.66,0],[2.15,0],[2.15,2.63],[1.7,2.63],[1.7,.8],[.5,2.63],[0,2.63]],68.35,whiteMark);
 let j=new T.Shape;j.moveTo(1.13,2.63);j.lineTo(1.65,2.63);j.lineTo(1.65,.89);j.bezierCurveTo(1.65,-.22,.4,-.27,0,.37);j.lineTo(.31,.71);j.bezierCurveTo(.64,.27,1.13,.4,1.13,.93);j.closePath();letter(j,18.62,71.06,redMark);
 make([[0,0],[.49,0],[.49,1.08],[1.54,1.08],[1.54,1.55],[.49,1.55],[.49,2.17],[1.72,2.17],[1.72,2.63],[0,2.63]],73.53,whiteMark);
 let u=new T.Shape;u.moveTo(0,2.63);u.lineTo(.5,2.63);u.lineTo(.5,1.04);u.bezierCurveTo(.5,.21,1.6,.21,1.6,1.04);u.lineTo(1.6,2.63);u.lineTo(2.1,2.63);u.lineTo(2.1,1.04);u.bezierCurveTo(2.1,-.36,0,-.36,0,1.04);u.closePath();letter(u,18.62,75.92,redMark);
 for(let z of [62.82,64.91,69.47,72.36,73.95,76.92]){
 B(18.43,.79,z,.7,.105,.79,steel);stain(18.42,z,1.32,1.7,.57)}
 clip(18.4,70.1,.6,15.75);
}
emblem();
const kinds=['BASE','PANEL','GLASS','BRICK','POWDER','LEAF','TREE','TWIG'].map(k=>shader(vertex,fragment,{defines:{[k]:1},side:(k==='LEAF'||k==='TWIG')?T.DoubleSide:T.FrontSide,alphaToCoverage:(k==='LEAF'||k==='TWIG')}));
for(let {geo,kind,data} of batches.values()){
 let mesh=new T.InstancedMesh(geo,kinds[kind],data.length/2);
 for(let j=0;j<data.length;j+=2){mesh.setMatrixAt(j/2,data[j]);mesh.setColorAt(j/2,new T.Color().setHex(data[j+1],T.LinearSRGBColorSpace))}
 mesh.computeBoundingSphere();scene.add(mesh)
}
batches.clear();


const post=new T.Scene,screenCam=new T.OrthographicCamera(-1,1,1,-1,0,2);
screenCam.position.z=1;
const postUniforms={frame:{value:color.texture},depth:{value:color.depthTexture},viewSize:uniforms.viewSize,proj:{value:new T.Vector2},noiseMap:uniforms.noiseMap};
let quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
 uniforms:postUniforms,depthTest:false,depthWrite:false,vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`
 varying vec2 st;uniform sampler2D frame,depth,noiseMap;uniform vec2 viewSize,proj;
 float z(vec2 uv){return 52./(325.-texture2D(depth,uv).r*324.84);}
 vec3 pos(vec2 uv){float d=z(uv);return vec3((uv*2.-1.)*proj,-1.)*d;}
 vec3 closest(vec3 p,vec2 stepUV){vec3 a=pos(st+stepUV)-p,b=p-pos(st-stepUV);return abs(a.z)<abs(b.z)?a:b;}
 void main(){
 vec2 inv=1./viewSize;
 vec3 p=pos(st);
 vec3 c=texture2D(frame,st).rgb;
 vec3 seed=texture2D(noiseMap,gl_FragCoord.xy/512.).rgb;
 if(p.z> -98.){
 vec3 normal=normalize(cross(closest(p,vec2(inv.x,0.)),closest(p,vec2(0.,inv.y))));
 float scale=min(.084,.52/(-p.z*proj.y));
 float a=seed.r*6.283;vec2 v=vec2(cos(a),sin(a));
 float oc=0.;
 for(int i=0;i<12;i++){
 float rad=(float(i)+.5+seed.g)/12.;
 vec2 uv=st+v*vec2(proj.y/proj.x,1.)*scale*rad;
 vec3 dif=pos(uv)-p;float l=length(dif);
 oc+=max(0.,dot(normal,dif)-.01-.085*l)/max(.0002,l)*(1.-smoothstep(.05,1.18,l));
 v=mat2(-.73737,.67549,-.67549,-.73737)*v;
 }
 c*=1.-min(.44,oc*.103)*(1.-smoothstep(34.,94.,-p.z));
 }
 vec3 light=vec3(0.);
 for(int i=0;i<6;i++){
 float t=float(i)*2.4;
 vec2 off=vec2(cos(t),sin(t))*inv*(3.+float(i)*2.5);
 light+=max(vec3(0.),texture2D(frame,st+off).rgb-.69);
 }
 c+=light*.021;
 c=(c-.47)*1.049+.47;
 c=mix(c,vec3(dot(c,vec3(.23,.65,.12))),.083);
 c*=vec3(.966,.985,1.016);
 c+=vec3(.005,.012,.029)*(1.-c);
 c*=1.-.24*dot(st-.5,st-.5);
 c+=(seed.b-.5)*.008;
 gl_FragColor=vec4(c,1.);
 }`}));
quad.frustumCulled=false;post.add(quad);
const snowScene=new T.Scene,atmo=new T.BufferGeometry(),pt=[];
for(let j=0;j<15500;j++)pt.push(rand()*42,rand()*27,rand()*42);
atmo.setAttribute('position',new T.Float32BufferAttribute(pt,3));
const flakes=new T.Points(atmo,new T.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,uniforms:{...postUniforms,fall:winter.snow,twilight:winter.dark,time:{value:0}},vertexShader:`
uniform float time,fall,twilight;uniform vec2 viewSize;varying float dist,opacity;
void main(){
vec3 p=position;float k=fract(p.x*21.36);
p.y-=time*(.64+k*.79);
p.x+=time*(.28+.14*k)+.32*sin(.69*time+p.z)+.14*sin(1.7*time+p.y*.47);
p.z+=.21*sin(time*.94+p.x);
p=mod(p-cameraPosition+vec3(21.,13.5,21.),vec3(42.,27.,42.))-vec3(21.,13.5,21.)+cameraPosition;
vec4 v=viewMatrix*vec4(p,1.);
dist=-v.z;
opacity=(1.-.23*twilight)*(.31+.45*k)*(1.-smoothstep(14.,21.,dist))*smoothstep(.28,2.,dist);
gl_Position=projectionMatrix*v;
gl_PointSize=clamp((.014+.019*k)*(1.+.31*step(1.5,fall))*viewSize.y/max(.2,dist),1.,18.);
}`,fragmentShader:`
uniform sampler2D depth;uniform vec2 viewSize;varying float dist,opacity;
void main(){
float d=52./(325.-texture2D(depth,gl_FragCoord.xy/viewSize).r*324.84);
if(dist>d)discard;
vec2 u=gl_PointCoord-.5;u.x+=u.y*.24;
float c=1.-smoothstep(.08,.5,length(u*vec2(1.34,.94)));
gl_FragColor=vec4(.975,.986,1.,opacity*c);}
`}));
flakes.frustumCulled=false;snowScene.add(flakes);
const still=RT(4,4,{depthBuffer:false});
const show=new T.Scene;show.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms:{pic:{value:still.texture}},vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:`uniform sampler2D pic;varying vec2 v;void main(){gl_FragColor=texture2D(pic,v);}`})));

function render(){
 mirror.copy(cam);mirror.position.y*=-1;mirror.rotation.x*=-1;
 if(photoWanted||quality>.71||tick%2===0||!hadMotion){
 r.setRenderTarget(wet);r.clear();r.render(scene,mirror)}
 r.setRenderTarget(color);r.clear();r.render(scene,cam);
 r.setRenderTarget(still);r.clear();r.render(post,screenCam);r.setRenderTarget(null)
}
let aerial=true,alt=1,yaw=0,pitch=-.133,dirty=true,key={},mx=0,mz=0,joyId=null,lookId=null,lastX,lastY,tick=0,previous=0,idle=0,slow=0,quality=1,steady=0,hadMotion=false,moveQuality=1;
const pad=$('joy'),tips=$('tips'),header=document.querySelector('header');
if(touch)pad.style.display='block';

let zoom=1,orbit=0,land=null,from=null,stepPitch=0,dragged=false;
const views=[
 {x:35.6,z:46.1,a:0,yaw:.46,pitch:-.075},
 {x:7.3,z:43.5,a:1,yaw:.096,pitch:-.86},
 {x:2.3,z:68.1,a:0,yaw:-1.692,pitch:-.013},
 {x:16,z:-23.6,a:0,yaw:.56,pitch:-.036}
];
let height=54.4;const slide=$('heightSlide');slide.oninput=()=>{height=+slide.value;dirty=true;hide()};
function help(){tips.textContent=current===1?'点击「到地面」走进雪地，回头看脚印':touch?'左手移动　右手转头　双指缩放':'WASD 移动　·　拖动转头　·　滚轮变焦　·　空格跳跃　·　F 飞行'}
function hide(){tips.style.opacity=0;header.style.opacity=0}
function modeLabel(){walker.reset(!aerial);$("heightPanel").hidden=!aerial;$('mode').lastChild.textContent=aerial?'到地面':'看航拍'}
function safe(x,z){
 return x>-39&&x<63&&z> -77&&z<79&&dist(x,z)>.78&&!collide.some(s=>x>s[0]&&x<s[1]&&z>s[2]&&z<s[3])
}
function nearest(x,z){
 if(safe(x,z))return {x,z};
 for(let d=.43;d<55;d+=.6)for(let i=0;i<40;i++){
 let a=x+Math.sin(i*pi*.05)*d,b=z+Math.cos(i*pi*.05)*d;
 if(safe(a,b)&&dist(a,b)>1.5)return {x:a,z:b}
 }
 return {x:0,z:0}
}
function toggle(){
 if(orbit)return;
 aerial=!aerial;modeLabel();hide();dirty=true;
 let p=cam.position;
 if(aerial){height=35;slide.value=height}
 from={x:p.x,z:p.z};land=aerial?null:nearest(p.x,p.z);orbit=1;
 if(!aerial&&current===1&&Math.hypot(p.x-7.3,p.z-43.5)<4.5)land=nearest(7.3,16.8);
 stepPitch=aerial?clamp(pitch-.6,-1.42,-.45):clamp(pitch+.57,-.26,.09);
}
function reset(){
 const v=views[current];height=54.4;slide.value=height;orbit=0;land=null;joyStop();key={};lookId=null;
 contacts.clear();aerial=v.a>.5;alt=aerial?1:0;cam.position.set(v.x,1.64,v.z);
 yaw=v.yaw;pitch=v.pitch;zoom=1;modeLabel();dirty=true;idle=0;header.style.opacity=1;tips.style.opacity=1;help();updateLens()
}
visit=id=>{reset();let mask=$('shade');mask.style.transition='none';mask.style.opacity=1;requestAnimationFrame(()=>{mask.style.transition='opacity .57s';mask.style.opacity=0})};
$('home').onclick=reset;$('mode').onclick=toggle;
function resize(){
 let w=gameView.w,h=gameView.h,ratio=Math.min(devicePixelRatio,2,Math.sqrt((touch?1220000:2200000)/(w*h)))*quality;
 r.setPixelRatio(ratio);r.setSize(w,h);r.getDrawingBufferSize(uniforms.viewSize.value);let sz=uniforms.viewSize.value;
 color.samples=r.capabilities.isWebGL2&&quality>.71?4:0;color.setSize(sz.x,sz.y);still.setSize(sz.x,sz.y);
 wet.setSize(Math.min(850,Math.ceil(sz.x*.62)),Math.min(680,Math.ceil(sz.y*.62)));
 cam.aspect=w/h;updateLens();dirty=true
}

function updateLens(){
 let vf=cam.aspect<1?79:58,high=cam.aspect<1?68:Math.min(67,2*Math.atan(.83/cam.aspect)*180/pi);
 cam.fov=(vf+(high-vf)*smooth(alt))*zoom+walker.widening;cam.updateProjectionMatrix();
 const f=Math.tan(cam.fov*pi/360);postUniforms.proj.value.set(f*cam.aspect,f)
}
canvas.addEventListener('wheel',e=>{e.preventDefault();if(tourOn)return;zoom=clamp(zoom*Math.exp(.001*e.deltaY),.46,1.22);updateLens();hide();dirty=true},{passive:false});
function joyStop(){walker.stick(0);joyId=null;mx=mz=0;pad.firstChild.style.transform=''}
window.addEventListener('blur',()=>{joyStop();lookId=null;key={}});
gameView.onResize(resize);
window.addEventListener('keydown',e=>{
 if(walker.press(e))return;
 if(e.code==='KeyF'){e.preventDefault();if(!e.repeat)toggle()}else if(e.code==='KeyR')reset();else key[e.code]=1
});
window.addEventListener('keyup',e=>{walker.release(e);key[e.code]=0});
pad.onpointerdown=e=>{if(joyId!==null)return;joyId=e.pointerId;hide();pad.setPointerCapture(joyId);pad.onpointermove(e)};
pad.onpointermove=e=>{if(e.pointerId===joyId)[mx,mz]=driveStick(e,pad)};
pad.onlostpointercapture=e=>{if(e.pointerId===joyId)joyStop()};

// 一条约 46 秒的镜头轨迹，沿雪地上空缓升并在湖岸停稳
const route=[
 [2.3,2.64,68.1,-1.69,-.023,55],
 [-.7,3.6,66.3,-1.6,-.05,55],
 [-5.4,7.4,62.8,-1.23,-.213,59],
 [-6.6,12.8,56.7,-.49,-.271,58],
 [-3.5,20,51,-.09,-.384,57],
 [3,36.7,47,.038,-.68,53],
 [7.3,54.4,43.5,.096,-.86,50],
 [9.6,54,35,.139,-.98,51],
 [11.4,42,22,.255,-1.08,54],
 [13,26.5,7,.38,-.85,56],
 [14.7,12,-8,.48,-.392,57],
 [15.7,4.9,-19,.55,-.118,57],
 [16,2.4,-23.6,.56,-.036,58]
];
const syncMap=setupMap(cam,{shores,route,views,road});
function routeView(seconds){
 let s=clamp(seconds/46,0,1);
 let pos=s*(route.length-1),n=Math.min(route.length-2,Math.floor(pos)),t=pos-n;
 let a=route[Math.max(0,n-1)],b=route[n],c=route[n+1],d=route[Math.min(n+2,route.length-1)];
 const get=k=>b[k]+.5*t*(c[k]-a[k]+t*(2*a[k]-5*b[k]+4*c[k]-d[k]+t*(3*(b[k]-c[k])+d[k]-a[k])));
 cam.position.set(get(0),get(1),get(2));cam.rotation.set(get(4),get(3),0,'YXZ');
 cam.fov=clamp(get(5)+Math.max(0,1.45-cam.aspect)*17,41,82);
 cam.updateProjectionMatrix();let f=Math.tan(cam.fov*pi/360);postUniforms.proj.value.set(f*cam.aspect,f);
 ui('progress').style.transform='scaleX('+s+')'
}
function pauseLabel(){
 ui('holdIcon').setAttribute('d',paused?'M7 5 18 12 7 19Z':'M8 5v14m8-14v14');
 ui('hold').title=tourTime>=46?'重新漫游':paused?'继续漫游':'暂停漫游';ui('hold').setAttribute('aria-label',ui('hold').title)
}
ui('hold').onclick=()=>{if(paused&&tourTime>=46)tourTime=0;paused=!paused;pauseLabel()};
ui('tour').onclick=()=>{
 if(orbit){announce('请等升降结束再开始漫游');return}
 menuOpen(false);joyStop();contacts.clear();lookId=null;key={};paused=false;pauseLabel();
 if(!tourOn){
 tourBackup=cam.position.clone();tourTime=0;tourOn=true;hide();routeView(0)
 }else{
 tourOn=false;cam.position.copy(tourBackup);updateLens();ui('progress').style.transform='scaleX(0)';
 document.body.classList.remove('clean')
 }
 walker.reset(!aerial);updateLens();document.body.classList.toggle('touring',tourOn);
 ui('tour').lastChild.textContent=tourOn?'退出漫游':'环湖漫游';
 ui('tourIcon').setAttribute('d',tourOn?'M5 5h14v14H5Z':'M6 4 20 12 6 20Z');
 ui('hold').hidden=!tourOn;dirty=true
};

const contacts=new Map();
let zoomStart=0,pinchScale=1;
const spacing=()=>{const [a,b]=contacts.values();return Math.max(2,Math.hypot(a.x-b.x,a.y-b.y))};
function forgetTouch(e){
 if(!contacts.delete(e.pointerId))return;
 if(contacts.size===1){let [id,a]=contacts.entries().next().value;lookId=id;lastX=a.x;lastY=a.y}
 if(!contacts.size)lookId=null
}
addEventListener('blur',()=>contacts.clear());
canvas.addEventListener('lostpointercapture',forgetTouch);
canvas.onpointerdown=e=>{if(tourOn)return;
 if(e.pointerType==='touch'){
 if(contacts.size===2)return;
 contacts.set(e.pointerId,gameView.point(e));canvas.setPointerCapture(e.pointerId);
 if(contacts.size===2){zoomStart=spacing();pinchScale=zoom;return}
 }
 if(lookId!==null)return;lookId=e.pointerId;({x:lastX,y:lastY}=gameView.point(e));canvas.setPointerCapture(lookId)};
canvas.onpointermove=e=>{
 if(contacts.has(e.pointerId)){
 contacts.set(e.pointerId,gameView.point(e));
 if(contacts.size===2){zoom=clamp(pinchScale*zoomStart/spacing(),.46,1.22);updateLens();dirty=true;hide();return}
 }
 if(e.pointerId!==lookId)return;const pt=gameView.point(e);let k=(touch?1.66:2.1)*zoom/Math.max(450,gameView.h);yaw-=(pt.x-lastX)*k;pitch=clamp(pitch-(pt.y-lastY)*k,-1.46,1.45);lastX=pt.x;lastY=pt.y;dirty=true;hide()};
window.onpointerup=window.onpointercancel=e=>{forgetTouch(e);if(e.pointerId===lookId)lookId=null;if(e.pointerId===joyId)joyStop()};

let quickFrames=0;
function draw(t){
 if(photoOpen){previous=t;requestAnimationFrame(draw);return}
 let bx=cam.position.x,bz=cam.position.z;
 let delta=(t-previous)/1000,dt=Math.min(.13,delta);previous=t;
 let x=mx+Number(!!(key.KeyD||key.ArrowRight))-Number(!!(key.KeyA||key.ArrowLeft)),z=mz+Number(!!(key.KeyS||key.ArrowDown))-Number(!!(key.KeyW||key.ArrowUp)),len=Math.hypot(x,z),p=cam.position;
 const strideSpeed=walker.speed(key,len>.055,!aerial&&!orbit&&!tourOn);

 if(tourOn){
 if(!paused&&!photoWanted&&!document.hidden){
 tourTime=Math.min(46,tourTime+Math.min(.35,delta));
 if(tourTime>=46){paused=true;pauseLabel()}routeView(tourTime);
 dirty=true;
 }else routeView(tourTime)
 }else{
 if(aerial&&!orbit&&(key.KeyQ||key.KeyE)){height=clamp(height+dt*15*(key.KeyE?1:-1),5,68);slide.value=height;dirty=true}
 if(len>.055&&!orbit){
 let speed=dt*(aerial?14.33*((key.ShiftLeft||key.ShiftRight)?1.74:1):strideSpeed)/Math.max(1,len),xx=p.x+speed*(Math.cos(yaw)*x+Math.sin(yaw)*z),zz=p.z+speed*(Math.cos(yaw)*z-Math.sin(yaw)*x);
 if(aerial){p.x=clamp(xx,-43,68);p.z=clamp(zz,-79,94)}
 else{
 if(safe(xx,p.z))p.x=xx;
 if(safe(p.x,zz))p.z=zz;
 }
 dirty=true;hide()
 }
 if(orbit){
 alt=clamp(alt+dt*(aerial?.69:-.69),0,1);
 let progress=aerial?alt:1-alt;
 if(land){
 let u=smooth(progress*1.4);
 p.x=from.x+(land.x-from.x)*u;p.z=from.z+(land.z-from.z)*u
 }
 pitch+=(stepPitch-pitch)*Math.min(1,dt*5.);
 if(progress===1){orbit=0;land=null}
 updateLens();dirty=true
 }
 const stride=walker.frame(dt,p.x-bx,p.z-bz,Math.abs(p.x-road(p.z))>4.34,!aerial&&!orbit,(dx,dz)=>step(p,dx,dz));
 if(stride.lens)updateLens();if(stride.changed)dirty=true;
 let eye=1.659+bank(p.x,p.z)+stride.lift;
 p.y=eye+(height-eye)*smooth(alt);
 cam.rotation.set(pitch,yaw,0,'YXZ');if(dirty)syncMap();
 }
if(onSound)soundFrame(p.y,dist(p.x,p.z));
if(photoWanted){if(quality!==1){quality=1;resize();if(tourOn)routeView(tourTime)}dirty=true;hadMotion=false}
 if(dirty){
 if(hadMotion&&delta>.037&&tick>3){slow++;if(slow>=3){moveQuality=Math.max(.56,moveQuality*(delta>.09?.68:.85));slow=0}}else slow=Math.max(0,slow-1);
 if(hadMotion&&delta<.023&&moveQuality<1&&!photoWanted){
  if(++quickFrames>=65){moveQuality=Math.min(1,moveQuality+.08);quickFrames=0}
 }else quickFrames=0;
 steady=0;if(!photoWanted&&quality!==moveQuality){quality=moveQuality;resize();if(tourOn)routeView(tourTime)}
 hadMotion=true;render();dirty=false
 }else{hadMotion=false;steady+=dt;if(quality<1&&steady>.35){quality=1;resize();if(tourOn)routeView(tourTime);render();dirty=false}}
 uniforms.clock.value=t*.001;r.clear();r.render(show,screenCam);r.render(waterScene,cam);flakes.material.uniforms.time.value=t*.001;atmo.setDrawRange(0,winter.snow.value===2?15500:6300);if(winter.snow.value)r.render(snowScene,cam);if(photoWanted)takeFrame(canvas);
 if(!tick++)loader.style.opacity=0;
 idle+=dt;if(idle>7.5)hide();requestAnimationFrame(draw)
}
updatePlace(location.hash==='#tracks'?1:location.hash==='#njfu'?2:location.hash==='#ripple'?3:0);
winter.connect(T,scene,uniforms,()=>{dirty=true});
reset();resize();
bindShare(cam,()=>({lens:zoom,flying:!tourOn&&alt>.5}),v=>{
 aerial=v.h>0;alt=aerial?1:0;
 if(aerial){height=v.h;slide.value=height}
 cam.position.set(v.x,1.62,v.z);yaw=v.yaw;pitch=v.pitch;zoom=v.lens;
 modeLabel();updateLens();dirty=true
},(x,z,h)=>h?x>=-43&&x<=68&&z>=-79&&z<=94:safe(x,z));
requestAnimationFrame(draw);
