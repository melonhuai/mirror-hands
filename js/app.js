// Connects the page, the camera and the scoring.
{
  const N = 600, KEY = 'mirror-hands.v1';
  const $ = id => document.getElementById(id);
  const view = $('view'), ctx = view.getContext('2d'), video = $('video');
  const ids = Shapes.map(s => s.id);
  const layer = () => Object.assign(document.createElement('canvas'), { width: N, height: N });

  // ---------- Saved runs and settings ----------
  let log = [], settings = { flip: 'lr', zoom: 1, turn: 0, device: '' };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) || {};
    log = Log.clean(saved.log, ids);
    settings = { ...settings, ...saved.settings };
  } catch { /* first visit, or storage is off */ }
  const store = () => {
    try { localStorage.setItem(KEY, JSON.stringify({ log, settings })); return true; }
    catch { return false; }
  };

  // ---------- The target shape ----------
  // Shapes are drawn in a 100-wide box; this places them in the middle of the mirror.
  const place = v => N / 2 + (v - 50) * 3.8;
  let shape = Log.todaysShape(log, Shapes.length), outline, points;
  function pickShape(i) {
    shape = i;
    outline = new Path2D();
    outline.addPath(new Path2D(Shapes[i].d), new DOMMatrix([3.8, 0, 0, 3.8, place(0), place(0)]));
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', Shapes[i].d);
    const len = path.getTotalLength(), steps = Math.ceil(len * 3);
    points = Array.from({ length: steps + 1 }, (_, k) => {
      const p = path.getPointAtLength(len * k / steps);
      return [place(p.x), place(p.y)];
    });
    ink.getContext('2d').clearRect(0, 0, N, N);
    result = null;
    render();
  }

  // ---------- Drawing the mirror ----------
  let source = 'mouse', stream = null, state = 'idle', startedAt = 0, before = null, result = null, dot = null;
  const ink = layer(), frame = layer(), marks = layer();
  const flipX = () => settings.flip === 'lr' ? -1 : 1;
  const flipY = () => settings.flip === 'ud' ? -1 : 1;

  // Copies the camera picture into a square: cropped, zoomed, turned, then flipped.
  function drawCamera(c) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#fffdfa';
    c.fillRect(0, 0, N, N);
    const w = video.videoWidth, h = video.videoHeight;
    if (!w) return;
    const k = N / Math.min(w, h) * settings.zoom;
    c.translate(N / 2, N / 2);
    c.scale(flipX(), flipY());
    c.rotate(settings.turn * Math.PI / 2);
    c.drawImage(video, -w * k / 2, -h * k / 2, w * k, h * k);
    c.setTransform(1, 0, 0, 1, 0, 0);
  }

  // Colours your ink after a run, so you can see where the score came from.
  function paintResult(mask, toLine) {
    const c = marks.getContext('2d'), img = c.createImageData(N, N);
    for (let i = 0; i < mask.length; i++) if (mask[i])
      img.data.set(toLine[i] <= 10 ? [0, 135, 95, 255] : [235, 110, 0, 255], i * 4);
    c.putImageData(img, 0, 0);
  }

  function loop() {
    ctx.fillStyle = '#fffdfa';
    ctx.fillRect(0, 0, N, N);
    if (source !== 'mouse') { drawCamera(frame.getContext('2d')); ctx.drawImage(frame, 0, 0); }
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(217,72,95,.5)';
    ctx.lineWidth = 9;
    ctx.stroke(outline);
    if (state === 'idle' && result) ctx.drawImage(marks, 0, 0);
    if (source === 'mouse') {
      if (!result) ctx.drawImage(ink, 0, 0);
      if (dot) { ctx.fillStyle = '#1b3fd1'; ctx.beginPath(); ctx.arc(dot[0], dot[1], 8, 0, 7); ctx.fill(); }
    }
    requestAnimationFrame(loop);
  }

  // ---------- Mouse demo: the pen lands on the flipped side ----------
  let last = null;
  const mirrored = e => {
    const r = view.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * N, y = (e.clientY - r.top) / r.height * N;
    return [flipX() < 0 ? N - x : x, flipY() < 0 ? N - y : y];
  };
  view.addEventListener('pointerdown', e => {
    if (source !== 'mouse' || state === 'counting') return;
    if (state === 'idle') begin();
    try { view.setPointerCapture(e.pointerId); } catch {}
    last = mirrored(e);
  });
  view.addEventListener('pointermove', e => {
    if (source !== 'mouse') return;
    const events = e.getCoalescedEvents?.() || [];
    for (const p of events.length ? events : [e]) {
      dot = mirrored(p);
      if (!last || state !== 'drawing') continue;
      const c = ink.getContext('2d');
      c.strokeStyle = '#1b3fd1';
      c.lineWidth = 5;
      c.lineCap = 'round';
      c.beginPath(); c.moveTo(...last); c.lineTo(...dot); c.stroke();
      last = dot;
    }
  });
  for (const t of ['pointerup', 'pointercancel']) view.addEventListener(t, () => { last = null; });
  view.addEventListener('pointerleave', () => { dot = null; });

  // ---------- Camera ----------
  function stopStream() { stream?.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null; }

  async function useSource(kind) {
    if (state !== 'idle') return;
    if (kind === 'mouse') { stopStream(); source = 'mouse'; result = null; $('big').textContent = ''; say(''); return render(); }
    const media = navigator.mediaDevices;
    if (kind === 'window' && !media?.getDisplayMedia || !media?.getUserMedia) return say('This browser can\'t do that. Try Chrome on your computer.');
    try {
      const size = { width: { ideal: 1920 }, height: { ideal: 1080 } };
      const next = kind === 'window'
        ? await media.getDisplayMedia({ video: true })
        : await media.getUserMedia({ video: settings.device ? { deviceId: { ideal: settings.device }, ...size } : size });
      stopStream();
      stream = next;
      video.srcObject = stream;
      await video.play();
      source = kind;
      result = null;
      $('big').textContent = '';
      stream.getVideoTracks()[0].addEventListener('ended', () => {
        if (stream !== next) return;
        stopStream(); source = 'mouse'; run++; reset(); say('The camera stopped, so this is back to the mouse demo.'); render();
      });
      if (kind === 'camera') await listCameras();
      say('Set the mirror to Off, then turn and zoom until your page looks normal and fills the circle. Then switch the mirror back on.');
    } catch (err) {
      say(err.name === 'NotAllowedError' ? 'Access was blocked or cancelled. Allow it in your browser, then press the button again.'
        : err.name === 'NotFoundError' ? 'No camera found.' : 'The camera didn\'t start. Is another app using it?');
    }
    render();
  }

  async function listCameras() {
    const cams = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
    const now = stream.getVideoTracks()[0].getSettings().deviceId;
    $('device').replaceChildren(...cams.map((c, i) => new Option(c.label || `Camera ${i + 1}`, c.deviceId, false, c.deviceId === now)));
  }

  // A photo is the average of 5 frames, which smooths out camera noise.
  async function photo() {
    const gray = new Float32Array(N * N), c = frame.getContext('2d');
    for (let k = 0; k < 5; k++) {
      drawCamera(c);
      const px = c.getImageData(0, 0, N, N).data;
      for (let i = 0; i < gray.length; i++) gray[i] += (px[i * 4] * .3 + px[i * 4 + 1] * .59 + px[i * 4 + 2] * .11) / 5;
      await wait(45);
    }
    return gray;
  }

  // ---------- One run: start, draw, done ----------
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const say = text => { $('msg').textContent = text; };
  // Every run gets a number. If it changes while we wait, that run was cancelled.
  let run = 0;
  function reset() { state = 'idle'; before = null; last = null; $('big').textContent = ''; $('big').className = ''; render(); }
  async function countdown(mine) {
    for (let n = 3; n; n--) { $('big').textContent = n; $('big').className = ''; await wait(900); if (mine !== run) return false; }
    $('big').textContent = '';
    return true;
  }

  async function begin() {
    result = null;
    $('big').textContent = '';
    ink.getContext('2d').clearRect(0, 0, N, N);
    const mine = ++run;
    if (source !== 'mouse') {
      state = 'counting';
      render();
      say('Hands out of the picture. Taking a photo of the blank page.');
      if (!await countdown(mine)) return;
      before = await photo();
      if (mine !== run) return;
      say('Go. Trace the pink line, eyes on the mirror. Don\'t move the page.');
    } else say('Draw in the mirror. Your pen lands on the flipped side.');
    state = 'drawing';
    startedAt = Date.now();
    render();
  }

  async function finish() {
    const secs = Math.max(1, Math.round((Date.now() - startedAt) / 1000)), mine = ++run;
    let mask, picture = null;
    if (source === 'mouse') {
      const px = ink.getContext('2d').getImageData(0, 0, N, N).data;
      mask = Uint8Array.from({ length: N * N }, (_, i) => px[i * 4 + 3] > 80 ? 1 : 0);
    } else {
      state = 'counting';
      render();
      say('Hands out of the picture again.');
      if (!await countdown(mine)) return;
      const found = Scoring.findInk(before, await photo(), N);
      if (mine !== run) return;
      if (found.changedShare > .06 || found.inkShare > .15) {
        state = 'drawing';
        render();
        return say('The page moved, or a hand or shadow is in the way. Clear it and press Done again, or press Cancel.');
      }
      mask = found.mask;
      const small = Object.assign(document.createElement('canvas'), { width: 180, height: 180 });
      small.getContext('2d').drawImage(frame, 0, 0, 180, 180);
      picture = small.toDataURL('image/jpeg', .7);
    }
    if (!mask.includes(1)) {
      state = 'drawing';
      render();
      return say('I can\'t see any pen marks yet. Use a dark pen, then press Done again.');
    }
    result = Scoring.score(mask, points, N);
    log.push({ at: Date.now(), day: Log.dayKey(), shape: Shapes[shape].id, score: result.score, secs, source: source === 'mouse' ? 'mouse' : 'paper', photo: picture });
    const saved = store();
    reset();
    $('big').textContent = result.score;
    $('big').className = 'score';
    paintResult(mask, result.toLine);
    say(`Accuracy ${result.accuracy}, coverage ${result.coverage}, ${secs} second${secs === 1 ? '' : 's'}. Green is on the line, orange is where you drifted.` + (saved ? '' : ' This browser wouldn\'t save it, so make a backup.'));
  }

  $('go').addEventListener('click', () => {
    if (state === 'drawing') finish();
    else if (state === 'counting') { run++; reset(); say('Cancelled.'); }
    else begin();
  });
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && state !== 'idle') { run++; reset(); say('Cancelled.'); }
    if (e.key === ' ' && state !== 'counting' && !e.repeat && !e.target.closest('button,select,input')) { e.preventDefault(); $('go').click(); }
  });

  // ---------- Settings ----------
  $('src-mouse').addEventListener('click', () => useSource('mouse'));
  $('src-camera').addEventListener('click', () => useSource('camera'));
  $('src-window').addEventListener('click', () => useSource('window'));
  $('flip').value = settings.flip;
  $('flip').addEventListener('change', e => { settings.flip = e.target.value; store(); });
  $('zoom').value = settings.zoom;
  $('zoom').addEventListener('input', e => { settings.zoom = +e.target.value; store(); });
  $('turn').addEventListener('click', () => { settings.turn = (settings.turn + 1) % 4; store(); });
  $('device').addEventListener('change', e => { settings.device = e.target.value; store(); useSource('camera'); });

  $('undo').addEventListener('click', () => {
    if (state !== 'idle' || !log.length) return;
    const gone = log.pop();
    store(); render();
    $('big').textContent = '';
    say(`Deleted your last run (${gone.source}, ${gone.score}).`);
  });
  $('save').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ log })], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: `mirror-hands-${Log.dayKey()}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  });
  $('load').addEventListener('click', () => $('file').click());
  $('file').addEventListener('change', async e => {
    try {
      const rows = Log.clean(JSON.parse(await e.target.files[0].text()).log, ids);
      const have = new Set(log.map(r => r.at)), fresh = rows.filter(r => !have.has(r.at));
      log = [...log, ...fresh].sort((a, b) => a.at - b.at);
      store(); render(); say(`Added ${fresh.length} runs from your backup.`);
    } catch { say('That file isn\'t a Mirror hands backup.'); }
    e.target.value = '';
  });

  // ---------- Everything that isn't the mirror ----------
  $('shapes').innerHTML = Shapes.map((s, i) => `<button type="button" data-i="${i}" aria-label="${s.name}" title="${s.name}"><svg viewBox="0 0 100 100"><path d="${s.d}"/></svg></button>`).join('');
  $('shapes').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b && state === 'idle') { $('big').textContent = ''; say(''); pickShape(+b.dataset.i); }
  });

  function render() {
    const busy = state !== 'idle', paper = log.filter(e => e.source === 'paper');
    const kind = source === 'mouse' ? 'mouse' : 'paper';
    const past = log.filter(e => e.shape === Shapes[shape].id && e.source === kind).map(e => e.score);
    $('shape-name').textContent = Shapes[shape].name;
    $('shape-best').textContent = past.length ? `Your ${kind} best: ${Math.max(...past)}` : 'First try';
    $('go').textContent = state === 'drawing' ? 'Done' : state === 'counting' ? 'Cancel' : result ? 'Go again' : 'Start';
    for (const k of ['mouse', 'camera', 'window']) { $('src-' + k).setAttribute('aria-pressed', source === k); $('src-' + k).disabled = busy; }
    for (const id of ['flip', 'zoom', 'turn', 'device']) $(id).disabled = busy;
    $('cam-setup').hidden = source === 'mouse';
    $('device').parentElement.hidden = source !== 'camera';
    for (const b of $('shapes').children) { b.setAttribute('aria-pressed', +b.dataset.i === shape); b.disabled = busy; }
    $('streak').textContent = Log.streak(log);
    $('days').textContent = Log.paperDays(log).length;
    $('best').textContent = paper.length ? Math.max(...paper.map(e => e.score)) : '–';
    $('undo').disabled = busy || !log.length;
    drawChart(paper);
    const photos = paper.filter(e => e.photo);
    const shown = photos.length > 1 ? [photos[0], photos.at(-1)] : photos;
    $('pages').replaceChildren(...shown.map(e => {
      const f = document.createElement('figure'), img = new Image(), cap = document.createElement('figcaption');
      img.src = e.photo;
      img.alt = `Page from ${e.day}`;
      cap.textContent = `${e.day}, score ${e.score}`;
      f.append(img, cap);
      return f;
    }));
    if (!shown.length) $('pages').textContent = 'Your pages show up here once you draw on paper.';
  }

  function drawChart(runs) {
    const svg = $('chart'), w = svg.clientWidth || 600, h = 220, y = s => h - 26 - s * 1.75;
    const x = i => runs.length < 2 ? w / 2 : 40 + i * (w - 56) / (runs.length - 1);
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.innerHTML = [0, 50, 100].map(s => `<line x1="34" x2="${w}" y1="${y(s)}" y2="${y(s)}" stroke="currentColor" opacity=".25"/><text x="0" y="${y(s) + 5}">${s}</text>`).join('')
      + (runs.length
        ? `<polyline fill="none" stroke="currentColor" stroke-width="3" points="${runs.map((e, i) => `${x(i)},${y(e.score)}`).join(' ')}"/>`
          + runs.map((e, i) => `<circle cx="${x(i)}" cy="${y(e.score)}" r="5" fill="currentColor"/>`).join('')
        : `<text x="${w / 2}" y="${y(62)}" text-anchor="middle">Your first paper run starts this chart.</text>`);
  }
  const resize = new ResizeObserver(() => drawChart(log.filter(e => e.source === 'paper')));
  resize.observe($('chart').parentElement);

  pickShape(shape);
  loop();
}
