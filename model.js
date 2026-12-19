/* Resistive, steady-state AC pilot model. All times are simulated milliseconds. */
(function (root) {
  'use strict';
  const ratings = {13:1500, 20:680, 32:220, 63:100};
  // The station attachment and vehicle connector are independent choices.
  // maxCable is the highest selectable Type 2 rating in each example.
  const connections = {
    mixed:  {fixed:false, type1:true,  volts:230, returnLine:'N',  maxLimit:63, maxCable:32},
    fixed:  {fixed:true,  type1:true,  volts:240, returnLine:'L2', maxLimit:80, maxCable:null},
    type2:  {fixed:false, type1:false, volts:230, returnLine:'N',  maxLimit:63, maxCable:63},
    fixed2: {fixed:true,  type1:false, volts:230, returnLine:'N',  maxLimit:63, maxCable:63}
  };
  const parallel = (a,b) => a*b/(a+b);
  const dutyFor = amps => amps <= 51 ? amps / 0.6 : 64 + amps / 2.5;
  const initial = (mode='mixed', live=true) => ({
    mode, supply:connections[mode].fixed||live, car:live, request:live, contactor:live,
    supplyLocked:live&&!connections[mode].fixed, carLocked:live&&!connections[mode].type1,
    keepLocked:false, locking:null,
    pwm:live, partial:null, latch:false, fault:'none', limit:32, cable:32
  });
  // The station sees the vehicle via CP. Its own PP can see only the local plug.
  function stationShouldLock(s) {
    if(connections[s.mode].fixed || !s.supply || s.partial==='supply' || s.fault==='supplyLock')return false;
    return s.keepLocked || (s.car && !s.partial && !['off','short'].includes(s.fault));
  }
  function signals(s) {
    const connection=connections[s.mode];
    const {fixed,type1,volts,maxCable}=connection;
    // During partial insertion or withdrawal PP is present, but CP is open.
    const cpSupply=s.supply && s.partial!=='supply', cpCar=s.car && s.partial!=='car';
    const joined=cpSupply && cpCar, fault=s.fault;
    const short=fault==='short', off=fault==='off', diode=joined && fault==='diode';
    const vent=joined && fault==='vent' && !s.latch && s.pwm;
    const pwm=joined && s.pwm && !off && !short;
    const lockFault=(fault==='supplyLock' && cpSupply && !fixed) || (fault==='carLock' && cpCar && !type1);
    const supplyLock=fixed?null:lockFault && fault==='supplyLock'?'Failed':
      s.supplyLocked?'Locked':s.locking==='supply'?'Locking':'Unlocked';
    const carLock=type1?(cpCar && !s.latch?'Latched':'Released'):
      lockFault && fault==='carLock'?'Failed':s.carLocked?'Locked':s.locking==='car'?'Locking':'Unlocked';
    const secure=joined && (fixed || s.supplyLocked) && (type1?!s.latch:s.carLocked) && !lockFault;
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
    // A fixed Type 2 lead has a known rating even without an EVSE PP input.
    const amps=maxCable===null?s.limit:Math.min(s.limit,s.cable);
    const duty=pwm?dutyFor(amps):null;
    const charging=code==='C' && s.contactor && secure;
    const title=lockFault?(fault==='supplyLock'?'EVSE lock fault':'Inlet lock fault'):
      s.locking==='supply'?'Locking EVSE':s.locking==='car'?'Locking inlet':({A:'Disconnected',B:s.latch?'Latch pressed':pwm?'Connected':'Vehicle detected',
      C:s.latch?'Latch pressed':charging?'Charging':'Ready to charge',D:'Ventilation required',E:'Pilot short',F:'EVSE unavailable','!':'Diode fault'})[code];
    const drive=off?-12:12;
    const traces={
      cp:[hi,lo], pp:[pp,pp], vg:[drive,pwm?-12:drive],
      ev:joined?[hi,lo]:null, vd:joined?[Math.max(0,hi-vd),diode?lo:pwm?0:Math.max(0,hi-vd)]:null,
      socket:fixed?null:[socket,socket]
    };
    return {...connection,cpSupply,cpCar,joined,diode,ready,code,load,hi,lo,rc,rPlug,pp,socket,amps,duty,pwm,
      supplyLock,carLock,secure,lockFault,charging,title,traces,kw:charging?volts*amps/1000:0};
  }
  class Bench {
    constructor(){this.reset('mixed',true)}
    reset(mode,live=false) {
      this.begin(initial(mode,live),live?'Charging example':'Initial state');
    }
    begin(state,event) {
      state.supplyLocked=stationShouldLock(state);
      this.s=state;this.time=0;this.queue=[];this.log=[];this.demo=false;
      this.record(event);
    }
    changeMode(mode) {
      const {supply,car,cable,limit,keepLocked}=this.s;
      const {fixed,maxCable,maxLimit}=connections[mode];
      this.begin({...initial(mode,false),supply:fixed||supply,car,pwm:(fixed||supply)&&car,
        keepLocked:keepLocked&&!fixed,
        cable:maxCable===null?cable:Math.min(cable,maxCable),limit:Math.min(limit,maxLimit)},'Connection changed');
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
    // Security extends the normal station hold beyond vehicle disconnection.
    setKeepLocked(on) {
      const s=this.s;
      if(connections[s.mode].fixed)return;
      s.keepLocked=on;
      s.supplyLocked=stationShouldLock(s);
      this.record(on?'Cable retention enabled':'Cable retention disabled');
    }
    releaseInlet() {
      const s=this.s;
      if(s.contactor || s.request || !s.carLocked)return;
      s.carLocked=false;
      this.record('Inlet unlocked');
    }
    cancelPlayback() {
      const s=this.s;
      this.demo=false;this.queue=[];
      s.request=s.contactor=s.latch=false;s.locking=null;
      if(s.partial){s[s.partial]=false;s.partial=null}
      s.pwm=s.car&&s.supply;
      s.supplyLocked=stationShouldLock(s);
      this.releaseInlet();
      this.record('Playback stopped');
    }
    connect(end,ppFirst=false) {
      const s=this.s, name=end==='car'?'Vehicle':'EVSE';
      if((end==='supply' && connections[s.mode].fixed) || (s[end] && s.partial!==end))return;
      s[end]=true;
      if(ppFirst){
        s.partial=end;
        this.record(name+' PP connected');
        this.after(150,()=>this.connect(end));
        return;
      }
      const staged=s.partial===end;
      s.partial=null;
      if(stationShouldLock(s) && !s.supplyLocked){
        if(s.keepLocked)s.supplyLocked=true;
        else{
          s.locking='supply';
          this.after(250,()=>{
            if(s.locking!=='supply')return;
            s.locking=null;
            s.supplyLocked=stationShouldLock(s);
            this.record('EVSE lock confirmed');
          });
        }
      }
      this.record(name+(staged?' CP connected':' plugged in'));
      if(s.supply && s.car && !['off','short'].includes(s.fault)){
        this.after(300,()=>{
          if(!signals(s).joined || ['short','off'].includes(s.fault))return;
          s.pwm=true;
          if(s.fault==='vent' && !connections[s.mode].type1)s.carLocked=true;
          this.record('PWM enabled');
        });
      }
    }
    start() {
      const s=this.s,v=signals(s);
      if(!v.pwm || s.fault!=='none' || s.latch || s.request || s.locking || s.contactor)return;
      if(!v.fixed && !s.supplyLocked)return;
      // Feedback is local to each end. These motion and settling times are illustrative.
      const request=()=>{
        if(!signals(s).secure || s.fault!=='none')return;
        s.request=true;this.record('S2 closed');
        this.after(450,()=>{
          if(!signals(s).secure || !s.request || s.fault!=='none')return;
          s.contactor=true;this.record('Contactor closed');
        });
      };
      if(v.secure){request();return}
      s.locking='car';this.record('Inlet locking');
      this.after(250,()=>{
        if(s.locking!=='car')return;
        s.locking=null;
        if(!signals(s).joined || s.fault!=='none' || s.latch)return;
        s.carLocked=true;
        this.record('Inlet lock confirmed');
        this.after(50,request);
      });
    }
    stop(end,press=false,ppFirst=false) {
      const s=this.s, v=signals(s);
      if(s.locking || (end && (!s[end] || s[end+'Locked'])) || (end==='supply' && v.fixed))return;
      const latch=v.type1 && (press||end==='car') && !s.latch;
      if(latch){s.latch=true;this.record('S3 opened')}
      let delay=latch?60:0;
      if(s.request){
        this.after(delay,()=>{s.request=false;this.record('S2 opened')});
        delay+=60;
        this.after(delay,()=>{s.contactor=false;this.record('Contactor opened')});
      }
      if(s.carLocked && v.code!=='D'){
        delay+=140;
        this.after(delay,()=>this.releaseInlet());
      }
      if(end){
        const name=end==='car'?'Vehicle':'EVSE';
        if(ppFirst)this.after(delay+100,()=>{
          s.partial=end;s.pwm=false;
          s.supplyLocked=stationShouldLock(s);
          this.record(name+' CP disconnected');
        });
        this.after(delay+(ppFirst?250:100),()=>{
          s[end]=false;s.pwm=false;s.partial=null;
          s.supplyLocked=stationShouldLock(s);
          if(end==='car')s.latch=false;
          this.record(name+(ppFirst?' PP disconnected':' unplugged'));
        });
      }
      this.advance(0);
    }
    fault(name) {
      const s=this.s;
      s.fault=name;s.request=false;s.contactor=false;s.latch=false;s.locking=null;
      const {type1}=connections[s.mode];
      s.supplyLocked=stationShouldLock(s);
      s.carLocked=!type1 && name==='vent' && signals(s).joined;
      s.pwm=s.car&&s.supply&&!['short','off'].includes(name);
      this.record(({supplyLock:'EVSE lock failed',carLock:'Inlet lock failed',none:'Normal operation restored',diode:'Diode bypassed',vent:'Ventilation requested',off:'Generator at -12 V',short:'CP shorted to PE'})[name]);
    }
    sequence(first='supply',ppFirst=true) {
      const {mode,limit,cable,keepLocked}=this.s;
      this.begin({...initial(mode,false),limit,cable,keepLocked},'Initial state');
      this.demo=true;
      // Keep the end of each insertion fixed so both examples offer PWM at 1450 ms.
      const {fixed,type1}=connections[mode];
      const lead=ppFirst?150:0;
      if(!fixed)this.after(450-lead,()=>this.connect(first,ppFirst));
      const last=fixed||first==='supply'?'car':'supply';
      this.after(1150-lead,()=>this.connect(last,ppFirst));
      // Allow time for the Type 2 inlet pin before S2 closes at 2300 ms.
      this.after(type1?2300:2000,()=>this.start());
      if(type1)this.after(5200,()=>this.stop('car',false,ppFirst));
      else{
        this.after(5200,()=>this.stop());
        this.after(5500,()=>this.stop('car',false,ppFirst));
      }
      if(!fixed && !keepLocked)this.after(6200,()=>this.stop('supply',false,ppFirst));
      this.after(6550,()=>{this.demo=false;this.record('Sequence complete')});
    }
  }
  const api={initial,signals,dutyFor,ratings,Bench};
  if(typeof module!=='undefined')module.exports=api;
  else root.Pilot=api;
})(globalThis);
