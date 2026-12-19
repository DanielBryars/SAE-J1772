'use strict';
// The columns meet at the two plug interfaces. Only CP, PE and power span the cable.
function circuit(s,v,compact=false) {
  const line=(d,cls='')=>`<path class="${cls}" d="${d}"/>`;
  const label=(x,y,t,cls='',anchor='middle')=>
    `<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}">${t}</text>`;
  const dot=(x,y,r=3.5,cls='node')=>`<circle class="${cls}" cx="${x}" cy="${y}" r="${r}"/>`;
  const rect=(x,y,w,h,rx=1)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}"/>`;
  function probe(x,y,key,tx,ty,name){
    const [short,description,colour]=channels[key];
    const level=v.traces[key]?volts(v.traces[key][0]):'open';
    const caption=(name||short)+'  '+level;
    return `<g class="tap" data-key="${key}" style="--trace:${colour}" tabindex="0" role="button"
      aria-label="${description}, ${level}. Toggle on oscilloscope">
      <title>${description} · ${level}</title>
      ${dot(x,y,15,'hit')}${dot(x,y,10,'halo')}${dot(x,y,6.3,'point')}
      ${label(tx,ty,caption,'reading')}</g>`;
  }
  function contact(x,y,closed,size=15){
    return line(`M${x-size} ${y}l${size*2} ${closed?0:-size}`)+
      dot(x-size,y,3.4,'terminal')+dot(x+size,y,3.4,'terminal');
  }
  function resistor(x,y,t,side=1){
    return rect(x-6,y-17,12,34)+label(x+side*13,y+5,t,'',side>0?'start':'end');
  }
  const w=compact?480:1200, left=w*.30, right=w*2/3;
  const gap=compact?9:15;
  function rail(y,a,b,isCP=false){
    const connected=isCP?v.cpSupply:s.supply, plugged=isCP?v.cpCar:s.car;
    return line(`M${a} ${y}H${v.fixed?left+gap:left-gap} M${left+gap} ${y}H${right-gap} M${right+gap} ${y}H${b}`)+
      (v.fixed?'':contact(left,y,connected,gap))+
      contact(right,y,plugged,gap);
  }
  function svg(contents,height){
    return `<svg viewBox="0 0 ${w} ${height}" role="group" aria-label="EVSE, cable and vehicle circuit">
      ${line(`M${left} 0V${height} M${right} 0V${height}`,'boundary')}${contents}</svg>`;
  }
  const source=v.pwm?'1 kHz':s.fault==='off'?'−12 V':'+12 V';
  const load=v.code==='D'?'270 Ω':'1.3 kΩ';
  const draw=(v.charging?v.amps:0)+' A';
  // Keep a complete path visible on narrow screens. The full drawing is also available.
  if(compact){
    const cp=rail(48,24,440,true)+label(232,31,'CP','net')+
      line('M24 48V180M440 48V180')+rect(38,42,28,12)+
      (v.diode?line('M440 64H458V95H440','fault'):'')+
      line('M430 69H450L440 87Z','solid')+line('M430 88H450')+
      rect(434,108,12,36)+label(423,134,'EV','', 'end')+
      dot(24,107,15,'terminal')+(v.pwm?line('M14 111H19V103H29V111H34'):label(24,112,'DC'))+
      probe(97,48,'cp',82,26,'CP')+probe(380,48,'ev',404,26,'CP')+
      (s.fault==='short'?line('M118 48V104a8 8 0 0 1 0 16V180','fault')+dot(118,48)+dot(118,180):'');
    const pp=(v.fixed?label(91,109,'Fixed lead'):
      line('M62 112H135M153 112H183V180')+contact(144,112,s.supply,9)+
      rect(177,132,12,26)+label(172,152,v.rc+' Ω','','end')+dot(183,180)+
      probe(87,112,'socket',92,90,'PP'))+
      line('M277 180V112H311M329 112H398')+contact(320,112,s.car,9)+
      rect(271,132,12,26)+dot(277,180)+label(289,152,(v.type1?v.rPlug:v.rc)+' Ω','','start')+
      probe(372,112,'pp',373,90,'PP')+label(230,114,'PP','net');
    return svg(cp+pp+rail(180,24,440)+label(230,169,'PE','net')+
      line('M40 226H80')+label(27,231,'AC')+rail(226,104,358)+
      contact(92,226,s.contactor,12)+label(91,211,'K1')+label(232,214,s.contactor?v.volts+' V':'Isolated','net')+
      rect(358,209,104,33,6)+label(410,231,draw,'net'),258);
  }
  const cp=rail(48,44,1157,true)+line('M44 48V202')+
    dot(44,125,22,'terminal')+
    (v.pwm?line('M30 131H37V119H51V131H58'):label(44,130,'DC'))+
    label(62,167,source,'','start')+rect(141,41,50,14)+label(166,78,'1 kΩ')+
    label(580,30,'CP · Control pilot','net')+
    probe(79,48,'vg',77,26)+probe(271,48,'cp',269,26)+
    probe(854,48,'ev',858,26,'CP')+
    line('M934 37L955 48 934 59Z','solid')+line('M956 36V60')+label(945,79,'D1')+
    (v.diode?line('M922 48V15H968V48','fault'):'')+
    line('M1044 48V202M1157 48V82M1157 111V202')+
    probe(1044,48,'vd',1044,26)+resistor(1044,135,'2.74 kΩ',1)+dot(1044,202)+
    line('M1157 82l'+(v.ready?0:-18)+' 29')+dot(1157,82,3.4,'terminal')+
    dot(1157,111,3.4,'terminal')+label(1117,100,'S2')+resistor(1157,162,load,-1);
  const stationPP=v.fixed?
    label(211,125,'Tethered lead','net')+label(211,148,'The EVSE knows the cable rating.','note'):
    label(126,131,'+3.3 V','', 'end')+
    line('M134 126H345M375 126H414V202')+rect(144,119,44,14)+label(166,155,'1 kΩ')+
    contact(360,126,s.supply)+probe(269,126,'socket',265,104,'PP')+
    resistor(414,164,v.rc+' Ω')+dot(414,202);
  const plugPP=v.type1?
    line('M785 126H664V145M608 202V189M608 161V145H721V202')+rect(701,119,40,14)+
    label(721,106,'150 Ω')+dot(664,145)+dot(608,202)+dot(721,202)+
    resistor(721,173,'330 Ω',-1)+
    line('M608 161l'+(s.latch?-17:0)+' 28')+dot(608,161,3.4,'terminal')+
    dot(608,189,3.4,'terminal')+label(622,180,'S3','','start'):
    line('M785 126H721V202')+resistor(721,164,v.rc+' Ω',-1)+dot(721,202);
  const vehiclePP=line('M815 126H978')+contact(800,126,s.car)+
    rect(920,119,42,14)+label(941,106,v.type1?'330 Ω':'1 kΩ')+
    label(983,131,v.type1?'+5 V':'+3.3 V','','start')+probe(857,126,'pp',858,104)+
    (v.type1?line('M897 126V202')+resistor(897,165,'2.7 kΩ')+dot(897,126)+dot(897,202):'');
  const pp=stationPP+plugPP+vehiclePP+label(529,122,'PP · Proximity','net')+
    label(529,142,v.fixed?'Vehicle only':'Local at each end','note');
  const pe=rail(202,44,1157)+label(518,190,'PE · Protective earth','net')+
    line('M1100 202V212M1087 212H1113M1092 217H1108M1097 222H1103')+dot(1100,202)+
    (s.fault==='short'?line('M314 48V117a9 9 0 0 1 0 18V202','fault')+
      dot(314,48)+dot(314,202)+label(301,177,'Short','error','end'):'');
  const power=[242,275].map((y,i)=>
    label(45,y+5,i?(v.fixed?'L2':'N'):'L1','net')+
    line(`M64 ${y}H181`)+rail(y,211,900)+contact(196,y,s.contactor)
  ).join('')+line(s.contactor?'M196 248V269':'M196 241V263','tie')+label(165,263,'K1','net')+
    label(580,264,s.contactor&&s.supply?v.volts+' V AC':'AC isolated','net')+
    rect(900,229,257,58,7)+label(982,264,'On-board charger','net')+
    line('M1067 240V276','divider')+label(1112,264,draw,'reading');
  return svg(cp+pp+pe+power,304);
}

// Mating faces on the cable, seen from the front. The two Type 2 ends are mirrors.
function connectorFace(station,type1){
  const side=station?'EVSE':'Vehicle';
  const title=station?'EVSE plug':'Vehicle connector';
  const kind=type1?'Type 1 · SAE J1772':'Type 2 · IEC 62196-2';
  const direction=station?1:-1;
  const shell=type1?
    '<rect class="shell" x="178" y="3" width="44" height="24" rx="6"/>'+
    '<circle class="shell" cx="200" cy="105" r="90"/><circle class="insert" cx="200" cy="105" r="82"/>'+
    '<path class="keyway" d="M188 17V32H212V17Z"/>':
    '<path class="shell" d="M150 28H250A93 93 0 1 1 150 28Z"/>'+
    '<path class="insert" d="M152 36H248A85 85 0 1 1 152 36Z"/>';
  // Contact centre, leader elbow, and the side on which to print its label.
  const pins=type1?[
    ['L1',168,76,53,-1],['L2/N',232,76,53,1],
    ['PP',150,128,139,-1],['CP',250,128,139,1],['PE',200,153,212,0]
  ]:[
    ['PP',200-26*direction,66,43,-direction],['CP',200+26*direction,66,43,direction],
    ['L1',200-51*direction,111,111,-direction],['N',200+51*direction,111,111,direction],
    ['L2',200-26*direction,156,178,-direction],['L3',200+26*direction,156,178,direction],
    ['PE',200,111,15,0]
  ];
  const contacts=pins.map(([name,x,y,ty,sign])=>{
    const key=name==='CP'?(station?'cp':'ev'):name==='PP'?(station?'socket':'pp'):null;
    const inactive=name==='L2'||name==='L3';
    const colour=key?channels[key][2]:name==='PE'?'#7ae4aa':'#d0d9e5';
    const radius=key?11:type1?18:16;
    const tx=200+sign*139, elbow=200+sign*99;
    const path=sign?`M${x} ${y}L${elbow} ${ty}H${tx-sign*9}`:`M200 ${y}V${ty+(type1?-15:8)}`;
    const anchor=sign<0?'end':sign>0?'start':'middle';
    const attrs=key?`class="pinProbe" role="button" tabindex="0" data-key="${key}"
      aria-label="${side} ${name} pin. Toggle ${channels[key][0]} on oscilloscope"`:
      `class="${inactive?'unused':''}"`;
    return `<g ${attrs} style="--contact:${colour}">
      <path class="leader" d="${path}"/>
      <circle class="collar" cx="${x}" cy="${y}" r="${radius}"/>
      <circle class="contact" cx="${x}" cy="${y}" r="${radius-5}"/>
      <text x="${tx}" y="${ty+5}" text-anchor="${anchor}">${name}</text>
      ${key?`<text class="pinVolts" x="${tx}" y="${ty+22}" text-anchor="${anchor}"></text>`:''}
    </g>`;
  }).join('');
  return `<figcaption>${icon(station?'station':'vehicle')}${title}<span>${kind}</span></figcaption>
    <svg class="face" viewBox="0 0 400 222" role="group" aria-label="${title}, ${kind}, front view">${shell}${contacts}</svg>`;
}

function renderPinouts(s,v){
  const section=$('pinouts');
  if(section.dataset.mode!==s.mode){
    section.dataset.mode=s.mode;
    $('plugFace').hidden=v.fixed;
    $('plugFace').innerHTML=v.fixed?'':connectorFace(true,false);
    $('vehicleFace').innerHTML=connectorFace(false,v.type1);
    $('phases').hidden=v.fixed;
    $('returnPin').textContent=v.type1?'L2/N':'N';
    $('returnName').textContent=v.fixed?'Line 2':'Neutral';
    $('pinNote').textContent=v.fixed?'The EVSE end is permanently attached. The Type 1 connector uses L2 for the second line.':
      v.type1?'In this single-phase example, Type 1 uses L2/N as neutral. Dashed circles mark unused Type 2 positions.':
      'The two Type 2 faces mirror each other. This single-phase example uses L1 and N for power.';
  }
  // Scope traces come from the equipment. Its pull-ups don't bias a loose plug.
  const mated={cp:v.cpSupply,ev:v.cpCar,socket:s.supply,pp:s.car};
  for(const pin of section.querySelectorAll('[data-key]')){
    const key=pin.dataset.key, trace=v.traces[key];
    const reading=mated[key]&&trace?volts(trace[0]):'—';
    pin.querySelector('.pinVolts').textContent=reading;
  }
}

const table=(headers,rows)=>'<div class="scroll"><table><thead><tr>'+headers.map(t=>'<th>'+t+'</th>').join('')+
  '</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(t=>'<td>'+t+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
function timing(){
  const rows=bench.log.map(({event,time,s,v},i,log)=>[
    '<button class="sample" data-index="'+i+'" title="Inspect captured signals">'+time.toFixed(0)+' ms ↗</button>',
    i?'+'+(time-log[i-1].time).toFixed(0)+' ms':'—',event,v.code,volts(v.hi),volts(v.socket),volts(v.pp),
    v.pwm?v.duty.toFixed(1)+'%':'DC',s.contactor?'Closed':'Open'
  ]).reverse();
  return '<p>Play the sequence at half speed or pause and step through it. Choose a timestamp to hold that event on the scope. Times are simulated. The clock advances during transitions and playback only.</p>'+
    timingChart()+table(['Time','Δt','Event','State','CP high','PP at EVSE','PP at EV','PWM','Contactor'],rows)+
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
  return '<p>The electric vehicle supply equipment (EVSE) sets the current ceiling with pulse width. The vehicle signals readiness by changing the load on the control pilot (CP). Both use protective earth (PE) as the voltage reference.</p>'+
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
    '<p>These voltages assume 3.3 V and a 1 kΩ pull-up. The resistance encodes the rating. The Type 1 vehicle uses 5 V through 330 Ω with a 2.7 kΩ pull-down. The plug presents 150 Ω when latched and 480 Ω when S3 opens.</p>'+
    '<h3>Which signal changes first?</h3>'+
    '<p>Each end detects its own plug through PP. With a detachable cable you can connect either end first. CP only reaches the vehicle once both ends are in place. A tethered lead already has a permanent station connection.</p>'+
    '<p>Within one connector, protective earth makes first. PP can make before CP or together with it. The contacts separate in reverse order. Use the arrow beside Play sequence to compare both cases. The example groups the power and earth contacts with PP and uses an illustrative 150 ms gap when PP leads. Pressing the Type 1 latch changes PP while the plug is still seated.</p>'+
    '<h3>Reading the circuit</h3><p>The test points show the high plateau or DC level. D1 blocks negative current. K1 switches both AC conductors independently of PE. AC can still be present after the EV stops drawing current, until K1 opens.</p>'+
    '<h3>Model and sources</h3><p>The example assumes full advertised current at unity power factor, single-phase 230 V for the socketed setups and 240 V for tethered Type 1. Cable rating changes are hypothetical comparisons. The generator, switches and traces are idealised. Wiring resistance, edge shape, tolerances, protection checks, mechanical locks, digital communication and DC charging are outside the simulation.</p>'+
    '<p>This teaching model is unsuitable for wiring or compliance decisions. Consult the applicable standards and their current revisions.</p>'+
    '<ul><li><a href="https://doi.org/10.4271/J1772_202401">SAE J1772 · January 2024 ↗</a> — North American conductive charge coupler.</li>'+
    '<li><a href="https://doi.org/10.4271/J1772_201710">SAE J1772 · October 2017 ↗</a> — historical AC response times and pilot states.</li><li><a href="https://doi.org/10.4271/J1772_201001">SAE J1772 · January 2010 ↗</a> — proximity and duty-cycle examples.</li>'+
    '<li><a href="https://webstore.iec.ch/en/publication/33644">IEC 61851-1 · 2017 ↗</a> — Annex A pilot signalling and Annex B proximity.</li>'+
    '<li><a href="https://webstore.iec.ch/en/publication/59922">IEC 62196-1 · 2022 ↗</a> — contact sequencing, section 6.8.</li>'+
    '<li><a href="https://www.volex.com/media/urwnir42/volex-sae-j1772-gen-1-ac-charging-cable.pdf#page=2">Volex · Type 1 connector ↗</a> — contact positions on the cable face, page 2.</li>'+
    '<li><a href="https://www.phoenixcontact.com/en-us/products/ac-charging-cable-ev-t2g3pc-3ac32a-10m60esbk01-1628201?type=pdf#page=6">Phoenix Contact · Type 2 cable ↗</a> — front views of the station plug and vehicle connector, pages 6 and 8.</li>'+
    '<li><a href="https://www.ti.com/lit/ug/tidufe6a/tidufe6a.pdf">Texas Instruments TIDUFE6A ↗</a> — equivalent circuits and Type 2 resistor coding, sections 2.2.1 and 2.2.3.</li></ul>';
}
function renderTiming(){
  if(!$('timing').open)return;
  const details=$('timing').querySelector('.detail');
  details.innerHTML=timing();
  $('zoomTime').onclick=()=>{stopZoom=!stopZoom;renderTiming()};
  moveTimingCursor();
  for(const mark of all('.timeMark'))mark.onclick=()=>{
    playExample(bench);
    bench.advance(+mark.dataset.time);
    paused=bench.demo;held=null;render();
    $('step').focus({preventScroll:true});
    window.scrollTo(0,0);
  };
  for(const sample of all('.sample'))sample.onclick=()=>{
    if(bench.demo)paused=true;
    held=bench.log[+sample.dataset.index].v;
    probes.add('cp');probes.add('pp');
    pointer=null;render();
    $('scope').scrollIntoView({block:'nearest'});
  };
}
$('timing').ontoggle=renderTiming;
$('reference').querySelector('.detail').innerHTML=reference();

let stopZoom=false;
function timeX(t){return stopZoom?160+(t-5100)*1.68:160+t/8}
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
  playExample(example);example.advance(6550);
  const tracks=[
    ['CP high',e=>(e.v.hi-6)/6,'#ffc731'],
    ...(example.s.mode!=='fixed'?[['PP at EVSE',e=>e.v.socket/3.3,'#fa99cd']]:[]),
    ['PP at EV',e=>e.v.pp/5,'#51dafa'],
    ['PWM enabled',e=>+e.v.pwm,'#b69bff'],
    ['S2 closed',e=>+e.s.request,'#91df90'],
    ['Contactor',e=>+e.s.contactor,'#f7a672'],
    ['AC draw',e=>+e.v.charging,'#f9fafd']
  ];
  const start=stopZoom?5100:0,stop=stopZoom?5600:6720;
  let diagram='<svg viewBox="0 0 1060 310" role="img" aria-label="Worked example of the charging sequence over time">';
  for(let t=start;t<=stop;t+=stopZoom?100:800){
    const x=timeX(t);
    diagram+='<path stroke="#343c46" d="M'+x+' 18V274"/><text x="'+x+'" y="295" text-anchor="middle">'+(stopZoom?'+'+(t-5200)+' ms':(t/1000).toFixed(1)+' s')+'</text>';
  }
  tracks.forEach(([name,fn,colour],i)=>{
    const y=49+i*(216/(tracks.length-1));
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
    '<div class="timingPlot">'+diagram.replaceAll('+-','−')+'</div><p>CP spans 6–12 V. Vehicle PP spans 0–5 V. '+
    (example.s.mode==='fixed'?'':'Socket PP spans 0–3.3 V. ')+'Lower tracks show on and off. '+
    (stopZoom?'Zero marks the stop command. ':'')+'Select a step below to load the example and pause there.</p>'+
    '<div class="marks">'+steps+'</div><h3>Event log</h3>';
}
