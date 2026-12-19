// Run with node --test model.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const {Bench,initial,signals,dutyFor,ratings} = require('./model.js');
const modes=['mixed','fixed','type2','fixed2'];
const tethered=mode=>mode==='fixed'||mode==='fixed2';
const type1=mode=>mode==='mixed'||mode==='fixed';
const near=(actual,nominal)=>assert.ok(Math.abs(actual-nominal)<.006,actual+' vs '+nominal);

test('J1772 positive plateaux and diode check',()=>{
  const s=initial();
  near(signals(s).hi,5.995);
  for(const [fault,code,hi,lo] of [
    ['none','B',8.979,-12],['vent','D',2.93,-12],
    ['short','E',0,0],['off','F',-12,-12],['diode','!',8.79,-8.79]
  ]){
    const v=signals({...s,request:false,fault});
    near(v.hi,hi);near(v.lo,lo);
    assert.equal(v.code,code);assert.equal(v.kw,0);
  }
});
test('either end can connect first and PP readers are independent',()=>{
  for(const first of ['car','supply']){
    const b=new Bench();b.reset('mixed');
    near(signals(b.s).pp,4.455);
    b.connect(first);
    const v=signals(b.s);
    near(v.hi,12);near(v.pp,first==='car'?1.505:4.455);
    near(v.socket,first==='supply' ? .595 : 3.3);
    assert.equal(v.traces.ev,null);
    b.connect(first==='car'?'supply':'car');
    b.advance(299);assert.equal(signals(b.s).pwm,false);
    b.advance(1);assert.equal(signals(b.s).pwm,true);
    assert.equal(b.s.supplyLocked,true);
    b.start();assert.equal(b.s.request,true);
    b.advance(449);assert.equal(signals(b.s).kw,0);
    b.advance(1);near(signals(b.s).kw,7.36);
  }
});
test('latch changes PP, removes load, opens S2, then opens contactor',()=>{
  const b=new Bench();
  b.stop(null,true);
  near(signals(b.s).pp,2.763);near(signals(b.s).kw,0);
  assert.equal(signals(b.s).code,'C');
  b.advance(60);assert.equal(signals(b.s).code,'B');
  assert.equal(b.s.contactor,true);
  b.advance(60);assert.equal(b.s.contactor,false);
  b.start();assert.equal(b.s.request,false);
});
test('current advertisement and coding limits',()=>{
  for(const [a,d] of [[6,10],[32,53.333],[51,85],[53,85.2],[63,89.2],[80,96]])near(dutyFor(a),d);
  for(const cable of Object.keys(ratings).map(Number)){
    const v=signals({...initial('type2'),limit:63,cable});
    assert.equal(v.amps,cable);near(v.pp,v.socket);
  }
  const fixed=signals({...initial('fixed'),limit:80});
  near(fixed.kw,19.2);assert.equal(fixed.socket,null);
});
test('tethered Type 2 uses the known rating and only the EV reads PP',()=>{
  const b=new Bench();
  b.reset('fixed2');
  b.connect('supply',true);
  assert.equal(b.queue.length,0);
  assert.equal(b.s.supply,true);
  near(signals(b.s).pp,3.3);
  b.connect('car',true);
  const partial=signals(b.s);
  assert.equal(partial.cpSupply,true);assert.equal(partial.cpCar,false);
  near(partial.hi,12);near(partial.pp,.595);
  b.advance(450);b.start();b.advance(300);
  assert.equal(signals(b.s).supplyLock,null);
  assert.equal(signals(b.s).carLock,'Locked');
  b.advance(450);
  b.stop('supply');
  assert.equal(b.queue.length,0);
  for(const [cable,rc] of [[13,1500],[20,680],[32,220],[63,100]]){
    for(const limit of [16,63]){
      const v=signals({...b.s,limit,cable});
      assert.equal(v.socket,null);assert.equal(v.traces.socket,null);
      assert.equal(v.rc,rc);near(v.pp,3.3*rc/(1000+rc));
      assert.equal(v.returnLine,'N');assert.equal(v.volts,230);
      assert.equal(v.amps,Math.min(limit,cable));
      near(v.duty,dutyFor(v.amps));near(v.kw,230*v.amps/1000);
    }
  }
});
test('changing to a fixed Type 2 lead resets the session and limits the offer',()=>{
  const b=new Bench();
  b.reset('mixed');b.changeMode('fixed2');
  assert.ok(b.s.supply && !b.s.car && !b.s.pwm);
  b.reset('fixed',true);b.s.limit=80;b.changeMode('fixed2');
  assert.equal(b.s.limit,63);assert.equal(signals(b.s).code,'B');
  assert.equal(b.s.contactor,false);
  b.s.cable=63;b.changeMode('mixed');
  assert.equal(b.s.cable,32);near(signals(b.s).socket,.595);
});
test('state D requests charging area ventilation and keeps the contactor open',()=>{
  const b=new Bench();
  b.reset('fixed2',true);b.fault('vent');b.start();b.advance(500);
  const v=signals(b.s);
  assert.equal(v.code,'D');near(v.hi,2.93);near(v.lo,-12);near(v.pp,.595);
  assert.equal(v.ready,true);assert.equal(b.s.contactor,false);assert.equal(v.kw,0);
});
test('all sequences finish safely and do not energise a detached cable',()=>{
  for(const mode of modes){
    const b=new Bench();b.reset(mode);b.sequence();b.advance(7000);
    assert.equal(b.demo,false);
    assert.equal(b.s.supply,tethered(mode));assert.equal(b.s.car,false);
    assert.equal(b.log.find(e=>e.v.charging).time,2750);
    for(const e of b.log){
      if(e.s.contactor)assert.ok(e.v.joined);
      if(e.v.charging)assert.equal(e.v.code,'C');
      if(e.s.latch)assert.ok(type1(mode));
    }
  }
});
test('changing the fault resets the request and opens the contactor',()=>{
  for(const fault of ['short','off','vent','diode']){
    const b=new Bench();b.fault(fault);b.start();b.advance(500);
    assert.equal(b.s.contactor,false);
    b.fault('none');assert.equal(signals(b.s).code,'B');
  }
});

test('the station starts locking on CP detection in either plug order, independently of S2',()=>{
  for(const mode of ['type2','mixed'])for(const first of ['car','supply'])for(const staged of [true,false]){
    const b=new Bench();b.reset(mode);
    b.connect(first,staged);b.advance(500);
    assert.equal(signals(b.s).supplyLock,'Unlocked');
    b.connect(first==='car'?'supply':'car',staged);
    if(staged){
      assert.equal(signals(b.s).supplyLock,'Unlocked');
      b.advance(150);
    }
    assert.equal(signals(b.s).code,'B');
    assert.equal(signals(b.s).supplyLock,'Locking');
    assert.equal(signals(b.s).carLock,type1(mode)?'Latched':'Unlocked');
    b.advance(250);assert.equal(b.s.supplyLocked,true);
    b.stop('supply');b.advance(500);
    assert.ok(b.s.supply && !b.s.request && !b.s.contactor && !b.s.carLocked);
    b.stop('car',false,staged);b.advance(500);
    assert.ok(!b.s.supplyLocked && b.s.supply && !b.s.car);
  }
});

test('Type 2 inlet locks before S2, releases after K1, then CP opening releases the station',()=>{
  const b=new Bench();b.changeMode('type2');
  const locks=()=>[signals(b.s).supplyLock,signals(b.s).carLock];
  assert.deepEqual(locks(),['Locked','Unlocked']);
  b.start();b.advance(249);
  assert.deepEqual(locks(),['Locked','Locking']);
  assert.equal(b.s.request,false);
  b.advance(1);assert.deepEqual(locks(),['Locked','Locked']);
  b.advance(49);assert.equal(b.s.request,false);
  b.advance(1);assert.equal(b.s.request,true);
  b.advance(450);assert.ok(signals(b.s).charging);
  b.stop('supply');b.stop('car');b.advance(1000);
  assert.ok(signals(b.s).charging);
  b.stop();assert.equal(b.s.request,false);assert.equal(b.s.contactor,true);
  b.advance(60);assert.equal(b.s.contactor,false);
  b.advance(139);assert.deepEqual(locks(),['Locked','Locked']);
  b.advance(1);assert.deepEqual(locks(),['Locked','Unlocked']);
  b.stop('car',false,true);b.advance(99);
  assert.deepEqual(locks(),['Locked','Unlocked']);
  b.advance(1);assert.equal(b.s.partial,'car');
  assert.deepEqual(locks(),['Unlocked','Unlocked']);
  b.advance(150);assert.equal(b.s.car,false);
});

test('pausing or disabling retention while connected keeps the EVSE locked across a restart',()=>{
  const b=new Bench();b.reset('type2',true);
  b.stop();b.advance(200);
  b.setKeepLocked(true);b.setKeepLocked(false);
  b.stop('supply');b.advance(500);
  assert.ok(b.s.supply && b.s.supplyLocked && !b.s.carLocked);
  b.start();b.advance(750);
  assert.ok(signals(b.s).charging);
  assert.ok(b.log.every(e=>e.s.supplyLocked));
});

test('a failed station pin interrupts travel and recovery leaves the car idle',()=>{
  const b=new Bench();b.reset('type2');
  b.connect('supply');b.connect('car');b.advance(100);
  b.fault('supplyLock');b.advance(500);b.start();b.advance(1000);
  assert.equal(signals(b.s).supplyLock,'Failed');
  assert.ok(!b.s.request && !b.s.contactor && !b.s.carLocked);
  assert.ok(!b.log.some(e=>e.event==='EVSE lock confirmed'));
  b.fault('none');
  assert.ok(b.s.supplyLocked && !b.s.request && !b.s.carLocked);
});

test('missing lock feedback blocks AC and cannot be bypassed by a pending start',()=>{
  for(const fault of ['supplyLock','carLock'])for(const delay of [0,150,270,400,800]){
    const b=new Bench();b.changeMode('type2');
    b.start();b.advance(delay);b.fault(fault);b.start();b.advance(1000);
    assert.equal(signals(b.s)[fault],'Failed');
    assert.equal(signals(b.s).lockFault,true);
    assert.equal(b.s.request,false);assert.equal(b.s.contactor,false);
    assert.equal(signals(b.s).kw,0);
    b.fault('none');b.advance(1000);assert.equal(b.s.contactor,false);
    b.start();b.advance(750);assert.ok(signals(b.s).charging);
  }
});

test('security holds only the removable station plug, even after vehicle removal',()=>{
  for(const mode of modes)for(const first of ['car','supply']){
    const b=new Bench();b.reset(mode);b.setKeepLocked(true);
    b.sequence(first);b.advance(6600);
    assert.equal(b.s.supply,true);assert.equal(b.s.car,false);
    assert.equal(b.s.keepLocked,!tethered(mode));
    assert.equal(b.s.supplyLocked,!tethered(mode));
    assert.equal(b.s.carLocked,false);
    assert.equal(b.log.find(e=>e.v.charging).time,2750);
    for(const {s,v} of b.log){
      if(!tethered(mode))assert.equal(s.supplyLocked,v.cpSupply);
      if(v.charging)assert.ok(v.secure);
      if(type1(mode))assert.equal(s.carLocked,false);
    }
    b.stop('supply');b.advance(500);assert.equal(b.s.supply,true);
    b.setKeepLocked(false);b.stop('supply');b.advance(500);
    assert.equal(b.s.supply,tethered(mode));
  }
});

test('switching off security while charging leaves the safety interlock engaged',()=>{
  const b=new Bench();
  b.setKeepLocked(true);b.setKeepLocked(false);
  assert.ok(b.s.supplyLocked && signals(b.s).charging);
  b.stop('car');b.advance(120);
  assert.ok(!b.s.contactor && b.s.supplyLocked);
  b.advance(140);assert.equal(b.s.supplyLocked,false);
});

test('cancelling playback releases the vehicle and respects station retention',()=>{
  for(const keep of [false,true])for(const t of [350,1100,1300,2100,2280,2700,4000,5300,5610]){
    const b=new Bench();b.reset('type2');b.setKeepLocked(keep);
    b.sequence();b.advance(t);b.cancelPlayback();b.advance(7000);
    assert.ok(!b.demo && !b.s.locking && !b.s.request && !b.s.contactor && !b.s.carLocked);
    assert.equal(b.s.supplyLocked,b.s.supply&&(keep||b.s.car));
    assert.ok(!b.s.partial && !b.queue.length);
  }
});

test('detachable cables report local PP before CP in either insertion order',()=>{
  for(const mode of ['mixed','type2'])for(const first of ['car','supply']){
    const b=new Bench();
    b.reset(mode);b.sequence(first,true);
    b.advance(300);
    assert.equal(b.s.partial,first);
    const firstSignal=signals(b.s);
    const idle=signals(initial(mode,false)), loaded=signals(initial(mode));
    near(firstSignal.pp,first==='car'?loaded.pp:idle.pp);
    near(firstSignal.socket,first==='supply'?loaded.socket:idle.socket);
    assert.equal(firstSignal.cpCar,false);
    assert.equal(firstSignal.cpSupply,false);
    b.advance(150);
    assert.equal(signals(b.s).cpCar,first==='car');
    assert.equal(signals(b.s).cpSupply,first==='supply');
    b.advance(550);
    const before=signals(b.s);
    near(before.pp,loaded.pp);near(before.socket,loaded.socket);
    near(before.hi,12);
    assert.equal(before.joined,false);
    assert.equal(before.traces.ev,null);
    assert.equal(before.pwm,false);
    b.start();assert.equal(b.s.request,false);
    b.advance(150);
    assert.equal(signals(b.s).joined,true);
    near(signals(b.s).hi,8.979);
    b.advance(300);
    assert.equal(signals(b.s).pwm,true);
    b.advance(1300);
    near(signals(b.s).kw,7.36);
  }
});

test('withdrawal separates CP before PP and preserves the Type 1 latch event',()=>{
  for(const mode of modes){
    const b=new Bench();
    b.reset(mode);b.sequence('car',true);b.advance(6600);
    const cp=b.log.find(e=>e.event==='Vehicle CP disconnected');
    const pp=b.log.find(e=>e.event==='Vehicle PP disconnected');
    assert.equal(pp.time-cp.time,150);
    assert.equal(cp.s.contactor,false);
    assert.equal(cp.v.cpCar,false);
    near(cp.v.hi,12);
    near(cp.v.pp,type1(mode)?2.763:.595);
    near(pp.v.pp,type1(mode)?4.455:3.3);
    assert.equal(pp.s.partial,null);
    if(type1(mode)){
      const press=b.log.find(e=>e.event==='S3 opened');
      assert.ok(press.v.joined && press.time<cp.time);
      near(press.v.pp,2.763);
    }
    if(tethered(mode))assert.ok(b.log.every(e=>e.v.socket===null && e.v.cpSupply));
    else{
      const open=b.log.find(e=>e.event==='EVSE CP disconnected');
      near(open.v.socket,.595);
      near(signals(b.s).socket,3.3);
    }
  }
});

test('simultaneous contacts omit the PP-only step for all leads',()=>{
  for(const mode of modes)for(const first of ['supply','car']){
    const b=new Bench();
    b.reset(mode);b.sequence(first,false);b.advance(6600);
    for(const {s,v} of b.log){
      assert.equal(s.partial,null);
      assert.equal(v.cpCar,s.car);
      assert.equal(v.cpSupply,s.supply);
      if(!v.joined)assert.equal(v.pwm,false);
      if(s.contactor)assert.ok(v.joined);
    }
    assert.equal(b.log.find(e=>e.v.joined).time,1150);
    assert.equal(b.log.find(e=>e.v.charging).time,2750);
    assert.equal(b.s.car,false);
    assert.equal(b.s.supply,tethered(mode));
  }
});
