'use strict';
// Short explanations for the parts shared by the full and compact circuits.
function componentNotes(s,v){
  const plugRating=v.rc+' Ω between PP and PE identifies this as a '+s.cable+' A cable.';
  const latch='Pressing the latch opens S3. The extra 330 Ω raises the plug resistance from 150 Ω to 480 Ω, telling the car to stop drawing current before unplugging.';
  function contacts(end){
    if(s.partial===end)return 'PP is connected while CP is open. The plug can be detected before the pilot circuit is complete.';
    return s[end]?'These contacts meet when the plug is seated. The AC pins can be connected while K1 still isolates the supply.':
      'The gap shows the unplugged connector. With CP open, the station cannot receive a charge request from the vehicle.';
  }
  return {
    supplyPin:['EVSE socket · '+v.supplyLock,
      (s.keepLocked?'Like Easee’s Always locked setting, this holds the plug even without a car. Disconnect the car and switch off Keep EVSE cable locked to release it.':
        'Like Easee, this EVSE locks when it detects the car on CP, before S2 closes. It stays locked through pauses until the car is unplugged. Keep EVSE cable locked extends that hold between sessions.')+
      ' Other chargers can release when charging stops.'],
    carPin:v.type1?['Type 1 hook · '+v.carLock,
      'A spring-loaded hook on the handle catches the vehicle inlet. '+latch]:
      ['Vehicle inlet · '+v.carLock,
      'This car locks just before it closes S2 to request power. It releases after K1 opens, even if the EVSE still holds its end. Some cars can be set to lock as soon as you plug in.'],
    supplyContacts:['Station plug contacts',contacts('supply')],
    carContacts:['Vehicle connector contacts',contacts('car')],
    generator:['Pilot generator','The EVSE starts at +12 V. Once it detects a vehicle, it normally sends a 1 kHz pulse train. The pulse width tells the car how much current it may draw.'],
    series:['1 kΩ · Pilot source resistor','This resistor and the vehicle load form a voltage divider. The EVSE can read the vehicle’s state by measuring the resulting voltage on CP.'],
    pilot:['CP · Control pilot','This wire runs through the cable. The station sets the pulse width to advertise a current limit. The vehicle sets the positive voltage to report its state.'],
    diode:['D1 · Pilot diode',v.diode && v.pwm?
      'The short lets current flow both ways. CP only reaches '+volts(v.lo).replace('-','−')+' on the negative half-cycle. The EVSE expects −12 V, so it keeps K1 open.':
      'D1 blocks current on the negative half-cycle. The EVSE checks for −12 V to distinguish a charge request from an accidental resistance.'],
    presence:['2.74 kΩ · Vehicle detection','When the vehicle connects, this resistor pulls the positive pilot level down to about +9 V (state B). It stays connected during charging.'],
    request:['S2 · Charge request','The vehicle closes S2 to signal that it is ready to charge. The station checks the pilot before it switches on AC power through K1.'],
    load:v.code==='D'?
      ['270 Ω · Ventilation request','Together with the 2.74 kΩ resistor, this lowers CP to about +3 V. The vehicle needs ventilation in the charging area, so this station keeps K1 open.']:
      ['1.3 kΩ · Ready to charge','Closing S2 puts this resistor in parallel with 2.74 kΩ. The positive pilot level drops from about +9 V to +6 V (state C).'],
    vehicleLoad:['Vehicle pilot load','The vehicle changes the resistance behind D1. The positive level tells the station whether the car is connected (+9 V), ready (+6 V) or needs ventilation (+3 V).'],
    proximity:['PP · Proximity pilot',v.fixed?
      'Only the vehicle reads PP on this lead. The station already knows the cable rating.':
      'Each connector has its own PP circuit. The station reads the cable rating. The vehicle reads '+(v.type1?'the release latch.':'a separate coding resistor in its plug.')],
    fixed:['Tethered lead','The cable is permanently attached to the station. The EVSE knows its rating and can limit the current offer without a socket PP measurement.'],
    socketBias:['EVSE proximity input','The 1 kΩ pull-up and the plug resistor form a voltage divider. The station uses this voltage to identify the cable rating.'],
    socketCode:['Station plug · Cable rating',plugRating+' The station limits its CP offer to protect the cable.'],
    plug:v.type1?['Type 1 · Plug detection','The vehicle senses 150 Ω when latched and 480 Ω when released. This tells the car about the latch. The current limit comes from CP.']:
      ['Type 2 · Cable rating',plugRating+' The vehicle reads this resistor locally, independently of the current advertised on CP.'],
    latch:['S3 · Release latch',latch],
    release:['330 Ω · Release signal','S3 normally bypasses this resistor. Pressing the latch adds it in series with the 150 Ω resistor, raising the vehicle’s PP voltage.'],
    vehicleBias:['Vehicle proximity input',v.type1?
      'The 330 Ω pull-up supplies the vehicle’s sensing circuit. The car measures PP to distinguish a loose connector, a latched plug and a pressed latch.':
      'This 1 kΩ pull-up and the plug resistor set the PP voltage. The car uses that voltage to detect the plug and read the cable rating.'],
    pullDown:['2.7 kΩ · Proximity pull-down','This sets the unplugged PP level to about 4.46 V. Inserting the Type 1 plug adds another path to PE, lowering the voltage.'],
    earth:['Supply earth','The EVSE connects the cable’s protective conductor to supply earth. The pilot circuits also use this conductor as their voltage reference.'],
    chassis:['Vehicle chassis',s.supply&&s.car?
      'The cable’s PE conductor bonds the chassis to supply earth. This connection stays in place even while K1 is open.':
      'The chassis connects to the PE pin at the inlet. The path through the cable to supply earth is currently open.'],
    pe:['PE · Protective earth','PE bonds the vehicle chassis to supply earth when connected. It also provides the return path for CP and PP. K1 leaves PE connected.'],
    contactor:['K1 · AC contactor','The station closes both power contacts together after the vehicle requests power and the checks pass. Opening K1 isolates the AC supply while the pilots can keep working.'],
    acPath:['AC power path',s.contactor?'K1 is closed. AC power reaches the on-board charger through the cable.':'K1 is open. The power conductors are isolated from the supply, but the pilot circuits can still operate.'],
    ac:['AC supply',v.returnLine==='N'?'This example uses 230 V between line (L1) and neutral (N).':'This example uses 240 V between the two lines, L1 and L2.'],
    charger:['On-board charger','The vehicle converts AC into DC for the battery. This example draws the full advertised current while charging. A real vehicle can draw less.'],
    short:['Pilot short','A connection between CP and PE holds the pilot at 0 V. The EVSE detects state E and blocks charging.']
  };
}

// The columns meet at the two plug interfaces. Only CP, PE and power span the cable.
function circuit(s,v,compact=false) {
  const line=(d,cls='')=>`<path class="${cls}" d="${d}"/>`;
  const label=(x,y,t,cls='',anchor='middle')=>
    `<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}">${t}</text>`;
  const dot=(x,y,r=3.5,cls='node')=>`<circle class="${cls}" cx="${x}" cy="${y}" r="${r}"/>`;
  const rect=(x,y,w,h,rx=1)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}"/>`;
  const notes=componentNotes(s,v);
  const hit=(x,y,w,h)=>`<rect class="hit" x="${x}" y="${y}" width="${w}" height="${h}" rx="7"/>`;
  function part(id,body){
    const [name,note]=notes[id];
    return `<g class="part" data-part="${id}" role="button" tabindex="0" aria-label="${name}" aria-description="${note}">${body}</g>`;
  }
  function probe(x,y,key,tx,ty,name){
    const [short,description,colour]=channels[key];
    const level=v.traces[key]?volts(v.traces[key][0]):'open';
    const caption=(name||short)+'  '+level;
    return `<g class="tap" data-key="${key}" style="--trace:${colour}" tabindex="0" role="button"
      aria-label="${description}, ${level}. Toggle on oscilloscope" data-part="${key}">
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
  // Both symbols stay on their own side of the detachable PE contacts.
  function earthAndChassis(y,earthX,chassisX){
    return part('earth',`<g transform="translate(${earthX} ${y})">
      ${dot(0,0)}${line('M0 0V10M-13 10H13M-8 15H8M-3 20H3')}
      ${label(21,19,compact?'Earth':'Supply earth','note','start')}
    </g>`)+part('chassis',`<g transform="translate(${chassisX} ${y})">
      ${dot(0,0)}${line('M0 0V10M-10 10H10M-10 10l-5 9M0 10l-5 9M10 10l-5 9')}
      ${label(-23,19,'Chassis','note','end')}
    </g>`);
  }
  // Cross-sections at the plug boundaries. The pin belongs to the socket or
  // inlet, the yellow notched shell (or Type 1 release lever) to the cable.
  function interlock(station){
    const manual=!station && v.type1;
    const status=station?v.supplyLock:v.carLock;
    if(!status)return '';
    const seated=station?v.cpSupply:v.cpCar;
    const engaged=status==='Locked'||status==='Latched';
    const dir=station?1:-1;
    const x=station?left:right, scale=compact ? .73 : 1;
    const colour=engaged?'engaged':status==='Failed'?'pinFailure':'';
    let hardware;
    if(manual){
      hardware=line('M1 14V1H10V7H29V14Z','socketCase')+
        `<g transform="translate(${seated?0:-20} 0) rotate(${engaged?0:-18} -16 -5)">
          ${line('M-31 -9H17V5H12V-2H-31Z','plugShell')}${dot(-16,-5,2.6,'terminal')}
        </g>`;
    }else{
      const depth=engaged?10:status==='Locking'?4:-1;
      hardware=`<g transform="scale(${dir} 1)">
        <g transform="translate(${seated?0:19} 0)">${line('M-7 2H-1V12H11V2H31V16H-7Z','plugShell')}</g>
        ${line('M2 -7V'+depth+'H8V-7Z','solid')}
        ${rect(-29,-16,42,11,3)}${dot(-23,-10.5,1.6)}${dot(6,-10.5,1.6)}
        ${line('M-16 -10.5H-2')}
      </g>`;
    }
    const offset=seated?38:57;
    const caption=compact && !seated?'Free':status;
    return part(station?'supplyPin':'carPin',
      `<g transform="translate(${x} ${compact?71:74})" class="${colour}">
        ${hit(station?-32*scale:-(compact?87:128),-18,compact?110:160,36)}
        <g transform="scale(${scale})">${hardware}</g>
        ${label(dir*offset*scale,5,caption,'pinLabel'+(compact?' small':''),station?'start':'end')}
      </g>`);
  }
  function svg(contents,height){
    const strip=x=>hit(x-gap-8,26,2*gap+16,height-38);
    const plugs=(v.fixed?'':part('supplyContacts',strip(left)))+part('carContacts',strip(right));
    return `<svg viewBox="0 0 ${w} ${height}" role="group" aria-label="EVSE, cable and vehicle circuit">
      ${line(`M${left} 0V${height} M${right} 0V${height}`,'boundary')}${plugs}${contents}${interlock(true)}${interlock(false)}</svg>`;
  }
  const source=v.pwm?'1 kHz':s.fault==='off'?'−12 V':'+12 V';
  const load=v.code==='D'?'270 Ω':'1.3 kΩ';
  const draw=(v.charging?v.amps:0)+' A';
  // Keep a complete path visible on narrow screens. The full drawing is also available.
  if(compact){
    const cp=rail(48,24,440,true)+part('pilot',hit(194,14,76,43)+label(232,31,'CP','net'))+
      line('M24 48V180M440 48V180')+part('series',rect(38,42,28,12))+
      part('diode',hit(417,57,60,44)+
        (v.diode?line('M440 64H424V95H440','fault'):'')+
        line('M430 69H450L440 87Z','solid')+line('M430 88H450')+label(458,83,'D1','','start'))+
      part('vehicleLoad',rect(434,108,12,36)+label(423,134,'EV','', 'end'))+
      part('generator',dot(24,107,15,'terminal')+(v.pwm?line('M14 111H19V103H29V111H34'):label(24,112,'DC')))+
      probe(97,48,'cp',82,26,'CP')+probe(380,48,'ev',404,26,'CP')+
      (s.fault==='short'?part('short',line('M118 48V104a8 8 0 0 1 0 16V180','fault')+dot(118,48)+dot(118,180)):'');
    const pp=(v.fixed?part('fixed',label(78,109,'Fixed lead','net')+label(78,128,'No PP input','note')):
      line('M62 112H135M153 112H183V180')+contact(144,112,s.supply,9)+
      part('socketCode',rect(177,132,12,26)+label(172,152,v.rc+' Ω','','end'))+dot(183,180)+
      probe(87,112,'socket',92,90,'PP'))+
      line('M277 180V112H311M329 112H398')+contact(320,112,s.car,9)+
      part('plug',rect(271,132,12,26)+dot(277,180)+label(289,152,(v.type1?v.rPlug:v.rc)+' Ω','','start'))+
      probe(372,112,'pp',373,90,'PP')+part('proximity',label(230,114,'PP','net'));
    return svg(cp+pp+rail(180,24,440)+part('pe',hit(202,151,56,37)+label(230,169,'PE','net'))+earthAndChassis(180,43,422)+
      line('M40 226H80')+part('ac',label(27,231,'AC'))+rail(226,104,358)+
      part('contactor',contact(92,226,s.contactor,12)+label(91,211,'K1'))+part('acPath',hit(194,199,76,36)+label(232,214,s.contactor?v.volts+' V':'Isolated','net'))+
      part('charger',rect(358,209,104,33,6)+label(410,231,draw,'net')),258);
  }
  const cp=rail(48,44,1157,true)+line('M44 48V202')+
    part('generator',dot(44,125,22,'terminal')+
      (v.pwm?line('M30 131H37V119H51V131H58'):label(44,130,'DC'))+
      label(62,167,source,'','start'))+
    part('series',rect(141,41,50,14)+label(166,78,'1 kΩ'))+
    part('pilot',hit(480,11,200,46)+label(580,30,'CP · Control pilot','net'))+
    probe(79,48,'vg',77,26)+probe(271,48,'cp',269,26)+
    probe(854,48,'ev',858,26,'CP')+
    part('diode',hit(919,27,52,61)+
      line('M934 37L955 48 934 59Z','solid')+line('M956 36V60')+label(945,79,'D1')+
      (v.diode?line('M922 48V15H968V48','fault'):''))+
    line('M1044 48V202M1157 48V82M1157 111V202')+
    probe(1044,48,'vd',1044,26)+part('presence',resistor(1044,135,'2.74 kΩ',1))+dot(1044,202)+
    part('request',line('M1157 82l'+(v.ready?0:-18)+' 29')+dot(1157,82,3.4,'terminal')+
      dot(1157,111,3.4,'terminal')+label(1117,100,'S2'))+part('load',resistor(1157,162,load,-1));
  const stationPP=v.fixed?
    part('fixed',label(199,125,v.type1?'Tethered lead':s.cable+' A tethered lead','net')+label(199,148,'Known rating · No PP input','note')):
    line('M134 126H345M375 126H414V202')+
    part('socketBias',label(126,131,'+3.3 V','', 'end')+rect(144,119,44,14)+label(166,155,'1 kΩ'))+
    contact(360,126,s.supply)+probe(269,126,'socket',265,104,'PP')+
    part('socketCode',resistor(414,164,v.rc+' Ω'))+dot(414,202);
  const plugPP=v.type1?
    line('M785 126H664V145M608 202V189M608 161V145H721V202')+part('plug',rect(701,119,40,14)+
      label(721,106,'150 Ω'))+dot(664,145)+dot(608,202)+dot(721,202)+
    part('release',resistor(721,173,'330 Ω',-1))+
    part('latch',line('M608 161l'+(s.latch?-17:0)+' 28')+dot(608,161,3.4,'terminal')+
      dot(608,189,3.4,'terminal')+label(622,180,'S3','','start')):
    line('M785 126H721V202')+part('plug',resistor(721,164,v.rc+' Ω',-1))+dot(721,202);
  const vehiclePP=line('M815 126H978')+contact(800,126,s.car)+
    part('vehicleBias',rect(920,119,42,14)+label(941,106,v.type1?'330 Ω':'1 kΩ')+
    label(983,131,v.type1?'+5 V':'+3.3 V','','start'))+probe(857,126,'pp',858,104)+
    (v.type1?line('M897 126V202')+part('pullDown',resistor(897,165,'2.7 kΩ'))+dot(897,126)+dot(897,202):'');
  const pp=stationPP+plugPP+vehiclePP+part('proximity',label(529,122,'PP · Proximity','net')+
    label(529,142,v.fixed?'Vehicle only':'Local at each end','note'));
  const pe=rail(202,44,1157)+part('pe',hit(430,172,175,38)+label(518,190,'PE · Protective earth','net'))+
    earthAndChassis(202,96,1100)+
    (s.fault==='short'?part('short',line('M314 48V117a9 9 0 0 1 0 18V202','fault')+
      dot(314,48)+dot(314,202)+label(301,177,'Short','error','end')):'');
  const power=part('ac',label(45,247,'L1','net')+label(45,280,v.returnLine,'net'))+
    [242,275].map(y=>line(`M64 ${y}H181`)+rail(y,211,900)
  ).join('')+part('contactor',contact(196,242,s.contactor)+contact(196,275,s.contactor)+
    line(s.contactor?'M196 248V269':'M196 241V263','tie')+label(165,263,'K1','net'))+
    part('acPath',hit(515,235,130,47)+label(580,264,s.contactor&&s.supply?v.volts+' V AC':'AC isolated','net'))+
    part('charger',rect(900,229,257,58,7)+label(982,264,'On-board charger','net')+
      line('M1067 240V276','divider')+label(1112,264,draw,'reading'));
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
    section.classList.toggle('tethered',v.fixed);
    $('plugFace').hidden=v.fixed;
    $('plugFace').innerHTML=v.fixed?'':connectorFace(true,false);
    $('vehicleFace').innerHTML=connectorFace(false,v.type1);
    $('phases').hidden=v.fixed && v.type1;
    $('returnPin').textContent=v.type1?'L2/N':'N';
    $('returnName').textContent=v.returnLine==='L2'?'Line 2':'Neutral';
    $('pinNote').textContent=v.fixed && !v.type1?'The EVSE knows the fixed cable rating. Only the vehicle reads the resistor between PP and PE in this connector.':
      v.fixed?'The EVSE end is permanently attached. The Type 1 connector uses L2 for the second line.':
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
  const current=Pilot.signals(bench.s);
  const rows=bench.log.map(({event,time,s,v},i,log)=>[
    '<button class="sample" data-index="'+i+'" title="Inspect captured signals">'+time.toFixed(0)+' ms ↗</button>',
    i?'+'+(time-log[i-1].time).toFixed(0)+' ms':'—',event,v.code,volts(v.hi),...(current.fixed?[]:[volts(v.socket)]),volts(v.pp),
    v.pwm?v.duty.toFixed(1)+'%':'DC',...(v.fixed?[]:[v.supplyLock]),v.carLock,s.contactor?'Closed':'Open'
  ]).reverse();
  return '<p>Play the sequence at half speed or pause and step through it. Choose a timestamp to hold that event on the scope. Times are simulated. The clock advances during transitions and playback only.</p>'+
    timingChart(current)+table(['Time','Δt','Event','State','CP high',...(current.fixed?[]:['PP at EVSE']),'PP at EV','PWM',...(current.fixed?[]:['EVSE pin']),current.type1?'EV hook':'EV pin','Contactor'],rows)+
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
      ['D','+3 V','2.74 kΩ ∥ 270 Ω','Ready to charge if the charging area is ventilated'],
      ['E','0 V','CP short to PE','Pilot fault'],
      ['F','−12 V DC','Generator held negative','Supply unavailable']
    ])+
    '<p>For a conducting diode, V<sub>CP</sub> = 0.7 + 11.3 × R<sub>EV</sub> / (1000 + R<sub>EV</sub>) volts, with resistance in ohms. A shorted diode also loads the negative half. The station rejects that waveform even if its positive peak resembles a valid state.</p>'+
    '<h3>Why does +3 V mean ventilation?</h3>'+
    '<p>In state D the vehicle closes S2, placing 270 Ω in parallel with 2.74 kΩ. This pulls the pilot’s positive level down to about +3 V. The vehicle is ready to charge and requires ventilation in the charging area. Some batteries release hydrogen while charging. Ventilation disperses the gas before it can accumulate. This station cannot provide that ventilation, so K1 stays open and no AC power flows.</p>'+
    '<h3>Pulse width and available current</h3><p>At 1 kHz the period is 1,000 µs. For D in percentage points, the high interval lasts 10 × D µs. A 32 A offer gives 53.33% or about 533 µs high and 467 µs low.</p>'+
    table(['Nominal duty D','Meaning'],[['5%','Digital communication required, outside this model'],['10% to 85%','Maximum current = 0.6 × D amperes'],['Above 85% to 96%','Maximum current = 2.5 × (D − 64) amperes'],['Other duty cycles','No nominal analogue current offer in this model']])+
    '<p>The slider skips 52 A because the two nominal formulae jump from 51 A to just above 52.5 A. Actual draw can be lower than the advertised ceiling.</p>'+
    '<h3>Proximity and cable rating</h3><p>The control pilot runs through the cable. Proximity pilot (PP) is local to each connector. A Type 1 vehicle detects insertion and latch release. A Type 2 connector uses a resistor between PP and PE to identify the cable rating.</p>'+
    '<p>On a detachable Type 2 to Type 2 lead, the station and vehicle each read a separate resistor. On a tethered Type 2 lead, only the vehicle reads PP. The station already knows the fixed cable rating and limits its CP offer accordingly.</p>'+
    table(['Cable','PP to PE','Example Type 2 input'],Object.entries(Pilot.ratings).map(([a,r])=>[a+' A',r+' Ω',volts(3.3*r/(1000+r))]))+
    '<p>These voltages assume 3.3 V and a 1 kΩ pull-up. The resistance encodes the rating. The Type 1 vehicle uses 5 V through 330 Ω with a 2.7 kΩ pull-down. The plug presents 150 Ω when latched and 480 Ω when S3 opens.</p>'+
    '<h3>What holds the plug in?</h3>'+
    '<p>Each detachable Type 2 connection needs a latch, an interlock to prevent separation under load and feedback that the latch has engaged. The mechanism can be mechanical or electromechanical. Here the station socket and vehicle inlet each move a pin into a recess in the plug. A tethered station has no removable plug at that end.</p>'+
    '<p>Each end checks its own pin. The car checks before closing S2 and the station checks before closing K1. There is no lock signal through the cable on PP. Try a failed lock under <b>Test condition</b> to see what happens when confirmation is missing. Type 1 uses a hook on the handle. Pressing it changes PP through S3 so the vehicle can stop drawing current before withdrawal.</p>'+
    '<p>Here the station follows Easee’s default behaviour. It locks when CP detects a car in state B, holds through charging pauses and releases when the car disconnects. <b>Keep EVSE cable locked</b> holds the station plug even without a car. Other chargers can release at the end of a session.</p>'+
    '<p>The simulated Type 2 vehicle waits until it is ready to charge before locking its inlet. It releases after K1 opens. On some vehicles the driver can choose whether to lock on insertion or only during charging.</p>'+
    '<h3>Which signal changes first?</h3>'+
    '<p>With a detachable cable you can connect either end first. CP only reaches the vehicle once both ends are in place. A tethered lead already has a permanent station connection.</p>'+
    '<p>Within one connector, protective earth makes first. PP can make before CP or together with it. The contacts separate in reverse order. Use the arrow beside Play sequence to compare both cases. The example groups the power and earth contacts with PP and uses an illustrative 150 ms gap when PP leads. Pressing the Type 1 latch changes PP while the plug is still seated.</p>'+
    '<h3>Reading the circuit</h3><p>The test points show the high plateau or DC level. D1 blocks negative current. The EVSE provides the connection to supply earth. With both ends connected, the cable’s PE conductor bonds the vehicle chassis to that earth. Unplugging either end breaks this path. K1 switches both AC conductors independently of PE. AC can still be present after the EV stops drawing current, until K1 opens.</p>'+
    '<h3>Model and sources</h3><p>The example assumes full advertised current at unity power factor, single-phase 240 V for tethered Type 1 and 230 V for the other setups. Cable rating changes are hypothetical comparisons. The generator, switches and traces are idealised. Lock geometry and timing are illustrative. Wiring resistance, edge shape, tolerances, protection checks, digital communication and DC charging are outside the simulation.</p>'+
    '<p>This teaching model is unsuitable for wiring or compliance decisions. Consult the applicable standards and their current revisions.</p>'+
    '<ul><li><a href="https://doi.org/10.4271/J1772_202401">SAE J1772 · January 2024 ↗</a> — North American conductive charge coupler.</li>'+
    '<li><a href="https://doi.org/10.4271/J1772_201710">SAE J1772 · October 2017 ↗</a> — historical AC response times and pilot states.</li><li><a href="https://doi.org/10.4271/J1772_201001">SAE J1772 · January 2010 ↗</a> — proximity and duty-cycle examples.</li>'+
    '<li><a href="https://webstore.iec.ch/en/publication/33644">IEC 61851-1 · 2017 ↗</a> — Annex A pilot signalling and Annex B proximity.</li>'+
    '<li><a href="https://webstore.iec.ch/en/publication/59922">IEC 62196-1 · 2022 ↗</a> — contact sequencing, section 6.8.</li>'+
    '<li><a href="https://webstore.iec.ch/en/publication/64364">IEC 62196-2 · 2022 ↗</a> — Type 2 interlocking and feedback, Standard Sheets 2-II, p. 27. See also the <a href="https://webstore.iec.ch/en/publication/86317">2025 edition ↗</a>.</li>'+
    '<li><a href="https://support.easee.com/hc/en-gb/articles/4413170543633-How-do-I-use-the-cable-lock">Easee ↗</a> and <a href="https://go-e.com/en/magazine/go-e-charger-app-features-settings">go-e ↗</a> — cable retention between charging sessions.</li>'+
    '<li><a href="https://ownersmanual.hyundai.com/ivi/STD_GEN5W/AVNT/EU/English/vehicle.html">Hyundai ↗</a> — charging connector locking modes on equipped vehicles.</li>'+
    '<li><a href="https://unece.org/fileadmin/DAM/trans/main/wp29/wp29wgs/wp29gen/wp29registry/ECE-TRANS-180a20e.pdf#page=19">UN Global Technical Regulation No. 20 ↗</a> — chassis earthing during conductive charging, rationale paragraph 54.</li>'+
    '<li><a href="https://www.volex.com/media/urwnir42/volex-sae-j1772-gen-1-ac-charging-cable.pdf#page=2">Volex · Type 1 connector ↗</a> — contact positions on the cable face, page 2.</li>'+
    '<li><a href="https://www.phoenixcontact.com/en-us/products/ac-charging-cable-ev-t2g3pc-3ac32a-10m60esbk01-1628201?type=pdf#page=6">Phoenix Contact · Type 2 cable ↗</a> — front views of the station plug and vehicle connector, pages 6 and 8.</li>'+
    '<li><a href="https://www.kew-ltd.co.jp/en/download/dl/740/#page=11">Kyoritsu KEW 8601 ↗</a> — state D and charging area ventilation, table 1.</li>'+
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
function timeX(t){return stopZoom?160+(t-5100)*1.05:160+t/8}
function moveTimingCursor(){
  const mark=$('timeNow');
  if(!mark)return;
  const x=timeX(bench.time);
  mark.style.display=bench.demo&&x>=160&&x<=1000?'':'none';
  mark.setAttribute('transform','translate('+x+' 0)');
}
function timingChart(current){
  const ppMax=current.type1?5:3.3;
  const example=new Pilot.Bench();
  Object.assign(example.s,bench.s);
  playExample(example);example.advance(6550);
  const tracks=[
    ['CP high',e=>(e.v.hi-6)/6,'#ffc731'],
    ...(!current.fixed?[['PP at EVSE',e=>e.v.socket/3.3,'#fa99cd']]:[]),
    ['PP at EV',e=>e.v.pp/ppMax,'#51dafa'],
    ['PWM enabled',e=>+e.v.pwm,'#b69bff'],
    ...(!current.fixed?[['EVSE locked',e=>+e.s.supplyLocked,'#ffda90']]:[]),
    [current.type1?'EV latched':'EV locked',e=>+(current.type1?e.v.cpCar&&!e.s.latch:e.s.carLocked),'#64dfc1'],
    ['S2 closed',e=>+e.s.request,'#91df90'],
    ['Contactor',e=>+e.s.contactor,'#f7a672'],
    ['AC draw',e=>+e.v.charging,'#f9fafd']
  ];
  const start=stopZoom?5100:0,stop=stopZoom?5900:6720;
  const bottom=58+36*(tracks.length-1);
  let diagram='<svg viewBox="0 0 1060 '+(bottom+36)+'" role="img" aria-label="Worked example of the charging sequence over time">';
  for(let t=start;t<=stop;t+=stopZoom?100:800){
    const x=timeX(t);
    diagram+='<path stroke="#343c46" d="M'+x+' 18V'+bottom+'"/><text x="'+x+'" y="'+(bottom+21)+'" text-anchor="middle">'+(stopZoom?'+'+(t-5200)+' ms':(t/1000).toFixed(1)+' s')+'</text>';
  }
  tracks.forEach(([name,fn,colour],i)=>{
    const y=49+i*36;
    const events=example.log.filter(e=>e.time>start&&e.time<stop);
    const val=e=>y-26*fn(e);
    let d='M160 '+val(example.log.filter(e=>e.time<=start).at(-1));
    for(const e of events)d+='H'+timeX(e.time)+'V'+val(e);
    d+='H1000';
    diagram+='<text x="22" y="'+(y-7)+'" style="fill:'+colour+'">'+name+'</text><path stroke="#343c46" d="M160 '+y+'H1000"/><path stroke-width="2.5" stroke="'+colour+'" d="'+d+'"/>';
  });
  diagram+='<g id="timeNow"><path stroke="#ffffff" stroke-dasharray="5 4" d="M0 10V'+bottom+'"/><path fill="white" d="M-6 10H6L0 20Z"/></g></svg>';
  const steps=example.log.filter(e=>e.time>=start&&e.time<stop&&e.time<6550).map(e=>
    '<button class="timeMark btn" data-time="'+e.time+'">'+e.event+'</button>').join('');
  return '<div class="sectionHead"><h3>Example waveform envelopes</h3><button class="btn" id="zoomTime">'+icon(stopZoom?'shrink':'expand')+(stopZoom?'Full cycle':'Zoom into stop')+'</button></div>'+
    '<div class="timingPlot">'+diagram.replaceAll('+-','−')+'</div><p>CP spans 6–12 V. Vehicle PP spans 0–'+ppMax+' V. '+
    (current.fixed?'':'Socket PP spans 0–3.3 V. ')+'Lower tracks show on and off. Lock timings are illustrative. '+
    (stopZoom?'Zero marks the stop command. ':'')+'Select a step below to load the example and pause there.</p>'+
    '<div class="marks">'+steps+'</div><h3>Event log</h3>';
}
