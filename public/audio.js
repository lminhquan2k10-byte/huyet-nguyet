const midi = (n) => 440 * 2 ** ((n - 69) / 12);
const unit = (n) => Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
const roles = (
  "villager seer apprentice aura detective guard hunter witch mayor elder cupid watcher priest medium judge " +
  "smith peace_flute sleepwalker knight jailer scapegoat spirit drunk exorcist messenger tracker wolf alpha " +
  "wolf_seer wolf_mage wolf_shadow wolf_rage wolf_mimic wolf_young wolf_nightmare wolf_silence wolf_puppet " +
  "wolf_hidden sorcerer minion jester headhunter serial arsonist vampire doppel necromancer bomber cannibal fallen_angel"
).split(" ");

export class SoundEngine {
  constructor(settings = {}) {
    this.level = { bgm: .33, sfx: .55, voice: .8, ...settings };
    this.muted = settings.muted === true;
    this.theme = "lobby";
    this.seconds = Infinity;
    this.ctx = null;
  }

  async unlock() {
    if (!this.ctx) {
      const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (typeof Context !== "function") throw new Error("NO_AUDIO_CONTEXT");
      const c = this.ctx = new Context();
      this.master = c.createGain();
      const limiter = c.createDynamicsCompressor();
      limiter.threshold.value = -14;
      this.master.connect(limiter).connect(c.destination);
      this.buses = Object.fromEntries(["bgm", "sfx", "voice"].map((key) => {
        const bus = c.createGain();
        bus.connect(this.master);
        return [key, bus];
      }));
      this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      this.musicAt = 0;
      this.index = 0;
      this.mix();
      setInterval(() => this.music(), 90);
    }
    await this.ctx.resume();
    if (this.ctx.state !== "running") throw new Error("AUDIO_SUSPENDED");
  }

  mix() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.muted ? 0 : .8, t, .025);
    for (const [key, bus] of Object.entries(this.buses)) bus.gain.setTargetAtTime(unit(this.level[key]), t, .025);
  }

  scene(phase) {
    const next = phase === "NIGHT" ? "night" : phase === "DAY_VOTING" ? "vote" :
      ["MORNING_REPORT", "DAY_DISCUSSION", "LAST_WORDS", "EXECUTION"].includes(phase) ? "day" :
      phase === "ENDED" ? "end" : "lobby";
    if (next !== this.theme) {
      this.theme = next;
      this.index = 0;
      this.musicAt = (this.ctx?.currentTime ?? 0) + .06;
    }
  }

  envelope(node, bus, when, dur, amp, attack, filter = null, offset = null) {
    const gain = this.ctx.createGain();
    if (filter) node.connect(filter).connect(gain);
    else node.connect(gain);
    gain.connect(bus);
    gain.gain.setValueAtTime(.0001, when);
    gain.gain.exponentialRampToValueAtTime(Math.max(.001, amp), when + Math.min(attack, dur / 2));
    gain.gain.exponentialRampToValueAtTime(.0001, when + dur);
    node.onended = () => { node.disconnect(); filter?.disconnect(); gain.disconnect(); };
    if (offset === null) node.start(when); else node.start(when, offset);
    node.stop(when + dur + .005);
  }

  tone(bus, t, hz, end, dur, amp, type = "triangle", attack = .01) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(22, hz), t);
    o.frequency.exponentialRampToValueAtTime(Math.max(22, end), t + dur);
    this.envelope(o, bus, t, dur, amp, attack);
  }

  air(bus, t, dur, amp, hz, end = hz, type = "bandpass", q = 1, attack = .014) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(hz, t);
    f.frequency.exponentialRampToValueAtTime(end, t + dur);
    this.envelope(src, bus, t, dur, amp, attack, f, Math.random() * 1.7);
  }

  music() {
    const c = this.ctx;
    const t = c.currentTime;
    if (c.state !== "running" || document.hidden || this.muted) {
      this.musicAt = t + .05;
      return;
    }
    if (this.musicAt < t) this.musicAt = t + .025;
    const b = this.buses.bgm;
    const notes = [45, 52, 57, 60, 48, 55, 57, 64, 41, 48, 53, 57, 40, 47, 56, 59];
    while (this.musicAt < t + .18) {
      const k = this.index++;
      const at = this.musicAt;
      const f = midi(notes[k % notes.length]);
      if (this.theme === "night") {
        this.tone(b, at, 63, 38, .27, .18, "sine");
        this.tone(b, at + .16, 61, 36, .19, .11, "sine");
        if (k % 3 === 0) this.air(b, at, 1.6, .13, 380, 640, "bandpass", 1.7, .46);
        if (k % 8 === 2) {
          this.tone(b, at, 375, 276, .37, .08, "sine", .045);
          this.tone(b, at + .43, 354, 239, .49, .07, "sine", .065);
        }
        this.musicAt += this.seconds <= 10 ? .56 : this.seconds <= 20 ? .83 : 1.24;
      } else if (this.theme === "vote") {
        this.tone(b, at, k % 4 === 0 ? 114 : 84, 40, .22, .21, "sine");
        if (k % 2) this.air(b, at, .11, .15, 920, 280);
        if (k % 4 === 0) this.tone(b, at, f / 2, f / 2, .47, .07);
        this.musicAt += .27;
      } else if (this.theme === "day") {
        this.tone(b, at, f, f, .41, .08, "triangle", .09);
        if (k % 4 === 0) this.tone(b, at, f / 2, f / 2, .9, .095, "sine", .14);
        this.musicAt += k % 4 === 3 ? .57 : .34;
      } else {
        this.tone(b, at, f, f * .998, .39, .09);
        this.tone(b, at, f * 2, f * 2, .16, .035, "sawtooth");
        if (k % 4 === 0) this.tone(b, at, f / 2, f / 2, .64, .08);
        this.musicAt += this.theme === "end" ? .58 : .38;
      }
    }
  }

  tick(seconds) {
    if (!this.ctx || this.ctx.state !== "running" || this.muted) return;
    const t = this.ctx.currentTime + .008;
    const f = (seconds % 2 ? 570 : 730) + (10 - seconds) * 40;
    this.tone(this.buses.sfx, t, f, f * .63, .09, .07 + .011 * (10 - seconds), "triangle");
  }

  play(key, role) {
    if (!this.ctx || this.ctx.state !== "running" || this.muted || document.hidden) return;
    const b = this.buses.sfx, t = this.ctx.currentTime + .012;
    const n = roles.indexOf(role), ratio = n < 0 ? 1 : 2 ** ((n - 24) / 70);
    const p = (f, dur = .22, vol = .12, wave = "triangle", delay = 0, end = f, atk = .008) =>
      this.tone(b, t + delay, f * ratio, end * ratio, dur, vol, wave, atk);
    const noise = (hz, dur, vol, delay = 0, end = hz, type = "bandpass", q = 1, atk = .012) =>
      this.air(b, t + delay, dur, vol, hz * ratio, end * ratio, type, q, atk);
    const notes = (seq, wave = "sine", step = .095) =>
      seq.forEach((f, i) => p(f, .44, .11, wave, step * i, f, .018));
    switch (key) {
      case "crystal_chime": notes([659, 880, 1047, 1319]); break;
      case "dark_chime": notes([392, 466, 554, 311]); break;
      case "village_bell": notes([349, 523, 698], "triangle", .075); break;
      case "casebook":
      case "soft_steps":
      case "sealed_scroll":
        if (key !== "sealed_scroll") {
          noise(250, .12, .24); noise(300, .1, .2, .13);
        }
        noise(key === "soft_steps" ? 840 : 2100, .29, .24, .16, 700);
        break;
      case "holy_shield":
      case "steel_shield":
      case "silver_anvil":
        noise(1700, .12, .28);
        notes(key === "silver_anvil" ? [330, 660, 1320] : [415, 622, 830], "triangle", .035);
        p(140, .2, .16, "sine", 0, 73);
        break;
      case "musket":
        p(270, .07, .11); noise(2600, .065, .23, .075);
        noise(1550, .38, .6, .19, 180, "lowpass"); p(105, .31, .31, "sine", .19, 37);
        break;
      case "bubbling_potion":
        [190, 255, 218, 328, 395].forEach((f,i) => p(f,.12,.2,"sine",i*.078,f*1.56));
        break;
      case "poison_shatter":
        noise(4700, .22, .38, 0, 1400); noise(1950, .52, .2, .08, 4340, "highpass");
        notes([1480, 1661, 2093, 932], "sine", .028);
        break;
      case "gavel":
      case "bounty_stamp":
      case "old_oak":
        p(key === "old_oak" ? 94 : 197, .19, .23, "triangle", 0, 65); noise(920, .13, .23);
        p(112, .13, .15, "sine", .14, 51);
        break;
      case "bamboo_flute": notes([440, 587, 659, 587, 440], "sine", .17); break;
      case "holy_choir":
        [220, 330, 440, 554].forEach((f,i) => p(f,.78,.105,"sine",i*.045,f,.16));
        noise(3300,.24,.17,0,960); break;
      case "ghost_echo":
      case "vampire_chime":
        [294, 277, 247, 196].forEach((f,i) => p(f,.52,.12/(1+i*.24),"sine",i*.15,f*.87,.08));
        break;
      case "prison_slam":
        noise(1180, .33, .45, 0, 120, "lowpass"); p(91,.38,.29,"triangle",0,38);
        [1500, 1820, 1240].forEach((f,i) => p(f,.11,.055,"triangle",.16+i*.065,f*.76));
        break;
      case "wolf_howl":
      case "young_howl":
        p(key === "young_howl" ? 322 : 228, .57, .21, "triangle", 0, 408, .07);
        p(406, .64, .14, "sine", .39, 211, .06); noise(460,.4,.11,0,810); break;
      case "claw_slash":
        noise(3300,.19,.44,0,460); noise(2500,.22,.28,.11,380); p(121,.31,.19,"triangle",.11,40);
        break;
      case "alpha_shift":
        p(110,.64,.21,"sawtooth",0,40,.07); p(74,.48,.16,"triangle",.17,120);
        noise(230,.49,.17,.07,840); break;
      case "shadow_whoosh":
      case "hidden_whisper":
      case "dark_hex":
        noise(380, .63, .29, 0, 1650, "bandpass", 1.7, .2);
        p(key === "dark_hex" ? 261 : 173,.33,.1,"sine",.21,56); break;
      case "blade_sharpen":
        noise(2800,.3,.35,0,4600,"bandpass",3);
        noise(3000,.3,.23,.29,1300,"bandpass",3); p(823,.27,.08,"sine",.33,490); break;
      case "fire_blast":
      case "ember_mark":
        noise(3300,.12,.26,0,6100); noise(730,key === "fire_blast" ? .8 : .28,.32,.1,140,"lowpass");
        p(102,.35,.21,"sine",.13,43); break;
      case "spectral_explosion":
        [580,760,960].forEach((f,i) => p(f,.055,.16,"triangle",i*.075));
        noise(1960,.66,.52,.26,109,"lowpass"); p(115,.55,.31,"sine",.26,33); break;
      case "jester_laugh": notes([494,659,466,698,622,392,415,311],"triangle",.11); break;
      case "heart_strings": notes([392,523,659,784],"sine",.13); break;
      case "mirror_break": noise(4450,.23,.28,0,1050); notes([880,831,622],"triangle",.065); break;
      case "broken_bell": notes([311,277,156],"triangle",.13); break;
      case "crooked_bell": notes([392,554,370],"triangle",.1); break;
      case "lightning": noise(990,.73,.5,0,104,"lowpass"); p(87,.52,.26,"sine",.09,29); break;
      default: p(440);
    }
  }
}
