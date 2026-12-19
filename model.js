/* Resistive, steady-state AC pilot model. All times are simulated milliseconds. */
(function (root) {
  'use strict';
  const ratings = {13:1500, 20:680, 32:220, 63:100};
  const parallel = (a,b) => a*b/(a+b);
  const dutyFor = amps => amps <= 51 ? amps / 0.6 : 64 + amps / 2.5;
  const initial = (mode='mixed', live=true) => ({
    mode, supply:mode==='fixed'||live, car:live, request:live, contactor:live,
    pwm:live, partial:null, latch:false, fault:'none', limit:32, cable:32
  });
  function signals(s) {
    const fixed=s.mode==='fixed', type1=s.mode!=='type2';
    // During partial insertion or withdrawal PP is present, but CP is open.
    const cpSupply=s.supply && s.partial!=='supply', cpCar=s.car && s.partial!=='car';
    const joined=cpSupply && cpCar, fault=s.fault;
    const short=fault==='short', off=fault==='off', diode=joined && fault==='diode';
    const vent=joined && fault==='vent' && !s.latch && s.pwm;
    const pwm=joined && s.pwm && !off && !short;
    const ready=pwm && (s.request || vent) && !diode;
    const code=short?'E':off?'F':!joined?'A':diode?'!':vent?'D':ready?'C':'B';
    const load=ready?parallel(2740,vent?270:1300):2740;
    const vd=diode?0:0.7;
    const hi=short?0:off?-12:joined?vd+(12-vd)*load/(1000+load):12;
    const lo=pwm?(diode?-12*load/(1000+load):-12):hi;
    const rc=ratings[s.cable], rPlug=s.latch?480:150;
    const pp2=3.3*rc/(1000+rc);
    const rDown=s.car?parallel(2700,rPlug):2700;
    const pp=type1?5*rDown/(330+rDown):s.car?pp2:3.3;
    const socket=fixed?null:s.supply?pp2:3.3;
    const amps=fixed?s.limit:Math.min(s.limit,s.cable);
    const duty=pwm?dutyFor(amps):null;
    const charging=code==='C' && s.contactor && !s.latch;
    const volts=fixed?240:230;
    const title=({A:'Disconnected',B:s.latch?'Latch pressed':pwm?'Connected':'Vehicle detected',
      C:s.latch?'Latch pressed':charging?'Charging':'Ready to charge',D:'Ventilation required',E:'Pilot short',F:'EVSE unavailable','!':'Diode fault'})[code];
    const drive=off?-12:12;
    const traces={
      cp:[hi,lo], pp:[pp,pp], vg:[drive,pwm?-12:drive],
      ev:joined?[hi,lo]:null, vd:joined?[Math.max(0,hi-vd),diode?lo:pwm?0:Math.max(0,hi-vd)]:null,
      socket:fixed?null:[socket,socket]
    };
    return {fixed,type1,cpSupply,cpCar,joined,diode,ready,code,load,hi,lo,rc,rPlug,pp,socket,amps,duty,pwm,
      charging,volts,title,traces,kw:charging?volts*amps/1000:0};
  }
  class Bench {
    constructor(){this.reset('mixed',true)}
    reset(mode,live=false) {
      this.s=initial(mode,live);this.time=0;this.queue=[];this.log=[];
      this.demo=false;this.record(live?'Charging example':'Initial state');
    }
    record(event) {
      const s={...this.s},v=signals(s);
      this.log.push({time:this.time,event,s,v});
      if(this.log.length>120)this.log.shift();
    }
    after(ms,fn) {
      this.queue.push({at:this.time+ms,fn});
      this.queue.sort((a,b)=>a.at-b.at);
    }
    advance(ms) {
      const end=this.time+ms;
      while(this.queue.length && this.queue[0].at<=end) {
        const {at,fn}=this.queue.shift();this.time=at;fn();
      }
      this.time=end;
    }
    connect(end,ppFirst=false) {
      const s=this.s, name=end==='car'?'Vehicle':'EVSE';
      s[end]=true;
      if(ppFirst){
        s.partial=end;
        this.record(name+' PP connected');
        this.after(150,()=>this.connect(end));
        return;
      }
      const staged=s.partial===end;
      s.partial=null;
      this.record(name+(staged?' CP connected':' plugged in'));
      if(s.supply && s.car && !['off','short'].includes(s.fault)){
        this.after(300,()=>{s.pwm=true;this.record('PWM enabled')});
      }
    }
    start() {
      const s=this.s,v=signals(s);
      if(!v.pwm || s.fault!=='none' || s.latch || s.request)return;
      s.request=true;this.record('S2 closed');
      this.after(450,()=>{s.contactor=true;this.record('Contactor closed')});
    }
    stop(end,press=false,ppFirst=false) {
      const s=this.s, v=signals(s);
      const latch=v.type1 && (press||end==='car') && !s.latch;
      if(latch){s.latch=true;this.record('S3 opened')}
      let delay=latch?60:0;
      if(s.request){
        this.after(delay,()=>{s.request=false;this.record('S2 opened')});
        delay+=60;
        this.after(delay,()=>{s.contactor=false;this.record('Contactor opened')});
      }
      if(end){
        const name=end==='car'?'Vehicle':'EVSE';
        if(ppFirst)this.after(delay+100,()=>{
          s.partial=end;s.pwm=false;
          this.record(name+' CP disconnected');
        });
        this.after(delay+(ppFirst?250:100),()=>{
          s[end]=false;s.pwm=false;s.partial=null;
          if(end==='car')s.latch=false;
          this.record(name+(ppFirst?' PP disconnected':' unplugged'));
        });
      }
      this.advance(0);
    }
    fault(name) {
      const s=this.s;
      s.fault=name;s.request=false;s.contactor=false;s.latch=false;
      s.pwm=s.car&&s.supply&&!['short','off'].includes(name);
      this.record(({none:'Fault cleared',diode:'Diode bypassed',vent:'Ventilation requested',off:'Generator at -12 V',short:'CP shorted to PE'})[name]);
    }
    sequence(first='supply',ppFirst=true) {
      const {mode,limit,cable}=this.s;
      this.reset(mode);Object.assign(this.s,{limit,cable});this.log=[];this.record('Initial state');
      this.demo=true;
      // Keep the end of each insertion fixed so both examples offer PWM at 1450 ms.
      const lead=ppFirst?150:0;
      if(mode!=='fixed')this.after(450-lead,()=>this.connect(first,ppFirst));
      const last=mode==='fixed'||first==='supply'?'car':'supply';
      this.after(1150-lead,()=>this.connect(last,ppFirst));
      this.after(2300,()=>this.start());
      this.after(5200,()=>this.stop('car',false,ppFirst));
      if(mode!=='fixed')this.after(6200,()=>this.stop('supply',false,ppFirst));
      this.after(6550,()=>{this.demo=false;this.record('Sequence complete')});
    }
  }
  const api={initial,signals,dutyFor,ratings,Bench};
  if(typeof module!=='undefined')module.exports=api;
  else root.Pilot=api;
})(globalThis);
