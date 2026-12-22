

const $=s=>document.getElementById(s),loader=$('load'),T=THREE,touch=gameView.mobile;
onerror=(e)=>{loader.style.opacity=1;loader.textContent='无法加载场景，请用支持 WebGL 2 的浏览器打开'};
const V=(...args)=>new T.Vector3(...args),pi=Math.PI,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),smooth=x=>(x=clamp(x,0,1),x*x*(3-2*x));
let seed=74629;const rand=()=>((seed=seed*16807%2147483647)/2147483647),rnd=(a,b)=>a+rand()*(b-a),pick=arr=>arr[Math.floor(arr.length*rand())];
const r=new T.WebGLRenderer({powerPreference:"high-performance",alpha:false,antialias:false}),canvas=r.domElement;
gameView.stage.prepend(canvas);r.autoClear=false;
const scene=new T.Scene,cam=new T.PerspectiveCamera(47,1,.16,608),mirror=cam.clone(),RT=(w,h,opt={})=>new T.WebGLRenderTarget(w,h,opt),wet=RT(512,288,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter}),color=RT(8,8,{depthTexture:new T.DepthTexture(8,8),samples:r.capabilities.isWebGL2?4:0});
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
  float fog=1.-exp(-.00146*d-.0000035*d*d);
  return mix(c,mix(vec3(.452,.575,.743),vec3(.64,.733,.836),smoothstep(193.,426.,d))+.023*smoothstep(5.,26.,p.y),fog);
}
float edge(vec2 p){
 vec2 a=abs(fract(p-.5)-.5)/max(fwidth(p),vec2(.001));
 return 1.-smoothstep(.15,.95,min(a.x,a.y));
}
`;
const uniforms={twilight:winter.dark,poolMap:{value:null},noiseMap:{value:noise},refl:{value:wet.texture},viewSize:{value:new T.Vector2},eyes:{value:cam.position}};
function shader(v,f,options={}){return new T.ShaderMaterial({uniforms,vertexShader:v,fragmentShader:common+f,...options})}

const sky=new T.Mesh(new T.SphereGeometry(540,48,28),shader(`
varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,`
varying vec3 ray;
void main(){
 vec3 d=normalize(ray);vec2 uv=d.xz/(max(d.y,0.)+.18);
 float cloud=(fb(uv*2.3)+.51*fb(uv*6.3)-.76);
 float veil=fb(vec2(d.x*3.28+d.z*1.51,8.*d.y+1.58*d.z+3.04));
 float glow=pow(max(0.,dot(d,normalize(vec3(.28,.235,-1.)))),16.);
 vec3 c=mix(vec3(.515,.658,.82),vec3(.362,.487,.642),smoothstep(-.05,.75,d.y+.3*cloud));
 c+=vec3(.05,.052,.041)*glow+.169*cloud*smoothstep(0.,.26,d.y);
 c+=.122*(veil-.53);c=mix(c,vec3(.68,.746,.847),.124);
 if(twilight>.5)c=nightSky(d,cloud);
 gl_FragColor=vec4(c,1.);}`,{side:T.BackSide,depthWrite:false}));sky.renderOrder=-9;sky.frustumCulled=false;scene.add(sky);
const box=new T.BoxGeometry(),rod=new T.CylinderGeometry(.68,1,1,7,1,true),round=new T.CylinderGeometry(1,1,1,12),sprig=new T.PlaneGeometry(),tmp=new T.Object3D,up=V(0,1,0),batches=new Map(),collide=[];
function batch(geo,col,kind){let id=kind+'_'+geo.id+'_'+Math.floor(tmp.position.z/98);if(!batches.has(id))batches.set(id,{geo,kind,data:[]});tmp.updateMatrix();batches.get(id).data.push(tmp.matrix.clone(),col)}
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
col+=(.094+.15*nearBark)*(bark-.55)-.055*nearBark;
float frost=smoothstep(.085,.53,nor.y+.34*bark-.182);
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
#ifdef STAKE
float fibre=fb(vec2((p.x-p.z)*67.,p.y*2.9));
col+=.117*(fibre-.38);
shade=.77+.19*nor.z-.197*nor.x;
#endif
#ifdef WRAP
float wav=.032*sin(17.*st.x+1.3*p.y);
float cord=abs(fract((p.y+wav*.14)*45.+st.x)-.5);
col*=.81+.29*smoothstep(.05,.42,cord)+.24*(n(st*vec2(123.,332.))-.5);
col+=.052*smoothstep(.4,.8,fb(uv*vec2(23.,4.)));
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

const W=1344,unit=4,span=W/unit;
function spline(nodes,closed=false){return new T.CatmullRomCurve3(nodes.map(([x,z])=>V(x,0,z)),closed,'centripetal')}
const basins=[
 [[-174,-83],[-171,-110],[-163,-126],[-144,-139],[-120,-145],[-98,-147],[-78,-148],[-47,-149.3],[-17,-148.9],[-5,-147],[5,-142],[12,-134],[14,-115],[16.5,-97],[17.7,-78],[18.6,-49],[19.5,-26],[19.72,-16],[19.9,-8],[20.36,.65],[19.53,4.15],[17.66,5.33],[13.74,5.45],[9.54,4.96],[1.6,3.84],[-.42,3.5],[-4.81,1.94],[-14.1,-1.3],[-22,-2.63],[-31,-3.34],[-51,-5.28],[-75,-9.48],[-97,-14.5],[-119,-22],[-143,-33],[-160,-48],[-171,-65]],
 [[-57,-125],[-54,-132],[-50,-137],[-44,-139],[-39,-136.9],[-34,-137.4],[-25,-137.1],[-20,-133],[-21,-128],[-25,-123],[-26,-118],[-32,-115],[-42,-118],[-48,-121],[-54,-121]],
 [[-81,-187],[-77,-183.7],[-64,-182.95],[-46,-183.7],[-34,-182.33],[-23,-184],[-17,-192],[-13,-207],[-18,-218],[-41,-226],[-66,-219],[-75,-210],[-84,-194]]
];
let shores=basins.map((a,i)=>spline(a,true).getSpacedPoints([1040,210,242][i]));
function distanceMap(){
 let c=document.createElement('canvas');c.width=c.height=W;let q=c.getContext('2d');q.translate(W/2+68*unit,W/2+85*unit);q.scale(unit,unit);
 for(let outline of shores){q.globalCompositeOperation=outline===shores[1]?'destination-out':'source-over';q.beginPath();for(let a of outline)q.lineTo(a.x,a.z);q.closePath();q.fill()}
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
 const u=clamp((x+68)*unit+W*.5-.5,2,W-3),v=clamp((z+85)*unit+W*.5-.5,2,W-3),a=u|0,b=v|0,d=u-a,e=v-b,i=a+b*W;
 return (1-e)*(distances[i]*(1-d)+distances[i+1]*d)+e*(distances[i+W]*(1-d)+distances[i+W+1]*d)
}
// 道路半径与着色器中对应，左侧的小树池在弯道处收圆。
// 东南角在限速牌前沿直线过渡，自树池尽头沿四分之一圆弧接入沿湖路
const turnX=1.12,turnZ=-.8,turnR=28.07,gateZ=-166;
function roadGap(x,z){
 let bend=Math.hypot(Math.max(0,x-turnX,-x-168),Math.max(0,z-turnZ))-turnR;
 let narrow=Math.abs(bend)-4.02;
 if(z<-166)narrow=Math.max(narrow,-166-z);
 let main=Math.abs(z-gateZ)-9.7;
 let yard=Math.hypot((x-39)*.93,(z-gateZ)*.87)-22.6;
 let entry=Math.max(Math.abs(z-gateZ)-21,50-x);
 let w=Math.min(narrow,main,yard,entry,Math.abs(x-81)-5.7);
 return w+4.02
}
function snowAt(x,z){return roadGap(x,z)>3.59}
const fixed=(x,z)=>Math.sin(.39*x+.21*z)*Math.cos(.53*z-.26*x);
const onIslet=(x,z)=>z<-112&&z>-143&&x>-60&&x<-17;
function bank(x,z,d=dist(x,z)){
 const edge=d+.038*Math.sin(3.1*x+2.77*z)+.092*fixed(x*1.7,z*1.7);
 let h=-.31+.68*smooth((edge+1.03)/2.37)+.78*smooth((edge+.8)/6.8)+.03*fixed(x,z)+.008*fixed(3*x,3*z);
 if(onIslet(x,z))h+=smooth(edge/4)*(.082+.084*Math.sin(.4*x+.24*z));
 const a=roadGap(x,z);
 h=1.055+(h-1.055)*smooth((a-3.94)/1.33);
 return h
}
const terrain=new T.BufferGeometry(),pos=[],idx=[],D=[];
function grid(nodes){
 let out=[];
 for(let i=1;i<nodes.length;i++){let start=nodes[i-1][0], [end,n]=nodes[i];for(let j=0;j<n;j++)out.push(start+(end-start)*j/n)}
 out.push(nodes.at(-1)[0]);return out
}
const gridX=grid([[-247],[-185,22],[-134,49],[-61,30],[-16,104],[36,199],[109,43]]);
const gridZ=grid([[-258],[-188,35],[-145,51],[-109,87],[-31,31],[-6,36],[35,169],[74,15]]);
const N=gridX.length-1,M=gridZ.length-1;
for(let j=0;j<=M;j++)for(let i=0;i<=N;i++){
 const x=gridX[i],z=gridZ[j],d=dist(x,z);let a=pos.length/3;
 pos.push(x,bank(x,z,d),z);D.push(d);
 if(i&&j)idx.push(a-N-2,a-1,a,a,a-N-1,a-N-2)
}
function outer(x,z,x1,z1){
 let i=pos.length/3;pos.push(x,1.136,z,x1,1.136,z,x1,1.136,z1,x,1.136,z1);D.push(28,28,28,28);idx.push(i,i+2,i+1,i,i+3,i+2)
}
outer(-650,-650,650,-257.98);outer(-650,73.99,650,650);outer(-650,-258,-246.98,74);outer(108.98,-258,650,74);
terrain.setAttribute('position',new T.Float32BufferAttribute(pos,3));terrain.setAttribute('shore',new T.Float32BufferAttribute(D,1));terrain.setIndex(idx);terrain.computeVertexNormals();
pos.length=idx.length=D.length=0;
const stains=tex(1536,(q,n)=>{q.fillStyle='white';q.fillRect(0,0,n,n)});stains.flipY=false;
function stain(x,z,w,h,a){
 if(Math.abs(x)>99||Math.abs(z)>99)return;let q=stains.image.getContext('2d');
 q.save();q.translate(768+x*7.68,768+z*7.68);q.scale(w*7.68,h*7.68);
 let g=q.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'rgba(0,0,0,'+a+')');g.addColorStop(.45,'rgba(0,0,0,'+a*.43+')');g.addColorStop(1,'rgba(0,0,0,0)');q.fillStyle=g;q.fillRect(-1,-1,2,2);q.restore()
}
const trackSize=touch?1536:2560;
let footprints=tex(trackSize,(q,n)=>{q.fillStyle='black';q.fillRect(0,0,n,n);q.translate(n*.5,-n*.089);q.scale(n/36,n/36)});
footprints.flipY=false;footprints.anisotropy=4;
const ink=footprints.image.getContext('2d');
function print(q,x,z,angle,s,alpha){
 q.save();q.translate(x,z);q.rotate(angle);q.scale(s,s);q.fillStyle='white';
 q.globalAlpha=alpha*.154;q.beginPath();q.ellipse(0,0,.122,.209,0,0,2*pi);q.fill();
 q.globalAlpha=alpha;q.beginPath();q.roundRect?q.roundRect(-.061,-.148,.122,.182,[.055,.055,.036,.036]):q.ellipse(0,-.057,.061,.091,0,0,pi*2);q.fill();q.beginPath();q.roundRect?q.roundRect(-.049,.046,.098,.104,.029):q.ellipse(0,.098,.049,.052,0,0,pi*2);q.fill();q.restore()
}
function trail(nodes,depth=.98,stride=.56,w=1){
 let curve=spline(nodes),arr=curve.getSpacedPoints(Math.ceil(curve.getLength()/stride));
 for(let i=1;i<arr.length;i++){
  let p=arr[i],a=Math.atan2(p.x-arr[i-1].x,arr[i-1].z-p.z),side=i%2?1:-1;
  let x=p.x+side*.092*Math.cos(a)+rnd(-.031,.031),z=p.z+side*.092*Math.sin(a)+rnd(-.04,.04);
  print(ink,x,z,a+side*.084+rnd(-.11,.11),rnd(.99,1.16)*w,rnd(.79,1)*depth)
 }
}
trail([[2.18,25.52],[2.05,23.48],[2.63,22.06],[4.71,20.57],[6.17,19.8],[9.12,18.72],[12.6,15.6],[15.85,12.1],[20.39,5.21],[21.21,-1.96]],.81,.55,.98);
trail([[21.65,-4.6],[20.16,5.72],[16.61,11.8],[12.91,16.6],[8.41,19.96],[6.1,21.69],[5.14,23.88]],.94,.59,1.01);
trail([[6.61,23.81],[7.04,22.94],[8.82,21.39],[12.95,18.86],[17.29,13.63],[20.31,9.56]],.81,.615,1);
trail([[4.88,17.3],[4.53,16.54],[5.31,15.91]],.34,.62,.93);
trail([[6.56,16.02],[6.29,15.74],[6.96,15.88]],.54,.44);
const personal=tex(1024,(q,n)=>{q.fillStyle='black';q.fillRect(0,0,n,n);q.translate(n/2,n/2);q.scale(n/160,n/160)});personal.flipY=false;personal.anisotropy=2;
// 岛在旧鞋印贴图以外。单独覆盖 50 米见方，避免为整张地图放大贴图。
function islandSheet(size,background){
 const t=tex(size,(q,n)=>{
  q.fillStyle=background;q.fillRect(0,0,n,n);
  q.translate(n/2,n/2);q.scale(n/50,n/50);q.translate(38,126)
 });
 t.flipY=false;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;return t
}
const islandInk=islandSheet(1024,'black'),islandAO=islandSheet(512,'white');
const marks=Array.from({length:22},()=>new T.Vector4(-500,-500,0,1));uniforms.solestep={value:marks};let feet=1,stepCount=0;
function step(p,dx,dz){
 const l=Math.hypot(dx,dz);
 let a=Math.atan2(dx,-dz);
 if(snowAt(p.x,p.z)&&dist(p.x,p.z)>.54){
 feet*=-1;
 let x=p.x-.25*dx/l+Math.cos(a)*feet*.115,z=p.z-.25*dz/l+Math.sin(a)*feet*.115;
 marks[stepCount%marks.length].set(x,z,Math.sin(a+.11*feet),Math.cos(a+.11*feet));const sheet=onIslet(x,z)?islandInk:personal;let q=sheet.image.getContext('2d');
 print(q,x,z,a+.11*feet,1.41,.65);sheet.needsUpdate=true;stepCount++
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
 t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=8;t.needsUpdate=true;return t
}
Object.assign(uniforms,{foot:{value:monoTracks()},islandFoot:{value:islandInk},islandAO:{value:islandAO},myFoot:{value:personal},stains:{value:stains},clock:{value:0},zMap:{value:color.depthTexture}});
const groundMat=shader(`
 attribute float shore;varying vec3 p,N;varying float dEdge;
 void main(){N=normal;p=position;dEdge=shore;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,`
 varying vec3 p,N;varying float dEdge;
 uniform sampler2D foot,myFoot,islandFoot,islandAO,stains,roadReflection;uniform vec2 viewSize;uniform vec4 solestep[22];
 float band(float dist,float rad){float f=max(.005,fwidth(dist)*.74);return 1.-smoothstep(rad-f,rad+f,abs(dist));}
 float depression(vec2 tex){
 if(tex.y<0.)return texture2D(islandFoot,(tex-.5)*3.2+.5+vec2(38.,126.)/50.).r;
 vec2 f=(tex-.5)*4.44444+vec2(.5,-.089);float step0=texture2D(foot,clamp(f,.001,.999)).r*step(.004,min(min(f.x,1.-f.x),min(f.y,1.-f.y)));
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
 vec2 qRoad=max(vec2(max(x-1.12,-x-168.),z+.8),vec2(0.));
 float laneDist=length(qRoad)-28.07;
 float local=abs(laneDist)-4.02;
 float avenue=abs(z+166.)-9.7;
 float circle=length(vec2((x-39.)*.93,(z+166.)*.87))-22.6;
 float plaza=min(circle,max(abs(z+166.)-21.,50.-x));
 float highway=abs(x-81.)-5.7;
 float w=4.02+min(min(max(local,-166.-z),avenue),min(plaza,highway));
 float n0=fb(u*.205),n1=fb(u*3.1),n2=n(u*14.3),n3=n(u*93.);
 float grain=n2*.28+n3*.51+n1*.21-.5;
 float macro=(fb(u*.081)-.5);
 float grit=(n1-.5)*.41+(n2-.5)*.32+.32*(n0-.5);
 float ao=texture2D(stains,u/200.+.5).r;
 if(max(abs(x),abs(z))>99.)ao=.96;
 bool islandZone=abs(x+38.)<24.8&&abs(z+126.)<24.8;
 if(islandZone)ao*=texture2D(islandAO,(u+vec2(38.,126.))/50.+.5).r;
 float bright=clamp(dot(nor,normalize(vec3(.33,.61,-.7))),.0,1.);
 vec3 ice=vec3(.712,.805,.916)+.24*(bright-.6)+grain*.115+.073*macro+.036*(n0-.5);
 ice+=vec3(.058,.042,.024)*smoothstep(.62,.89,bright);
 ice*=1.-.065*(1.-smoothstep(.15,1.65,dEdge));
 float field=.035;
 float rim=(1.-smoothstep(-.3,.81,dEdge))*.85;
 float dirt=smoothstep(.61,.87,.235*field+rim*.49+.84*grit+.27+n3*.14);
 dirt=max(dirt,smoothstep(.0,.14,.044+grit*.26-p.y));
 ice=mix(ice,vec3(.245,.248,.26)+grain*.31,dirt*.87);
 if((abs(x)<79.&&abs(z)<79.)||islandZone){
 vec2 st=(u+.017*(texture2D(noiseMap,u*.2).rg-.5))/160.+.5;
 float cavity=depression(st);
 float at=depression(st+vec2(.00016,-.00024));
 float front=depression(st-vec2(.00016,-.00024));
 float depth=smoothstep(.043,.81,cavity+grit*cavity*.38);
 ice=mix(ice,vec3(.212,.271,.353)+.28*n2+.22*grain,depth*.89);
 ice+=.125*(at-front)+.046*(max(front,at)-cavity);
 }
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



 if(w<4.42){
  float a=laneDist+.071*sin(.51*z+.08*x)+.048*sin(x-.18*z);
  float along=x-z;
  bool mainRoad=avenue<local&&avenue<plaza;
  if(mainRoad){a=mod(z+166.+1.95,3.9)-1.95;}
  if(plaza<0.)a=abs(z+166.)-16.;
  float nl=fb(vec2(a*13.,along*1.35));
  float rut=min(abs(a+3.02),abs(a+1.29));
  float extra=min(abs(a-1.05),abs(a-2.72));
  float slip=min(rut,extra);
  float edge=smoothstep(2.86,4.11,w+grit*.57+.08);
  float broken=grit*.54+(nl-.5)*.21;
  float track=1.-smoothstep(.085,.285,slip+.123*broken);
  float ridge=1.-smoothstep(.034,.224,abs(slip-.206)+.34*broken);
  float loading=clamp(.34+.17*sin(along*.28)+.25*(n0-.5)+.31*(n1-.5),.11,1.);
  float chop=(n(u*43.)-.5)*.38+(n2-.5)*.64;
  float coat=smoothstep(.17,.91,.08+1.25*broken+1.12*edge+.048*macro+.044*sin(x*.6+z*.42)-.45*track+(ridge+.24)*loading+chop*.56);
  if(w<2.4&&z> -135.)coat*=.53;
  if(z>0.&&x> -22.)coat=clamp(coat+.27*ridge+.27*smoothstep(2.86,3.7,w)*n2+.047*chop,0.,1.);
  if(z< -139.)coat*=.32;
  if(plaza<0.)coat*=.66;
    float stripe=band(laneDist,.082)*(1.-smoothstep(1.42,1.64,abs(mod(along+3.1,7.6)-3.8)));
  if(mainRoad){
   float mid=abs(z+166.);
   stripe=max(max(band(mid-.116,.045),band(mid-9.39,.084)),band(mid-4.83,.067)*band(mod(x+1.,8.)-4.,1.8));
   if(x>12.&&x<15.)stripe=max(stripe,band(mod(mid,.87)-.435,.23));
  }
  if(plaza<0.||highway<0.)stripe=band(abs(z+166.)-18.5,.07)*step(55.,x);
  vec3 asphalt=vec3(.094,.143,.216)+.046*grain+.088*macro+.081*(nl-.5)+.03*n2+.066*broken;
  vec2 samplePos=gl_FragCoord.xy/viewSize;
  vec2 offset=vec2(.006,.026)*vec2(grain,grit*2.+n1-.5);
  vec3 skyRef=texture2D(roadReflection,clamp(vec2(samplePos.x,1.-samplePos.y)+offset,.003,.997),.97).rgb;
  float wetness=smoothstep(-.12,.26,(n0-.5)*.62+(n1-.5)*.14+track*.27+.08);
  float fres=pow(1.-abs(view.y),3.);
  if(twilight>.5)emission+=max(skyRef-vec3(.38,.33,.32),vec3(0.))*(.12+.56*fres)*wetness;
  asphalt=mix(asphalt,skyRef*(.82+.14*grain),(.071+.67*fres)*(.42+.56*wetness));
  if(x>19.&&abs(z+166.)<27.){
   float zz=abs(z+166.);
   float shoulder=smoothstep(3.6,4.5,x-77.)*(1.-smoothstep(3.9,7.5,x-77.));
   float turnout=length(vec2(max(0.,zz-13.),(x-48.)*.84));
   stripe=max(stripe,(band(turnout-7.2,.093)+band(turnout-7.6,.075))*step(49.,x));
   stripe=max(stripe,band(zz-12.-.036*pow(max(0.,x-58.),2.),.074)*step(58.,x)*step(x,73.));
   stripe=max(stripe,band(zz-15.86,.079)*step(33.,x)*step(x,52.));
   stripe=max(stripe,band(x-76.,.07)*step(zz,21.));
   asphalt=mix(asphalt,vec3(.169,.204,.266)+grain*.166+.067*grit,.34+.24*n0);
   coat=clamp(coat+.076*loading+smoothstep(17.,21.4,zz)*.48+.79*shoulder+.45*smoothstep(6.41,7.,turnout)*(1.-smoothstep(7.1,7.23,turnout)),0.,1.);
  }
  asphalt=mix(asphalt,vec3(.604,.66,.721)+.143*grain,min(1.,stripe)*.71);
  vec3 dirtySnow=ice*(.73+.11*ridge+.08*edge)+.24*grain+.16*(n2-.5);
  dirtySnow+=.08*sign(slip-.17)*ridge;
  asphalt=mix(asphalt,dirtySnow,coat*.95);
  ice=mix(asphalt,ice,smoothstep(3.69,4.24,w+grit*.34));
  if(x>75.&&abs(z+166.)<22.){
   float side=abs(z+166.);
   float paint=max(band(abs(x-81.)-.13,.052),band(x-86.23,.093));
   ice=mix(ice,vec3(.69,.739,.769)+.075*grain,paint*clamp(.53+.45*grit,.1,.86));
   float curb=smoothstep(86.48,87.32,x+.97*grit+.28*macro);
   float paving=max(band(mod(x,.68)-.34,.011),band(mod(z,1.02)-.51,.012));
   vec3 pavingColor=vec3(.391,.463,.548)+.122*grain+.07*macro-.086*paving;
   float dusting=smoothstep(.19,.61,abs(side-1.1)*.037+.72*grit+.38*n0+.31*macro);
   dusting=max(dusting,(1.-smoothstep(.53,2.27,abs(x-87.74)))*(.82+.29*grit));
   vec3 verge=mix(pavingColor,vec3(.758,.832,.925)+.137*grain+.06*macro,dusting);
   ice=mix(ice,verge,curb*(1.-smoothstep(19.,21.,side)));
  }
 }
 if(p.y<.04)ice=mix(ice,vec3(.079,.121,.156),1.-smoothstep(-.04,.04,p.y));
 ice*=.19+.81*ao;
 gl_FragColor=vec4(air(ice,p),1.);
 }`);
uniforms.roadReflection={value:noise};scene.add(new T.Mesh(terrain,groundMat));
const waterScene=new T.Scene;
const waterMat=shader(`varying vec3 p;varying float dep;
void main(){p=position;vec4 v=viewMatrix*vec4(p,1.);dep=-v.z;gl_Position=projectionMatrix*v;}`,`
uniform float clock;
uniform vec2 viewSize;
uniform sampler2D refl,zMap;
 uniform sampler2D birdReflect;uniform vec4 gliders[3];uniform float swanView;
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
 float land=97.28/(608.-texture2D(zMap,sc).r*607.84);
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
 vec2 delta=(vec2(.013,.041)*slope)*(1.-.62*smoothstep(14.,87.,d));
 vec3 reflected=texture2D(refl,clamp(uv+delta,.002,.998),.72).rgb;
 float edge=max(.0,(land-dep)*abs(v.y));
 float f=pow(1.-max(0.,dot(v,normalize(vec3(slope.x*.078,1.,slope.y*.061)))),3.);
 vec3 base=vec3(.139,.219,.321)+.05*fb(u*.72)+.038*slope.y;
 float percent=.158+.291*f;
 vec3 col=mix(base,reflected,percent);
 if(twilight>.5)emission+=max(reflected-vec3(.23,.30,.43),vec3(0.))*vec3(.77,.57,.27)*(.46+percent);
 if(swanView>.5&&abs(u.x+36.)<25.&&abs(u.y+144.)<10.){
  float ripple=0.,shade=0.;
  for(int k=0;k<3;k++){
   vec4 s=gliders[k];vec2 offset=u-s.xy;
   float back=-dot(offset,s.zw),side=abs(dot(offset,vec2(s.w,-s.z)));
   float rr=length(vec2(back*.58,side));
   shade+=1.-smoothstep(.12,.46,rr);
   float r0=rr-.23+.009*slope.y;
   ripple+=sin(r0*42.-t*4.5)*exp(-abs(r0)*6.);
   float tail=side-.21-back*.34+.012*slope.x;
   ripple+=sin(tail*56.-t*2.)*exp(-abs(tail)*10.)*smoothstep(-.12,.44,back)*(1.-smoothstep(.6,2.8,back));
  }
  vec4 plumage=texture2D(birdReflect,clamp(uv+delta*.34+vec2(0.,ripple*.005),.002,.998));
  col=mix(col,plumage.rgb*.69+vec3(.035,.066,.103),plumage.a*.74);
  col=col*(1.-.57*shade)+ripple*.094;
 }
 col+=vec3(.036,.046,.055)*slope.y+.073*ring;
 col+=vec3(.103,.089,.070)*pow(max(.0,dot(reflect(-v,normalize(vec3(slope.x*.11,1.,slope.y*.09))),normalize(vec3(.32,.19,-1.)))),27.);
 col*=.71+.29*smoothstep(.0,.23,edge);
 float jagged=n(u*29.)*.041+fb(u*3.8)*.046;
 col=mix(col,vec3(.71,.785,.855),.7*(1.-smoothstep(jagged*.32,jagged*.83,edge)));
 gl_FragColor=vec4(air(col,p),1.);}
`,{depthTest:false,depthWrite:false});
for(let shape of [basins[0],basins[2]]){
 let x=shape.map(a=>a[0]),z=shape.map(a=>a[1]);
 let geo=new T.PlaneGeometry(Math.max(...x)-Math.min(...x)+8,Math.max(...z)-Math.min(...z)+8);
 geo.rotateX(-pi/2);geo.translate((Math.max(...x)+Math.min(...x))*.5,0,(Math.max(...z)+Math.min(...z))*.5);
 waterScene.add(new T.Mesh(geo,waterMat))
}



// 湖边的行道树和护木。近处使用立体枝杈，远处以相同树形减枝。
const taper=new T.CylinderGeometry(.47,1,1,10,1,false),tipRod=new T.CylinderGeometry(.18,1,1,4,1,true);
const branchesGeo=new T.CylinderGeometry(.67,1,1,6,1,false),stoneCap=new T.SphereGeometry(1,12,7);
function drift(x,y,z,w,h,l,col=0xe5eef9,angle=0){
 tmp.position.set(x,y,z);tmp.rotation.set(0,angle,0);tmp.scale.set(w,h,l);batch(stoneCap,col,S)
}
function wood(x,z,h,rad,sup=true,close=false,baseH=bank(x,z)){
 const foot=baseH-.043,dx=rnd(-.32,.32),dz=rnd(-.32,.32);
 const woodColor=pick([0x38352f,0x524841,0x3a3733,0x4c4843]);
 const center=t=>V(x+t*t*dx,foot+t*h,z+t*t*dz);
 line(center(0),center(.52),rad,woodColor,F,branchesGeo);
 line(center(.51),center(1),rad*.68,woodColor,F,tipRod);
 let count=close?22:sup?13:8,phase=rnd(-1,1);
 for(let i=0;i<count;i++){
  let t=.412+i*.56/count,az=i*2.39+phase+rnd(-.41,.42),s=h*rnd(.11,.196)*(1.31-t);
  let a=center(t),w=rad*(1.23-t)*rnd(.215,.384);
  let mid=a.clone().add(V(.57*Math.sin(az)*s,s*rnd(.19,.52),.57*Math.cos(az)*s));
  let end=mid.clone().add(V(.48*Math.sin(az+.16)*s,s*rnd(.24,.66),.45*Math.cos(az+.16)*s));
  line(a,mid,w,woodColor,F,branchesGeo);line(mid,end,w*.72,woodColor,F,tipRod);
  if((close||sup)&&i%4!==0&&s>.39){
   const rise=V(0,w*.83,0);
   line(a.clone().add(rise),mid.clone().add(rise),w*.61,0xced9e5,S,tipRod)
  }
  if(close||sup&&i%3===0){
   for(let sign of [-1,1]){
    let a1=mid.clone().lerp(end,rnd(-.27,.49)),f=az+sign*rnd(.48,1.28),ll=s*rnd(.21,.46);
    let b=a1.clone().add(V(Math.sin(f)*ll,ll*rnd(.46,1.66),Math.cos(f)*ll));
    line(a1,b,w*.52,woodColor,F,tipRod);
    if(close){
     let d=b.clone().add(V(.073*Math.cos(f),ll*.51,.067*Math.sin(f)));
     line(b,d,w*.21,woodColor,F,tipRod);
     const fork=a1.clone().lerp(b,.64);
     line(fork,fork.clone().add(V(.55*ll*Math.sin(az),ll*.68,.61*ll*Math.cos(az))),.36*w,woodColor,F,tipRod)
    }
   }
  }
 }
 stain(x,z,.76,.84,.54);stain(x,z,2,1.05,.19);clip(x,z,.37,.37);
 if(!sup)return;
 let height=clamp(h*.18,1.12,1.72);
 const top=V(x,foot+height,z);
 line(V(x,foot,z),top,rad*1.065,0x1a4856,8,round);
 if(close){
  for(let j=0;j<24;j++){
   let lo=j*height/24;
   pole(x,z,foot+lo,.013,rad*1.089,j%6?0x244251:0x89704b)
  }
  for(let i=0;i<7;i++)drift(x+rnd(-.18,.18),foot+.036,z+rnd(-.17,.17),rnd(.09,.19),rnd(.038,.082),rnd(.09,.18))
 }
 pole(x,z,foot+height-.055,.087,rad*1.47,0x222025);
 for(let i=0;i<4;i++){
  const a=pi*.25+i*pi*.5+.13,c=Math.cos(a),s=Math.sin(a),dist0=.45+.244*height;
  let tx=x+dist0*c,tz=z+dist0*s;
  let p=V(tx,Math.max(bank(tx,tz),baseH)-.093,tz),q=V(x+rad*.92*c,foot+height+.025,z+rad*.92*s);
  line(p,q,.026,0x463a2f,9);line(p,V(tx+c*.124,p.y+.32,tz+s*.124),.029,0x484339);
  if(close){
 let h0=Math.max(bank(tx,tz),baseH);
 drift(tx,h0+.017,tz,.122,.072,.096);
 let hook=V(tx+c*.049,p.y+.114,tz+s*.049);
 line(hook,p.clone().lerp(q,.094),.027,0x302923);
 line(p.clone().lerp(q,.041),p.clone().lerp(q,.078),.037,0x151a1c);line(q.clone().lerp(p,.01),q.clone().lerp(p,.054),.036,0x22232b);
 for(let j=0;j<3;j++){let p0=q.clone().lerp(p,.024+j*.009);line(p0,p0.clone().lerp(p,.004),.039,0x4f4941)}
 }
  stain(tx,tz,.27,.31,.49);clip(tx,tz,.04,.04)
 }
}
function curb(x1,z1,x2,z2,w=.166){
 let a=Math.atan2(x2-x1,z2-z1),l=Math.hypot(x2-x1,z2-z1),x=.5*(x1+x2),z=.5*(z1+z2);
 B(x,1.097,z,w,.18,l-.005,pick([0x9d9690,0x99968e,0xa7a096]),0,a);
 B(x,1.195,z,w*.945,.022,l+.001,0xf1f3fa,S,a);stain(x,z,.29,.29,.43)
}
const polar=(radius,a)=> a<0?[turnX+turnR*a,turnZ+radius]:a>pi/2?[turnX+radius,turnZ-turnR*(a-pi/2)]:[turnX+radius*Math.sin(a),turnZ+radius*Math.cos(a)];
const bedCenter=22.29,bedRadius=1.08,bedEnd=.73;
const bedPos=[],bedID=[];
function bedRow(x,r){
 let n=bedPos.length/3;
 for(let k=0;k<=10;k++){
 let z=bedCenter+r*(k/5-1);
 bedPos.push(x,1.199+.026*Math.sin(pi*k/10)+.008*fixed(x*6,z*6),z);
 if(n&&k){let i=n+k;bedID.push(i,i-1,i-12,i-12,i-11,i)}
 }
}
for(let i=84;i>=0;i--){
 let x=.73-i*.98;
 if(i)for(let s of [-1,1])curb(x,bedCenter+s*bedRadius,x+.98,bedCenter+s*bedRadius);
 bedRow(x,bedRadius-.043)
}
for(let i=0;i<28;i++){
 let f=a=>[bedEnd+bedRadius*Math.sin(a),bedCenter+bedRadius*Math.cos(a)];
 curb(...f(i*pi/28),...f((i+1)*pi/28));
 if(i<14)bedRow(bedEnd+1.04*Math.sin((i+1)*pi/28),1.04*Math.cos((i+1)*pi/28));
}
let bedG=new T.BufferGeometry();
bedG.setAttribute('position',new T.Float32BufferAttribute(bedPos,3));bedG.setIndex(bedID);
scene.add(new T.Mesh(bedG,shader(`varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,`
 uniform sampler2D stains;varying vec3 p;
 void main(){float ao=texture2D(stains,p.xz/200.+.5).r;
 vec3 col=vec3(.791,.857,.922)+.026*(fb(p.xz*9.)-.5)+.053*(n(p.xz*117.)-.5);
 gl_FragColor=vec4(air(col*(.43+.57*ao),p),1.);}`,{side:T.DoubleSide})));

wood(.28,22.16,8.98,.163,true,true,1.204);
for(let i=1;i<12;i++)wood(.28-7.46*i,22.24,rnd(7.6,9),.115,true,i<3,1.204);
for(let x=-89;x>-169;x-=8.6)wood(x,22.4,rnd(6.62,8.2),.096,true,false);
for(let i=0;i<20;i++){
 let x=-6.71-i*3.4,z=rnd(6.4,13.7);
 wood(x,z,rnd(4.7,7.1),rnd(.04,.073),true,i<5)
}
for(let j=0;j<18;j++){
 let z=5.65-j*8.45;
 wood(35.94,z,rnd(6.5,8.8),.106,true,j<3);
 if(j>6)wood(23.94,z-1.56,rnd(4.9,6.5),.074,true,false)
}
for(let x=-213;x<14;x+=7.96){
 wood(x,gateZ+12.4,rnd(7.41,10.46),.099,true,false);
 wood(x,gateZ-12.47,rnd(7.62,10.58),.112,true,false)
}
for(let j=0;j<19;j++)wood(-184,4-j*8.21,rnd(5,8),.09,true);
for(let j=0;j<14;j++)wood(-81+j*7.93,33.56,rnd(6,10),.102,true,j>7);


// 标识全部在本地绘制，不依赖外部图片
function panelTexture(size,paint){
 let t=tex(size,paint);t.wrapT=t.wrapS=T.ClampToEdgeWrapping;t.anisotropy=4;return t
}
function face(texture,x,y,z,w,h,a){
 let mat=shader(`varying vec2 st; varying vec3 p; void main(){p=(modelMatrix*vec4(position,1.)).xyz;st=uv;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,`
 uniform sampler2D picture;varying vec2 st;varying vec3 p;
 void main(){vec4 c=texture2D(picture,st);if(c.a<.5)discard;
 gl_FragColor=vec4(air(c.rgb*vec3(.865,.896,.95)+vec3(.012,.026,.048),p),1.);}`,{uniforms:{...uniforms,picture:{value:texture}},side:T.DoubleSide,alphaToCoverage:true});
 let m=new T.Mesh(sprig,mat);m.position.set(x,y,z);m.rotation.y=a;m.scale.set(w,h,1);scene.add(m);return m
}
const limitTex=panelTexture(512,(q,n)=>{
 q.fillStyle='#d12426';q.beginPath();q.arc(256,256,254,0,2*pi);q.fill();
 q.fillStyle='#f6f8fd';q.beginPath();q.arc(256,256,197,0,2*pi);q.fill();
 q.fillStyle='#101721';q.textAlign='center';q.font='bold 267px Arial';q.fillText('30',256,347)
});
function speedPost(){
 let pos=V(1.04,1.207,22.27),mid=V(.799,3.535,22.19),a=1.218,d=V(Math.sin(a),0,Math.cos(a));
 let eq=mid.clone().addScaledVector(d,.063);
 line(pos,mid,.032,0xa6b3b7);
 line(eq.clone().addScaledVector(d,-.024),eq,.358,0x9aa6a9,0,new T.CylinderGeometry(1,1,1,48));
 for(let s of [-1,1]){let p=mid.clone().addScaledVector(d,-.031);p.y+=s*.161;B(p.x,p.y,p.z,.49,.026,.05,0x778382,0,a)}
 let front=eq.clone().addScaledVector(d,.002);
 face(limitTex,front.x,front.y,front.z,.716,.716,a);
 drift(eq.x,eq.y+.354,eq.z,.127,.014,.029,0xedf3fa,a);
 clip(pos.x,pos.z,.16,.16);stain(pos.x,pos.z,.3,.29,.48);drift(pos.x,1.219,pos.z,.134,.038,.107)
}
speedPost();
const flagTex=['树木树人','至真至善'].map(words=>panelTexture(512,(q,n)=>{
 let g=q.createLinearGradient(0,0,n,9);g.addColorStop(0,'#096457');g.addColorStop(.42,'#128369');g.addColorStop(1,'#0d6d64');
 q.fillStyle=g;q.fillRect(0,0,n,n);
 q.fillStyle='#e5eef2';q.fillRect(0,440,n,72);
 q.save();q.translate(256,475);q.scale(3,1);q.strokeStyle='#136b66';q.lineWidth=3;q.beginPath();q.arc(0,0,21,0,2*pi);q.stroke();
 for(let j=-2;j<=2;j++){q.beginPath();q.moveTo(0,-15);q.lineTo(j*6,9);q.lineTo(0,14);q.stroke()}q.restore();
 q.scale(3,1);q.fillStyle='#f1f6ee';q.font='46px SimSun,serif';q.textAlign='center';
 for(let j=0;j<4;j++)q.fillText(words[j],84,103+j*86)
}));
function lamp(x,z,a,banners=true,base=bank(x,z)){
 let c=Math.cos(a),s=Math.sin(a),dark=0x26343f;
 pole(x,z,base,7.24,.059,dark);pole(x,z,base,.78,.087,dark);
 let p=V(x,base+7.21,z),t=V(x-.76*s,base+7.52,z-.76*c);
 winter.lamp(t.x,t.y-.065,t.z);
 line(p,t,.042,dark);B(t.x,t.y,t.z,.21,.078,.66,dark,0,a);B(t.x,t.y+.043,t.z,.19,.025,.65,white,S,a);
 if(banners){
 for(let k of [2.43,4.25])B(x,base+k,z,1.38,.037,.042,dark,0,a);
 for(let side of [-1,1])face(flagTex[side===1?1:0],x+c*.354*side,base+3.34,z-s*.354*side,.523,1.775,a)
 }
 clip(x,z,.17,.17);stain(x,z,.48,.6,.56)
}
lamp(-1.49,22.27,.58,true,1.2);
for(let i=0;i<8;i++)lamp(35.61,2.5-i*18.36,.07);
for(let i=0;i<9;i++)lamp(-19.55-i*16.6,22.65,1.29);
for(let i=0;i<12;i++)for(let sign of [-1,1])lamp(7.8-19.7*i,gateZ+10.55*sign,1.42);
const warning=panelTexture(512,(q,n)=>{
 q.fillStyle='#1a524e';q.fillRect(0,0,n,n);q.strokeStyle='#cde7d9';q.lineWidth=7;q.strokeRect(5,5,n-10,n-10);
 q.scale(1.25,1);q.fillStyle='white';q.font='bold 67px Microsoft YaHei';q.textAlign='center';q.fillText('温馨提醒',205,108);
 q.font='47px Microsoft YaHei';q.fillText('救生设施',205,235);q.fillText('非紧急情况',205,330);q.fillText('请勿动用',205,421)
});
const buoyGeo=new T.TorusGeometry(.307,.083,16,60),stripeGeo=new T.TorusGeometry(.307,.088,16,11,.283);
function lifebuoy(x,z,a){
 let c=Math.cos(a),s=Math.sin(a),y=bank(x,z);
 function at(t,h,b=0){t+=.143*(1.-h);return V(x+t*c+b*s,y+h,z-t*s+b*c)}
 function rail(i,h,j,k,b=0,b1=b){line(at(i,h,b),at(j,k,b1),.017,0xc0c5ca)}
 for(let side of [-1,1]){
  rail(.285*side,0,.241*side,1.79,.14,-.082);rail(.23*side,0,.23*side,1.56,-.286,-.07);
  rail(.284*side,.035,.284*side,.094,.138,.132);
  stain(x+.28*c*side,z-.28*s*side,.218,.248,.57)
 }
 rail(-.24,1.79,.24,1.79,-.08);rail(0,1.79,0,1.24,-.08,.05);rail(-.246,.38,.246,.38,.095);
 tmp.position.copy(at(.097,1.068,.002));tmp.rotation.set(0,a,.33,'YXZ');tmp.scale.set(1,1,1);batch(buoyGeo,0xff6324,0);
 for(let k=0;k<4;k++){tmp.rotation.set(0,a,.33+k*pi*.5,'YXZ');batch(stripeGeo,0xf4e9d0,0)}
 let pt=at(-.09,.834,.17);
 B(pt.x,pt.y,pt.z,.486,.425,.027,0xabb8be,0,a);
 let front=at(-.09,.834,.186);face(warning,front.x,front.y,front.z,.469,.411,a);
 let lid=at(-.09,1.054,.165);B(lid.x,lid.y,lid.z,.491,.024,.042,white,S,a);
 clip(x,z,.87,.58);stain(x,z,1.06,.69,.38)
}
lifebuoy(5.66,15.90,-.34);
lifebuoy(-69.4,-3.5,-.95);
const tag=panelTexture(256,(q,n)=>{q.fillStyle='#e7bd47';q.fillRect(0,0,n,n);q.fillStyle='#372d26';q.font='bold 47px Microsoft YaHei';q.textAlign='center';q.scale(1,1.92);q.fillText('水深危险',128,85)});
let ropePosts=[[-39,-2.4],[-32,-1.92],[-25,-1.36],[-18,-.34],[-10.7,2.25],[-3.45,4.29],[2.46,5.61],[8.31,6.19],[12.21,6.93],[17.18,6.92],[21.03,4.4],[21.93,-5.37],[21.42,-11.67],[21.36,-21.1]];
const cordPoints=ropePosts.map(([x,z],i)=>{
 let y=bank(x,z);pole(x,z,y-.06,1.076,.023,0x39393a);
 if(i===4||i===6||i===8)wood(x,z,rnd(4.92,6.64),.044,false,true);
 pole(x,z,y+.966,.049,.053,0xb69b39);clip(x,z,.11,.11);
 return V(x,y+.99,z)
});
for(let j=1;j<cordPoints.length;j++){
 let a=cordPoints[j-1],b=cordPoints[j],sag=rnd(.176,.34);
 let point=(k,level)=>{let p=a.clone().lerp(b,k);p.y-=level*.461+sag*k*4*(1-k);return p};
 for(let k=0;k<2;k++)for(let m=0;m<11;m++)line(point(m/11,k),point((m+1)/11,k),.0112,0x363637);
 if(j===5||j===9){let p=point(.55,0);face(tag,p.x,p.y-.096,p.z,.291,.156,Math.atan2(a.z-b.z,b.x-a.x))}
}

// 视频中救生圈一侧的低矮草地灯
for(let [x,z,a] of [[18,9.17,.24],[-9.11,6.47,-.18],[23.1,-15,.61]]){
 let y=bank(x,z);pole(x,z,y,.32,.021,steel);
 tmp.position.set(x,y+.352,z);tmp.rotation.set(-.79,a,0,'YXZ');tmp.scale.set(.313,.22,.049);batch(box,0x273239,0);
 stain(x,z,.31,.28,.35)
}


// 远景按实拍中能看见的楼群高低关系简化
function tower(x,z,w,h,d,shade=0x394d60){
 B(x,h/2,z,w,h,d,shade,P);
 B(x,h*.51,z+d*.5,w*.936,h*.954,.134,0x395167,G);
 for(let i=0;i<w;i+=.86)B(x-w*.5+i,h*.501,z+d*.5+.17,.154,h,.32,shade);
 for(let j=0;j<h;j+=3.45)B(x,j+.56,z+d*.5+.12,w,.38,.22,shade);
 for(let dir of [-1,1]){
 let xx=x+(w*.5+.1)*dir;
 for(let j=0;j<h-2.8;j+=3.48)B(xx,j+1.71,z,.14,1.99,d*.85,0x2c455c,G);
 for(let i=-d*.405;i<d*.446;i+=1.74)B(xx+.11*dir,h/2,z+i,.28,h,.335,shade)
}
B(x,h*.51,z-d*.5,w*.941,h*.925,.19,0x304054,G);
 for(let i=0;i<w;i+=1.56)B(x-w*.5+i,h*.496,z-d*.5-.136,.256,h,.31,shade);
 for(let j=0;j<h;j+=3.45)B(x,j+.4,z-d*.5-.131,w,.68,.22,shade);
 B(x,h+.12,z,w+.17,.27,d+.14,0xd5e0ee,S)
}

tower(113,-306,19,32,22,0x263544);tower(132,-314,17,22.7,23);tower(61,-299,19,18,24,0x4f606d);tower(144,-324,18,21,20);
tower(-117,-241,57,14,24,0x8a929c);tower(-80,-232,31,12.5,22,0xa4acae);
B(-79,5.2,-207,49,8.6,23,0x354256,P);B(-79,9.65,-207,50,.27,23.2,0xcdd5dc,S);
for(let i=0;i<28;i++)B(-102.8+i*1.77,5,-195.48,.087,8.47,.197,0x444e58);
for(let x of [-315,-272])for(let z of [-212,-157,-84,-18,26])tower(x,z,24,rnd(17,26),44,pick([0xaa7259,0xd0d5da,0xb7795f]));
for(let j=0;j<4;j++)tower(-158+j*43,137,38,11,21,0xa4a9b1);
for(let j=0;j<57;j++){let x=rnd(47,59),z=rnd(-110,42);wood(x,z,rnd(6,12.1),rnd(.054,.13),false,false)}
for(let i=0;i<54;i++){
 let z=38-i*3;B(42.2,1.83,z,.265,1.48,.23,0xc5bfae);B(42.2,2.61,z,.385,.102,.381,white,S);
 for(let h of [1.34,2.38])B(42.2,h,z-1.5,.061,.065,3,steel);
 for(let j=1;j<12;j++)B(42.2,1.86,z-.25*j,.026,1.07,.025,0x37424a)
}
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
for(let [k,line] of shores.entries())for(let j=0;j<line.length;j++){
 let p=line[j],s=1+.66*Math.sin(.426*p.x-p.z*.56)+.44*Math.cos(1.28*p.z+.468*p.x);
 if(k===0&&s<.61)continue;
 if(k===1&&p.z< -135&&p.x> -42&&p.x< -28&&j%6)continue;
 if(k===0&&p.z< -146&&p.x> -39&&p.x< -31&&j%5)continue;
 let thick=k?(s<.49?1:3):6;
 for(let u=0;u<thick;u++){
 let x=p.x+rnd(-.47,.57),z=p.z+rnd(-.32,.36),y=bank(x,z);
 if(y<-.14||y>.57)continue;
 let hh=rnd(.17,.51)*(k?1.1+.55*s:s);
 if(p.z< -135&&p.x> -42&&p.x< -28)hh*=.39;
 for(let m=0;m<5;m++){
 let dx=rnd(-.2,.2),dz=rnd(-.21,.17);
 let h=hh*rnd(.53,1.25);
 stem(x+rnd(-.06,.07),y-.063,z+rnd(-.07,.08),h,rnd(.008,.019),dx,dz,pick([0x605246,0x82644b,0x4c423b,0x756455,0x715e45]));
 if(m%4===0)stem(x+dx,y+h-.084,z+dz,.091,.017,.021,dz*.12,0xbeb6a6)
 }
 }
}
// 固定原版其余草木的随机起点，隔离岛上布景变动。
seed=45174483;
for(let j=0;j<670;j++){
 let x=rnd(-44,14),z=rnd(2.1,14.9),y=bank(x,z);if(y<.01||y>1.09||roadGap(x,z)<4.6)continue;
 for(let i=0;i<5;i++)stem(x,y-.019,z,rnd(.052,.187),.007,rnd(-.082,.082),rnd(-.135,.137),0x594f42)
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
 void main(){vec4 a=texture2D(grove,st);if(a.a<.27||st.y>.989)discard;gl_FragColor=vec4(air(mix(a.rgb,vec3(.09,.159,.237),.65),p),1.);}`,{side:T.DoubleSide}),202);
for(let i=0;i<202;i++){
 let theta=i*2.4,d=rnd(242,308),h=rnd(5.2,12.9);
 tmp.position.set(Math.sin(theta)*d-61,h*.48,Math.cos(theta)*d-80);tmp.rotation.set(0,theta+rnd(-.43,.44),0);tmp.scale.set(rnd(17,37),h,1);tmp.updateMatrix();back.setMatrixAt(i,tmp.matrix)
}
scene.add(back);

// 由小枝、带雪叶丛和不同亮度的树冠构成路外林带
const canopy=tex(512,(q,n)=>{
 q.lineCap='round';
 function sprout(x,y,phi,len,w,k){
  let a=x+Math.sin(phi)*len,b=y-Math.cos(phi)*len;
  q.beginPath();q.moveTo(x,y);q.lineTo(a,b);q.strokeStyle=pick(['#31363b','#2c3539','#414b50']);q.lineWidth=w;q.stroke();
  if(k>0){for(let j=-1;j<2;j++)sprout(a,b,phi*.81+.59*j+rnd(-.41,.41),len*rnd(.53,.81),w*.6,k-1)}
  else{
   for(let j=0;j<66;j++){
    let dx=rnd(-40,40),dy=rnd(-32,32);if(dx*dx+dy*dy*1.45>1443)continue;
    let x0=a+dx,y0=b+dy;
    q.fillStyle=pick(['#1a2927','#223631','#293c36','#414e42','#344b41','#23312d']);
    q.beginPath();q.ellipse(x0,y0,rnd(4,12),rnd(2,6),rnd(-1.8,1.8),0,2*pi);q.fill();
    if(rand()<.09&&dy<0){q.fillStyle='#bbcfdf';q.fillRect(x0-2,y0-2,rnd(4,9),3)}
   }
  }
 }
 for(let i=-2;i<=2;i++)sprout(254,482,.24*i,rnd(93,127),14,4);
 q.clearRect(0,0,n,4);q.clearRect(0,0,3,n);q.clearRect(n-3,0,3,n);
});
canopy.wrapT=canopy.wrapS=T.ClampToEdgeWrapping;uniforms.canopy={value:canopy};
const forest=[];
function evergreen(x,y,z,w,h){
 const phi=rnd(0,pi);
 for(let i=0;i<3;i++){
  tmp.position.set(x+rnd(-.04,.04)*w,y+h*.38,z);tmp.rotation.set(.02,phi+pi*i/3,.023);
  tmp.scale.set(w*rnd(.93,1.19),h*rnd(.92,1.24),1);tmp.updateMatrix();forest.push(tmp.matrix.clone())
 }
}
for(let j=0;j<58;j++)evergreen(rnd(47,59),.9,rnd(-117,44),rnd(4,8.2),rnd(4.4,9.3));
for(let j=0;j<48;j++)evergreen(rnd(-112,24),.8,rnd(42,53),rnd(4,10),rnd(5,10));
for(let j=0;j<35;j++)evergreen(rnd(-215,-205),1,rnd(-136,36),rnd(5.2,13),rnd(6,12));
for(let j=0;j<26;j++)evergreen(rnd(-16,26),1,rnd(-224,-206),rnd(4,10),rnd(3,6));
/*ISLAND*/
seed=2139316542;
const edgeTrees=new T.InstancedMesh(sprig,shader(`varying vec2 st;varying vec3 p;void main(){st=uv;p=(instanceMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,`
 varying vec2 st;varying vec3 p;uniform sampler2D canopy;void main(){vec4 t=texture2D(canopy,st);if(t.a<.43)discard;vec3 c=t.rgb*(.49+.64*st.y)+vec3(.024,.034,.094);gl_FragColor=vec4(air(c,p),1.);}`,{side:T.DoubleSide,alphaToCoverage:true}),forest.length);
forest.forEach((m,i)=>edgeTrees.setMatrixAt(i,m));scene.add(edgeTrees);


// 弯道上的碎雪随车辙断续分布，少量雪团从侧面也能看到高度
{
let slush=new T.IcosahedronGeometry(1,1),grainSnow=new T.IcosahedronGeometry(1,0);
let saveSeed=seed;
for(let k=0;k<213;k++){
 let a=rnd(-.53,1.61),gap=pick([-2.94,-1.38,1.06,2.63]),side=(rand()<.5?-1:1);
 let n=Math.ceil(rnd(6,27)),off=rnd(.118,.225)*side;
 for(let m=0;m<n;m++){
 let th=a+.00095*m,rr=turnR+gap+off, [u,v]=polar(rr,th);
 let offset=.071*Math.sin(.51*v+.08*u)+.048*Math.sin(u-.18*v);
 let [x,z]=polar(rr-offset+rnd(-.096,.096),th+rnd(-.002,.002));
 let h=rnd(.006,.026);
 tmp.position.set(x,1.051+h*.25,z);tmp.scale.set(rnd(.023,.085),h,rnd(.024,.092));tmp.rotation.set(.21,rnd(0,pi),.18);
 batch((z>16&&x<17&&!touch)?slush:grainSnow,pick([0xdde3eb,0xf6f9fe,0xc8d3df,0xe8f0fa]),S)
 }
}
seed=saveSeed;
}


// 校门沿水杉大道的中线设置。由校外朝西看，南侧在视线左边。
const gx=49,gz=gateZ,wall=0xd5c9aa,woodRed=0x743b31,trim=0x4b3f36;
const roofStone=0xb06c42,cream=0xe6dfc9;
function roof(x,z,w,l,level,rise){
 const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
 const geometry=new T.BufferGeometry(),pos=[],idx=[];
 const ring=(r,k)=>V(x+r[0]*(w*.5-k*.97*rise),level+k*rise+Math.pow(1-k,4)*.06,z+r[1]*(l*.5-k*.97*rise));
 for(let j=0;j<4;j++){
  let a=corners[j],b=corners[(j+1)%4],base=pos.length/3;
  for(let k of [0,.27,1])for(let r of [a,b]){let v=ring(r,k);pos.push(v.x,v.y-.063*(k===.27),v.z)}
  for(let k=base;k<base+4;k+=2)idx.push(k,k+1,k+2,k+1,k+3,k+2);
  let p=ring(a,0),q=ring(a,1),v=ring(b,1);
  line(p,q,.097,roofStone);line(q,v,.099,roofStone);
  for(let e of [p,q,v])e.y+=.074;
  line(p,q,.069,0xeef3fd,S);line(q,v,.068,0xf4f6fb,S);
  let n=Math.floor(p.distanceTo(ring(b,0))/.27);
  for(let i=0;i<n;i++){
   let u=ring(a,0).lerp(ring(b,0),(i+.5)/n),top=ring(a,1).lerp(ring(b,1),(i+.5)/n);
   u.y-=.044;line(u,u.clone().lerp(top,.18),.069,roofStone);
  }
 }
 geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));geometry.setIndex(idx);
 scene.add(new T.Mesh(geometry,shader(`varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,`
 varying vec3 p;void main(){
 vec3 nrm=normalize(cross(dFdx(p),dFdy(p)));
 float rough=fb(p.xz*6.5);
 vec3 c=mix(vec3(.45,.251,.148),vec3(.8,.867,.94),smoothstep(.17,.32,rough))*(.966+.16*nrm.z-.055*nrm.x);
 gl_FragColor=vec4(air(c,p),1.);}`,{side:T.DoubleSide})));
 B(x,level-.063,z,w,.166,l,roofStone);
 B(x,level-.228,z,w-.24,.175,l-.24,trim);
 B(x,level+rise-.079,z,w-1.94*rise,.184,l-1.94*rise,0xe0ebf6,S)
}
function towerGate(z,side){
 let x=gx-1.8;
 B(x,4.1,z,4.45,6.04,4.48,wall,P);
 B(x,1.44,z,4.74,.73,4.83,0xa9a596,P);
 for(let p of [-1,1]){
  let a=x+2.243*p;
  B(a,3.97,z,.092,2.23,2.56,0x915446,R);B(x,4.1,z+2.257*p,2.41,2.18,.084,0x9d5741,R);
  for(let j of [-1,1])B(a,4.16,z+j*1.97,.106,5.64,.157,cream);
  B(a,5.15,z,.19,.094,2.83,0xddd1b9);B(a,2.82,z,.15,.088,2.8,0x9f735c);
  for(let i=-2;i<=2;i++)B(a+.068*p,3.975,z+.476*i,.062,2.21,.041,0x75432f);
 }
 B(x,6.59,z,4.89,.136,4.88,0x72503b);B(x,6.84,z,5.11,.326,5.11,0x392e28);
 for(let i=-5;i<=5;i++)for(let k of [-1,1]){
   B(x+2.51*k,7,z+i*.437,.59,.228,.121,0x855338);
   B(x+i*.437,7,z+2.51*k,.121,.228,.59,0x855338)
 }
 roof(x,z,6.25,6.22,7.32,1.4);
 clip(x,z,4.79,4.81);
 let zz=z+side*10.22;
 B(x,3.08,zz,3.5,4.02,15.96,0xd7ceb6,P);
 B(x,1.34,zz,3.7,.59,16.11,0x928479);
 for(let i=-3;i<4;i++){
  B(x-1.774,3.15,zz+i*1.99,.12,1.77,1.42,0x304053,G);
  B(x-1.896,3.16,zz+i*1.99,.08,1.78,.065,trim)
 }
 roof(x,zz,4.59,16.73,5.23,1.06);clip(x,zz,3.79,16.23);
 let boothZ=z-side*3.79;
 B(gx+.5,1.68,boothZ,2.52,1.21,1.61,0x657580,P);
 B(gx+.5,2.93,boothZ,2.49,1.46,1.57,0x243240,G);
 for(let i of [-1,1])for(let k of [-1,1])B(gx+.5+i*1.23,2.91,boothZ+k*.774,.094,1.66,.091,0x585859);
 B(gx+.5,3.764,boothZ,2.91,.17,2.01,trim);B(gx+.5,3.873,boothZ,2.93,.084,2.04,white,S);
 clip(gx+.5,boothZ,2.71,1.69);
 for(let j=0;j<8;j++){
  let zz=boothZ-side*(1.11+j*.122);
  B(gx,1.81,zz,.092,1.45,.063,0x77828a);
  line(V(gx,1.13,zz),V(gx,2.56,zz-.3*side),.022,0x7c888e)
 }
}
for(let side of [-1,1])towerGate(gz+side*31.2,side);
B(gx,1.145,gz,6.29,.191,39.6,0xb0a89e);
B(gx,1.264,gz,6.12,.113,39.43,white,S);
B(gx,2.14,gz,1.15,1.83,38.5,0xa9a69c,P);
B(gx,3.084,gz,1.24,.091,38.64,white,S);clip(gx,gz,1.63,38.69);
for(let j=0;j<6;j++){
 let z=gz+(2.5-j)*5.74;
 B(gx,2.72,z,1.64,2.978,3.07,0xe0dfd6,P);
 B(gx,4.234,z,1.71,.09,3.11,0xf0f5fc,S);
 let letter=panelTexture(512,(q,n)=>{
   q.font='bold 425px KaiTi, STKaiti, SimSun, serif';q.textAlign='center';q.textBaseline='middle';
   q.shadowColor='#292124a8';q.shadowOffsetX=4;q.shadowOffsetY=6;q.shadowBlur=5;
   q.fillStyle='#ad201f';q.fillText('南京林业大学'[j],n/2,n*.53,n*.91);
 });
 face(letter,gx+.826,2.69,z,2.91,2.87,pi*.5);
}
for(let s of [-1,1]){
 let z=gz+19.53*s;
 pole(gx,z,1.31,2.46,.087,0x3f4547);
 winter.lamp(gx+.24,3.81,z,.88);
  B(gx,3.8,z,.436,.45,.431,0xd8e2e6);B(gx,4.06,z,.546,.118,.523,trim);
 for(let i=0;i<5;i++){let x=25+2.59*i;pole(x,gz+s*7.86,1.05,.75,.087,0x565a5e);pole(x,gz+s*7.86,1.635,.092,.09,0xe9cc63);clip(x,gz+s*7.86,.15,.15)}
 for(let i=0;i<9;i++){let x=56.52+2.38*i;wood(x,gz+s*25.2,rnd(6.4,8.81),.124,true,false)}
 for(let i=0;i<6;i++){let x=72+4.84*i;wood(x,gz+s*36.4,rnd(6.4,9.41),.126,true,false)}
 for(let x of [24.6,57.86,71.12])lamp(x,gz+s*23,1.48,false);
}

// 校门石牌下的圆头路缘和雪坡
for(let side of [-1,1]){
 let end=gz+side*19.8;
 for(let k=0;k<17;k++){
 const point=t=>[gx+3.06*Math.cos(t),end+side*3.06*Math.sin(t)];
 let a=pi*k/17,b=pi*(k+1)/17;
 curb(...point(a),...point(b));
 }
 drift(gx,1.15,end,3.05,.187,3.04);
 clip(gx,end,5.53,3.83)
}
for(let k=0;k<4;k++){
 let z=gz-15+10*k;
 stain(gx,z,6.6,7.5,.41)
}

const kinds=['BASE','PANEL','GLASS','BRICK','POWDER','LEAF','TREE','TWIG','WRAP','STAKE'].map(k=>shader(vertex,fragment,{defines:{[k]:1},side:(k==='LEAF'||k==='TWIG')?T.DoubleSide:T.FrontSide,alphaToCoverage:(k==='LEAF'||k==='TWIG')}));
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
 float z(vec2 uv){return 97.28/(608.-texture2D(depth,uv).r*607.84);}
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
 c=(c-.47)*1.073+.47;
 c=mix(c,vec3(dot(c,vec3(.23,.65,.12))),.083);
 c*=vec3(.943,.983,1.021);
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
float d=97.28/(608.-texture2D(depth,gl_FragCoord.xy/viewSize).r*607.84);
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
 uniforms.roadReflection.value=noise;r.setRenderTarget(wet);r.clear();r.render(scene,mirror);uniforms.roadReflection.value=wet.texture}
 r.setRenderTarget(color);r.clear();r.render(scene,cam);
 r.setRenderTarget(still);r.clear();r.render(post,screenCam);r.setRenderTarget(null)
}
let aerial=true,alt=1,yaw=0,pitch=-.133,dirty=true,key={},mx=0,mz=0,joyId=null,lookId=null,lastX,lastY,tick=0,previous=0,idle=0,slow=0,quality=1,steady=0,hadMotion=false,moveQuality=1;
const pad=$('joy'),tips=$('tips'),header=document.querySelector('header');
if(touch)pad.style.display='block';

let zoom=1,orbit=0,land=null,from=null,stepPitch=0,dragged=false;
// 视频 24.5 秒、26.5 秒、39.2 秒的相对取景位置。人物沿地面走，眼高另算。
const views=[
 {x:-.625,z:28.41,a:0,yaw:-.591,pitch:.038},
 {x:.635,z:27.55,a:0,yaw:-.128,pitch:.023},
 {x:4.03,z:22.50,a:0,yaw:-.441,pitch:.055},
 {x:102,z:-165.5,a:0,yaw:1.563,pitch:.04},
 {x:16.42,z:-155.12,a:0,yaw:1.994,pitch:-.029},
 {x:33,z:46,a:1,yaw:.742,pitch:-.76},
 {x:-1.53,z:7.64,a:0,yaw:.918,pitch:-.095},
 {x:-27.45,z:-133.6,a:0,yaw:1.57,pitch:touch?-.184:-.208},
 {x:-35,z:-151.25,a:0,yaw:3.10,pitch:touch?-.169:-.19,lens:.945}];
ui('tour').lastChild.textContent='沿湖步行';
let height=119;const slide=$('heightSlide');slide.max=166;slide.oninput=()=>{height=+slide.value;dirty=true;hide()};
function help(){tips.textContent=touch?'左手移动　右手转头　双指缩放':'WASD 移动　·　拖动转头　·　滚轮变焦　·　空格跳跃　·　F 飞行'}
function hide(){tips.style.opacity=0;header.style.opacity=0}
function modeLabel(){walker.reset(!aerial);$("heightPanel").hidden=!aerial;$('mode').lastChild.textContent=aerial?'到地面':'看航拍'}
function inRope(x,z){
 if(z< -23||x< -41||z>13||x>23)return false;
 for(let j=1;j<ropePosts.length;j++){
 let [u,v]=ropePosts[j-1],[xx,zz]=ropePosts[j],dx=xx-u,dz=zz-v;
 let t=clamp(((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz),0,1);
 if((u+t*dx-x)**2+(v+t*dz-z)**2<.10)return true
 }
 return false
}
function safe(x,z){
 return x> -198&&x<107&&z> -202&&z<43&&(x<41.75||z< -125)&&dist(x,z)>(onIslet(x,z)?.94:1.44)&&!inRope(x,z)&&!collide.some(s=>x>s[0]&&x<s[1]&&z>s[2]&&z<s[3])
}
function nearest(x,z){
 if(safe(x,z))return {x,z};
 for(let d=.43;d<165;d+=.6)for(let i=0;i<40;i++){
 let a=x+Math.sin(i*pi*.05)*d,b=z+Math.cos(i*pi*.05)*d;
 if(safe(a,b)&&dist(a,b)>1.5)return {x:a,z:b}
 }
 return {x:6,z:18}
}
function toggle(){
 if(orbit)return;
 aerial=!aerial;modeLabel();hide();dirty=true;
 let p=cam.position;
 if(aerial){height=53;slide.value=height}
 from={x:p.x,z:p.z};land=aerial?null:nearest(p.x,p.z);orbit=1;
 if(!aerial&&current===10&&Math.hypot(p.x-33,p.z-46)<3)land=nearest(5.7,18.4);
 stepPitch=aerial?clamp(pitch-.6,-1.42,-.45):clamp(pitch+.57,-.26,.09);
}
function reset(){
 const v=views[current-5];height=119;slide.value=height;orbit=0;land=null;joyStop();key={};lookId=null;
 contacts.clear();aerial=v.a>.5;alt=aerial?1:0;cam.position.set(v.x,1.64,v.z);
 yaw=v.yaw;pitch=v.pitch;zoom=v.lens||1;if(current===13)birds.rewind();modeLabel();dirty=true;idle=0;header.style.opacity=1;tips.style.opacity=1;help();updateLens()
}
visit=id=>{reset();let mask=$('shade');mask.style.transition='none';mask.style.opacity=1;requestAnimationFrame(()=>{mask.style.transition='opacity .57s';mask.style.opacity=0})};
$('home').onclick=reset;$('mode').onclick=toggle;
function resize(){
 let w=gameView.w,h=gameView.h,ratio=Math.min(devicePixelRatio,2,Math.sqrt((touch?1120000:2200000)/(w*h)))*quality;
 r.setPixelRatio(ratio);r.setSize(w,h);r.getDrawingBufferSize(uniforms.viewSize.value);let sz=uniforms.viewSize.value;
 color.samples=r.capabilities.isWebGL2&&quality>.71?4:0;color.setSize(sz.x,sz.y);still.setSize(sz.x,sz.y);
 wet.setSize(Math.min(850,Math.ceil(sz.x*.62)),Math.min(680,Math.ceil(sz.y*.62)));
 birds.resize(sz);
 cam.aspect=w/h;updateLens();dirty=true
}

function updateLens(){
 let vf=cam.aspect<1?74:Math.min(62,Math.max(40,2*Math.atan(.704/cam.aspect)*180/pi)),high=cam.aspect<1?79:Math.min(74,2*Math.atan(1.03/cam.aspect)*180/pi);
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

function eyeLevel(x,z){
 let inBed=1-smooth((Math.hypot(Math.max(x-bedEnd,0),z-bedCenter)-.87)/.37);
 return 1.575+bank(x,z)+.135*inBed*smooth((x+82)/.46);
}
// 保持人眼视高从路边走到救生圈，再转向开阔的水面
const route=[
 [-6.62,0,29.47,-.219,.056,43.3],
 [-4.25,0,29.11,-.34,.023,43.3],
 [-2.23,0,28.87,-.54,.041,43.3],
 [-.625,0,28.41,-.591,.038,43.3],
 [.635,0,27.55,-.128,.023,43.3],
 [2.24,0,26.91,-.069,.045,43.3],
 [3.09,0,25.96,.047,.036,43.3],
 [3.54,0,24.48,.23,.051,43.3],
 [4.03,0,22.50,-.441,.055,43.3],
 [5.27,0,20.2,-.423,.011,43.3],
 [7.47,0,17.41,.131,-.051,43.3],
 [7.93,0,14.14,.632,-.043,43.3],
 [6.28,0,11.76,1.073,-.019,43.3],
 [3.88,0,9.66,1.131,-.053,43.3],
 [.84,0,8.18,.677,-.035,43.3],
 [-1.46,0,7.47,.35,-.005,43.3],
 [-2.22,0,7.41,-.213,.016,43.3]
];
function routeView(seconds){
 let s=clamp(seconds/32,0,1);
 let pos=s*(route.length-1),n=Math.min(route.length-2,Math.floor(pos)),t=pos-n;
 let a=route[Math.max(0,n-1)],b=route[n],c=route[n+1],d=route[Math.min(n+2,route.length-1)];
 const get=k=>b[k]+.5*t*(c[k]-a[k]+t*(2*a[k]-5*b[k]+4*c[k]-d[k]+t*(3*(b[k]-c[k])+d[k]-a[k])));
 const x=get(0),z=get(2);
 cam.position.set(x,eyeLevel(x,z)+.012*Math.sin(seconds*8.67),z);cam.rotation.set(get(4),get(3),0,'YXZ');
 cam.fov=clamp(get(5)+Math.max(0,1.70-cam.aspect)*22,41,82);
 cam.updateProjectionMatrix();let f=Math.tan(cam.fov*pi/360);postUniforms.proj.value.set(f*cam.aspect,f);
 ui('progress').style.transform='scaleX('+s+')'
}
function pauseLabel(){
 ui('takeOver').hidden=!(tourOn&&paused);
 ui('holdIcon').setAttribute('d',paused?'M7 5 18 12 7 19Z':'M8 5v14m8-14v14');
 ui('hold').title=tourTime>=32?'重新漫游':paused?'继续漫游':'暂停漫游';ui('hold').setAttribute('aria-label',ui('hold').title)
}
ui('hold').onclick=()=>{if(paused&&tourTime>=32)tourTime=0;paused=!paused;pauseLabel()};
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
 ui('tour').lastChild.textContent=tourOn?'退出漫游':'沿湖步行';
 ui('tourIcon').setAttribute('d',tourOn?'M5 5h14v14H5Z':'M6 4 20 12 6 20Z');
 ui('hold').hidden=!tourOn;dirty=true
};

const syncMap=setupMap(cam,{shores,route});
ui('takeOver').onclick=()=>{
 if(!tourOn||!paused)return;
 const here=cam.position.clone(),facing=cam.rotation.y,tilt=cam.rotation.x,lens=cam.fov;
 ui('tour').click();
 aerial=false;alt=0;orbit=0;land=null;modeLabel();
 cam.position.copy(here);yaw=facing;pitch=tilt;zoom=1;updateLens();
 zoom=clamp(lens/cam.fov,.46,1.22);updateLens();
 const nearest=[5,6,7,11].map(id=>({id,v:views[id-5]})).sort((a,b)=>
   Math.hypot(a.v.x-here.x,a.v.z-here.z)-Math.hypot(b.v.x-here.x,b.v.z-here.z))[0];
 updatePlace(nearest.id);syncMap();dirty=true;announce('已切换为自由步行')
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
 tourTime=Math.min(32,tourTime+Math.min(.35,delta));
 if(tourTime>=32){paused=true;pauseLabel()}routeView(tourTime);
 dirty=true;
 }else routeView(tourTime)
 }else{
 if(aerial&&!orbit&&(key.KeyQ||key.KeyE)){height=clamp(height+dt*26*(key.KeyE?1:-1),5,166);slide.value=height;dirty=true}
 if(len>.055&&!orbit){
 let speed=dt*(aerial?24.73*((key.ShiftLeft||key.ShiftRight)?2.46:1):strideSpeed)/Math.max(1,len),xx=p.x+speed*(Math.cos(yaw)*x+Math.sin(yaw)*z),zz=p.z+speed*(Math.cos(yaw)*z-Math.sin(yaw)*x);
 if(aerial){p.x=clamp(xx,-201,108);p.z=clamp(zz,-221,70)}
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
 const stride=walker.frame(dt,p.x-bx,p.z-bz,snowAt(p.x,p.z),!aerial&&!orbit,(dx,dz)=>step(p,dx,dz));
 if(stride.lens)updateLens();if(stride.changed)dirty=true;
 let eye=eyeLevel(p.x,p.z)+stride.lift;
 p.y=eye+(height-eye)*smooth(alt);
 cam.rotation.set(pitch,yaw,0,'YXZ');if(dirty)syncMap();
 }
if(tourOn&&!paused)walker.frame(dt,p.x-bx,p.z-bz,snowAt(p.x,p.z),true,null,true);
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
 uniforms.clock.value=t*.001;birds.animate(dt);r.clear();r.render(show,screenCam);r.render(waterScene,cam);birds.draw();flakes.material.uniforms.time.value=t*.001;atmo.setDrawRange(0,winter.snow.value===2?15500:6300);if(winter.snow.value)r.render(snowScene,cam);if(photoWanted)takeFrame(canvas);
 if(!tick++)loader.style.opacity=0;
 idle+=dt;if(idle>7.5)hide();requestAnimationFrame(draw)
}
updatePlace(current);
winter.connect(T,scene,uniforms,()=>{dirty=true});
reset();resize();
bindShare(cam,()=>({lens:zoom,flying:!tourOn&&alt>.5}),v=>{
 aerial=v.h>0;alt=aerial?1:0;
 if(aerial){height=v.h;slide.value=height}
 cam.position.set(v.x,1.62,v.z);yaw=v.yaw;pitch=v.pitch;zoom=v.lens;
 modeLabel();updateLens();dirty=true
},(x,z,h)=>h?x>=-201&&x<=108&&z>=-221&&z<=70:safe(x,z));
requestAnimationFrame(draw);
