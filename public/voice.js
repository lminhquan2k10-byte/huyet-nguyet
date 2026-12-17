const stop = (stream) => stream?.getTracks().forEach((track) => track.stop());

function monitor(ctx, stream) {
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  const data = new Uint8Array(analyser.fftSize);
  source.connect(analyser);
  return {
    analyser,
    level() {
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (const x of data) sum += ((x - 128) / 128) ** 2;
      return Math.min(1, Math.max(0, (Math.sqrt(sum / data.length) - .015) * 8));
    },
    close() { source.disconnect(); analyser.disconnect(); },
  };
}

export class Voice {
  constructor(rpc, sound, changed) {
    this.rpc = rpc;
    this.sound = sound;
    this.changed = changed;
    this.links = new Map();
    this.prefs = new Map();
    this.holds = new Set();
    this.ticket = 0;
    this.enabled = false;
    this.busy = false;
    this.ptt = true;
  }

  async enter(mic) {
    if (this.enabled || this.busy) return;
    if (!globalThis.RTCPeerConnection) throw new Error("NO_WEBRTC");
    if (mic && !navigator.mediaDevices?.getUserMedia) throw new Error("MIC_NEEDS_HTTPS");
    const ticket = ++this.ticket;
    this.busy = true;
    this.changed();
    try {
      await this.sound.unlock();
      if (ticket !== this.ticket) return;
      const stream = mic ? await navigator.mediaDevices.getUserMedia({
        video:false, audio:{ echoCancellation:true, noiseSuppression:true, autoGainControl:true },
      }) : null;
      if (ticket !== this.ticket) { stop(stream); return; }
      this.input = stream;
      this.track = stream?.getAudioTracks()[0] ?? null;
      if (this.track) {
        this.track.enabled = false;
        this.localMeter = monitor(this.sound.ctx, stream);
        this.track.addEventListener("ended", () => {
          if (ticket === this.ticket) this.exit();
        }, { once:true });
      }
      this.enabled = true;
      await this.rpc("voice:set", { enabled:true });
    } catch (e) {
      if (ticket !== this.ticket) return;
      this.exit();
      throw e;
    } finally {
      if (ticket === this.ticket) { this.busy = false; this.changed(); }
    }
  }

  exit(notify = true) {
    const wasEnabled = this.enabled;
    this.ticket++;
    this.enabled = this.busy = false;
    this.holds.clear();
    this.state = null;
    this.closeLinks();
    this.ice = null;
    stop(this.input);
    this.localMeter?.close();
    this.input = this.track = this.localMeter = null;
    if (notify && wasEnabled) this.rpc("voice:set", { enabled:false }).catch(() => {});
    this.changed();
  }

  closeLinks() {
    for (const l of this.links.values()) {
      l.pc?.close();
      l.meter?.close();
      l.gain?.disconnect();
    }
    this.links.clear();
  }

  gate() {
    if (this.track) this.track.enabled = Boolean(this.enabled && this.state?.send &&
      !document.hidden && document.hasFocus() && (!this.ptt || this.holds.size));
  }

  hold(key, down) {
    if (down && this.ptt && this.state?.send && this.track) this.holds.add(key);
    else this.holds.delete(key);
    this.gate();
  }

  release() { this.holds.clear(); this.gate(); }

  readLevel(id) {
    if (id === this.id) return this.track?.enabled ? this.localMeter?.level() ?? 0 : 0;
    const l = this.links.get(id);
    return l?.gain?.gain.value > .001 ? l.meter?.level() ?? 0 : 0;
  }

  adjust(id, patch = {}) {
    const pref = { volume:1, muted:false, ...this.prefs.get(id), ...patch };
    this.prefs.set(id,pref);
    const gain=this.links.get(id)?.gain;
    if(gain) gain.gain.setTargetAtTime(pref.muted ? 0 : pref.volume,this.sound.ctx.currentTime,.025);
    return pref;
  }

  update(state, id) {
    if (!this.enabled || this.state?.epoch === state.epoch) return;
    this.id = id;
    this.closeLinks();
    this.state = state;
    this.release();
    for (const peer of state.peers) {
      const l = { id:peer.id, remoteSend:peer.send, state, offerer:id < peer.id, pending:[] };
      this.links.set(peer.id,l);
      l.tail = this.open(l).catch(() => this.failed(l));
    }
    this.changed();
  }

  live(l) {
    return this.enabled && this.state === l.state && this.links.get(l.id) === l;
  }

  async config() {
    if (!this.ice || this.ice.expires <= Date.now()) {
      const entry = { expires:Infinity };
      entry.result = this.rpc("voice:ice").then(({ iceServers, expiresAt }) => {
        entry.expires = expiresAt ? expiresAt - 30_000 : Date.now() + 20*60_000;
        return { iceServers };
      }).catch((e) => { if(this.ice===entry) this.ice=null; throw e; });
      this.ice = entry;
    }
    return this.ice.result;
  }

  direction(l) {
    return l.state.send ? (l.remoteSend ? "sendrecv" : "sendonly") : (l.remoteSend ? "recvonly" : "inactive");
  }

  emit(l, fields) {
    if (this.live(l)) this.rpc("rtc:signal", {
      matchId:l.state.matchId, epoch:l.state.epoch, to:l.id, ...fields,
    }).catch(() => {});
  }

  failed(l) {
    if (!this.live(l) || l.failed) return;
    l.failed = true;
    l.pc?.close();
    l.meter?.close();
    l.gain?.disconnect();
    l.meter = l.gain = null;
    this.changed();
  }

  async open(l) {
    const config = await this.config();
    if (!this.live(l)) return;
    const pc = l.pc = new RTCPeerConnection(config);
    pc.onicecandidate = ({candidate}) => this.emit(l,{candidate:candidate?.toJSON() ?? null});
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed") this.failed(l);
      else if (this.live(l) && pc.connectionState === "connected") this.changed();
    };
    pc.ontrack = ({track}) => {
      if (!this.live(l) || !l.remoteSend || track.kind !== "audio" || l.meter) return;
      const ctx = this.sound.ctx;
      l.meter = monitor(ctx,new MediaStream([track]));
      l.gain = ctx.createGain();
      l.gain.gain.value = 0;
      l.meter.analyser.connect(l.gain).connect(this.sound.buses.voice);
      this.adjust(l.id);
    };
    if (l.offerer) {
      const tx = pc.addTransceiver("audio",{direction:this.direction(l)});
      if(l.state.send && this.track) await tx.sender.replaceTrack(this.track);
      if(!this.live(l)) return;
      await pc.setLocalDescription(await pc.createOffer());
      this.emit(l,{description:{type:pc.localDescription.type,sdp:pc.localDescription.sdp}});
    }
  }

  signal(packet) {
    const l = this.links.get(packet.from);
    if (!l || packet.matchId!==l.state.matchId || packet.epoch!==l.state.epoch) return;
    l.tail = l.tail.then(async () => {
      if (!this.live(l) || l.failed || !l.pc) return;
      const pc=l.pc;
      if (packet.description) {
        const d=packet.description;
        if (pc.remoteDescription || d.type!==(l.offerer?"answer":"offer")) return;
        await pc.setRemoteDescription(d);
        if (!this.live(l)) return;
        if (!l.offerer) {
          const txs=pc.getTransceivers();
          if (txs.length!==1 || txs[0].receiver.track.kind!=="audio") throw new Error("INVALID_AUDIO_OFFER");
          txs[0].direction=this.direction(l);
          if(l.state.send && this.track) await txs[0].sender.replaceTrack(this.track);
          if(!this.live(l)) return;
          await pc.setLocalDescription(await pc.createAnswer());
          this.emit(l,{description:{type:pc.localDescription.type,sdp:pc.localDescription.sdp}});
        }
        for(const c of l.pending.splice(0)) await pc.addIceCandidate(c).catch(() => {});
      } else if (Object.hasOwn(packet,"candidate")) {
        if (pc.remoteDescription) await pc.addIceCandidate(packet.candidate).catch(() => {});
        else if (l.pending.length<128) l.pending.push(packet.candidate);
      }
    }).catch(() => this.failed(l));
  }
}