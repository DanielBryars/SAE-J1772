'use strict';
// Original diagrams of the equivalent networks. Coordinates use a shared PE rail.
function circuit(s,v){
  const line=(d,cls='')=>'<path class="'+cls+'" d="'+d+'"/>';
  const label=(x,y,t,anchor='middle')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'">'+t+'</text>';
  const node=(x,y)=>'<circle cx="'+x+'" cy="'+y+'" r="4" fill="currentColor"/>';
  function probe(x,y,key,dx=0,dy=-25){
    const a=v.traces[key],name=channels[key][0];
    return '<g class="tap" data-key="'+key+'" tabindex="0" role="button" aria-label="Show '+name+' on scope">'+
      '<circle cx="'+x+'" cy="'+y+'" r="8"/>'+label(x+dx,y+dy,name+'  '+(a?volts(a[0]):'open'))+'</g>';
  }
  function contact(x,y,closed){
    return line('M'+x+' '+y+'l32 '+(closed?0:-18))+
      [x,x+32].map(n=>'<circle cx="'+n+'" cy="'+y+'" r="4"/>').join('');
  }
  function vertical(x,y,name,side=1){
    return '<rect x="'+(x-8)+'" y="'+y+'" width="16" height="46"/>'+label(x+side*16,y+28,name,side===1?'start':'end');
  }
  const svg=(name,body)=>'<div class="drawing"><svg viewBox="0 0 1060 310" role="group" aria-label="'+name+'">'+body+'</svg></div>';
  const rails=(a,b,c)=>line('M344 14V294M648 14V294','dash')+label(172,33,a)+label(496,33,b)+label(854,33,c);
  function link(y) {
    return contact(328,y,s.supply)+line('M360 '+y+'H632')+contact(632,y,s.car);
  }
  const cp=rails('EVSE','Cable','Vehicle')+
    line('M65 160V110H150M210 110H328M664 110H1040V145M65 212V262H328M664 262H1040V223')+
    link(110)+link(262)+label(495,94,'Control pilot')+label(495,246,'PE')+
    '<circle cx="65" cy="186" r="26"/>'+
    (v.pwm?line('M47 193H56V178H74V193H83'):label(65,191,s.fault==='off'?'−12':'+12'))+
    label(118,191,v.pwm?'1 kHz':'DC','start')+
    '<rect x="150" y="102" width="60" height="16"/>'+label(180,144,'1 kΩ')+
    probe(90,110,'vg',-11,-32)+probe(271,110,'cp',-6,-32)+probe(711,110,'ev',15,-32)+
    '<path class="solid" d="M786 96L811 110 786 124Z"/>'+line('M812 95V125')+label(798,152,'D1')+
    (v.diode?line('M766 110V84H832V110','fault'):'')+
    line('M900 110V167M900 213V262M1040 145V151M1040 177V180M1040 226V262')+
    node(900,262)+vertical(900,167,'2.74 kΩ',-1)+vertical(1040,180,v.code==='D'?'270 Ω':'1.3 kΩ',-1)+
    line('M1040 150l'+(v.ready?0:-19)+' 27')+'<circle cx="1040" cy="150" r="3"/><circle cx="1040" cy="177" r="3"/>'+
    label(985,161,'S2')+probe(900,110,'vd',20,-32)+
    (s.fault==='short'?line('M271 110V262','fault')+node(271,262)+label(259,196,'Short','end'):'')+
    label(344,292,v.fixed?'Fixed':s.supply?'Plugged':'Open')+label(648,292,s.car?'Plugged':'Open');
  const wall=v.fixed?label(173,134,'Tethered lead')+label(173,161,'Rating known by EVSE'):
    line('M155 62V77M155 123V153H328M155 262H328M360 153H408V181M408 227V262H360')+
    label(155,55,'+3.3 V')+vertical(155,77,'1 kΩ')+probe(155,153,'socket',17,32)+
    contact(328,153,s.supply)+contact(328,262,s.supply)+vertical(408,181,v.rc+' Ω',-1)+label(155,286,'PE');
  const car=v.type1?
    line('M632 153H542V170M542 216V235H553M599 235H612V262H632M542 226H515V274H546M578 274H612V262')+
    vertical(542,170,'150 Ω')+node(542,226)+node(612,262)+
    '<rect x="553" y="227" height="16" width="46"/>'+label(576,216,'330 Ω')+
    // Switch drawn in the parallel branch below R7.
    contact(546,274,!s.latch)+label(560,300,'S3')+
    line('M800 153V181M800 227V262')+node(800,153)+node(800,262)+vertical(800,181,'2.7 kΩ',-1):
    line('M632 153H548V181M548 227V262H632')+vertical(548,181,v.rc+' Ω');
  const pp=rails('EVSE','Local plug networks','Vehicle')+wall+car+
    contact(632,153,s.car)+contact(632,262,s.car)+
    line('M664 153H903V123M903 77V62M664 262H939')+label(903,55,v.type1?'+5 V':'+3.3 V')+
    vertical(903,77,v.type1?'330 Ω':'1 kΩ')+probe(903,153,'pp',27,32)+label(924,286,'PE')+
    label(496,92,'No PP through-wire');
  const calc=v.joined&&!['E','F'].includes(v.code)?
    'The load is '+v.load.toFixed(0)+' Ω. With a '+(v.diode?'bypassed diode':'0.7 V diode drop')+', CP reaches '+volts(v.hi)+(v.pwm?' and '+volts(v.lo):'')+'.':
    'Station CP is '+volts(v.hi)+'. '+(v.joined?'The generator or a short overrides the normal positive plateau.':'The vehicle input is isolated from the generator.');
  return '<div class="sectionHead"><h2>'+icon('circuit')+'Reference circuits</h2><button id="backScope" class="btn">View scope ↗</button></div>'+
    '<p>Choose any highlighted test point to add it to the live oscilloscope. Labels show the high plateau or DC level.</p>'+
    '<h3>Control pilot · CP</h3>'+svg('Control pilot circuit',cp)+'<p>'+calc+' The generator drives CP through 1 kΩ. D1 blocks negative current, leaving the −12 V plateau for the diode check.</p>'+
    '<h3>Proximity · PP</h3>'+svg('Proximity circuits',pp)+'<p>'+
    (v.type1?'The car biases PP through 330 Ω. A 2.7 kΩ pull-down gives 4.46 V with the plug out. S3 bypasses 330 Ω when latched. Pressing the release changes the plug resistance from 150 Ω to 480 Ω.':'Both Type 2 ends use local coding resistors. Each reader uses an illustrative 3.3 V supply and 1 kΩ pull-up.')+
    (s.mode==='mixed'?' At the Type 2 socket, a separate resistor identifies the cable rating.':'')+
    ' The PE returns are shown locally for clarity.</p>'+
    '<h3>AC power path</h3>'+svg('Contactor and power conductors',
      rails('EVSE','Cable','Vehicle')+
      [95,175].map((y,i)=>
        label(25,y+5,i?(v.fixed?'L2':'N'):'L1','start')+
        line('M62 '+y+'H185M217 '+y+'H328M664 '+y+'H800')+
        contact(185,y,s.contactor)+link(y)
      ).join('')+
      label(201,65,'K1 · '+(s.contactor?'closed':'open'))+
      line('M201 105V151','dash')+label(493,140,s.contactor&&s.supply?v.volts+' V AC':'Isolated')+
      '<rect x="800" y="65" rx="9" width="210" height="140"/>'+
      label(905,115,'On-board charger')+label(905,151,v.charging?v.amps+' A draw':'0 A draw')+
      label(25,267,'PE','start')+line('M62 262H328M664 262H908V277M887 277H929M894 284H922M901 291H915')+
      link(262)+label(964,268,'Chassis')
    )+'<p>K1 switches the AC conductors. The PE connection stays independent of K1. After the vehicle stops drawing current, AC can still be present until the contactor opens. This functional view omits protection and locking circuits.</p>';
}
const table=(headers,rows)=>'<div class="scroll"><table><thead><tr>'+headers.map(t=>'<th>'+t+'</th>').join('')+
  '</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(t=>'<td>'+t+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
function timing(){
  const rows=bench.log.map(({event,time,s,v},i,log)=>[
    '<button class="sample" data-index="'+i+'" title="Inspect captured signals">'+time.toFixed(0)+' ms ↗</button>',
    i?'+'+(time-log[i-1].time).toFixed(0)+' ms':'—',event,v.code,volts(v.hi),volts(v.pp),
    v.pwm?v.duty.toFixed(1)+'%':'DC',s.contactor?'Closed':'Open'
  ]).reverse();
  return '<div class="sectionHead"><h2>'+icon('clock')+'Sequence timing</h2><button id="replay" class="btn">'+icon('play')+'Run from start</button></div>'+
    '<p>Play the sequence at half speed or pause and step through it. Choose a timestamp to hold that event on the scope. Times are simulated. The clock advances during transitions and playback only.</p>'+
    timingChart()+table(['Time','Δt','Event','State','CP high','PP at EV','PWM','Contactor'],rows)+
    '<h3>Example delays and response limits</h3><p>The demonstration uses one possible sequence. The comparison column uses the historical SAE J1772 October 2017 timing table for Type 1 AC. Other editions and IEC sequences can differ.</p>'+
    table(['Transition','Simulation','SAE 2017 maximum'],[
      ['Vehicle detected → PWM offered','300 ms','No fixed maximum'],
      ['S2 closes → AC contactor closes','450 ms','3 s'],
      ['Latch pressed → vehicle stops drawing current','Immediate','100 ms'],
      ['S2 opens → AC contactor opens','60 ms','3 s'],
      ['Plug removed → contactor open','Already open','100 ms'],
      ['PWM limit changes → vehicle adjusts draw','Immediate','5 s']
    ])+'<p>One pilot cycle lasts 1 ms. Pulse width is measured in microseconds, while the events above can span thousands of cycles. The illustrated unplug action completes an orderly stop first.</p>';
}
function reference(){
  return '<h2>'+icon('book')+'AC signalling reference</h2>'+
    '<p>The electric vehicle supply equipment (EVSE) sets the current ceiling with pulse width. The vehicle signals readiness by changing the load on the control pilot (CP). Both use protective earth (PE) as the voltage reference.</p>'+
    '<h3>Reading the pilot</h3>'+table(['State','Nominal CP','Vehicle load after D1','Meaning'],[
      ['A','+12 V','Open circuit','No complete pilot path'],
      ['B','+9 V','2.74 kΩ','Connected, no power requested'],
      ['C','+6 V','2.74 kΩ ∥ 1.3 kΩ','Power requested'],
      ['D','+3 V','2.74 kΩ ∥ 270 Ω','Power requested with ventilation'],
      ['E','0 V','CP short to PE','Pilot fault'],
      ['F','−12 V DC','Generator held negative','Supply unavailable']
    ])+
    '<p>For a conducting diode, V<sub>CP</sub> = 0.7 + 11.3 × R<sub>EV</sub> / (1000 + R<sub>EV</sub>) volts, with resistance in ohms. A shorted diode also loads the negative half. The station rejects that waveform even if its positive peak resembles a valid state.</p>'+
    '<h3>Pulse width and available current</h3><p>At 1 kHz the period is 1,000 µs. For D in percentage points, the high interval lasts 10 × D µs. A 32 A offer gives 53.33% or about 533 µs high and 467 µs low.</p>'+
    table(['Nominal duty D','Meaning'],[['5%','Digital communication required, outside this model'],['10% to 85%','Maximum current = 0.6 × D amperes'],['Above 85% to 96%','Maximum current = 2.5 × (D − 64) amperes'],['Other duty cycles','No nominal analogue current offer in this model']])+
    '<p>The slider skips 52 A because the two nominal formulae jump from 51 A to just above 52.5 A. Actual draw can be lower than the advertised ceiling.</p>'+
    '<h3>Proximity and cable rating</h3><p>A J1772 Type 1 inlet senses plug insertion and release through the local proximity circuit. The detachable example adds a Type 2 station socket. Its proximity pilot (PP) reads a coding resistor to cap the offer. A Type 2 to Type 2 lead has a code at each end.</p>'+
    table(['Cable','PP to PE','Example Type 2 input'],Object.entries(Pilot.ratings).map(([a,r])=>[a+' A',r+' Ω',volts(3.3*r/(1000+r))]))+
    '<p>These voltages assume 3.3 V and a 1 kΩ pull-up. The resistance encodes the rating. Type 1 uses a different divider, shown in Circuits.</p>'+
    '<h3>Model and sources</h3><p>The example assumes full advertised current at unity power factor, single-phase 230 V for the socketed setups and 240 V for tethered Type 1. Cable rating changes are hypothetical comparisons. The generator, switches and traces are idealised. Wiring resistance, edge shape, tolerances, protection checks, mechanical locks, digital communication and DC charging are outside the simulation.</p>'+
    '<p>This teaching model is unsuitable for wiring or compliance decisions. Consult the applicable standards and their current revisions.</p>'+
    '<ul><li><a href="https://doi.org/10.4271/J1772_202401">SAE J1772 · January 2024 ↗</a> — North American conductive charge coupler.</li>'+
    '<li><a href="https://doi.org/10.4271/J1772_201710">SAE J1772 · October 2017 ↗</a> — historical AC response times and pilot states.</li><li><a href="https://doi.org/10.4271/J1772_201001">SAE J1772 · January 2010 ↗</a> — proximity and duty-cycle examples.</li>'+
    '<li><a href="https://webstore.iec.ch/en/publication/33644">IEC 61851-1 · 2017 ↗</a> — Annex A pilot signalling and Annex B proximity.</li>'+
    '<li><a href="https://www.ti.com/lit/ug/tidufe6a/tidufe6a.pdf">Texas Instruments TIDUFE6A ↗</a> — equivalent circuits and Type 2 resistor coding, sections 2.2.1 and 2.2.3.</li></ul>';
}
function showTrace(key,snapshot){
  held=snapshot;
  if(key)probes.add(key);
  probes.add('cp');probes.add('pp');
  pointer=null;history.pushState(null,'','#simulator');route();
  $('scope').scrollIntoView({block:'nearest'});
}
function renderDetails(view,s,v){
  const el=$(view);
  if(view==='circuits'){
    el.innerHTML=circuit(s,v);
    for(const g of all('.tap')){
      g.onclick=()=>showTrace(g.dataset.key,null);
      g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();g.onclick()}};
    }
    $('backScope').onclick=()=>showTrace(null,null);
  }else if(view==='timing'){
    el.innerHTML=timing();
    $('zoomTime').onclick=()=>{stopZoom=!stopZoom;render()};
    moveTimingCursor();
    for(const mark of all('.timeMark'))mark.onclick=()=>{
      bench.sequence();
      bench.advance(+mark.dataset.time);paused=bench.demo;held=null;render();
    };
    $('replay').disabled=bench.demo||!!bench.queue.length;
    $('replay').onclick=()=>$('play').click();
    for(const sample of all('.sample'))sample.onclick=()=>{
      if(bench.demo)paused=true;
      showTrace(null,bench.log[+sample.dataset.index].v);
    };
  }else if(!el.innerHTML)el.innerHTML=reference();
}


let stopZoom=false;
function timeX(t){return stopZoom?160+(t-5100)*2:160+t/8}
function moveTimingCursor(){
  const mark=$('timeNow');
  if(!mark)return;
  const x=timeX(bench.time);
  mark.style.display=bench.demo&&x>=160&&x<=1000?'':'none';
  mark.setAttribute('transform','translate('+x+' 0)');
}
function timingChart(){
  const example=new Pilot.Bench();
  Object.assign(example.s,bench.s);
  example.sequence();example.advance(6550);
  const tracks=[
    ['CP high',e=>(e.v.hi-6)/6,'#ffc731'],
    ['PP at EV',e=>e.v.pp/5,'#51dafa'],
    ['PWM enabled',e=>+e.v.pwm,'#b69bff'],
    ['S2 closed',e=>+e.s.request,'#91df90'],
    ['Contactor',e=>+e.s.contactor,'#f7a672'],
    ['AC draw',e=>+e.v.charging,'#f9fafd']
  ];
  const start=stopZoom?5100:0,stop=stopZoom?5520:6720;
  let diagram='<svg viewBox="0 0 1060 310" role="img" aria-label="Worked example of the charging sequence over time">';
  for(let t=start;t<=stop;t+=stopZoom?50:800){
    const x=timeX(t);
    diagram+='<path stroke="#343c46" d="M'+x+' 18V274"/><text x="'+x+'" y="295" text-anchor="middle">'+(stopZoom?'+'+(t-5200)+' ms':(t/1000).toFixed(1)+' s')+'</text>';
  }
  tracks.forEach(([name,fn,colour],i)=>{
    const y=51+i*43;
    const events=example.log.filter(e=>e.time>start&&e.time<stop);
    const val=e=>y-26*fn(e);
    let d='M160 '+val(example.log.filter(e=>e.time<=start).at(-1));
    for(const e of events)d+='H'+timeX(e.time)+'V'+val(e);
    d+='H1000';
    diagram+='<text x="22" y="'+(y-7)+'" style="fill:'+colour+'">'+name+'</text><path stroke="#343c46" d="M160 '+y+'H1000"/><path stroke-width="2.5" stroke="'+colour+'" d="'+d+'"/>';
  });
  diagram+='<g id="timeNow"><path stroke="#ffffff" stroke-dasharray="5 4" d="M0 10V274"/><path fill="white" d="M-6 10H6L0 20Z"/></g></svg>';
  const steps=example.log.filter(e=>e.time>=start&&e.time<stop&&e.time<6550).map(e=>
    '<button class="timeMark btn" data-time="'+e.time+'">'+e.event+'</button>').join('');
  return '<div class="sectionHead"><h3>Example waveform envelopes</h3><button class="btn" id="zoomTime">'+icon(stopZoom?'shrink':'expand')+(stopZoom?'Full cycle':'Zoom into stop')+'</button></div>'+
    '<div class="timingPlot">'+diagram.replaceAll('+-','−')+'</div><p>CP spans 6–12 V and PP spans 0–5 V. Lower tracks show on and off. '+
    (stopZoom?'Zero marks the stop command. ':'')+'Select a step below to load the example and pause there.</p>'+
    '<div class="marks">'+steps+'</div><h3>Event log</h3>';
}
