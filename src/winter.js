// 同一标签页内跨场景保留时段和雪量。分享链接可指定初始光线。
const winter=(()=>{
 const field=ui('weather'),button=ui('weatherKey'),url=new URL(location.href);
 const choices=Array.from(field.querySelectorAll('button[data-setting]'));
 let start='day',amount='light';
 try{
  start=sessionStorage.getItem('baima.light')||start;
  amount=sessionStorage.getItem('baima.snow')||amount
 }catch{}
 const requested=url.searchParams.get('light'),flakes=url.searchParams.get('snow');
 if(requested)start=requested;
 if(flakes)amount=flakes;
 const dark={value:start==='dusk'?1:0},snow={value:amount==='still'?0:amount==='heavy'?2:1};
 let repaint=()=>{},halos;
 const label=()=>[dark.value?'dusk':'day',['still','light','heavy'][snow.value]];
 function update(){
  const [light,fall]=label();
  for(const b of choices)b.setAttribute('aria-pressed',String(b.dataset.value===(b.dataset.setting==='light'?light:fall)));
  button.classList.toggle('evening',!!dark.value);
  if(halos)halos.visible=!!dark.value;
  try{
   sessionStorage.setItem('baima.light',light);
   sessionStorage.setItem('baima.snow',fall)
  }catch{}
 }
 function open(show){
  field.hidden=!show;button.setAttribute('aria-expanded',String(show));
  if(show)menuOpen(false)
 }
 function change(name,value){
  if(name==='light')dark.value=Number(value==='dusk');
  else snow.value=['still','light','heavy'].indexOf(value);
  update();
  try{
   const u=new URL(location.href);
   u.searchParams.delete('light');u.searchParams.delete('snow');
   if(u.href!==location.href)history.replaceState(null,'',u.href)
  }catch{}
  repaint()
 }
 for(const b of choices)b.onclick=()=>change(b.dataset.setting,b.dataset.value);
 button.onclick=()=>open(field.hidden);
 ui('weatherClose').onclick=()=>open(false);
 addEventListener('pointerdown',e=>{if(!field.contains(e.target)&&!button.contains(e.target))open(false)});
 addEventListener('keydown',e=>{
  if(['Escape','KeyP','KeyT','KeyH','KeyG'].includes(e.code))open(false);
  if(e.code==='KeyL'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!photoOpen&&!tourOn){
   change('light',dark.value?'day':'dusk');announce(dark.value?'暮雪亮灯':'白日初雪')
  }
 },true);
 update();
 const lamps=[];
 function lamp(x,y,z,power=1){lamps.push({x,y,z,power})}
 function connect(T,scene,uniforms,redraw){
  repaint=redraw;
  // 用同一批灯位烘焙路面的漫反射，避免几十个动态光源逐像素叠加。
  const sheet=document.createElement('canvas');sheet.width=sheet.height=1024;
  const q=sheet.getContext('2d');
  q.fillStyle='black';q.fillRect(0,0,1024,1024);
  q.translate(512,512);q.scale(1024/448,1024/448);q.translate(96,92);
  q.globalCompositeOperation='lighter';
  function pool(x,z,r,level){
   const g=q.createRadialGradient(x,z,0,x,z,r);
   for(const [v,a] of [[0,1],[.28,.74],[.58,.28],[1,0]])g.addColorStop(v,'rgba(255,255,255,'+level*a+')');
   q.fillStyle=g;q.fillRect(x-r,z-r,2*r,2*r)
  }
  for(const a of lamps)pool(a.x,a.z,Math.max(a.y*1.46,4),.88*a.power);
  if(isEast){
   for(let i=-12;i<=12;i+=4)pool(50,-166+i,5.5,.68);
   pool(-36,-133.85,2.18,.61)
  }
  const glow=new T.CanvasTexture(sheet);glow.flipY=false;uniforms.poolMap.value=glow;
  // 面向相机的柔光也参与镜像渲染。深度测试让建筑、树干正确遮住光源。
  const geom=new T.PlaneGeometry(1,1);
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:`
    varying vec2 beam;varying float strength;
    void main(){
     vec4 v=viewMatrix*vec4(instanceMatrix[3].xyz,1.);
     float dist=max(1.,-v.z);
     strength=instanceMatrix[0][0]*exp(-dist*.006);
     beam=position.xy*2.;
     v.xy+=beam*(2.55+.012*dist);
     v.z+=.18;
     gl_Position=projectionMatrix*v;
    }`,
   fragmentShader:`
    varying vec2 beam;varying float strength;
    void main(){
     float r=length(beam);
     float core=length(beam*vec2(.63,1.42));
     float a=1.57*exp(-core*core*660.)+.44*exp(-r*14.)+.175*exp(-r*4.6);
     a*=1.-smoothstep(.64,1.,r);
     gl_FragColor=vec4(vec3(1.,.733,.391)*a*strength,1.);
    }`});
  halos=new T.InstancedMesh(geom,m,lamps.length);
  lamps.forEach(({x,y,z,power},i)=>halos.setMatrixAt(i,new T.Matrix4().makeScale(power,1,1).setPosition(x,y,z)));
  halos.frustumCulled=false;halos.renderOrder=7;halos.visible=!!dark.value;
  scene.add(halos)
 }
 return {dark,snow,connect,lamp,label,open}
})();

const winterShader=`
uniform float twilight;
uniform sampler2D poolMap;
vec3 emission=vec3(0.);
float glowField(vec3 p){
 vec2 uv=(p.xz+vec2(96.,92.))/448.+.5;
 return texture2D(poolMap,clamp(uv,.001,.999)).r;
}
vec3 evening(vec3 c,vec3 p,float d){
 float haze=1.-exp(-d*.00385-.000007*d*d);
 vec3 farColor=vec3(.233,.313,.477)+.048*smoothstep(0.,18.,p.y);
 vec3 diffuse=c*vec3(.405,.519,.673)+vec3(.008,.021,.052);
 if(p.y<10.&&d<210.){
  float glow=glowField(p)*(1.-smoothstep(3.5,10.,p.y));
  diffuse+=vec3(1.,.61,.234)*glow*(.13+.53*c.r);
 }
 return mix(diffuse,farColor,haze)+emission*exp(-d*.0032);
}
vec3 nightSky(vec3 d,float cloud){
 float glow=pow(max(0.,dot(d,normalize(vec3(-.72,.044,-.68)))),5.);
 float band=exp(-pow(abs(d.y-.025)*5.5,1.35));
 vec3 col=mix(vec3(.324,.416,.59),vec3(.066,.133,.283),smoothstep(-.03,.58,d.y+.07*cloud));
 col+=vec3(.264,.103,.014)*band*(.22+.78*glow)+cloud*vec3(.14,.126,.124);
 return col;
}
`;
const litPane=`
 if(twilight>.5&&abs(nor.y)<.44){
  vec2 grid=ceil(sizePane/vec2(4.9,4.6));
  vec2 cell=floor(st*grid);
  vec2 coord=fract(st*grid);
  vec3 id=floor(originPane*3.17);
  float pick=n(id.xz+id.y*vec2(17.,5.)+cell*vec2(9.,31.));
  if(pick<.36){
   float temperature=n(id.zy+cell*vec2(2.,3.));
   vec3 bulb=mix(vec3(1.,.57,.214),vec3(1.,.878,.635),temperature);
   float lit=.34+.56*n(id.xy+cell.yx*13.);
   float slat=.92-.13*sin(coord.x*43.);
   float blind=1.-.48*smoothstep(.47,.5,coord.x)*step(.64,temperature);
   float mullion=smoothstep(.0,.035,min(min(coord.x,1.-coord.x),min(coord.y,1.-coord.y)));
   float curtainLine=.68+.32*smoothstep(.08,.47,coord.y);
   emission=bulb*lit*slat*blind*curtainLine*(.39+.61*mullion);
  }
 }`;
