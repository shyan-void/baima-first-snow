// 三张图使用各自的场景坐标。片区之间通过原有的景点系统切换。
function setupMap(camera,{shores=[],route=[],views=[],road,schools=[],dorms=[],toBridge}={}){
 const atlas=ui('atlas'),mapKey=ui('mapKey'),bearing=ui('myBearing'),pane=ui('mapPane');
 const svg=ui('localMap'),layer=ui('localFeatures'),east=ui('eastFeatures');
 const zone=isEast?5:isRoad?4:0;
 const jumpKey='baima.map.destination';
 const scale=isEast?1:isRoad?.48:.59;
 const path=points=>points.map(({x,z},i)=>(i?'L':'M')+x.toFixed(2)+' '+z.toFixed(2)).join('');
 function shape(tag,attrs,label){
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
  if(label)el.textContent=label;
  layer.appendChild(el)
 }
 function pin(id,label,x,y,point){
  const button=document.createElement('button');
  button.type='button';button.textContent=label;button.dataset.place=id;
  button.style.left=x+'%';button.style.top=y+'%';pane.appendChild(button);
  if(point){
   const box=svg.viewBox.baseVal;
   const cx=box.x+x*.01*box.width,cy=box.y+y*.01*box.height;
   shape('path',{d:'M'+cx+' '+cy+'L'+point.x+' '+point.z,stroke:'#e8f8ff','stroke-width':.94});
   shape('circle',{cx:point.x,cy:point.z,r:2.55,fill:'#ffc780',stroke:'#fff','stroke-width':.88})
  }
 }
 atlas.setAttribute('aria-label',(isEast?'东门大湖':isRoad?'教学楼和学生公寓':'湖畔初雪')+'游戏地图');
 if(isEast){
  ui('lakeShape').setAttribute('d',path(shores[0])+'Z'+path(shores[1])+'Z');
  ui('secondPond').setAttribute('d',path(shores[2])+'Z');
  for(const args of [[12,'湖心岛',21,33.5],[8,'东门',85,10],[9,'水杉大道',42,10.5],[11,'湖岸',37,77],[5,'弯道',85,84]])pin(...args)
 }else{
  east.remove();
  if(isRoad){
   svg.setAttribute('viewBox','-90 -70 180 160');
   const rect=(x,y,width,height,fill)=>shape('rect',{x,y,width,height,fill,rx:1.1});
   rect(-3.44,-70,6.88,160,'#8099b1');
   rect(8.8,-70,3.48,160,'#59748e');
   for(const [start,len,X=15.6] of schools)rect(-X-20.4,start,20.4,len,'#cb8d76');
   for(const [start,num,x] of dorms)rect(x,start,19.2,num*3.7,'#a5bdcc');
   rect(-18,-2.25,40,4.5,'#f4ebdb');
   for(const [x,y,label] of [[-57,31,'教学楼'],[59,31,'学生公寓']]){
    shape('text',{x,y,fill:'#e6f5ff','font-size':11.2,'text-anchor':'middle'},label)
   }
   pin('bridge','连廊',20,27,{x:-7,z:0});
   pin(4,'起点',78,80,{x:.28,z:55.1})
  }else{
   svg.setAttribute('viewBox','-96 -93 216 192');
   shape('path',{d:path(Array.from({length:65},(_,i)=>({x:road(i*3-93),z:i*3-93}))),stroke:'#839bb3','stroke-width':8.6});
   for(const shore of shores)shape('path',{d:path(shore)+'Z',fill:'url(#lakeInk)',stroke:'#c0def1','stroke-width':1});
   pin(3,'倒影',76,20,views[3]);pin(0,'湖畔',84,61,views[0]);
   pin(1,'足迹',17,60,views[1]);pin(2,'我爱南林',24,86,views[2])
  }
 }
 if(route.length){
  const line=ui('trackLine');
  line.setAttribute('d',path(route.map(([x,_,z])=>({x,z}))));
  line.setAttribute('stroke-width',2.2*scale);
  line.setAttribute('stroke-dasharray',4*scale+' '+3*scale)
 }
 function sync(){
  if(atlas.hidden||tourOn)return;
  const {x,z}=camera.position;
  bearing.setAttribute('transform','translate('+x+' '+z+') rotate('+(-camera.rotation.y*180/Math.PI)+') scale('+scale+')')
 }
 function toggle(show=atlas.hidden){
  atlas.hidden=!show;mapKey.setAttribute('aria-pressed',String(show));
  document.body.classList.toggle('mapped',show);
  if(show){menuOpen(false);sync()}
 }
 mapKey.hidden=false;mapKey.onclick=()=>toggle();
 pane.querySelectorAll('button').forEach(btn=>btn.onclick=()=>{
  if(btn.dataset.place==='bridge')toBridge();
  else go(Number(btn.dataset.place));
  sync()
 });
 for(const btn of ui('mapZones').querySelectorAll('button')){
  const dst=Number(btn.dataset.zone),here=dst===zone;
  btn.setAttribute('aria-pressed',String(here));
  btn.onclick=()=>{
   if(here)return;
   try{sessionStorage.setItem(jumpKey,codes[dst])}catch{}
   go(dst)
  }
 }
 addEventListener('keydown',e=>{
  if(e.code==='KeyG'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!tourOn&&!photoOpen&&!document.body.classList.contains('clean'))toggle();
  if(e.code==='Escape')toggle(false)
 });
 try{
  const next=sessionStorage.getItem(jumpKey);
  sessionStorage.removeItem(jumpKey);
  if(next===codes[zone])toggle(true)
 }catch{}
 return sync
}
