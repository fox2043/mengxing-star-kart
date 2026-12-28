(() => {
  'use strict';

  // A short original score. Each row is one bar of eighth notes in semitones.
  const phrases = [
    [4, 7, 12, , 11, 7, 4, ], [2, , 7, 9, , 7, 2, ],
    [0, 4, 9, , 7, 4, 0, ], [5, , 4, 5, 9, , 7, ],
    [7, 9, 12, 16, , 14, 12, ], [9, , 5, , 2, 4, 5, ],
    [2, 7, 11, , 14, 11, 7, 9], [12, , 7, , 4, , , ],
    [12, , 9, 7, 4, , 7, ], [7, 11, 14, 11, , 7, , 2],
    [9, , 12, , 16, 14, 12, 9], [5, 9, , 7, 9, 12, , ],
    [4, 2, 4, 7, , 9, 12, 7], [5, 9, 14, , 12, 9, 5, 2],
    [7, , 2, 7, 11, , 14, ], [16, 14, 12, , 7, , , ]
  ];
  const chords = [[0,4,7],[-5,-1,2],[-3,0,4],[-7,-3,0],[0,4,7],[-10,-7,-3],[-5,-1,2],[0,4,7]];
  const arrangements = [
    [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],
    [12,9,2,11,8,5,14,7,0,1,10,3,4,13,6,15],
    [3,4,13,1,11,0,6,7,11,8,5,9,3,12,14,15],
    [10,11,9,8,2,5,14,7,2,3,1,12,10,13,6,15]
  ];
  // The last three tracks have independent 16-bar scores. Chord voicings
  // and melody notes are relative to the same tonic, in semitones.
  const expertScores = [
    { // 极光冰川 — rising glass bells with a high answering phrase.
      bpm:148, tonic:62,
      harmony:[[0,4,7],[-3,0,4],[-7,-3,0],[-5,-1,2],[-8,-5,-1],[-3,0,4],[-10,-7,-3],[-5,-1,2]],
      lead:[
        [7,,12,14,16,,14,12], [9,,4,,7,9,12,],
        [5,9,,12,,9,7,5], [2,,7,11,14,,,],
        [11,7,,4,7,,11,14], [16,,12,,9,12,16,],
        [17,14,,9,5,,9,14], [11,,7,,2,,4,7],
        [12,16,19,,16,14,12,], [16,,12,9,4,,9,12],
        [17,,16,12,9,5,,9], [11,,14,19,,14,11,],
        [7,11,14,,16,,14,11], [12,9,,4,9,,12,16],
        [14,,9,5,2,,5,9], [7,,11,14,19,,14,11]
      ]
    },
    { // 熔岩峡谷 — minor riff, syncopated bass and downhill tom fills.
      bpm:158, tonic:62,
      harmony:[[0,3,7],[-4,0,3],[-2,2,5],[-5,-1,2],[0,3,7],[-7,-4,0],[-4,0,3],[-5,-1,2]],
      lead:[
        [0,0,7,,3,0,,7], [8,,7,3,0,,3,7],
        [10,,5,2,5,,10,5], [7,7,11,,7,,2,-1],
        [0,,3,7,12,,7,3], [5,,8,,12,8,5,],
        [8,3,,8,12,,10,8], [7,,2,,7,8,7,2],
        [12,12,7,,15,12,,7], [8,12,15,,12,,8,7],
        [10,,14,17,14,,10,5], [7,,11,,14,11,7,],
        [15,,12,7,3,7,12,], [17,12,,8,5,,8,12],
        [15,,12,8,3,,8,10], [11,,14,11,7,,2,-1]
      ]
    },
    { // 云霄天城 — octave leaps, arpeggios and a final upward fanfare.
      bpm:166, tonic:63,
      harmony:[[-7,-3,0],[-5,-1,2],[-8,-5,-1],[-3,0,4],[-7,-3,0],[-5,-1,2],[0,4,7],[0,4,7]],
      lead:[
        [5,,9,12,17,,16,12], [14,11,,7,2,,7,11],
        [4,,7,11,16,,14,11], [12,,9,,4,7,9,12],
        [17,16,12,,9,,12,17], [19,,14,11,7,,11,14],
        [16,,12,,7,4,7,12], [19,,16,,12,,,],
        [9,12,17,,21,,17,12], [19,,14,,11,7,11,14],
        [16,11,,7,4,,7,11], [12,,16,19,21,,19,16],
        [17,,12,9,5,9,12,17], [14,11,7,,11,,14,19],
        [16,,12,,7,12,16,19], [24,,,19,16,,12,7]
      ]
    }
  ];
  const jingles = {
    click:[76,81], select:[72,76,79], count:[74], go:[79,84,91],
    star:[88,95], box:[72,76,79,84], boost:[64,71,76,83],
    hit:[47,39], lap:[76,79,84,91], drift:[83,86],
    shield:[67,74,79,83,86], magnet:[76,72,79,76,84],
    finish:[72,76,79,84,79,84], win:[72,76,79,84, ,79,84,88,91, ,96]
  };
  const hz = midi => 440 * Math.pow(2, (midi - 69) / 12);
  let ctx, output, band, noise, motor, whine, rumble, skid;
  let enabled = true, mode = 'menu', track = 0, step = 0, next = 0, timer, sleepTimer;

  function gain(target, level = 1) {
    const node = ctx.createGain();
    node.gain.value = level;
    node.connect(target);
    return node;
  }

  function tone(bus, start, waveform, freq, vol, duration, endHz = freq) {
    const osc = ctx.createOscillator(), env = gain(bus, 0);
    osc.type = waveform;
    osc.frequency.setValueAtTime(freq, start);
    if (freq !== endHz) osc.frequency.exponentialRampToValueAtTime(endHz, start + duration);
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(vol, start + Math.min(.01, duration * .2));
    env.gain.exponentialRampToValueAtTime(.0001, start + duration);
    osc.connect(env);
    osc.start(start);
    osc.stop(start + duration + .01);
  }

  // The same noise sample makes cymbals, tire sounds and short air bursts.
  function hiss(bus, freq, start, vol, duration) {
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), env = gain(bus, 0);
    src.buffer = noise;
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    src.connect(filter).connect(env);
    if (duration) {
      env.gain.setValueAtTime(0, start);
      env.gain.linearRampToValueAtTime(vol, start + Math.min(.04, duration * .15));
      env.gain.exponentialRampToValueAtTime(.0001, start + duration);

    } else src.loop = true;
    src.start(start);
    if (duration) src.stop(start + duration + .01);
    return env.gain;
  }

  function classicBeat(t, a, tick) {
    const pitch = [60,62,60,64][a];
    const bar = arrangements[a][step >> 3], i = step % 8;
    const chord = chords[bar % 8], note = phrases[bar][i];
    if (i % 2) t += (a === 0 || a === 2 ? .085 : .025) * tick;
    if (note != null) {
      const lead = hz(pitch + note);
      const length = tick * (phrases[bar][i + 1] == null ? 2.6 : 1.45);
      tone(band, t, a === 2 ? 'sine' : 'triangle', lead, .078, length);
      tone(band, t, 'sine', lead * 2, .026, tick * 1.3);
      if (i === 0 || i === 4) tone(band, t + tick * 1.5, 'sine', lead, .014, tick * 2);
    }
    if ([0,3,4,6].includes(i))
      tone(band, t, 'triangle', hz(pitch - 12 + chord[i === 3 || i === 6 ? 2 : 0]), .067, tick * 2);
    if (i === 1 || i === 5 || i === 7)
      chord.forEach((n,j) => tone(band,t + .012 * j,'sine',hz(pitch+n),.023,tick * 1.35));
    if (i % 4 === 0 || (a && i === 6)) tone(band, t, 'sine', 132, .115, .2, 45);
    if (i % 4 === 2) hiss(band, 1650, t, .065, .18);
    if (i % 2) hiss(band, 6900, t, .022, .085);
  }

  function expertBeat(t, score, tick) {
    const bar = step >> 3, i = step % 8;
    const {tonic, harmony, lead} = score;
    const chord = harmony[bar % harmony.length], note = lead[bar][i];
    const ice = track === 3, lava = track === 4;
    if (note != null) {
      const f = hz(tonic + note), held = lead[bar][i + 1] == null;
      if (ice) {
        tone(band, t, 'sine', f, .087, tick * 3.4);
        tone(band, t, 'sine', f * 2.01, .029, tick * 1.65);
        tone(band, t, 'sine', f * 3.98, .011, tick * .68);
        if (held) tone(band, t + tick * 1.5, 'sine', f, .018, tick * 2.6);
      } else {
        const length = tick * (held ? 2.7 : 1.55);
        tone(band, t, 'triangle', f, .084, length);
        if (lava) tone(band, t, 'triangle', f * .5, .039, length * .72);
        else tone(band, t + .014, 'sine', f * 1.004, .037, length * 1.22);
      }
    }
    if (lava) {
      if (i !== 2 && i !== 5)
        tone(band, t, 'triangle', hz(tonic - 12 + chord[i === 3 || i === 7 ? 2 : 0]), .09, tick * 1.5);
      if (i === 0 || i === 3 || i === 4 || i === 7)
        tone(band, t, 'sine', 162, .129, .19, 43);
      if (bar % 4 === 3 && i >= 5)
        tone(band, t, 'sine', 238 - 36 * (i - 5), .088, .21, 80);
    } else {
      if (i % 2 === 0) {
        tone(band, t, 'triangle', hz(tonic - 12 + chord[i === 2 || i === 6 ? 2 : 0]), .072, tick * 2.35);
        if (!ice || i % 4 === 0) tone(band, t, 'sine', 148, .11, .18, 45);
      }
      const arp = chord[[0,1,2,1,0,2,1,2][i]];
      tone(band, t, 'sine', hz(tonic + arp), .038, tick * 1.85);
      if (!ice && i % 4 === 0) {
        for (const n of chord) tone(band, t, 'triangle', hz(tonic + n), .018, tick * 4.7);
      }
    }
    if (i % 4 === 2) hiss(band, lava ? 1150 : 2050, t, lava ? .088 : .054, .16);
    if (i % 2) hiss(band, 7000, t, .022, .075);
  }

  function beat(t) {
    const a = mode === 'menu' ? 0 : track + 1;
    const score = expertScores[a - 4];
    const tick = 30 / (score ? score.bpm : [116,140,134,152][a]);
    if (score) expertBeat(t, score, tick);
    else classicBeat(t, a, tick);
    next += tick;
    step = (step + 1) % 128;
  }

  function schedule() {
    if (!band || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    next = Math.max(next, now);
    while (next < now + .15) beat(next);
  }

  function switchMusic() {
    clearInterval(timer);
    if (band) {
      const old = band;
      old.gain.setTargetAtTime(0, ctx.currentTime, .025);
      setTimeout(() => old.disconnect(), 180);
      band = null;
    }
    if (enabled && !document.hidden && (mode === 'menu' || mode === 'race')) {
      band = gain(output, mode === 'menu' ? .77 : .62);
      next = ctx.currentTime + .05;
      schedule();
      timer = setInterval(schedule, 75);
    }
  }

  function resume() {
    if (ctx && ctx.state !== 'running' && enabled && !document.hidden) ctx.resume().catch(() => {});
  }

  function sync() {
    if (!ctx) return;
    clearTimeout(sleepTimer);
    const active = enabled && !document.hidden;
    output.gain.setTargetAtTime(active ? .7 : 0, ctx.currentTime, .018);
    if (active) resume();
    else sleepTimer = setTimeout(() => ctx.suspend().catch(() => {}), 120);
    switchMusic();
  }

  function unlock() {
    if (ctx) return resume();
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try { ctx = new Audio(); } catch { return; }
    output = gain(ctx.destination, 0);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    rumble = gain(output, 0);
    motor = ctx.createOscillator();
    motor.type = 'triangle';
    motor.connect(rumble);
    motor.start();
    whine = ctx.createOscillator();
    whine.connect(gain(rumble, .38));
    whine.start();
    skid = hiss(output, 1250, 0);
    engine(0, false);
    sync();
  }

  function engine(speed, drifting) {
    if (!ctx) return;
    const t = ctx.currentTime, running = mode === 'race' && enabled && !document.hidden;
    const f = 49 + 66 * speed;
    motor.frequency.setTargetAtTime(f, t, .085);
    whine.frequency.setTargetAtTime(f * 2.02, t, .09);
    rumble.gain.setTargetAtTime(running ? .009 + .018 * speed : 0, t, .07);
    skid.setTargetAtTime(running && drifting ? .055 : 0, t, .05);
  }

  function fx(name) {
    if (!ctx || !enabled || document.hidden || !Object.prototype.hasOwnProperty.call(jingles, name)) return;
    const t = ctx.currentTime;
    const fanfare = name === 'finish' || name === 'win';
    const dt = fanfare ? .115 : name === 'go' || name === 'lap' ? .082 : .049;
    if (name === 'hit') hiss(output, 480, t, .32, .36);
    if (name === 'boost') hiss(output, 960, t, .17, .72);
    jingles[name].forEach((n, i, notes) => {
      const s = t + i * dt, last = i === notes.length - 1;
      const length = fanfare && last ? 1.45 : fanfare ? .46 : last ? .36 : .19;
      tone(output, s, 'sine', hz(n), name === 'click' ? .07 : .14, length);
      tone(output, s, 'triangle', hz(n - 12), .062, length * .9);
      if (fanfare) tone(output, s, 'sine', hz(n - 24), .085, length);
    });
  }

  document.addEventListener('visibilitychange', sync);
  window.kartAudio = {
    unlock, engine, fx,
    enable(on) { enabled = !!on; sync(); },
    mode(name, index = 0) {
      index = Math.max(0, Math.min(arrangements.length - 2 + expertScores.length, index | 0));
      if (name === mode && index === track) return;
      if (mode !== 'pause' && name !== 'pause') step = 0;
      mode = name;
      track = index;
      if (ctx) {
        engine(0, false);
        switchMusic();
      }
    }
  };
})();

