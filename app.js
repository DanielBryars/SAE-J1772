'use strict';
const $=id=>document.getElementById(id);
const all=q=>[...document.querySelectorAll(q)];
const icons={
  monitor:'M3 3h18v13H3z M12 16v5 M8 21h8 M6 10h3l2-4 3 7 2-3h2',
  circuit:'M2 7h5v10H2z M17 7h5v10h-5z M7 12h10 M12 12v8 M10 20h4',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M12 6v6l4 2',
  book:'M12 6Q8 3 2 5v15q5-2 10 0 5-2 10 0V5q-6-2-10 1v14',
  reset:'M3 10a9 9 0 1 1 2 8 M3 4v6h6',
  moon:'M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 1v2 M1 12h2 M21 12h2 M12 21v2 M4 4l1.5 1.5 M18.5 18.5L20 20 M4 20l1.5-1.5 M18.5 5.5L20 4',
  play:'M6 3L21 12 6 21Z',pause:'M6 4h3v16H6z M15 4h3v16h-3z',stop:'M5 5h14v14H5Z',
  next:'M5 4l11 8-11 8z M19 4v16',close:'M5 5l14 14M19 5L5 19',
  plug:'M5 9h14v3a7 7 0 0 1-14 0z M9 3v6 M15 3v6 M12 19v3',
  unplug:'M4 15l5 5 4-4-5-5zM3 21l3-3 M11 8l5 5 4-4-5-5zM18 6l3-3 M3 5l2 2M17 18l2 2',
  bolt:'M14 2L4 14h7l-1 8 10-13h-7z',
  info:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0 M12 11v6 M12 7v.5',
  wave:'M1 13h5l4-10 4 18 4-10h5',
  sliders:'M3 6h9m4 0h5M3 18h5m4 0h9M12 4h4v4h-4zM8 16h4v4H8z',
  expand:'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6',
  shrink:'M9 3v6H3 M15 3v6h6 M15 21v-6h6 M3 15h6v6'
};
function icon(key){
  return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="'+(['play','pause','stop'].includes(key)?'currentColor':'none')+'"><path d="'+icons[key]+'"/></svg>';
}
all('[data-i]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.i)));
function theme(dark){
  document.documentElement.classList.toggle('dark',dark);
  $('theme').innerHTML=icon(dark?'sun':'moon');
  try{localStorage.setItem('pilotTheme',dark?'dark':'light')}catch{}
}
try{theme(localStorage.getItem('pilotTheme')==='dark')}catch{}
$('theme').onclick=()=>theme(!document.documentElement.classList.contains('dark'));
const bench=new Pilot.Bench();
let view='simulator',paused=false,held=null,zoom=false,lastTick=performance.now();
const channels={
  cp:['CP','Control pilot at EVSE','#ffd344'],pp:['PP','Proximity at vehicle','#50dafa'],
  vg:['Vg','Generator before 1 kΩ','#d2a2ff'],ev:['CP · EV','Vehicle inlet','#ff916e'],
  vd:['Vd','After vehicle diode','#8ce9af'],socket:['PP · EVSE','Socket proximity','#fa99cd']
};
const probes=new Set(['cp','pp']);
const volts=n=>n===null?'—':(n>0?'+':'')+Number(n.toFixed(2))+' V';
const timeText=t=>t<1000?Math.round(t)+' µs':Number((t/1000).toFixed(3))+' ms';
function btn(id,i,msg,locked=false){
  const el=$(id);el.innerHTML=(i?icon(i):'')+msg;el.disabled=locked;
}
function explain(s,v){
  if(v.code==='E')return 'A CP to PE short holds the pilot at <b>0 V</b>. The station blocks AC.';
  if(v.code==='F')return 'The station drives a steady <b>-12 V</b> to signal that AC is unavailable.';
  if(v.diode)return 'The diode is bypassed. The negative half falls short of -12 V, so the station blocks AC.';
  if(v.code==='D')return 'The EV selects 270 Ω in parallel with 2.74 kΩ. This station has no ventilation provision, so AC stays off.';
  if(!s.supply && !s.car)return 'Plug in either end to begin. The station sees an open pilot at <b>+12 V</b>.';
  if(!s.supply)return 'The car detects its plug through PP at <b>'+volts(v.pp)+'</b>. The station still sees an open CP.';
  if(!s.car)return v.fixed?'The tethered lead carries <b>+12 V</b>. Plug it into the car to load the pilot.':'The station reads <b>'+v.rc+' Ω</b> on PP and recognises a '+s.cable+' A cable. CP stays at +12 V until the car connects.';
  if(s.latch)return 'S3 opens and adds 330 Ω. PP rises to <b>'+volts(v.pp)+'</b>, telling the car to stop before unplugging.';
  if(!v.pwm)return 'The vehicle’s 2.74 kΩ resistor pulls CP down to <b>'+volts(v.hi)+'</b>. The station has detected the car.';
  if(!v.fixed && s.limit>s.cable)return 'The <b>'+s.cable+' A cable</b> limits the '+s.limit+' A station. The pilot advertises '+v.amps+' A at '+v.duty.toFixed(1)+'% duty.';
  if(!s.request)return s.contactor?'The EV has opened S2. The station is opening its contactor.':'CP peaks at <b>'+volts(v.hi)+'</b>. The car sees a '+v.amps+' A offer and can close S2 to request power.';
  if(!s.contactor)return 'S2 is closed. The station sees state C and checks the pilot before closing its contactor.';
  return 'The EV pulls CP to <b>'+volts(v.hi)+'</b> to request power. The EVSE advertises <b>'+v.amps+' A</b> through a <b>'+v.duty.toFixed(1)+'%</b> duty cycle.';
}
let physical=[1,1],frame;
function drawWire(left,right){
  const x=236+61*(1-left), y=132+6*(1-left), a=762-114*(1-right), b=92+14*(1-right);
  $('leftPlug').setAttribute('transform','translate('+x+' '+y+')');
  $('rightPlug').setAttribute('transform','translate('+a+' '+b+')');
  const start=x+56, end=a-56, span=end-start, mid=start+span*.52;
  $('wire').setAttribute('d',[
    'M',start,y+33,
    'C',start+span*.21,233,mid-span*.24,142,mid,166,
    'S',end-span*.19,191,end,b+33
  ].join(' '));
  $('leftPlug').style.setProperty('--nose',Math.min(1,4*(1-left)));
  $('rightPlug').style.setProperty('--nose',Math.min(1,4*(1-right)));
  physical=[left,right];
}
function cable(s){
  cancelAnimationFrame(frame);
  const [from,to]=physical,start=performance.now(),l=+s.supply,r=+s.car;
  if((from===l && to===r)||matchMedia('(prefers-reduced-motion: reduce)').matches)return drawWire(l,r);
  function move(t){
    const p=1-(1-Math.min(1,(t-start)/330))**3;
    drawWire(from+(l-from)*p,to+(r-to)*p);
    if(p<1)frame=requestAnimationFrame(move);
  }
  frame=requestAnimationFrame(move);
}
function render(){
  const s=bench.s,v=Pilot.signals(s),busy=bench.queue.length>0;
  $('state').textContent=v.code==='!'?'Invalid':'State '+v.code;
  $('state').parentElement.className='state '+(v.charging?'':['A','B','C'].includes(v.code)?'wait':'warn');
  $('title').textContent=v.title;
  $('relay').textContent='Contactor '+(s.contactor?'closed':'open');
  $('why').innerHTML=explain(s,v);
  $('kw').textContent=v.kw.toFixed(2);
  $('ac').textContent=v.charging?v.volts+' V × '+v.amps+' A':v.pwm?v.amps+' A available':'AC off';
  $('led').style.fill=v.charging?'#43f7a5':s.fault!=='none'?'#ff605d':'#66c8ff';
  $('flow').style.display=v.charging?'':'none';
  $('trigger').style.display=v.type1?'':'none';
  $('trigger').setAttribute('transform','translate(0 '+(s.latch?6:0)+')');
  cable(s);
  btn('supply',v.fixed?'plug':s.supply?'unplug':'plug',v.fixed?'Tethered':s.supply?'Unplug EVSE':'Plug in EVSE',busy||v.fixed);
  btn('car',s.car?'unplug':'plug',s.car?'Unplug EV':'Plug in EV',busy);
  all('.wall')[0].disabled=$('supply').disabled;all('.auto')[0].disabled=busy;
  btn('charge',s.request?'stop':'bolt',s.request?'Stop charging':'Start charging',busy||!v.pwm||s.fault!=='none'||s.latch);
  btn('play',!bench.demo||paused?'play':'pause',!bench.demo?'Play sequence':paused?'Resume':'Pause',busy&&!bench.demo);
  $('progress').hidden=$('step').hidden=$('exit').hidden=!bench.demo;
  $('settings').disabled=busy;
  if(bench.demo)$('progress').firstElementChild.style.width=bench.time/65.5+'%';
  $('mode').value=s.mode;$('fault').value=s.fault;
  $('limit').max=v.fixed?80:63;$('max').textContent=$('limit').max+' A';
  $('limit').value=s.limit;
  $('limit').style.background='linear-gradient(to right,var(--yellow) '+100*(s.limit-6)/($('limit').max-6)+'%,var(--line) 0)';
  $('amps').textContent=s.limit+' A';
  $('ohms').textContent=v.rc+' Ω';
  $('rating').hidden=v.fixed;$('latchRow').hidden=!v.type1;
  $('latch').checked=s.latch;$('latch').disabled=!s.car||s.fault!=='none';
  all('.segment button').forEach(el=>{
    el.hidden=s.mode==='mixed'&&el.value==='63';
    el.setAttribute('aria-pressed',+el.value===s.cable);
  });

  renderScope(held||v);
  if(view!=='simulator')renderDetails(view,s,v);
}
function startClock(){lastTick=performance.now();render()}
for(const end of ['car','supply'])$(end).onclick=()=>{
  if(bench.s[end])bench.stop(end);else bench.connect(end);
  startClock();
};
all('.wall')[0].onclick=()=>$('supply').click();
all('.auto')[0].onclick=()=>$('car').click();
$('charge').onclick=()=>{if(bench.s.request)bench.stop();else bench.start();startClock()};
$('latch').onchange=e=>{
  if(e.target.checked)bench.stop(null,true);
  else{bench.s.latch=false;bench.record('S3 closed')}
  startClock();
};
$('limit').oninput=e=>{
  let n=+e.target.value;
  if(n===52)n=bench.s.limit<52?53:51;
  bench.s.limit=n;
  if(bench.log.at(-1).event==='Current limit changed')bench.log.pop();
  bench.record('Current limit changed');render();
};
for(const rating of Object.keys(Pilot.ratings)){
  const el=document.createElement('button');el.textContent=rating+' A';el.value=rating;
  el.onclick=()=>{bench.s.cable=+rating;bench.record('Cable rating changed');render()};
  document.querySelector('.segment').append(el);
}
$('mode').onchange=e=>{
  const {supply,car,cable,limit}=bench.s;
  const mode=e.target.value;
  bench.reset(mode);
  Object.assign(bench.s,{supply:supply||mode==='fixed',car,cable:mode==='mixed'?Math.min(32,cable):cable,limit:Math.min(mode==='fixed'?80:63,limit)});
  bench.s.pwm=bench.s.supply&&car;
  bench.log=[];bench.record('Connection changed');held=null;render();
};
$('fault').onchange=e=>{bench.fault(e.target.value);render()};
$('reset').onclick=()=>{
  bench.reset(bench.s.mode);paused=false;held=null;probes.clear();probes.add('cp');probes.add('pp');
  $('speed').value='250';pointer=null;render();
};
$('play').onclick=()=>{
  if(bench.demo)paused=!paused;
  else{paused=false;held=null;stopZoom=false;bench.sequence()}
  startClock();
};
$('exit').onclick=()=>{
  bench.demo=false;paused=false;bench.queue=[];
  bench.s.request=bench.s.contactor=false;
  bench.s.pwm=bench.s.car&&bench.s.supply;
  bench.record('Playback stopped');render();
};
$('step').onclick=()=>{
  paused=true;
  if(bench.queue.length)bench.advance(bench.queue[0].at-bench.time);
  render();
};
function tick(){
  const now=performance.now();
  if(bench.queue.length && !(paused&&bench.demo)){
    const prev=bench.log.at(-1);
    bench.advance(Math.min(now-lastTick,80)*(bench.demo ? .5 : 1));
    if(prev!==bench.log.at(-1))render();
    if(view==='timing'&&bench.demo)moveTimingCursor();
    $('progress').firstElementChild.style.width=Math.min(100,bench.time/65.5)+'%';
  }
  lastTick=now;
}
setInterval(tick,25);

const plot=document.querySelector('.plot'),canvas=$('screen');
let pointer=null,display;
function renderScope(v){
  display=v;
  if(v.fixed&&probes.delete('socket'))probes.add('cp');
  $('live').textContent=held?'HOLD':'LIVE';
  $('live').title=held?'Captured state '+v.code+' · '+v.title:'Showing live signals';
  $('live').classList.toggle('held',!!held);
  $('freeze').title=held?'Resume traces':'Freeze traces';
  $('freeze').setAttribute('aria-label',$('freeze').title);
  $('freeze').innerHTML=icon(held?'play':'pause');
  $('freq').textContent=v.pwm?'1.00 kHz':'DC';
  $('duty').textContent=v.pwm?v.duty.toFixed(1)+'%':'—';
  $('high').textContent=v.pwm?timeText(v.duty*10):'—';
  $('low').textContent=v.pwm?timeText(1000-v.duty*10):'—';
  for(const [key,[label,title,c]] of Object.entries(channels)){
    let el=$('probe-'+key);
    if(!el){
      el=document.createElement('button');el.id='probe-'+key;el.className='probe';
      el.style.setProperty('--c',c);
      el.onclick=()=>{
        if(probes.has(key)){if(probes.size>1)probes.delete(key)}
        else probes.add(key);
        renderScope(display);
      };
      $('channels').append(el);
    }
    const values=v.traces[key];
    el.hidden=key==='socket'&&v.fixed;
    el.title=title+(values?' · '+volts(values[0])+(values[1]===values[0]?'':' / '+volts(values[1])):' · isolated');
    el.setAttribute('aria-pressed',probes.has(key));
    el.innerHTML=label+(probes.has(key)?'<span>'+(values?volts(values[0]):'open')+'</span>':'');
  }
  draw();
}
function draw(){
  if(!display || !canvas.clientWidth)return;
  const W=canvas.clientWidth,H=canvas.clientHeight,dpr=devicePixelRatio||1;
  canvas.width=W*dpr;canvas.height=H*dpr;
  const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);
  const small=W<550,x0=small?37:49, width=W-x0-(small?14:23),y0=20,h=H-y0-32;
  const total=+$('speed').value*10,x=t=>x0+t/total*width,y=v=>y0+(12-v)/24*h;
  plot.setAttribute('aria-valuemax',total);
  if(pointer===null)plot.setAttribute('aria-valuenow',0);
  ctx.font=(small?'11':'12')+'px Consolas,monospace';ctx.textBaseline='middle';
  ctx.fillStyle='#a7b2c1';
  function line(x1,y1,x2,y2,c){
    ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=c;ctx.stroke();
  }
  for(let i=0;i<=50;i++){
    const xx=x(total*i/50);
    line(xx,y0,xx,y0+h,i%5?'#202730':'#333b45');
    if(i%(width<330?25:width<740?10:5)===0){
      ctx.textAlign=i===50?'right':'center';
      ctx.fillText(i===0?'0':timeText(total*i/50),xx,y0+h+19);
    }
  }
  for(let j=-12;j<=12;j++){
    const yy=y(j);
    line(x0,yy,x0+width,yy,j===0?'#66707e':j%3?'#202730':'#343c46');
    if(j%3===0){
      ctx.textAlign='right';
      ctx.fillText((j>0?'+':'')+j+' V',x0-9,yy);
    }
  }
  const readout=[],v=display;
  let count=0;
  for(const key of probes){
    if(!v.traces[key])continue;
    const [hi,lo]=v.traces[key],c=channels[key][2];
    ctx.save();
    ctx.beginPath();ctx.rect(x0-1,y0-5,width+2,h+10);ctx.clip();
    ctx.beginPath();ctx.moveTo(x0,y(hi));
    if(hi!==lo){
      for(let start=0;start<total;start+=1000){
        const fall=x(start+v.duty*10);
        ctx.lineTo(fall,y(hi));ctx.lineTo(fall,y(lo));
        ctx.lineTo(x(start+1000),y(lo));ctx.lineTo(x(start+1000),y(hi));
      }
    }else ctx.lineTo(x0+width,y(hi));
    ctx.lineWidth=2.3;ctx.lineJoin='round';ctx.strokeStyle=c;
    if(count++>0&&!['cp','pp'].includes(key))ctx.setLineDash([7,5]);
    ctx.shadowColor=c+'55';ctx.shadowBlur=5;ctx.stroke();ctx.restore();
    if(pointer!==null){
      const value=pointer*total%1000<v.duty*10?hi:lo;
      ctx.fillStyle=c;ctx.beginPath();ctx.arc(x(pointer*total),y(value),4,0,Math.PI*2);ctx.fill();
      readout.push(channels[key][0]+'  '+volts(value));
    }
  }
  if(!count){
    ctx.fillStyle='white';ctx.textAlign='center';ctx.fillText('Selected probe is isolated',x(total/2),y(0)-12);
  }
  $('cursor').hidden=pointer===null;
  if(pointer!==null){
    const xx=x(pointer*total);
    line(xx,y0,xx,y0+h,'#ecf2fb99');
    $('cursor').textContent=[timeText(pointer*total),...readout].join('\n');
    plot.setAttribute('aria-valuenow',Math.round(pointer*total));
    $('cursor').style.left=Math.max(0,pointer>.52?xx-10-$('cursor').offsetWidth:xx+10)+'px';
  }
}
plot.onpointermove=plot.onpointerdown=e=>{
  const small=canvas.clientWidth<550;
  pointer=Math.min(1,Math.max(0,(e.clientX-canvas.getBoundingClientRect().left-(small?37:49))/(canvas.clientWidth-(small?51:72))));
  draw();
};
plot.onpointerleave=plot.onblur=()=>{pointer=null;draw()};
plot.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();pointer=Math.min(1,Math.max(0,(pointer??0)+(e.key==='ArrowRight' ? .01 : -.01)));draw();
};
$('speed').onchange=draw;
$('freeze').onclick=()=>{held=held?null:display;renderScope(held||Pilot.signals(bench.s))};
$('expand').onclick=()=>{
  zoom=!zoom;$('scope').classList.toggle('full',zoom);
  $('expand').title=zoom?'Restore oscilloscope':'Expand oscilloscope';
  $('expand').setAttribute('aria-label',$('expand').title);
  $('expand').innerHTML=icon(zoom?'shrink':'expand');
  document.body.style.overflow=zoom?'hidden':'';
  for(const el of all('header,.stage,.controls,footer'))el.inert=zoom;
};
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&zoom)$('expand').click()});
new ResizeObserver(draw).observe(canvas);
function route(){
  if(zoom)$('expand').click();
  view=all('.view').some(el=>el.id===location.hash.slice(1))?location.hash.slice(1):'simulator';
  for(const el of all('.view'))el.hidden=el.id!==view;
  for(const a of all('nav a')){
    const active=a.hash==='#'+view;
    a.classList.toggle('active',active);
    if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  }
  render();window.scrollTo(0,0);
}
all('a[href^="#"]').forEach(el=>el.onclick=e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey)return;
  e.preventDefault();history.pushState(null,'',el.hash);route();
});
window.addEventListener('hashchange',route);
document.addEventListener('DOMContentLoaded',route);
