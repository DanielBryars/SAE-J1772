// Run with node --test model.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const {Bench,initial,signals,dutyFor,ratings} = require('./model.js');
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
    b.start();b.advance(449);assert.equal(signals(b.s).kw,0);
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
test('all sequences finish safely and do not energise a detached cable',()=>{
  for(const mode of ['fixed','mixed','type2']){
    const b=new Bench();b.reset(mode);b.sequence();b.advance(7000);
    assert.equal(b.demo,false);
    assert.equal(b.s.supply,mode==='fixed');assert.equal(b.s.car,false);
    assert.equal(b.log.find(e=>e.v.charging).time,2750);
    for(const e of b.log){
      if(e.s.contactor)assert.ok(e.v.joined);
      if(e.v.charging)assert.equal(e.v.code,'C');
      if(e.s.latch)assert.notEqual(mode,'type2');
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
