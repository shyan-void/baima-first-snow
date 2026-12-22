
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
  float fog=1.-exp(-.0014*d-.000024*d*d);
  return mix(c,vec3(.754,.809,.909)+.035*smoothstep(5.,26.,p.y),fog);
}
float edge(vec2 p){
 vec2 a=abs(fract(p-.5)-.5)/max(fwidth(p),vec2(.001));
 return 1.-smoothstep(.15,.95,min(a.x,a.y));
}
`;
const uniforms={twilight:winter.dark,poolMap:{value:null},noiseMap:{value:noise},refl:{value:wet.texture},viewSize:{value:new T.Vector2},eyes:{value:cam.position}};
function shader(v,f,options={}){return new T.ShaderMaterial({uniforms,vertexShader:v,fragmentShader:common+f,...options})}
const sky=new T.Mesh(new T.SphereGeometry(270,32,18),shader(`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,`varying vec3 v;void main(){vec3 d=normalize(v);vec2 uv=d.xz/(d.y+.42);float cloud=fb(uv*3.3)+.38*fb(uv*13.);if(twilight>.5){gl_FragColor=vec4(nightSky(d,cloud-.69),1.);return;}gl_FragColor=vec4(mix(vec3(.852,.885,.966),vec3(.565,.644,.765),smoothstep(0.,.87,d.y))+.112*(cloud-.64)+.048*pow(max(dot(d,normalize(vec3(-.43,.37,-1.))),0.),8.),1.);}`,{side:T.BackSide,depthWrite:false}));sky.frustumCulled=false;sky.renderOrder=-5;scene.add(sky);
const box=new T.BoxGeometry(),rod=new T.CylinderGeometry(.68,1,1,7,1,true),round=new T.CylinderGeometry(1,1,1,12),sprig=new T.PlaneGeometry(),tmp=new T.Object3D,up=V(0,1,0),batches=new Map(),collide=[];
function batch(geo,col,kind){let id=kind+'_'+geo.id+'_'+Math.floor(tmp.position.z/35);if(!batches.has(id))batches.set(id,{geo,kind,data:[]});tmp.updateMatrix();batches.get(id).data.push(tmp.matrix.clone(),col)}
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
float shade=.771+.215*nor.y+.077*nor.z-.043*nor.x;
float base=smoothstep(.0,5.4,p.y)*.24+.76;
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
float bark=fb(vec2((p.x+p.z)*48.,p.y*4.));
col+=.092*(bark-.5);
col=mix(col,vec3(.90,.945,1.),smoothstep(.06,.47,nor.y+.34*bark-.18));
shade=.85+.13*nor.y;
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
if(abs(p.x)>12.&&abs(p.x)<21.)dark*=.92+.08*smoothstep(.02,3.,p.y);
if(p.x< -12.6 && p.x> -18.5){
 dark*=.7+.3*smoothstep(0.,1.75,17.+p.x);
 dark*=1.-.37*smoothstep(3.4,6.8,p.y)*(1.-smoothstep(6.35,7.2,p.y));
}
if(p.x>14.7&&p.x<18.){
 dark*=1.-.32*smoothstep(15.48,16.27,p.x);
 dark*=1.-.31*smoothstep(2.3,3.43,p.y)*(1.-smoothstep(3.43,3.91,p.y));
}
if(abs(p.x)<20.0)dark*=1.-.19*(1.-smoothstep(1.4,5.8,abs(p.z)))*(1.-smoothstep(3.9,5.5,p.y));
col*=shade*base*dark;
col*=vec3(.953,.996,1.05);col+=vec3(.021,.033,.062);
gl_FragColor=vec4(air(col,p),1.);}
`;

const P=1,G=2,R=3,S=4,L=5,F=6;
const glass=()=>pick([0x314158,0x465870,0x1a2839,0x202d40,0x54617a,0x2c3645]),terra=()=>pick([0xc97055,0xcc7456,0xbb6048,0xc7684a,0xc8684d]);
function school(start,len,X=15.6){
let end=start+len,z=start+len/2,x=-X;
B(x-10.9,11,z,19,22,len,0xad593e,R);
B(x-.88,14,z,1.1,15.9,len,0x713e34,R);
B(x-1.96,3.35,z,1.2,6.7,len,0x242f40);
B(x-.6,6.24,z,2.32,.65,len,stone,P);
B(x-.49,21.45,z,1.16,1.48,len,0xc16746,R);
B(x-9,22.23,z,19,.16,len+.15,white,S);
for(let a of [start,end]){
 B(x-9.94,11.15,a,16.5,22.3,.58,stone,P);
 B(x-2.25,14.32,a,4.05,15.91,.91,stone,P);
 for(let j=0;j<2;j++)for(let k=0;k<7;k++)B(x-2-k*2.2,1.7+j*2.96,a+.5*Math.sign(a-z),1.25,2.36,.1,glass(),G)
}
let count=Math.round(len/2.12),dz=len/count;
for(let i=0;i<count;i++){
 let a=start+(i+.5)*dz;
 for(let j=0;j<3;j++){
 let y=6.55+j*4.7;
 B(x+.04,y+.79,a,.72,1.58,dz+.003,terra(),R);
 B(x+.04,y+3.06,a+dz*.333,.72,3.04,dz*.34,terra(),R);
 B(x+.15,y+3.06,a-dz*.17,.19,3.02,dz*.66,black);
 B(x+.26,y+3.06,a-dz*.17,.041,2.84,dz*.59,glass(),G);
 B(x+.31,y+3.88,a-dz*.17,.08,.063,dz*.66,steel);
 B(x+.412,y+2.82,a+dz*.47,.47,3.75,.124,0xa74935,R);
 B(x+.32,y+1.586,a,.22,.039,dz,0x986155)
 }
 if(a<end-13&&a>start+17){
 B(x-1.31,3.22,a,.2,5.98,dz-.09,0x182b3e,G);
 B(x-1.17,3.23,a+.94,.11,6.04,.07,0x101925);
 B(x-1.17,2.72,a,.12,.084,dz+.07,0x121b29);
 B(x-1.17,4.28,a,.12,.088,dz+.07,0x1a222c);
 B(x-1.13,.23,a,.31,.34,dz+.03,0x50525a);
 if(i%3===0){B(x+.4,3.15,a,1.16,6.3,1.1,0x999da4,P);clip(x+.4,a,1.15,1.1)}
 }else{
 B(x-.58,3.1,a,1.8,6,dz,stone,P);
 for(let h=0;h<2;h++){B(x+.32,1.53+h*2.96,a,.26,2.53,dz-.31,black);B(x+.47,1.53+h*2.96,a,.054,2.34,dz-.47,glass(),G);B(x+.52,1.53+h*2.96,a,.063,2.41,.06,steel)}
 B(x+.56,3,a+dz/2,.48,6,.32,stone,P)
 }
}
function fins(z,w,y,h){
 B(x+.96,y,z,1.46,h,w,0x162135,G);
 for(let m of [-1,1]){
 B(x+1.38,y,z+m*(w/2+.18),2.5,h+.32,.38,0xc3c6cd,P);
 B(x+1.38,y+m*h/2,z,2.49,.19,w,m>0?white:0x636f82)}
 for(let k=-w/2+.21;k<w/2;k+=.69){
 B(x+2.22,y,z+k,1.12,h+.19,.116,0x1a2639,0,.11);
 B(x+2.77,y,z+k-.058,.042,h+.18,.13,0x394455);
 B(x+2.22,y+h/2+.112,z+k,1.09,.019,.117,white,S,.11);
 for(let j=-1;j<=1;j++)B(x+1.76,y+j*h*.31,z+k,.2,.08,.69,0x354154)}
}
fins(start+5.45,10.8,17,7.87);fins(start+len*.387,len*.316,10.57,8.79);
if(start>0)fins(end-5.2,9.5,16.9,8.17);
B(x+1.09,1.64,start+7.67,1.64,3.28,14.5,0x333d4c);
for(let k=.6;k<15;k+=.38)B(x+2.05,1.65,start+k,.42,3.28,.066,steel);
B(x+1.42,3.35,start+7.67,1.94,.12,14.6,white,S)
}
const schools=[[6,65],[-87,74,16.8]];
for(const args of schools)school(...args);
function dorm(start,num,x){
let d=3.7,len=d*num,z=start+len*.5,end=start+len,base=3.82,H=25.25;
B(x+10.22,H/2,z,17.15,H,len,0xaaaeba,P);
B(x+1.54,12.45,z,1.12,23.32,len,0x374253);
for(let e of [start,end]){
 B(x+9.5,H/2,e,19.2,H,.29,stone,P);
 B(x+.38,H/2,e+Math.sign(z-e)*.81,1.24,H,1.65,stone,P);
 for(let j=0;j<7;j++){B(x+5,2+j*3.33,e+Math.sign(e-z)*.2,1.21,1.85,.19,glass(),G)}
}
B(x+9.45,H,z,19.47,.17,len+.28,white,S);
B(x+.46,24.41,z,1.16,1.66,len,stone,P);
B(x+.45,3.64,z,1.01,.54,len,0x969da7,P);
for(let j=0;j<=6;j++)B(x+.38,base+j*3.31,z,1.04,.43,len,stone,P);
for(let k=0;k<num;k++){
 let a=start+(k+.5)*d;
 B(x+.3,13.7,a-d*.5,.99,20.8,.39,stone,P);
 B(x+.5,1.82,a-d*.5,.98,3.64,.64,0x949aa2,P);
 B(x+.96,1.7,a,.23,3.35,3.41,k%4===0?0x243445:0x0f1726,G);
 if(k%4===0){for(let f of [-.97,0,.97])B(x+.81,1.7,a+f,.114,3.35,.072,0x121c2d);B(x+.81,2.52,a,.124,.078,3.41,0x16202f)}
 
 if(k%4!==0){for(let l=-8;l<=8;l++)B(x+.07,.72,a+l*.175,.044,1.44,.044,steel);B(x+.07,1.42,a,.09,.082,3.21,black)}
 for(let j=0;j<6;j++){
 let y=base+j*3.31;
 if(k%3===1){
 B(x+.77,y+1.63,a,.24,2.95,3.31,0x1b2634,G);
 B(x+.43,y+1.61,a,1.05,3,.22,0xb0b5bf,P);
 for(let i=0;i<7;i++)B(x-.055,y+.28+i*.14,a,.114,.073,3.27,i===6?white:0xbfc5cc);
 for(let i of [-.77,.77])B(x+.056,y+.64,a+i,.085,1.04,.055,silver)
 }else{
 let col=pick([0xd88970,0xcd7861,0xe08c70,0xd68267]);
 B(x+.47,y+1.61,a,.84,2.97,3.33,col,P);
 B(x+.092,y+1.83,a,.215,1.96,2.36,0x262e3b);
 let g=glass();
 B(x-.038,y+1.83,a,.041,1.8,2.21,g,G);
 B(x-.098,y+1.83,a+(k%2===0?.58:-.58),.08,1.87,.073,black);
 if((k*23+j*7)%5===2){let s=k%2===0?1:-1;B(x-.21,y+1.82,a+s*.824,.09,1.78,.49,0x374559,0,s*.49);B(x-.21,y+1.82,a+s*.824,.11,1.65,.401,0x495769,G,s*.49)}
 B(x-.04,y+.84,a,.22,.09,2.4,0x747881);
 B(x-.04,y+.89,a,.16,.023,2.32,0xcfd5df)
 }
 }
}
}
const dorms=[[-3,17,15.45],[-84,17,32],[66,10,16.8]];
for(const args of dorms)dorm(...args);
function far(x,z,w,height){
 B(x,height/2,z,w,height,15,0xbc7158,R);
 B(x,height*.246,z-Math.sign(z)*7.55,w*.93,height*.49,.37,stone,P);
 B(x,height+.1,z,w,.21,15.4,white,S);
 for(let i=1;i<w/2.15-2;i++)for(let j=0;j<5;j++){B(x-w/2+i*2.15,2.1+j*height*.19,z-Math.sign(z)*7.8,1.26,height*.132,.28,glass(),G)}
 B(x-2,height*.54,z-Math.sign(z)*7.86,w*.81,2.72,.31,steel,G)
}
far(-6,-154,46,18);far(45,-187,25,21);far(-29,164,33,19);far(30,182,38,22);
for(let s of [-1,1]){B(30*s,9.48,97,18,19,56,s===1?stone:0xb26752,P);for(let j=0;j<5;j++)B(20.8*s,2.1+j*3.63,97,.5,2,51,steel,G)}
function bridge(){
B(2,5.43,0,40,.64,4.5,0x999fad,P);
B(2,5.78,0,40,.1,4.52,white,S);
for(let s of [-1,1]){
 B(2,5.22,1.67*s,40,.52,.42,0x858e9e);
 B(2,6.89,s*2.11,40,.091,.096,white);
 B(2,6.81,s*2.11,40,.073,.09,steel);
 for(let j=-17;j<21;j+=.17)B(j,6.3,s*2.11,.035,1.04,.036,0x8b99ad)
}
for(let x of [-12.1,-4.97,5.04,12.86]){
 B(x,2.6,0,.56,5.2,2.68,0xa6acba,P);clip(x,0,.56,2.68);
 B(x,4.91,0,.86,.46,3.66,0x8e96a6,P)
}
B(0,6.29,2.19,10.6,1.06,.07,0x346572);
for(let a of [-1,1])B(5.31*a,6.29,2.19,.035,1.12,.09,silver);
B(0,6.85,2.19,10.6,.06,.18,white,S);
}
bridge();
for(let x of [-15,18]){
 B(x,5.49,-1,3.31,.55,29,0x9ca6b6,P);
 B(x,5.83,-1,3.31,.16,29,white,S);
 for(let i of [-1,1])B(x+i*1.55,6.74,-1,.09,.12,29,white);
 for(let i=-15;i<13;i+=.42)B(x+1.55*Math.sign(-x),6.25,i,.04,1,.04,silver)
}

const groundLayer=new T.Group;scene.add(groundLayer);
const occlusion=tex(1536,(c,n)=>{c.fillStyle='#fff';c.fillRect(0,0,n,n)});
function stain(x,z,w,h,a){
 let q=occlusion.image.getContext('2d');q.save();q.translate(768+x*24,768+z*9);q.scale(w*24,h*9);
 let g=q.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'rgba(0,0,0,'+a+')');g.addColorStop(.42,'rgba(0,0,0,'+a*.49+')');g.addColorStop(1,'rgba(0,0,0,0)');q.fillStyle=g;q.fillRect(-1,-1,2,2);q.restore()
}
for(let z=-89;z<89;z+=5){stain(-15,z,8,11,.31);stain(z>-3?15.5:30,z,7,11,.36)}
for(let x=-19;x<21;x+=3)stain(x,0,6.3,7.68,.18);
for(let c of collide)stain((c[0]+c[1])/2,(c[2]+c[3])/2,1.4,2.1,.63);
uniforms.aoMap={value:occlusion};
function hm(i){let j=Math.sin(i*12.9898+31.247)*43978.5453;return j-Math.floor(j)}
function one(t){let i=Math.floor(t);return hm(i)+(hm(i+1)-hm(i))*smooth(t-i)}
function bank(x,z){let a=Math.abs(x),e=a-3.44;
let y=.092*smooth((e+.006)*25);
let drift=.24+.41*one(z*.47)+.13*one(z*2.3+5);
y+=.061*Math.exp(-Math.pow((e-.09)/drift*1.7,2))*(one(z*4)*.75+one(z*.9))*(.51+.35*Math.sin(z*.8));
if(x>0){y+=smooth((x-5.15)*3)*smooth((8.58-x)*4)*(.137+.067*one(z*2.3+x*9)+.064*one(z*.7+x*2));y-=.073*smooth((x-8.71)*17)*smooth((12.4-x)*16)}
return y}
let xs=[-57,-27,-16,-11,-8,-5,-4.5];for(let s=-4.3;s<=-2.5;s+=.071)xs.push(s);xs.push(0);for(let s=2.48;s<4.65;s+=.071)xs.push(s);xs.push(5);for(let x=5.1;x<8.84;x+=.15)xs.push(x);xs.push(9,12.3,12.53,18,30,68);
let positions=[],indices=[],m=xs.length;
for(let k=0;k<=670;k++){let z=(k-335)*.275;
 for(let j=0;j<m;j++){let x=xs[j],i=k*m+j;positions.push(x,bank(x,z),z);if(j&&k)indices.push(i-m-1,i-1,i,i,i-m,i-m-1)}}
for(let a of [-1,1]){let i=positions.length/3;positions.push(-70,0,92*a,70,0,92*a,70,0,198*a,-70,0,198*a);indices.push(i,i+2,i+1,i,i+3,i+2)}
let groundGeo=new T.BufferGeometry;groundGeo.setIndex(indices);groundGeo.setAttribute('position',new T.Float32BufferAttribute(positions,3));groundGeo.computeVertexNormals();
// 脚印画布沿着连廊铺设，着色器只在积雪上显示凹痕。
const tracks=document.createElement('canvas');tracks.width=512;tracks.height=2048;
const pen=tracks.getContext('2d');pen.fillStyle='black';pen.fillRect(0,0,512,2048);
pen.translate(256,1024);pen.scale(16,16);pen.translate(0,-14);
const roadInk=new T.CanvasTexture(tracks);
roadInk.flipY=false;roadInk.anisotropy=4;
uniforms.roadInk={value:roadInk};
function print(q,x,z,angle,s,alpha){
 q.save();q.translate(x,z);q.rotate(angle);q.scale(s,s);q.fillStyle='white';
 q.globalAlpha=alpha*.154;q.beginPath();q.ellipse(0,0,.122,.209,0,0,2*pi);q.fill();
 q.globalAlpha=alpha;q.beginPath();q.roundRect?q.roundRect(-.061,-.148,.122,.182,[.055,.055,.036,.036]):q.ellipse(0,-.057,.061,.091,0,0,pi*2);q.fill();q.beginPath();q.roundRect?q.roundRect(-.049,.046,.098,.104,.029):q.ellipse(0,.098,.049,.052,0,0,pi*2);q.fill();q.restore()
}
const sole=Array.from({length:14},()=>new T.Vector4(-500,-500,0,1));
uniforms.sole={value:sole};
let sideStep=1,trace=0;
function snowy(x,z){
 const edge=Math.abs(x);
 return (edge>3.39&&edge<3.68)||(x>=5.13&&x<=8.59)||(x>12.35&&(x<13.91||z< -3))||(x< -10.08&&Math.abs(z-37)>7.2)
}
function roadStep(pos,dx,dz){
 sideStep=-sideStep;
 const l=Math.hypot(dx,dz),x=pos.x+sideStep*.103*dz/l,z=pos.z-sideStep*.103*dx/l;
 if(!snowy(x,z))return;
 const angle=Math.atan2(dx,-dz)+sideStep*.085;
 sole[trace++%sole.length].set(x,z,Math.sin(angle),Math.cos(angle));
 print(pen,x,z,angle,1.02,.83);
 roadInk.needsUpdate=true
}
const floorShader=shader(`varying vec3 p,N;void main(){p=position;N=normal;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,`
varying vec3 p,N;
uniform vec4 sole[14];
 float shoeRect(vec2 p,vec2 halfsize,float radius){
  vec2 q=abs(p)-halfsize+radius;
  return length(max(q,0.))+min(max(q.x,q.y),0.)-radius;
 }
 uniform sampler2D refl,aoMap,roadInk;uniform vec2 viewSize;
float band(float x,float hw){float f=max(.003,fwidth(x)*.7);return 1.-smoothstep(hw-f,hw+f,abs(x));}
void main(){
 vec2 u=p.xz;float x=p.x,z=p.z,a=abs(x);float dist=distance(cameraPosition,p);
 float s=fb(u*.67),w=fb(u*3.6),grain=n(u*158.),gravel=n(u*43.);
 float coarse=fb(u*vec2(7.,1.3));
 float b=grain*.36+gravel*.27+w*.37-.5;
 float wetZone=fb(u*vec2(1.9,.48));
 float water=clamp(.51+(wetZone-.5)*1.15+(w-.5)*.45,.17,.91);
 float tire=smoothstep(.36,.09,abs(abs(a-1.69)-.79)+.13*(w-.5));
 float road=1.-smoothstep(3.43,3.46,a);
 float lane=smoothstep(8.64,8.69,x)*(1.-smoothstep(12.32,12.39,x));
 float pavement=1.-max(road,lane);
 vec3 bitumen=vec3(.149,.182,.24)+b*.105+.034*(coarse-.5)-water*.052-tire*.014;
 float dash=band(x,.071)*(1.-smoothstep(.92,1.,abs(mod(z+1.,5.)-2.5)));
 float yellow=max(band(a-3.22,.054),lane*band(abs(x-10.53)-1.61,.04));
 yellow=max(yellow,lane*band(abs(mod(z+7.,33.)-16.5)-2.4,.045));
 float paint=clamp(.25+gravel*.44+.18*(s-.5),0.,1.);
 bitumen=mix(bitumen,vec3(.81,.846,.88),dash*paint*.82);
 bitumen=mix(bitumen,vec3(.82,.61,.27),yellow*paint);
 vec2 tile=u*vec2(1.65,2.68);
 tile.x+=.5*mod(floor(tile.y),2.);
 float seams=edge(tile);
 float stripe=x< -5.12?step(.5,fract((z+.35)/6.78)):0.;
 vec3 slab=vec3(.269,.303,.359)+stripe*.143+.057*(n(floor(tile))-.5)+b*.168-.031*seams-.086*water;
 slab*=1.-.28*smoothstep(13.,16.,a);
 vec3 col=mix(bitumen,slab,pavement);
 float curb=band(a-3.519,.095);
 col=mix(col,vec3(.54,.59,.65)-.09*edge(u*vec2(.1,1.05)),curb);
 vec2 uv=gl_FragCoord.xy/viewSize;uv.y=1.-uv.y;
 float fres=pow(1.-abs(normalize(cameraPosition-p).y),3.);
 vec2 wave=texture2D(noiseMap,u*vec2(.035,.135)).rg-.5;
 vec2 offset=vec2(.016,.046)*(wave+vec2(w-.5,s-.5))*(1.22-water*.71);
 vec3 mirrorLight=texture2D(refl,clamp(uv+offset,vec2(.002),vec2(.998)),(1.-water)*1.7).rgb;
 float reflection=clamp(.075+.305*fres+water*.193-.126*pavement,.03,.65);
 if(twilight>.5)emission+=max(mirrorLight-vec3(.28,.30,.32),vec3(0.))*reflection;
 col=mix(col,mirrorLight,reflection*(.73+.18*w));
 col+=b*.036+(.046*(grain-.5)+.027*(gravel-.5));
 float clump=.5*(w-.5)+.43*(gravel-.5)+.32*(s-.5)+.23*(grain-.5);
 float snow=smoothstep(-.033,.12,.152-abs(a-3.52)+clump*.62+.074*sin(z*.45));
 snow=max(snow,smoothstep(-.085,.08,.041-abs(a-3.66)+clump*.53+.074*(s-.5)));
 snow=max(snow,smoothstep(-.11,.12,min(x-5.16,8.59-x)+clump*.64));
 snow=max(snow,smoothstep(.0,.19,min(x-12.35,13.91-x)+clump));
 snow=max(snow,smoothstep(.0,.22,-x-10.08+clump*1.3)*smoothstep(.0,.21,abs(z-37.)-7.2+clump));
 snow=max(snow,smoothstep(.0,.22,min(x-8.4,-z-3.)+clump)*smoothstep(12.,15.,x));
 snow=max(snow,smoothstep(.0,.08,clump+.096*coarse-.35)*smoothstep(2.54,3.41,a));
 snow=max(snow,smoothstep(.0,.18,.079-abs(a-5.12)+clump*.64));
 snow=max(snow,smoothstep(17.,18.,a));
 float foot=0.;
 if(x>4.5&&x<7.5){
 float id=floor(z/.64),side=mod(id,2.)-.5;
 vec2 dif=vec2(x-5.81-.26*sin(z*.29)-side*.24-.084*oneZero,mod(z,.64)-.32);
 dif.x+=side*dif.y*.42;
 foot=1.-smoothstep(.73,1.13,length(dif*vec2(16.,7.5)));}
 float ao=texture2D(aoMap,u/vec2(64.,170.)+.5).r;
 if(abs(z)>84.||a>31.)ao=.91; snow=max(snow,smoothstep(91.,117.,z+clump*11.));
 vec3 powder=vec3(.841,.885,.969)+ .155*b+.092*(s-.5)+.076*normalize(N).z-.16*foot;
 if(a<15.5&&abs(z-14.)<63.5&&dist<32.){
  vec2 uvInk=(u-vec2(0.,14.))/vec2(32.,128.)+.5;
  float pressed=texture2D(roadInk,uvInk).r;
  float rim=texture2D(roadInk,uvInk+vec2(.00082,.00028)).r-pressed;
  powder+=(-.27*pressed+.17*rim)*(1.-smoothstep(18.,32.,dist));
 }
  if(dist<13.&&snow>.02){
 for(int i=0;i<14;i++){
 vec4 a=sole[i];
 vec2 du=u-a.xy;
 if(dot(du,du)<.06){
 vec2 q=vec2(dot(du,a.wz),dot(du,vec2(-a.z,a.w)));
 float dst=min(shoeRect(q-vec2(0.,-.058),vec2(.062,.102),.052),shoeRect(q-vec2(0.,.096),vec2(.054,.057),.029))+.012*(n(u*158.)-.5);
 float w2=.006+.001*dist;
 float comp=1.-smoothstep(-w2,w2,dst);
 float tread=smoothstep(.36,.62,fract((q.y+abs(q.x)*.47)*29.));
 vec3 packed=vec3(.335,.407,.512)+.095*grain+.052*tread+.083*(q.x*8.-q.y*3.);
 float crust=smoothstep(-.01,.005,dst)*(1.-smoothstep(.009,.042,dst));
 powder=mix(powder,packed,.872*comp)+crust*(.03+q.x*.65+grain*.32);
 }
 }
 }
 col=mix(col,powder,snow);
 col*=mix(.16,1.,ao);
col*=1.-.14*smoothstep(8.,15.,a)*(1.-.17*s);
col*=1.-.18*(1.-smoothstep(.015,.2,abs(a-3.44)));
col*=1.-.052*(1.-smoothstep(.01,.095,abs(a-3.1)))*w;col+=vec3(.006,.011,.025);
 gl_FragColor=vec4(air(col,p),1.);
}`.replace('oneZero','(n(vec2(id,9.))-.5)').replace('smoothstep(.36,.09,','1.-smoothstep(.09,.36,'),{side:T.DoubleSide});
groundLayer.add(new T.Mesh(groundGeo,floorShader));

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
 let count=i>2?3:3;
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
function tree(x,z,size,slender,detail=true){
let foot=bank(x,z),u=rnd(-.22,.22),v=rnd(-.16,.16),origin=V(x,foot-.085,z),base=origin.clone().add(V(u,1.68*size,v)),bark=pick([0x544942,0x594f4a,0x514744,0x403c38]);
stain(x,z,1.6*size,1.8*size,.31);stain(x,z,.43,.4,.54);clip(x,z,.23,.28);
line(origin,base,.084*size,bark,F,rod);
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
 let l=(slender?1.06:1.28)*rnd(.71,1.36)*size;
 if(!slender||rand()<.45)crown(b,dir,l,slender?0xe1e4f1:0xffffff);
 if(!slender&&rand()<.46)leaves(b.x,b.y+l*.16,b.z,l*.67,l*.78,0xffffff,rnd(-.8,.8))
 }
}
let num=slender?4:6;
for(let i=0;i<num;i++){
 let phi=2*pi*i/num+rnd(-.33,.33),ang=(slender?.285:.85)*rnd(.58,1.3);
 let direction=V(Math.sin(ang)*Math.sin(phi),Math.cos(ang),Math.cos(phi)*Math.sin(ang));
 limb(base,direction,rnd(1.05,1.63)*size,.043*size,detail?2:1)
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
for(let z=-74;z<84;z+=7.15){
 if(Math.abs(z)<4)continue;
 tree(rnd(6.26,6.87),z+rnd(-.49,.49),rnd(.82,1.17),true,z>-32&&z<74);
 if(z>0){shrubs(13.27,z,6.9,1.47,.69)}
 if(z<26||z>43){tree(rnd(-11.65,-10.3),z,rnd(.8,1.17),false,z>-29&&z<73);shrubs(-11.84,z,7.15,3.07,.87)}
 if(z<0){tree(11+rnd(-1,1),z,1.2,false,false);tree(18+rnd(-1,1),z,1.16,false,false);shrubs(9.9,z,6,1.57,.73)}
}
for(let x of [-6.38,-8.23])for(let z of [8,18,53,62,-18,-43]){shrubs(x,z,3.1,1.55,.51);tree(x,z,.67,false)}
for(let x of [-1,1])for(let i=0;i<8;i++)tree(x*(7+rand()*5),-90-i*4,1.32,false,false);
for(let z of [-68,-44,-19,8.7,32.7,56.7,80.7]){
 let x=5.36;
 stain(x,z,.42,.53,.5);clip(x,z,.17,.16);
 winter.lamp(3.56,6.16,z);
 pole(x,z,.11,5.88,.059,steel);pole(x,z,.11,.64,.097,black);
 line(V(x,z*0+5.97,z),V(3.49,6.28,z),.048,steel);B(3.56,6.27,z,1.08,.12,.28,steel);B(3.56,6.34,z,1.09,.04,.29,white,S);B(3.56,6.195,z,.94,.023,.2,0xffe8c6);
 for(let a of [-1,1]){
 B(x+a*.32,3.8,z,.45,1.41,.036,0x9a4649);
 B(x+a*.32,3.2,z,.45,.22,.044,0xddc0aa);
 B(x+a*.32,4.55,z,.64,.05,.07,silver);
 for(let j=0;j<6;j++)B(x+a*.32,4.29-j*.124,z,.07,.056,.041,0xe2be98)}
}
for(let z of [-66,-33,15.7,69]){
 for(let x of [-5.65,5.04]){
 stain(x,z,1,.72,.51);clip(x,z,.56,.54);
 B(x,.15,z,.53,.28,.46,0x252d37);B(x,.59,z,.65,.94,.51,0x35404c);
 B(x,.96,z,.66,.18,.55,0x171e27);B(x,1.11,z,.73,.13,.62,steel);
 B(x,1.19,z,.73,.056,.62,white,S);
 B(x,.56,z,.68,.58,.52,0x646e77);
 }}
for(let z=69;z>-76;z-=12.4){
 for(let s of [-1,1]){
 let x=3.19*s;
 B(x,.005,z,.35,.012,.72,0x383e48);
 for(let q=-4;q<=4;q++)B(x,.014,z+q*.073,.28,.01,.039,0x1d2229)
 }
}
for(let i=-100;i<=100;i+=2.9)for(let j of [-1,1]){
 let x=j*3.52;
 stain(x,i,.61,2.3,.18);
}
for(let i=-7;i<=7;i++)stain(i*.66,0,3.65,4.24,.065);
for(let j=-10;j<=10;j++){
 let x=j*3.35+rand()*1.6;
 tree(x,112+rand()*12,rnd(1.55,2.45),false,false)
}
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
opacity=(1.-.23*twilight)*(.3+.49*k)*(1.-smoothstep(13.,21.,dist))*smoothstep(.28,2.,dist);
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
 if(photoWanted||quality>.7||tick%2===0||!hadMotion){groundLayer.visible=false;r.setRenderTarget(wet);r.clear();r.render(scene,mirror);groundLayer.visible=true;}
 r.setRenderTarget(color);r.clear();r.render(scene,cam);
 r.setRenderTarget(still);r.clear();r.render(post,screenCam);r.setRenderTarget(null)
}

let zoom=1,height=13.45;
const slide=$('heightSlide');
slide.min=10;slide.max=42;slide.step=.05;
slide.oninput=()=>{height=+slide.value;dirty=true;hide()};
let aerial=true,alt=1,yaw=0,pitch=-.133,dirty=true,key={},mx=0,mz=0,joyId=null,lookId=null,lastX,lastY,tick=0,previous=0,idle=0,slow=0,quality=1,steady=0,hadMotion=false,moveQuality=1;
const pad=$('joy'),tips=$('tips'),header=document.querySelector('header');
if(touch)pad.style.display='block';
tips.textContent=touch?'左手移动　右手转头　双指缩放':'WASD 移动　·　滚轮变焦　·　Q 降 E 升　·　F 起降';
function hide(){tips.style.opacity=0;header.style.opacity=0}
function modeLabel(){walker.reset(!aerial);$('heightPanel').hidden=!aerial;$('mode').lastChild.textContent=aerial?'到地面':'看航拍'}
function toggle(){aerial=!aerial;modeLabel();hide();dirty=true}
function reset(){joyStop();contacts.clear();zoom=1;height=13.45;slide.value=height;key={};lookId=null;cam.position.set(.28,13.45,55.1);alt=1;aerial=true;modeLabel();yaw=-.012;pitch=-.133;dirty=true;header.style.opacity=1;tips.style.opacity=1;idle=0;updateLens()}
$('home').onclick=reset;$('mode').onclick=toggle;
function resize(){
 let w=gameView.w,h=gameView.h,ratio=Math.min(devicePixelRatio,2,Math.sqrt((touch?1300000:2390000)/(w*h)))*quality;
 r.setPixelRatio(ratio);r.setSize(w,h);r.getDrawingBufferSize(uniforms.viewSize.value);let sz=uniforms.viewSize.value;
 color.samples=r.capabilities.isWebGL2&&quality>.71?4:0;color.setSize(sz.x,sz.y);still.setSize(sz.x,sz.y);
 wet.setSize(Math.min(850,Math.ceil(sz.x*.62)),Math.min(680,Math.ceil(sz.y*.62)));
 cam.aspect=w/h;updateLens();dirty=true
}
function updateLens(){
 let vf=cam.aspect<1?78:63,high=cam.aspect<1?66:Math.min(63,2*Math.atan(.736/cam.aspect)*180/pi);
 cam.fov=(vf+(high-vf)*smooth(alt))*zoom+walker.widening;cam.updateProjectionMatrix();let f=Math.tan(cam.fov*pi/360);postUniforms.proj.value.set(f*cam.aspect,f);
}
function joyStop(){walker.stick(0);joyId=null;mx=mz=0;pad.firstChild.style.transform=''}
window.addEventListener('blur',()=>{joyStop();lookId=null;key={}});
gameView.onResize(resize);
window.addEventListener('keydown',e=>{
 if(walker.press(e))return;
 if(e.code==='KeyF'){e.preventDefault();if(!e.repeat)toggle()}else if(e.code==='KeyR')reset();else key[e.code]=1
});
window.addEventListener('keyup',e=>{walker.release(e);key[e.code]=0});
pad.onpointerdown=e=>{if(joyId!==null)return;joyId=e.pointerId;pad.setPointerCapture(joyId);pad.onpointermove(e)};
pad.onpointermove=e=>{if(e.pointerId===joyId)[mx,mz]=driveStick(e,pad)};
pad.onlostpointercapture=e=>{if(e.pointerId===joyId)joyStop()};
canvas.addEventListener('wheel',e=>{e.preventDefault();if(tourOn)return;zoom=clamp(zoom*Math.exp(.001*e.deltaY),.46,1.22);updateLens();hide();dirty=true},{passive:false});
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

function free(x,z){
 if(x< -12.22||x>14.23||z< -46||z>73)return false;
 if(Math.abs(z)<2.9&&Math.abs(x)>4.04&&alt>.05&&alt<.64)return false;
 return !collide.some(c=>x>c[0]&&x<c[1]&&z>c[2]&&z<c[3])
}
const syncMap=setupMap(cam,{schools,dorms,toBridge(){
 reset();cam.position.set(.28,1.62,11.4);alt=0;aerial=false;modeLabel();pitch=.17;updateLens()
}});
let quickFrames=0;
function draw(t){
 if(photoOpen){previous=t;requestAnimationFrame(draw);return}
 let bx=cam.position.x,bz=cam.position.z;
 let delta=(t-previous)/1000,dt=Math.min(.117,delta);previous=t;
 let x=mx+Number(!!(key.KeyD||key.ArrowRight))-Number(!!(key.KeyA||key.ArrowLeft)),z=mz+Number(!!(key.KeyS||key.ArrowDown))-Number(!!(key.KeyW||key.ArrowUp)),len=Math.hypot(x,z),p=cam.position;
 const strideSpeed=walker.speed(key,len>.055,alt===0&&!aerial&&!tourOn);
 if(len>.05&&alt===(aerial?1:0)){
 let speed=dt*(aerial?5.83*((key.ShiftLeft||key.ShiftRight)?1.6:1):strideSpeed)/Math.max(1,len),xx=p.x+speed*(Math.cos(yaw)*x+Math.sin(yaw)*z),zz=p.z+speed*(Math.cos(yaw)*z-Math.sin(yaw)*x);
 if(free(xx,p.z))p.x=xx;if(free(p.x,zz))p.z=zz;dirty=true;hide()
 }
 let dest=aerial?1:0;
 if(dest!==alt){let step=clamp(dest-alt,-dt*.78,dt*.78);
 if(Math.abs(p.z)<3.7){step=0;p.z+=(p.z<0?-1:1)*Math.min(3.7-Math.abs(p.z),dt*13)}
 pitch-=step*.159;alt=clamp(alt+step,0,1);pitch=clamp(pitch,-1.48,1.48);updateLens();dirty=true}
 const stride=walker.frame(dt,p.x-bx,p.z-bz,snowy(p.x,p.z),alt===0&&!aerial,(dx,dz)=>roadStep(p,dx,dz));
 if(stride.lens)updateLens();if(stride.changed)dirty=true;
 let eye=1.62+bank(p.x,p.z)+stride.lift;
 if(aerial&&(key.KeyQ||key.KeyE)){
  height=clamp(height+dt*10*(Number(!!key.KeyE)-Number(!!key.KeyQ)),10,42);slide.value=height;dirty=true;hide()
 }
 p.y=eye+(height-eye)*smooth(alt);
 cam.rotation.set(pitch,yaw,0,'YXZ');if(dirty)syncMap();
if(onSound)soundFrame(p.y,95);
if(photoWanted){if(quality!==1){quality=1;resize();if(tourOn)routeView(tourTime)}dirty=true;hadMotion=false}
 if(dirty){
 if(hadMotion&&delta>.039&&tick>3){slow++;if(slow>=3){moveQuality=Math.max(.585,moveQuality*(delta>.09?.67:.85));slow=0}}else slow=Math.max(0,slow-1);
 if(hadMotion&&delta<.023&&moveQuality<1&&!photoWanted){
  if(++quickFrames>=65){moveQuality=Math.min(1,moveQuality+.08);quickFrames=0}
 }else quickFrames=0;
 steady=0;
 if(!photoWanted&&quality!==moveQuality){quality=moveQuality;resize();if(tourOn)routeView(tourTime)}
 hadMotion=true;
 render();dirty=false
 }else{hadMotion=false;steady+=dt;if(quality<1&&steady>.33){quality=1;resize();if(tourOn)routeView(tourTime);render();dirty=false}}
 r.clear();r.render(show,screenCam);flakes.material.uniforms.time.value=t*.001;atmo.setDrawRange(0,winter.snow.value===2?15500:6300);if(winter.snow.value)r.render(snowScene,cam);if(photoWanted)takeFrame(canvas);
 if(!tick++){loader.style.opacity=0}
 idle+=dt;if(idle>9)hide();
 requestAnimationFrame(draw)
}
winter.connect(T,scene,uniforms,()=>{dirty=true});
reset();resize();
bindShare(cam,()=>({lens:zoom,flying:alt>.5}),v=>{
 aerial=v.h>0;alt=aerial?1:0;
 if(aerial){height=v.h;slide.value=height}
 cam.position.set(v.x,1.62,v.z);yaw=v.yaw;pitch=v.pitch;zoom=v.lens;
 modeLabel();updateLens();dirty=true
},(x,z,h)=>free(x,z));
requestAnimationFrame(draw);
visit=reset;
