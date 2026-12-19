'use strict';
const $=id=>document.getElementById(id);
const all=q=>[...document.querySelectorAll(q)];
const icons={
  pins:'M6 3h12a10 10 0 1 1-12 0Z M9 8h.4 M14.6 8h.4 M6.6 12.3h.4 M11.8 12.3h.4 M17 12.3h.4 M9 16.6h.4 M14.6 16.6h.4',
  station:'M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M2 21h16M11 7l-4 5h5l-3 5M16 8h2a3 3 0 0 1 3 3v5a2 2 0 0 1-4 0v-3',
  lead:'M5 8v8a4 4 0 0 0 8 0V8a3 3 0 0 1 6 0v7M2 4h6v3a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zM4 2v2M6 2v2M16 15h6v4h-6zM18 19v3M20 19v3',
  vehicle:'M3 10l2-5h14l2 5M3 10h18l1 3v5H2v-5zM3 18v2h3v-2M18 18v2h3v-2M5 14h2M17 14h2',
  down:'M6 9l6 6 6-6',
  probe:'M12 5a7 7 0 1 1 0 14 7 7 0 0 1 0-14 M12 2v5M12 17v5M2 12h5M17 12h5M12 12h.01',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M12 6v6l4 2',
  book:'M12 6Q8 3 2 5v15q5-2 10 0 5-2 10 0V5q-6-2-10 1v14',
  reset:'M3 10a9 9 0 1 1 2 8 M3 4v6h6',
  moon:'M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 1v2 M1 12h2 M21 12h2 M12 21v2 M4 4l1.5 1.5 M18.5 18.5L20 20 M4 20l1.5-1.5 M18.5 5.5L20 4',
  play:'M6 3L21 12 6 21Z',pause:'M6 4h3v16H6z M15 4h3v16h-3z',stop:'M5 5h14v14H5Z',
  next:'M5 4l11 8-11 8z M19 4v16',close:'M5 5l14 14M19 5L5 19',
  lock:'M7 10V7a5 5 0 0 1 10 0v3 M5 10h14v11H5z M12 14v3',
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
let paused=false,held=null,zoom=false,lastTick=performance.now();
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
function explain(s,v,event){
  if(v.lockFault)return 'The '+(s.fault==='supplyLock'?'EVSE':'vehicle')+' cannot confirm that its pin has engaged. K1 stays open. Select <b>Normal operation</b> to try again.';
  if(s.locking==='supply')return 'The EVSE detects the car at <b>+9 V</b> and starts locking its socket. S2 and K1 are still open.';
  if(event==='EVSE lock confirmed')return 'The EVSE has secured its plug. It will hold the cable until the car disconnects, even if charging pauses.';
  if(s.locking==='car')return 'The vehicle is locking its inlet before closing <b>S2</b>. The station keeps K1 open.';
  if(event==='Inlet lock confirmed')return 'The vehicle has confirmed its pin is seated. It can now close <b>S2</b> to request power. K1 is still open.';
  if(event==='Contactor opened' && (s.carLocked || s.supplyLocked)){
    return 'K1 has isolated the AC supply.'+(s.carLocked?' The vehicle pin releases next.':'')+
      (s.supplyLocked?' The EVSE still holds its plug.':'');
  }
  if(event==='Inlet unlocked')return 'The vehicle plug is free.'+(v.fixed?' The other end is tethered.':
    s.keepLocked?' The EVSE will keep its plug locked even after the car leaves.':' Unplug the car to release the EVSE end.');
  if(v.code==='E')return 'A CP to PE short holds the pilot at <b>0 V</b>. The station blocks AC.';
  if(v.code==='F')return 'The station drives a steady <b>-12 V</b> to signal that AC is unavailable.';
  if(v.diode)return 'The diode is bypassed. The negative half falls short of -12 V, so the station blocks AC.';
  if(v.code==='D')return 'At <b>+3 V</b>, the EV requests ventilation to disperse battery gases in the charging area. This station can’t provide it, so K1 stays open.';
  if(s.partial){
    if(event==='Vehicle CP disconnected' && !v.fixed && !s.keepLocked)
      return 'CP has opened. The EVSE sees <b>+12 V</b> and releases its plug. Vehicle PP is still connected.';
    const car=s.partial==='car', pp=car?v.pp:v.socket;
    return (car?'Vehicle':'EVSE')+' PP reads <b>'+volts(pp)+'</b> through the local plug. CP is open at this end, so the station sees <b>+12 V</b>.';
  }
  if(!s.supply && !s.car)return 'Plug in either end to begin. The station sees an open pilot at <b>+12 V</b>.';
  if(!s.supply)return 'The car detects its plug through PP at <b>'+volts(v.pp)+'</b>. The station still sees an open CP.';
  if(!s.car && s.supplyLocked && s.keepLocked)return 'The vehicle is disconnected. The EVSE still holds the plug for security. Switch off <b>Keep EVSE cable locked</b> to release it.';
  if(!s.car)return v.fixed?'The tethered lead carries <b>+12 V</b>. Plug it into the car to load the pilot.':'The station reads <b>'+v.rc+' Ω</b> on PP and recognises a '+s.cable+' A cable. CP stays at +12 V until the car connects.';
  if(s.latch)return 'S3 opens and adds 330 Ω. PP rises to <b>'+volts(v.pp)+'</b>, telling the car to stop before unplugging.';
  if(!v.pwm)return 'The vehicle’s 2.74 kΩ resistor pulls CP down to <b>'+volts(v.hi)+'</b>. The station has detected the car.';
  if(!s.request && s.contactor)return 'The EV has opened S2. The station is opening K1 to isolate the AC supply.';
  if(v.amps<s.limit)return 'The <b>'+s.cable+' A cable</b> limits the '+s.limit+' A station. The pilot advertises '+v.amps+' A at '+v.duty.toFixed(1)+'% duty.';
  if(v.fixed && !v.type1 && !s.request && !s.contactor)return 'The EV reads <b>'+v.rc+' Ω</b> on PP for a <b>'+s.cable+' A lead</b>. The EVSE knows the rating and offers <b>'+v.amps+' A</b> over CP.';
  if(!s.request)return 'CP peaks at <b>'+volts(v.hi)+'</b>. The car sees a '+v.amps+' A offer and can close S2 to request power.';
  if(!s.contactor)return 'S2 is closed. The station sees state C and checks the pilot before closing its contactor.';
  return 'The EV pulls CP to <b>'+volts(v.hi)+'</b> to request power. The EVSE advertises <b>'+v.amps+' A</b> through a <b>'+v.duty.toFixed(1)+'%</b> duty cycle.';
}
const phone=matchMedia('(max-width: 600px)');
const modes=Array.from($('mode').options,option=>option.text);
function labelCables(){
  const names=phone.matches?['Type 2 → 1','Fixed → 1','Type 2 → 2','Fixed → 2']:modes;
  names.forEach((name,i)=>$('mode').options[i].text=name);
}
labelCables();
phone.onchange=labelCables;
const narrow=matchMedia('(max-width: 940px)');
const drawing=$('drawing'),tip=$('circuitTip');
const probeNotes={
  vg:'The EVSE generates the pilot here, before the 1 kΩ resistor.',
  cp:'The station reads the high level for vehicle state and the low level for the diode check.',
  ev:'The pilot reaches this point when the CP path is complete. An open connector isolates it from the station.',
  vd:'Compare Vd with CP at the vehicle inlet. A working D1 blocks the negative pulse and drops about 0.7 V on the positive pulse.',
  socket:'The station measures the plug resistor here to identify the cable rating.',
  pp:'The vehicle measures the local plug here to detect insertion and read the latch or cable rating.'
};
let explained=null,tipTimer;
function hideTip(){
  clearTimeout(tipTimer);
  explained?.classList.remove('showing');
  explained?.removeAttribute('aria-describedby');
  explained=null;
  tip.hidden=true;
}
function showTip(part){
  hideTip();
  if(!part?.isConnected)return;
  const {key}=part.dataset;
  $('tipName').textContent=key?channels[key][1]:part.getAttribute('aria-label');
  $('tipText').textContent=key?
    probeNotes[key]+' Select to toggle the scope trace.':
    part.getAttribute('aria-description');
  $('diodeExample').hidden=part.dataset.part!=='diode'||!!part.querySelector('.fault');
  tip.hidden=false;
  explained=part;
  part.classList.add('showing');
  part.setAttribute('aria-describedby','circuitTip');

  // Use viewport coordinates so the board's scroll area never clips a note.
  const box=part.getBoundingClientRect(),gap=12;
  const {clientWidth,clientHeight}=document.documentElement;
  const centre=box.left+box.width/2;
  const left=Math.max(gap,Math.min(centre-tip.offsetWidth/2,clientWidth-tip.offsetWidth-gap));
  const below=box.top<tip.offsetHeight+2*gap && clientHeight-box.bottom>box.top;
  const top=below?box.bottom+gap:box.top-tip.offsetHeight-gap;
  tip.classList.toggle('below',below);
  tip.style.left=left+'px';
  tip.style.top=Math.max(gap,Math.min(top,clientHeight-tip.offsetHeight-gap))+'px';
  tip.style.setProperty('--arrow',Math.max(16,Math.min(centre-left,tip.offsetWidth-16))+'px');
}
function leaveTip(){
  clearTimeout(tipTimer);
  tipTimer=setTimeout(hideTip,150);
}
drawing.addEventListener('pointerover',e=>{
  const part=e.target.closest('[data-part]');
  if(e.pointerType==='touch'||!part||part.contains(e.relatedTarget))return;
  clearTimeout(tipTimer);
  if(explained!==part)tipTimer=setTimeout(()=>showTip(part),160);
});
drawing.addEventListener('pointerout',e=>{
  const part=e.target.closest('[data-part]');
  if(e.pointerType!=='touch' && part && !part.contains(e.relatedTarget))leaveTip();
});
tip.onpointerenter=()=>clearTimeout(tipTimer);
tip.onpointerleave=leaveTip;
drawing.addEventListener('focusin',e=>{
  if(e.target.matches('[data-part]:focus-visible'))showTip(e.target);
});
drawing.addEventListener('focusout',hideTip);
document.addEventListener('pointerdown',e=>{
  if(!tip.contains(e.target) && !explained?.contains(e.target))hideTip();
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideTip()});
window.addEventListener('scroll',hideTip,true);
window.addEventListener('resize',hideTip);
function renderCircuit(s,v){
  const focus=drawing.contains(document.activeElement)&&document.activeElement.dataset.part;
  const visible=explained?.dataset.part;
  const compact=narrow.matches&&!drawing.classList.contains('expanded');
  const find=id=>drawing.querySelector('[data-part="'+id+'"]');
  drawing.innerHTML=circuit(s,v,compact);
  if(focus)find(focus)?.focus({preventScroll:true});
  if(visible)showTip(find(visible));
  else if(explained)hideTip();
}
function toggleProbe(key){
  if(probes.has(key)){if(probes.size>1)probes.delete(key)}
  else probes.add(key);
}
function tap(e){
  const point=e.target.closest('[data-key],[data-part]');
  if(!point)return;
  e.preventDefault();
  if(!point.dataset.key){
    if(explained===point && e.pointerType==='touch')hideTip();
    else showTip(point);
    return;
  }
  if(held){held=null;probes.add(point.dataset.key)}
  else toggleProbe(point.dataset.key);
  renderScope(Pilot.signals(bench.s));
}
for(const root of [$('drawing'),$('pinouts')]){
  root.onclick=tap;
  root.onkeydown=e=>{if(e.key==='Enter'||e.key===' ')tap(e)};
}
$('diagramSize').onclick=()=>{
  const expanded=$('drawing').classList.toggle('expanded');
  $('diagramSize').setAttribute('aria-expanded',expanded);
  $('diagramSize').innerHTML=icon(expanded?'shrink':'expand')+(expanded?'Overview':'Full circuit');
  render();
};
narrow.onchange=()=>{if($('drawing').classList.contains('expanded'))$('diagramSize').click();else render()};
const ppFirst=()=>$('contacts').value==='early';
function playExample(target){target.sequence($('first').value,ppFirst())}
function showOptions(show){
  $('orders').hidden=!show;
  $('options').setAttribute('aria-expanded',show);
}
$('options').onclick=()=>showOptions($('orders').hidden);
document.addEventListener('click',e=>{
  if(!e.target.closest('.playback'))showOptions(false);
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('orders').hidden){showOptions(false);$('options').focus()}
});
$('first').onchange=$('contacts').onchange=()=>renderTiming();
function render(){
  const s=bench.s,v=Pilot.signals(s),busy=bench.queue.length>0;
  $('state').textContent=v.code==='!'?'Invalid':'State '+v.code;
  $('state').parentElement.className='state '+(v.charging?'':!v.lockFault && ['A','B','C'].includes(v.code)?'wait':'warn');
  $('title').textContent=v.title;
  $('relay').textContent='Contactor '+(s.contactor?'closed':'open');
  $('why').innerHTML=explain(s,v,bench.log.at(-1).event);
  $('kw').textContent=v.kw.toFixed(2);
  $('ac').textContent=v.charging?v.volts+' V × '+v.amps+' A':
    !v.pwm?'AC off':s.fault!=='none'?'AC blocked':v.amps+' A available';
  renderCircuit(s,v);
  renderPinouts(s,v);
  for(const end of ['supply','car']){
    const station=end==='supply', name=station?'EVSE':'EV';
    const locked=s[end+'Locked'], fixed=station&&v.fixed;
    const retained=station&&s.keepLocked&&locked;
    btn(end,locked?'lock':fixed||!s[end]?'plug':'unplug',
      fixed?'Tethered':locked?(retained?'Retained':'Locked'):(s[end]?'Unplug ':'Plug in ')+name,
      busy||fixed||locked);
    $(end).title=!locked?'':station?(retained?'Disconnect the car and switch off Keep EVSE cable locked to release.':
      'Unplug the car to release the EVSE plug.'):v.code==='D'?'Clear the ventilation request to release.':'Stop charging to release the vehicle plug.';
    $(end).classList.toggle('secured',locked);
  }
  btn('charge',s.request?'stop':'bolt',s.request?'Stop charging':'Start charging',busy||!v.pwm||s.fault!=='none'||s.latch);
  btn('play',!bench.demo||paused?'play':'pause',!bench.demo?'Play sequence':paused?'Resume':'Pause',busy&&!bench.demo);
  $('progress').hidden=$('step').hidden=$('exit').hidden=!bench.demo;
  $('settings').disabled=$('mode').disabled=$('options').disabled=busy;
  $('options').hidden=bench.demo;
  $('first').disabled=v.fixed;
  $('first').labels[0].hidden=$('first').hidden=v.fixed;
  if(busy)showOptions(false);
  if(bench.demo)$('progress').firstElementChild.style.width=bench.time/65.5+'%';
  $('mode').value=s.mode;$('fault').value=s.fault;
  $('limit').max=v.maxLimit;$('max').textContent=$('limit').max+' A';
  $('limit').value=s.limit;
  $('limit').style.background='linear-gradient(to right,var(--yellow) '+100*(s.limit-6)/($('limit').max-6)+'%,var(--line) 0)';
  $('amps').textContent=s.limit+' A';
  $('ohms').textContent=v.rc+' Ω';
  $('ratingLabel').textContent=v.fixed?'Fixed cable rating':'Cable rating';
  $('rating').hidden=v.maxCable===null;$('latchRow').hidden=!v.type1;
  $('keepRow').hidden=v.fixed;
  $('keepLocked').checked=s.keepLocked;
  $('supplyLockFault').hidden=$('supplyLockFault').disabled=v.fixed;
  $('carLockFault').hidden=$('carLockFault').disabled=v.type1;
  $('latch').checked=s.latch;$('latch').disabled=!s.car||s.fault!=='none';
  all('.segment button').forEach(el=>{
    el.hidden=+el.value>v.maxCable;
    el.setAttribute('aria-pressed',+el.value===s.cable);
  });

  renderScope(held||v);
  renderTiming();
}
function startClock(){lastTick=performance.now();render()}
for(const end of ['car','supply'])$(end).onclick=()=>{
  if(bench.s[end])bench.stop(end,false,ppFirst());else bench.connect(end,ppFirst());
  startClock();
};
$('charge').onclick=()=>{if(bench.s.request)bench.stop();else bench.start();startClock()};
$('keepLocked').onchange=e=>{bench.setKeepLocked(e.target.checked);render()};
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
  bench.changeMode(e.target.value);held=null;render();
};
$('fault').onchange=e=>{bench.fault(e.target.value);render()};
$('reset').onclick=()=>{
  bench.reset(bench.s.mode);paused=false;held=null;probes.clear();probes.add('cp');probes.add('pp');
  $('speed').value='250';pointer=null;render();
};
$('play').onclick=()=>{
  if(bench.demo)paused=!paused;
  else{paused=false;held=null;stopZoom=false;playExample(bench)}
  startClock();
};
$('exit').onclick=()=>{paused=false;bench.cancelPlayback();render()};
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
    if($('timing').open&&bench.demo)moveTimingCursor();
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
        toggleProbe(key);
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
  for(const g of all('[data-key]'))g.setAttribute('aria-pressed',probes.has(g.dataset.key));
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
  for(const el of all('header,.stage,.controls,.pinouts,.extra'))el.inert=zoom;
};
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&zoom)$('expand').click()});
new ResizeObserver(draw).observe(canvas);
document.addEventListener('DOMContentLoaded',()=>{
  // Old links still land on the appropriate part of the single simulator.
  const section=location.hash.slice(1);
  if(['timing','reference'].includes(section))$(section).open=true;
  render();
  if(['simulator','circuits'].includes(section)){
    history.replaceState(null,'',location.pathname+location.search);
    window.scrollTo(0,0);
  }
});
