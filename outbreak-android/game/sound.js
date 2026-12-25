// Outbreak Protocol · offline sound bank and adaptive eight-step sequencer.
// No permission prompts, streams, external media or AudioContext until unlock().
class SoundTrack {
  constructor() {
    this.music = this.fx = true;
    this.mode = 'menu';
    this.ctx = null;
    this.bank = new Map();
    this.active = new Set();
    this.last = new Map();
    this.timer = null;
    this.beat = 0;
    this.hidden = () => typeof document !== 'undefined' && document.hidden;
    this.sync = () => this._sync();
    const skills = { slash:.16, tentacle:.36, arc:.29, spring:.32, scrap:.34, medic:.5, ricochet:.26, dash:.32,
      frost:.33, cinder:.42, howl:.72, steam:.46, block:.28, shatter:.4, overcharge:.7,
      plague:.4, smash:.39, sprint:.37, rend:.34, miasma:.68, hex:1.25, entry:.85,
      signature:.44, chain:.18, mech:1.2, wreck:.6, packShot:.19, packCast:.48, mastery:.58 };
    this.skills = new Set(Object.keys(skills));
    this.throttle = { ui:.05, rifle:.095, heavy:.17, sniper:.25, flame:.34, gas:.4,
      grenade:.32, blast:.23, ignite:.36, trap:.28, snare:.21,
      death:.14, pickup:.11, turn:.19, bite:.12, breach:.2, radio:.8, wave:.8, ready:.6,
      frenzy:.4, golem:.24, wither:.3, virusJump:.5, win:1.2, loss:1.2, upgrade:.25, ...skills };
  }
  configure({music,fx} = {}) {
    if (typeof music === 'boolean') this.music = music;
    if (typeof fx === 'boolean') this.fx = fx;
    this._sync();
  }
  scene(mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    if (mode === 'hidden') { this._sync(); return; }
    this._stopScore();
    if (mode === 'pause' || mode === 'end' || mode === 'menu') {
      this._stop(v => !v.music && v.name !== 'ui' && v.name !== 'win' && v.name !== 'loss');
    }
    this._sync();
  }
  unlock() {
    if ((!this.music && !this.fx) || this.hidden() || this.mode === 'hidden') return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        const c = this.ctx = new AC({latencyHint:'interactive'});
        this.master = c.createGain();
        this.master.gain.value = .65;
        this.master.connect(c.destination);
        // The incoming grenade alert bypasses this bus. A short dip beneath
        // the two notes keeps them distinct from ability cues and gunfire.
        this.battleMix = c.createGain();
        this.battleMix.connect(this.master);
        document.addEventListener('visibilitychange', this.sync);
      } catch (_) { this.ctx = null; return; }
    }
    this._sync();
  }
  _sync() {
    const c = this.ctx;
    if (!c) return;
    if (this.hidden() || this.mode === 'hidden' || (!this.music && !this.fx)) {
      this._stop(() => true, true);
      this._stopScore();
      this.last.clear();
      this.master.gain.cancelScheduledValues(c.currentTime);
      this.master.gain.setValueAtTime(0,c.currentTime);
      if (!this.silent) c.suspend().catch(() => {});
      this.silent = true;
      return;
    }
    if (this.silent) this.master.gain.setTargetAtTime(.65, c.currentTime, .008);
    this.silent = false;
    if (c.state !== 'running') c.resume().catch(() => {});
    if (!this.fx) this._stop(v => !v.music);
    if (!this.music || !['menu','plan','battle'].includes(this.mode)) this._stopScore();
    else if (!this.timer) {
      this.next = c.currentTime + .06;
      this.beat = 0;
      this._schedule();
      this.timer = setInterval(() => this._schedule(), 110);
    }
  }
  _stop(filter, immediately = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const v of this.active) {
      if (!filter(v)) continue;
      if (immediately) {
        v.source.stop(t);
        v.gain.disconnect();
      } else {
        v.gain.gain.setTargetAtTime(0,t,.009);
        v.source.stop(t+.045);
      }
      this.active.delete(v);
    }
  }
  _stopScore() {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    this._stop(v => v.music);
  }
  destroy() {
    this._stop(() => true,true);
    this._stopScore();
    if (!this.ctx) return;
    document.removeEventListener('visibilitychange',this.sync);
    this.ctx.close().catch(() => {});
    this.ctx = null;
    this.bank.clear();
    this.last.clear();
  }

  play(name, pan = 0, event) {
    if (!this.ctx || !this.fx || this.silent || this.hidden() ||
        !Object.prototype.hasOwnProperty.call(this.throttle,name)) return;
    const t = this.ctx.currentTime;
    const chain = name === 'chain';
    const count = chain && Number.isFinite(event?.n) ? Math.floor(event.n) : 3;
    const climb = chain ? 2**([0,2,3,5,7,10,12][Math.max(0,Math.min(6,count-3))]/12) : 1;
    if (this.last.has(name) && t - this.last.get(name) < this.throttle[name]) {
      // One cloud can turn a squad in one frame. Raise the current chord
      // to the best chain in the burst without piling up identical attacks.
      if (chain) for (const v of this.active) if (v.name === 'chain') {
        const pitch = v.source.playbackRate;
        if (pitch.value < climb) pitch.value = climb;
      }
      return;
    }
    // Preserve headroom for danger cues even during a crowded firefight.
    const danger = name === 'grenade' || name === 'blast' || name === 'mech' || name === 'wreck';
    const skill = this.skills.has(name);
    const combat = danger || skill || ['rifle','heavy','sniper','flame','ignite','trap','snare','death','bite','turn','pickup','breach'].includes(name);
    if (combat && this.mode === 'pause') return;
    let voices = 0;
    for (const v of this.active) if (!v.music) ++voices;
    if (name !== 'grenade' && voices >= (danger ? 13 : chain ? 11 : skill ? 10 : combat ? 8 : 11)) return;
    if (name === 'grenade') {
      const bus = this.battleMix.gain;
      bus.cancelScheduledValues(t);
      bus.setTargetAtTime(.53,t,.012);
      bus.setTargetAtTime(1,t+.3,.064);
    }
    this.last.set(name,t);
    const level = danger ? 1/Math.sqrt(1 + voices*.19) : combat ? 1/Math.sqrt(1 + voices*.55) : 1;
    if (chain) return this._voice(name,t,level,climb,0,false);
    if (name==='packShot'||name==='packCast'||name==='mastery'){
      // Shared buffers keep memory constant even when a merc collects a
      // full arsenal. One short cue covers a multi-target activation.
      const pitch={rail:.78,scatter:.63,tesla:1.27,cryo:1.57,mortar:.52,laser:1.12,
        pulse:.71,repair:1.18,barrier:.93,haste:1.42,disrupt:.8,siphon:.64};
      return this._voice(name,t,level*.8,pitch[event?.id]??(event?.side==='zombie' ? .69 : 1),pan,false);
    }
    if (name === 'signature') {
      // One cached sound per side. Heavier classes play lower in the scale.
      const key = {heavy:-7,grenadier:-5,flame:-2,rifle:0,medic:3,sniper:5,scout:7}[event?.kind] ?? 0;
      const rate = 2**((key + (event?.elite ? 5 : 0))/12);
      return this._voice(event?.side === 'zombie' ? 'signatureZ' : name,t,level,rate,pan,false);
    }
    const rate = combat && name !== 'grenade' ? .93 + Math.random()*.14 : 1;
    // Every entry fires on the same tick. Play one centred salvo, so the
    // first door in the list doesn't imply a single direction of attack.
    this._voice(name,t,level,rate,name === 'entry' ? 0 : pan,false);
  }
  _voice(name,time,volume,rate,pan,music) {
    const c = this.ctx;
    const warning = name === 'grenade';
    if (!c || this.active.size >= (warning ? 25 : 24)) return;
    if (!this.bank.has(name)) this.bank.set(name,this._render(name));
    const source = c.createBufferSource(), gain = c.createGain();
    source.buffer = this.bank.get(name);
    source.playbackRate.value = rate;
    gain.gain.value = volume;
    source.connect(gain);
    const output = warning ? this.master : this.battleMix;
    if (Number.isFinite(pan) && pan && c.createStereoPanner) {
      const panner = c.createStereoPanner();
      panner.pan.value = Math.max(-.75,Math.min(.75,pan*.68));
      gain.connect(panner); panner.connect(output);
    } else gain.connect(output);
    const voice = {name,source,gain,music};
    this.active.add(voice);
    source.onended = () => {
      source.disconnect(); gain.disconnect();
      this.active.delete(voice);
    };
    source.start(Math.max(c.currentTime,time));
  }

  _schedule() {
    const now = this.ctx.currentTime;
    const battle = this.mode === 'battle', menu = this.mode === 'menu';
    const eighth = 30 / (battle ? 112 : menu ? 78 : 90);
    if (this.next < now-.03) this.next = now+.02; // never replay a backlog
    const note = (name,gain,semitones=0,pan=0,offset=0) =>
      this._voice(name,this.next+offset*eighth,gain,2**(semitones/12),pan,true);
    while (this.next < now+.24) {
      const s = this.beat % 8, bar = Math.floor(this.beat/8) % 16;
      const root = [0,0,-2,-2,0,0,3,1,0,0,-2,-2,-5,-5,1,1][bar];
      if (!s) note('fog',menu ? .85 : .68,root,bar%2 ? .24 : -.24);
      if (!s || (s === 4 && !menu) || (battle && (s === 3 || (s === 7 && bar%2)))) {
        note('pulse',s === 0 ? .92 : .55,root + (s === 3 ? 7 : 0));
      }
      if (battle) {
        if (s === 0 || s === 5 || (s === 7 && bar%4 === 3)) note('kick',s ? .72 : 1);
        if (s === 4) note('steel',.8,bar%3,.2);
        if (s%2) note('tick',s === 7 ? .65 : .34,s === 3 ? 4 : 0,s < 4 ? -.5 : .5);
        if (s === 6 && bar%2) note('tick',.25,7,-.38,.5);
      } else if (!menu && (s === 2 || s === 6)) note('tick',.35,0,.4);
      if (s === 2 && (bar%4 === 1 || bar%4 === 3)) {
        const pitch = [7,3,10,8,7,0,3,1][bar>>1];
        note('glass',battle ? .42 : .78,pitch,-.48);
        note('glass',.28,pitch,.56,1.5);
      }
      this.beat++;
      this.next += eighth;
    }
  }

  // Render each mono sample once. A cached cue needs one source per play,
  // irrespective of the number of transients, echoes and harmonics in it.
  _render(name) {
    const sr = 24000, tau = Math.PI*2;
    const mix = new Float32Array(4*sr);
    let length = 0, seed = 0x17163;
    // Tone and band-pass noise share a transient/decay envelope. The pitch
    // glides exponentially. FM ratio and depth add mechanical overtones.
    const layer = (start,len,amp,a,b,attack,decay,ratio,depth,q) => {
      const from = Math.round(start*sr), n = Math.round(len*sr);
      length = Math.max(length,from+n);
      const step = Math.exp(Math.log(b/a)/n), on = Math.max(1,attack*sr);
      let phase = 0, delta = a*tau/sr, env = amp, fall = Math.exp(-decay/n);
      const alpha = q ? Math.sin(delta)/(2*q) : 0;
      const inv = 1/(1+alpha), k = alpha*inv, c = 2*Math.cos(delta)*inv, d = (1-alpha)*inv;
      let x1=0,x2=0,y1=0,y2=0;
      for (let i=0; i<n; ++i) {
        let sample;
        if (q) {
          seed ^= seed<<13; seed ^= seed>>>17; seed ^= seed<<5;
          const x = seed/2147483648;
          sample = k*(x-x2) + c*y1 - d*y2;
          x2=x1; x1=x; y2=y1; y1=sample;
        } else {
          sample = Math.sin(phase+(depth ? depth*Math.sin(phase*ratio) : 0));
          phase += delta; delta *= step;
        }
        mix[from+i] += sample*env*Math.min(1,i/on,(n-i)/(n*.18));
        env *= fall;
      }
    };
    const tone = (t,l,v,a,b=a,att=.003,dec=4,ratio=0,depth=0) =>
      layer(t,l,v,a,b,att,dec,ratio,depth,0);
    const hiss = (t,l,v,f,q=.75,att=.002,dec=4) =>
      layer(t,l,v,f,f,att,dec,0,0,q);
    const chime = (t,f,v,l=.32) => {
      tone(t,l,v,f,f,.004,4,2.012,.28);
      tone(t,l*.67,v*.32,f*2.99);
    };
    switch(name) {
      case 'fog':
        tone(0,3.52,.072,73.42,73.35,.41,.7,2,.46);
        tone(.07,3.25,.046,110.4,109.9,.55,1,2,.28);
        tone(.37,3,.022,147.4,146.4,.63,.45);
        hiss(0,3.42,.046,400,1,.57,.95);
        break;
      case 'pulse':
        tone(0,.51,.16,74.7,72.9,.008,3.8,1,.52);
        tone(0,.41,.057,149,146,.008,4,2,.55);
        hiss(0,.08,.055,920);
        break;
      case 'kick':
        tone(0,.17,.17,164,42,.002,4); tone(.025,.34,.16,62,45);
        hiss(0,.036,.12,1400);
        break;
      case 'steel':
        hiss(0,.21,.22,1260); tone(.002,.15,.09,211,161,.002,4,2.51,1.1);
        hiss(.045,.3,.06,3200);
        break;
      case 'tick':
        hiss(0,.08,.15,5300,1); tone(0,.06,.034,3700,3400);
        break;
      case 'glass':
        tone(0,1.97,.055,293.66,293.3,.067,3.7,3.01,.3);
        tone(.03,1.32,.022,880.3,879,.03,4);
        break;
      case 'ui':
        tone(0,.062,.095,790,570); hiss(0,.046,.16,2700);
        break;
      case 'gas':
        hiss(0,.21,.46,860); tone(0,.29,.21,164,48);
        hiss(.028,1.24,.33,2700,.57,.08,2.2);
        hiss(.065,1.85,.45,590,.52,.21,2.1);
        hiss(.28,1.4,.15,3700,.8,.32,2.5);
        break;
      case 'bite':
        hiss(0,.078,.47,1120); hiss(.039,.082,.31,2610);
        tone(0,.14,.24,208,70,.002,4,2.71,1.15);
        break;
      case 'turn':
        tone(0,.43,.14,151,59,.024,2.8,1.49,1.4);
        tone(0,.38,.08,289,128,.035,3,1.97,.88);
        hiss(.016,.54,.57,530,1.22,.019,3.2);
        break;
      case 'chain':
        // D minor arpeggio above the conversion growl. Keep the top note
        // below the grenade warning even at the highest streak pitch.
        chime(0,293.66,.132,.17);
        chime(.046,349.23,.126,.19);
        chime(.089,440,.148,.26);
        tone(.096,.237,.071,222,220,.009,3.5,1.99,.29);
        break;
      case 'packShot':
        hiss(0,.08,.23,1980,.94);
        tone(.002,.127,.14,980,117,.003,3.6,1.53,.72);
        tone(.031,.14,.07,258,66,.004,3.5,2.1,.52);
        break;
      case 'packCast':
        tone(0,.27,.14,231,683,.019,2.25,1.99,.49);
        hiss(.035,.185,.12,2360,1.14);
        chime(.12,782,.12,.11);
        break;
      case 'mastery':
        hiss(0,.24,.17,840,.9);
        tone(0,.24,.2,191,55,.008,3.3,1.35,.95);
        tone(.059,.28,.11,246,488,.02,2.5,1.5,.4);
        tone(.132,.3,.085,731,715,.008,3,1.9,.25);
        break;
      case 'signature':
        // A ratcheting latch resolving into a short metallic ring.
        for (const t of [0,.037,.062]) hiss(t,.054,.21,2040+t*9100,1.32);
        tone(0,.103,.119,392,230,.002,3,2.36,.91);
        tone(.068,.148,.106,594,587,.003,3.5,2.02,.46);
        break;
      case 'signatureZ':
        // Invert the latch into a rising rasp and a pair of wet pops.
        tone(0,.168,.139,143,347,.018,2.3,1.66,1.41);
        hiss(.012,.179,.23,827,1.11,.03,3);
        tone(.075,.087,.116,461,179,.002,3.2,1.73,.82);
        tone(.118,.105,.126,312,101,.002,3,1.51,1.09);
        break;
      case 'rifle':
      case 'heavy':
      case 'sniper': {
        const heavy = name === 'heavy', sniper = name === 'sniper';
        const tail = heavy ? .46 : sniper ? .33 : .19;
        hiss(0,.052,.55,sniper ? 4030 : 2460);
        hiss(.003,tail,.67,heavy ? 425 : 830,.56);
        tone(0,tail,.34,heavy ? 128 : 204,heavy ? 42 : 57);
        if (sniper) {
          tone(.008,.16,.088,1510,450);
          hiss(.124,.29,.28,890); hiss(.246,.29,.14,700);
        } else hiss(.057,.09,.17,2380,1.6);
        break;
      }
      case 'trap':
        // Hinged plates unfolding, then a high latch click.
        hiss(0,.055,.24,3190,1.2); tone(.002,.089,.113,521,243,.001,4,2.43,.9);
        hiss(.081,.058,.29,2090,.78); tone(.081,.104,.1,794,667,.002,4,2.61,.72);
        break;
      case 'snare':
        hiss(0,.09,.46,3290,.78); tone(0,.195,.205,330,93,.001,3.8,2.57,1.6);
        for (let i=0;i<3;i++) tone(.024+i*.037,.081,.077,1380-i*212,713-i*112,.001,2.7,1.93,.69);
        hiss(.042,.28,.18,1880,1.6);
        break;
      case 'grenade':
        // Pin snap and an urgent two-note warning. Only the simulation fires
        // 'blast' so the fuse follows pause, resume and game speed changes.
        hiss(0,.067,.38,2900,.96); tone(.001,.066,.112,610,390,.001,4,2.45,1.12);
        tone(.013,.35,.061,1970,526,.026,2.5);
        tone(.04,.105,.168,1047,1052,.004,1.65,2,.25);
        tone(.169,.16,.173,1397,1404,.004,1.74,2,.27);
        break;
      case 'blast':
        hiss(0,.081,.55,2480,.66,.001,4.3);
        tone(.002,.33,.32,178,45,.003,3.9,1.3,.73);
        hiss(.009,.54,.75,357,.51,.018,3.25);
        tone(.046,.48,.15,85,34,.016,3.7);
        hiss(.13,.56,.27,610,.66,.04,3.4);
        for (let i=0;i<4;i++) hiss(.094+i*.061,.114,.16-i*.023,3130-i*393,1.45);
        break;
      case 'flame':
        hiss(0,.63,.61,420,.54,.032,2.1); hiss(.017,.54,.24,2060,.6,.063,2.2);
        tone(0,.37,.16,105,41,.014,3,1.5,1.6);
        hiss(.002,.081,.21,2660,.91);
        break;
      case 'ignite':
        hiss(0,.31,.37,740,.51,.014,2.5);
        hiss(.02,.32,.21,2440,.89,.018,2.2);
        for (const t of [.012,.076,.119,.211]) hiss(t,.039,.24,3750-t*5000,1.27,.001,4);
        break;
      case 'arc':
        // Three accelerating snaps trace successive electric jumps.
        for (const [i,t] of [0,.074,.119].entries()) {
          hiss(t,.061,.31-i*.046,3120+i*660,.94,.001,4);
          tone(t,.086,.139-i*.019,840+i*270,168+i*83,.001,3.4,2.81,1.72);
        }
        break;
      case 'slash':
        hiss(0,.126,.32,3540,.85,.028,2.2);
        tone(.037,.119,.066,1870,1110,.002,3.8);
        hiss(.049,.08,.27,1300,.7,.004,4);
        break;
      case 'tentacle':
        hiss(0,.115,.33,1450,.95,.011,1.2);
        tone(.05,.21,.19,289,69,.014,2.7);
        hiss(.09,.22,.29,514,.8,.044,2.4);
        break;
      case 'spring':
        hiss(0,.16,.4,612,.75,.041,1.75);
        hiss(.021,.146,.28,2380,.93,.056,1.6);
        tone(0,.121,.102,224,648,.029,1.7,1.76,.43);
        tone(.09,.143,.18,156,54,.003,3.7);
        break;
      case 'scrap':
        // Relay snaps shut and a reversing chirp signals the side change.
        hiss(0,.06,.27,2260); tone(0,.09,.13,534,278,.002,3,2.4,.79);
        tone(.036,.11,.092,902,366,.004,1.8,2,.39);
        tone(.127,.155,.125,366,1110,.006,2.1,2,.39);
        chime(.24,855,.082,.155);
        break;
      case 'medic':
        tone(0,.27,.105,369,392,.016,2.9);
        chime(.073,493.88,.088,.23);chime(.144,587.33,.078,.27);
        break;
      case 'ricochet':
        hiss(0,.046,.29,3650,1.6,.001,3.5);
        tone(0,.087,.112,2117,2876,.002,4,1.72,.75);
        tone(.024,.166,.08,2608,594,.005,3,1.33,.23);
        break;
      case 'dash':
        for (const t of [0,.09]) {
          hiss(t,.126,.26,1420,.7,.016,2.5);
          tone(t,.113,.098,536,119,.009,2.7,1.95,.84);
        }
        break;
      case 'frost':
        hiss(0,.29,.15,5010,.78,.021,2.4);
        chime(.008,1568,.062,.294);chime(.062,1975,.058,.23);
        tone(.025,.199,.068,756,752,.033,2.5,2.07,.35);
        break;
      case 'cinder':
        tone(0,.23,.189,235,53,.003,3.6,1.32,.69);
        hiss(0,.33,.46,565,.48,.014,2.9);
        for (const t of [.05,.117,.152,.234]) hiss(t,.049,.21,3820-4200*t,1.21,.001,4);
        break;
      case 'howl':
        // A rising throat growl opens into a descending, detuned pair.
        tone(0,.2,.127,117,283,.041,.76,1.11,1.63);
        tone(.167,.476,.106,282,121,.016,2.2,1.14,1.25);
        tone(.161,.433,.079,423,174,.027,2.5,1.94,.64);
        hiss(.019,.58,.25,668,1.47,.158,1.35);
        break;
      case 'steam':
        hiss(0,.33,.36,3126,.65,.009,2.8);
        hiss(.036,.43,.31,1390,.64,.056,2.6);
        hiss(.118,.32,.27,622,.7,.065,2.7);
        break;
      case 'block':
        hiss(0,.048,.31,1770);
        tone(0,.235,.154,298,267,.002,3.7,2.64,1.07);
        tone(.009,.26,.083,822,798,.002,3.8,1.414,.62);
        break;
      case 'shatter':
        hiss(0,.117,.36,2680,.85,.001,4);
        tone(0,.24,.145,353,72,.002,4,2.68,1.38);
        [2530,1827,3624,2136,3117].forEach((f,i) => {
          tone(.017+i*.032,.15,.068-i*.008,f,f*.91,.001,3.4,1.51,.75);
        });
        break;
      case 'overcharge':
        tone(0,.215,.124,87,588,.037,1.2,2.12,1.36);
        tone(.162,.37,.169,352,62,.004,3.2,2.77,.91);
        for (const t of [.136,.176,.263,.339]) {
          hiss(t,.08,.256,3060,.98,.001,3.3);
          tone(t,.095,.064,749,214,.002,3.5,2.89,1.81);
        }
        break;
      case 'plague':
        // Wet rupture and smaller rising pops, distinct from a grenade.
        hiss(0,.098,.39,1320,.62);
        tone(.004,.264,.207,319,62,.004,3.5,1.36,1.09);
        hiss(.018,.504,.295,729,.47,.035,2.6);
        for (const [i,t] of [.045,.09,.16,.269,.357].entries()) {
          const f = [206,347,249,481,312][i];
          tone(t,.088,.128-i*.014,f,2.66*f,.006,2.7,1.93,.49);
        }
        break;
      case 'smash':
        // Keep a midrange knock above the low thump for handheld speakers.
        tone(0,.24,.24,213,51,.003,3.8,1.71,.92);
        tone(.017,.329,.146,96,54,.01,3.8);
        hiss(.003,.19,.46,773,.6);
        for (const t of [.052,.085,.14,.203]) hiss(t,.1,.19-t*.46,2210-t*4280,1.19);
        break;
      case 'sprint':
        hiss(0,.199,.17,2060,1.1,.076,1.46);
        for (const [i,t] of [0,.078,.13].entries()) {
          hiss(t,.065,.216,962+i*521,.78);
          tone(t,.074,.112-i*.014,197+i*64,78+i*26,.002,3.5,1.71,.78);
        }
        break;
      case 'rend':
        for (const t of [0,.061]) {
          hiss(t,.114,.312,3450-t*16300,.91,.018,2.33);
          tone(t,.123,.082,1068-t*3200,191,.013,2.8,2.75,1.51);
        }
        tone(.088,.137,.138,232,88,.003,3,1.6,1.25);
        break;
      case 'miasma':
        hiss(0,.37,.226,588,.71,.057,2.3);
        tone(0,.297,.092,123,234,.033,2.2,2.13,1.8);
        tone(.096,.316,.064,391,191,.046,2.4,2.01,.34);
        hiss(.111,.328,.119,2477,1.36,.037,2.2);
        break;
      case 'hex':
        // Invert the medic's ascending tones into a drifting minor lament.
        tone(0,.502,.077,587,534,.051,2.6,2,.49);
        tone(.089,.478,.068,466,442,.037,2.4,1.97,.53);
        tone(.171,.498,.091,392,303,.04,2.5,2.03,.6);
        hiss(.013,.642,.143,1123,1.29,.149,1.6);
        break;
      case 'death':
        hiss(0,.32,.39,415); tone(.005,.23,.21,153,38,.004,3.5,1.3,.66);
        hiss(.07,.16,.18,1540);
        break;
      case 'pickup': chime(0,660,.102,.17); chime(.052,990,.092,.25); break;
      case 'breach':
        hiss(0,.58,.66,540,.51); tone(0,.45,.28,126,39);
        for (let i=0;i<5;i++) {
          hiss(.033+i*.044,.19,.2,2780-i*360);
          tone(.03+i*.044,.16,.062,570-i*55,430-i*49,.003,4,2.34,1.43);
        }
        break;
      case 'radio':
        hiss(0,.46,.23,2120,1.1,.016,1.6);
        for (const t of [.04,.24,.44]) tone(t,.146,.137,740,735,.006,1.2,2,.24);
        break;
      case 'entry':
        // Four gate latches share a single voice underneath the wave horn.
        for (const [i,t] of [0,.047,.099,.141].entries()) {
          hiss(t,.064,.225,2370-i*260,1.17);
          tone(t,.124,.094,442-i*43,281-i*26,.002,3.9,2.43,1.06);
        }
        hiss(.05,.236,.19,1046,.76,.049,2.4);
        break;
      case 'mech':
        // Two clamps seat, then the core spins up and the lock engages.
        tone(0,.84,.38,156,34,.003,3.6,1.7,.84);
        for(const t of [0,.135]){
          hiss(t,.19,.34,1120,.87);
          tone(t,.28,.15,330,82,.003,4,2.33,1.5);
        }
        tone(.18,1.24,.135,63,368,.27,1.3,1.48,.56);
        tone(1.05,.34,.11,730,727,.008,3,2,.6);
        hiss(1.08,.39,.24,1630);
        break;
      case 'wreck':
        hiss(0,.77,.55,534,.67);
        tone(.01,.85,.32,148,34,.009,3.1,2,.93);
        tone(.04,.68,.13,672,63,.009,3,2.67,1.8);
        for(const t of [.19,.31,.54])hiss(t,.18,.23,2900-2200*t,1.14);
        chime(.62,554,.18,.18);chime(.76,831,.23,.19);
        break;
      case 'wave':
        tone(0,.77,.172,220,137,.04,2.2,1,.96);
        tone(.13,.91,.144,165,104,.05,2.3,2,.66);
        hiss(.03,.75,.36,810,1.1,.07,2.4);
        break;
      case 'golem':
        hiss(0,.4,.28,803);
        tone(.01,.6,.31,152,42,.01,3,1.7,1.4);
        tone(.2,.44,.25,129,44);
        break;
      case 'wither':
      case 'virusJump':
        hiss(0,.3,.19,2840,1.9);
        tone(.04,.29,.11,556,88,.04,3,2.3,1.1);
        break;
      case 'frenzy':
        tone(0,.5,.135,78,292,.038,1.65,2,.71);
        hiss(0,.52,.45,1180,.67,.14,1.8);
        tone(.31,.37,.19,161,61);
        break;
      case 'ready': chime(0,880,.075); break;
      case 'upgrade':
        [440,587,880].forEach((f,i) => chime(i*.069,f,.14,.48));
        break;
      case 'win':
        [293.66,440,523.25,587.33,880].forEach((f,i) => chime(i*.134,f,.15,.9));
        tone(.397,1.46,.144,146.83,146.83,.073,2,2,.38);
        break;
      case 'loss':
        [220,196,146.83,138.59].forEach((f,i) =>
          tone(i*.195,1,.135,f,f*.99,.032,3,2,.44));
        hiss(.57,1.5,.3,362,.56,.16,2.7);
        break;
    }
    const output = this.ctx.createBuffer(1,length,sr);
    output.getChannelData(0).set(mix.subarray(0,length));
    return output;
  }
}
