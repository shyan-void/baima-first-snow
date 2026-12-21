// 以场景米为单位。由实际走过的路程触发落脚，和帧率及手指按住时间无关。
const walker=(()=>{
 const jump=ui('jump'),low=ui('crouch'),pad=ui('joy'),stage=ui('stage');
 let ground=true,request=false,latch=false,held=false,air=false,height=0,v=0;
 let age=1,crouch=0,sprint=0,run=false,pace=0,rest=0,phase=0,fastStick=false;
 let dx=0,dz=0,landed=false,lift=0,fade=0;
 const ease=(a,b,k)=>Math.abs(b-a)<.001?b:a+(b-a)*k;
 function state(){
  const down=(held||latch)&&ground;
  low.setAttribute('aria-pressed',String(down));low.lastElementChild.textContent=down?'起身':'蹲下';
  stage.classList.toggle('running',run);
  pad.lastElementChild.textContent=down?'蹲行':run?'奔跑中':'推到底奔跑';
 }
 function stick(dist){
  fastStick=dist>(fastStick?1.06:1.31);
 }
 function clear(){
  request=held=fastStick=run=false;pace=dx=dz=0;state()
 }
 function reset(onFoot){
  ground=onFoot;air=landed=latch=false;lift=height=v=crouch=sprint=phase=pace=dx=dz=rest=fade=0;age=1;
  stage.classList.toggle('flying',!onFoot);stage.classList.remove('airborne');clear()
 }
 function canAct(){return ground&&!photoOpen&&!photoWanted&&!tourOn&&!document.hidden}
 function leap(){if(canAct()&&!air&&!request){request=true;latch=false;state()}}
 function press(e){
  if(e.code==='Space'){e.preventDefault();if(!e.repeat)leap();return true}
  if(e.code==='ControlLeft'||e.code==='ControlRight'||e.code==='KeyC'){
   if(canAct()&&!air){held=true;state()}return true
  }
  return false
 }
 function release(e){if(['ControlLeft','ControlRight','KeyC'].includes(e.code)){held=false;state()}}
 jump.onpointerdown=e=>{if(e.button===0){e.preventDefault();leap()}};
 jump.onclick=e=>{if(e.detail===0)leap()};
 low.onclick=()=>{if(canAct()&&!air){latch=!latch;state()}};
 addEventListener('blur',clear);
 function speed(keys,motion,ready){
  const down=ground&&(held||latch);
  const next=!!(ready&&motion&&!down&&(keys.ShiftLeft||keys.ShiftRight||fastStick));
  if(run!==next){run=next;state()}
  return down?.79:1.46+1.98*sprint
 }
 function frame(dt,x,z,snow,ready,stamp,auto=false){
  const was=lift,prior=sprint;
  const walking=ready&&Math.hypot(x,z)>.00001;
  if(!ready){air=request=false;v=height=0;age=1;pace=dx=dz=0}
  if(request&&ready&&!air&&!auto){request=false;air=true;v=3.38;age=1;pace=dx=dz=0;stage.classList.add('airborne')}
  landed=false;
  if(air){
   height+=v*dt-4.905*dt*dt;v-=9.81*dt;
   if(height<=0&&v<0){
    height=v=0;air=false;landed=true;age=0;stage.classList.remove('airborne')
   }
  }
  const soft=ready&&!auto&&!air&&(held||latch);
  const k=1-Math.exp(-dt*12);
  crouch=ease(crouch,soft?1:0,k);
  sprint=ease(sprint,walking&&run&&!auto?1:0,k);
  fade=ease(fade,walking&&!air?1:0,k);
  if(air||landed){pace=dx=dz=0}
  else if(walking){
   const stride=auto?.80:soft?.61:.805+.475*sprint;
   const delta=Math.hypot(x,z)/stride;
   pace+=delta;phase+=2*Math.PI*delta;dx+=x;dz+=z;rest=0;
  }else if((rest+=dt)>.21){pace=dx=dz=0}
  if(landed||pace>=1){
   if(!landed&&stamp&&Math.hypot(dx,dz)>.01)stamp(dx,dz);
   footSound(snow,landed,soft,sprint);
   pace=landed?0:pace%1;dx=dz=0
  }
  age+=dt;
  const compression=age<.29?-.062*Math.sin(age/.29*Math.PI)*Math.exp(-age*5):0;
  lift=height-.527*crouch+compression+(air?0:Math.sin(phase-.9)*(.011+.012*sprint)*fade);
  return {lift,changed:was!==lift||prior!==sprint,lens:prior!==sprint}
 }
 return {reset,press,release,stick,speed,frame,get widening(){return sprint*3.5}}
})();
