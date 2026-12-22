// 三只在近岸水面缓游，一只在岛上休息。场景坐标以米为单位。
const birds=(()=>{
 const cabinX=-36,cabinZ=-132.3,restX=-32.35,restZ=-135.46;
 const snow=islandInk.image.getContext('2d'),shade=islandAO.image.getContext('2d');
 function shadow(x,z,w,d,k){
  shade.save();shade.translate(x,z);shade.scale(w,d);
  const g=shade.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,'rgba(0,0,0,'+k+')');g.addColorStop(.44,'rgba(0,0,0,'+k*.52+')');
  g.addColorStop(1,'rgba(0,0,0,0)');shade.fillStyle=g;shade.fillRect(-1,-1,2,2);shade.restore()
 }
 seed=64783;
 for(const [x,z,h] of [[-45,-134,6.4],[-44.2,-134.4,4.3],[-43.8,-132,7.6],[-50,-127,4.1],
   [-39.1,-131.34,5.2],[-41.5,-126.3,6.1],[-39,-124,5.4],[-33,-122.8,6.7],[-30.2,-123,5.4],[-29.5,-121.9,4.8],
   [-28.6,-128.9,7.7],[-26.8,-130.2,5.4],[-23.1,-132,4.4]]){
  wood(x,z,h,.014*h,false,true);shadow(x,z,1.48,1.21,.56);
  drift(x,bank(x,z)-.036,z,.36,.123,.42)
 }
 // 低矮枝条随坡分布，入口及临水处留出开阔的雪面。
 for(const [x,z,radius] of [[-48,-134,2.4],[-40.7,-133.7,1.54],[-37.9,-131,1.1],[-34,-130.6,1.29],
   [-30,-125,2.8],[-42,-122.7,2.37],[-51,-125.6,2.08],[-25.6,-134.2,1.81],[-24,-128,1.02],[-31,-119.1,1.29]]){
  for(let j=0;j<radius*7;j++){
   let a=j*2.4,d=Math.sqrt(rand())*radius,u=x+Math.cos(a)*d,v=z+Math.sin(a)*d*.74;
   if(dist(u,v)<.43)continue;
   const f=bank(u,v),size=rnd(.19,.39)*(1.4-d/radius*.63);
   shadow(u,v,size*2.8,size*2,.44);
   for(let k=0;k<7;k++){
    const b=rnd(0,pi*2),h=size*rnd(.87,3.4);
    const start=V(u+.058*Math.cos(b),f-.086,v+.04*Math.sin(b));
    const mid=start.clone().add(V(size*.45*Math.cos(b),h*.56,size*.45*Math.sin(b)));
    const tip=mid.clone().add(V(size*.63*Math.cos(b),h*.44,size*.6*Math.sin(b)));
    line(start,mid,.016,0x564434,F,branchesGeo);line(mid,tip,.012,0x674e38,F,tipRod);
    line(mid,mid.clone().add(V(-.14*Math.sin(b),h*.329,.13*Math.cos(b))),.009,0x695241,F,tipRod)
   }
   drift(u,f-.026,v,size*1.3,size*.52,size,0xd6e0ec,a)
  }
 }
 // 一行蹼迹从浅滩弯向歇脚的黑天鹅。
 for(let i=0;i<15;i++){
  const t=i/14,side=i%2?1:-1,x=-35.7+t*3.12,z=-137.32+1.88*t+.27*Math.sin(t*pi)+side*.093;
  if(dist(x,z)<.11)continue;
  snow.save();snow.translate(x,z);snow.rotate(2.12-.42*t+side*.18);
  snow.fillStyle='rgba(255,255,255,.74)';snow.beginPath();
  for(const [a,b] of [[-.017,.035],[-.091,-.091],[-.036,-.069],[0,-.139],[.033,-.07],[.088,-.091],[.02,.035]])snow.lineTo(a,b);
  snow.closePath();snow.fill();snow.restore()
 }
 shadow(restX,restZ,.77,.47,.53);shadow(restX-.1,restZ,.29,.26,.56);clip(restX,restZ,.8,.44);
 shadow(cabinX,cabinZ,3.28,2.76,.87);shadow(cabinX,cabinZ-1.29,1.54,1.06,.63);
 clip(cabinX,cabinZ-.24,2.62,2.5);clip(cabinX,cabinZ-1.68,1.24,.58);
 for(let i=0;i<26;i++){
  let x=cabinX+(i<13?-1:1)*rnd(1.19,1.44),z=cabinZ+rnd(-1.26,1.26);
  drift(x,bank(x,z)+.016,z,rnd(.14,.29),rnd(.102,.25),rnd(.13,.39))
 }

 for(let j=0;j<25;j++){
  const x=cabinX+(j%2?1:-1)*rnd(.59,1.37),z=cabinZ+rnd(-1.66,-1.04);
  drift(x,bank(x,z)-.033,z,rnd(.113,.255),rnd(.061,.21),rnd(.147,.28))
 }
 // 读取 Blender 导出的五个网格。顶点采用万分之一米的定点坐标与 RGB 颜色。
 const bytes=Uint8Array.from(atob('/*BIRDS*/'),ch=>ch.charCodeAt(0)),buf=new DataView(bytes.buffer);
 let cursor=0;
 function readMesh(){
  const count=buf.getUint32(cursor,true),n=buf.getUint32(cursor+4,true);cursor+=8;
  const pos=new Float32Array(count*3),tint=new Uint8Array(count*3),idx=new Uint16Array(n);
  for(let j=0;j<count*3;j+=3){
   for(let k=0;k<3;k++)pos[j+k]=buf.getInt16(cursor+2*k,true)*.0001;
   tint.set(bytes.subarray(cursor+6,cursor+9),j);cursor+=9
  }
  for(let j=0;j<n;j++,cursor+=2)idx[j]=buf.getUint16(cursor,true);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('tint',new T.BufferAttribute(tint,3,true));
  g.setIndex(new T.BufferAttribute(idx,1));g.computeVertexNormals();return g
 }
 const [body,neck,head,legs,hut]=Array.from({length:5},readMesh);
 const vs=`
 attribute vec3 tint;varying vec3 p,col,nor,local;varying float dep;
 void main(){
  local=position;col=tint;nor=mat3(modelMatrix)*normal;
  vec4 v=modelMatrix*vec4(position,1.);p=v.xyz;v=viewMatrix*v;dep=-v.z;
  gl_Position=projectionMatrix*v;
 }`;
 const cabinMat=shader(vs,`
 varying vec3 p,col,nor,local;
 void main(){
  vec3 N=normalize(nor);float soft=.82+.106*N.y+dot(N,vec3(.07,.09,-.095));
  float textureGrain=fb(vec2((p.x+p.z)*98.,p.y*5.8))-.48;
  float snow=smoothstep(.73,.83,col.b);
  vec3 c=col*soft;
  c*=mix(.75+.25*smoothstep(.16,.64,local.y),1.,snow);
  c*=1.-.245*smoothstep(1.05,1.36,local.y)*(1.-smoothstep(1.36,1.52,local.y))*(1.-snow);
  c+=mix(vec3(.16,.121,.097)*textureGrain,vec3(-.112,-.068,-.028)+.066*(n(p.xz*77.)-.45),snow);
  if(twilight>.5&&abs(local.x)<.56&&local.y<1.17&&local.z<-.06){
   vec2 inset=vec2(local.x+.12,local.y-.85);
   float door=exp(-dot(inset,inset)*6.)*(.89+.10*cos(local.x*48.));
   float wood=.85+.15*smoothstep(.03,.08,fract(local.x/.144));
   emission=vec3(.92,.48,.156)*wood*(.074+.81*door)*smoothstep(-1.31,-.27,local.z);
  }
  gl_FragColor=vec4(air(c,p),1.);
 }`,{side:T.DoubleSide});
 const cabin=new T.Mesh(hut,cabinMat);
 cabin.position.set(cabinX,bank(cabinX,cabinZ)-.156,cabinZ);scene.add(cabin);

 // 用现有的不透明场景深度遮挡动态天鹅，无需为了动物每帧重绘校园。
 const flock=new T.Scene,ref=RT(2,2),trails=Array.from({length:3},()=>new T.Vector4);
 Object.assign(uniforms,{birdReflect:{value:ref.texture},gliders:{value:trails},swanView:{value:0}});
 const feather=shader(vs,`
 uniform vec2 viewSize;uniform sampler2D zMap;
 varying vec3 p,col,nor,local;varying float dep;
 void main(){
  if(p.y<0.)discard;
  if(cameraPosition.y>0.){
   float land=97.28/(608.-texture2D(zMap,gl_FragCoord.xy/viewSize).r*607.84);
   if(land+.003<dep)discard;
  }
  vec3 N=normalize(nor),v=normalize(cameraPosition-p);
  float wrap=.76+.25*N.y+.12*dot(N,vec3(.65,.22,-.67));
  float rim=pow(max(0.,1.-abs(dot(N,v))),3.);
  float sheen=pow(max(0.,dot(reflect(-v,N),normalize(vec3(.32,.71,-.6)))),13.);
  vec3 c=col*wrap+vec3(.56,.7,1.)*(.083*rim+.102*sheen);
  c+=(n(local.xy*199.+local.z*134.)-.5)*.021;
  c*=.73+.27*smoothstep(.0,.128,p.y);
  if(twilight>.5){
   float backlight=.25+.75*max(0.,dot(N,normalize(vec3(-.4,.75,1.))));
   emission+=vec3(.164,.215,.30)*(.74*rim+.46*sheen)*backlight+vec3(.22,.04,.006)*max(col.r-col.g,0.);
  }
  gl_FragColor=vec4(air(c,p),1.);
 }`,{side:T.DoubleSide});

 // 对长颈按横截面逐段旋转，喙始终跟着最末一节。
 const rest=neck.attributes.position.array,centers=[];
 for(let i=0;i<33;i++){
  const a=V(0,0,0);
  for(let j=0;j<12;j++)a.add(V().fromArray(rest,(i*12+j)*3));
  centers.push(a.multiplyScalar(1/12))
 }
 function bend(b,f,gaze){
  const g=b.throat.geometry,a=g.attributes.position.array;
  let x=centers[0].x,y=centers[0].y;
  for(let i=0;i<33;i++){
   const o=centers[i],prev=centers[Math.max(0,i-1)];
   const angle=f*(.72+.43*Math.sin(i*pi/32)),c=Math.cos(angle),s=Math.sin(angle);
   x+=(o.x-prev.x)*c+(o.y-prev.y)*s;
   y+=(o.y-prev.y)*c-(o.x-prev.x)*s;
   for(let k=i*36;k<(i+1)*36;k+=3){
    const dx=rest[k]-o.x,dy=rest[k+1]-o.y;
    a[k]=x+dx*c+dy*s;a[k+1]=y+dy*c-dx*s
   }
  }
  g.attributes.position.needsUpdate=true;g.computeVertexNormals();
  b.face.position.set(x,y,0);b.face.rotation.set(0,gaze,-f*.83,'YXZ')
 }
 const family=Array.from({length:4},(_,i)=>{
  let root=new T.Group,throat=new T.Mesh(neck.clone(),feather),face=new T.Mesh(head,feather);
  root.add(new T.Mesh(body,feather),throat,face);
  if(i===3)root.add(new T.Mesh(legs,feather));
  root.scale.setScalar([1.06,.96,1,.94][i]);
  root.traverse(o=>o.frustumCulled=false);
  flock.add(root);return {root,throat,face,attention:0}
 });
 const lanes=[
  [-33,-145.91,1.35,.94,-.53,.138],
  [-37.27,-144.68,1.57,.979,2.62,.133],
  [-35.8,-141.43,4.44,.78,.23,.058]
 ];
 const range=new T.Sphere(V(-35,.52,-141.5),9),frustum=new T.Frustum,viewClip=new T.Matrix4;
 let elapsed=0,visible=false;
 function animate(dt){
  const distance2=cam.position.distanceToSquared(range.center);
  visible=distance2<150*150&&frustum.setFromProjectionMatrix(
   viewClip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  ).intersectsSphere(range);
  const reflecting=visible&&distance2<87*87;
  uniforms.swanView.value=reflecting?1:0;
  if(!visible)return;
  elapsed+=dt;
  family.forEach((b,i)=>{
   const t=elapsed,phase=t*1.72+i*2.39,o=b.root;
   if(i<3){
    const [cx,cz,rx,rz,start,speed]=lanes[i];
    const a=start+speed*t+.044*Math.sin(.56*t+i)-.044*Math.sin(i);
    const x=cx+rx*Math.sin(a),z=cz+rz*Math.cos(a);
    const dx=rx*Math.cos(a),dz=-rz*Math.sin(a),l=Math.hypot(dx,dz);
    o.position.set(x,.006+.008*Math.sin(phase)+.004*Math.cos(t*2.74),z);
    o.rotation.set(.019*Math.sin(phase+.35),-Math.atan2(dz,dx),.015*Math.cos(phase),'YXZ');
    trails[i].set(x,z,dx/l,dz/l)
   }else{
    o.position.set(restX,bank(restX,restZ)+.21,restZ);
    o.rotation.set(.022,.52,.012*Math.sin(phase),'YXZ')
   }
   const close=1-smooth((o.position.distanceTo(cam.position)-2.3)/2.4);
   b.attention+=(close-b.attention)*(1-Math.exp(-dt*2.8));
   const look=Math.atan2(o.position.z-cam.position.z,cam.position.x-o.position.x)-o.rotation.y;
   const gaze=clamp(Math.atan2(Math.sin(look),Math.cos(look)),-.92,.92);
   const cycle=(t+2.06*i)%(13.4+1.17*i);
   const sip=smooth((cycle-4.1)/1.94)*(1-smooth((cycle-7.16)/1.52));
   const lift=.065*Math.sin(.71*t+i*2)+.021*Math.cos(phase);
   const f=(i===3?.19+.44*sip:1.19*sip)+lift;
   bend(b,f*(1-b.attention)-.073*b.attention,
    (.23*Math.sin(.79*t+i*4)+(i===3?.57:0))*(1-b.attention)+b.attention*gaze)
  });
  if(reflecting){
   r.setRenderTarget(ref);r.setClearColor(0,0);r.clear();r.render(flock,mirror);
   r.setRenderTarget(null);r.setClearColor(0,1)
  }
 }
 return {animate,draw(){if(visible)r.render(flock,cam)},
  rewind(){elapsed=0;for(const b of family)b.attention=0},
  resize(sz){ref.setSize(Math.ceil(Math.min(960,sz.x*.72)),Math.ceil(Math.min(600,sz.y*.72)))}}
})();
