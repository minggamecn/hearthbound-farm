// The two pictures you can handle: the village that turns through four seasons, and the house that goes up in a day.
// Without scripting both are still pictures and their controls stay hidden.
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const TURNS = 36, FADE = 500;

  const hero = document.querySelector('.hero');
  const stage = hero.querySelector('.stage'), canvas = hero.querySelector('canvas'), turner = hero.querySelector('.turner');
  const range = turner.elements.turn, pen = canvas.getContext('2d');
  const seasons = {};
  let season = 'summer', turn = 0, shown = '', fading = 0;

  /** Every fourth picture first, then the ones between, so a drag has something to show straight away. */
  function load(name, whole) {
    const frames = seasons[name] ??= { ready: [], asked: 0 };
    const order = [4, 2, 1].flatMap(step => Array.from({ length: TURNS / step }, (_, i) => i * step))
      .filter((n, i, all) => all.indexOf(n) === i);
    const until = whole ? TURNS : TURNS / 4;
    while (frames.asked < until) {
      const n = order[frames.asked++], image = new Image();
      image.src = `${hero.dataset.frames}${name}-${String(n).padStart(2, '0')}.avif`;
      image.decode().then(() => { frames.ready[n] = image; draw(); }, () => { if (n === 0 && name === 'summer') turner.hidden = true; });
    }
  }

  function nearest() {
    const ready = seasons[season]?.ready ?? [];
    for (let d = 0; d <= TURNS / 2; d++) {
      const image = ready[(turn + d) % TURNS] ?? ready[(turn - d + TURNS) % TURNS];
      if (image) return image;
    }
  }

  function draw() {
    const image = nearest(), key = season + turn;
    if (!image || (shown === image.src && !fading)) return;
    // The still picture is larger than the turning ones; keep it until something has been turned or changed.
    if (canvas.hidden && key === 'summer0') return;
    if (shown && !shown.includes(`/${season}-`) && !still.matches && !fading) return fade();
    if (fading) return;
    canvas.hidden = false;
    pen.globalAlpha = 1;
    pen.drawImage(image, 0, 0, canvas.width, canvas.height);
    shown = image.src;
  }

  function fade() {
    const before = document.createElement('canvas');
    before.width = canvas.width;
    before.height = canvas.height;
    before.getContext('2d').drawImage(canvas, 0, 0);
    const start = performance.now(), target = season;
    const step = now => {
      if (season !== target) {
        // Another season was picked on the way: fade on from this half-way picture once that one has loaded.
        fading = 0;
        shown = '/between-';
        return draw();
      }
      const image = nearest(), part = Math.min(1, (now - start) / FADE);
      pen.globalAlpha = 1;
      pen.drawImage(before, 0, 0);
      pen.globalAlpha = part;
      pen.drawImage(image, 0, 0, canvas.width, canvas.height);
      shown = image.src;
      fading = part < 1 ? requestAnimationFrame(step) : 0;
      if (!fading) draw();
    };
    fading = requestAnimationFrame(step);
  }

  function turnTo(n) {
    turn = ((Math.round(n) % TURNS) + TURNS) % TURNS;
    range.value = turn * 10;
    range.setAttribute('aria-valuetext', `${turn * 10}°`);
    draw();
  }

  turner.hidden = false;
  turner.reset();
  turner.addEventListener('submit', event => event.preventDefault());
  range.addEventListener('input', () => { load(season, true); turnTo(range.value / 10); });
  turner.addEventListener('change', event => {
    if (event.target.name !== 'season') return;
    if (!shown) {
      // The first change fades from the still picture.
      pen.drawImage(stage.querySelector('img'), 0, 0, canvas.width, canvas.height);
      shown = `/${season}-`;
      canvas.hidden = false;
    }
    season = event.target.value;
    hero.dataset.season = season;
    load(season, true);
    draw();
  });

  let grip = null;
  stage.addEventListener('pointerdown', event => {
    if (event.button || turner.hidden) return;
    grip = { x: event.clientX, turn };
    stage.setPointerCapture(event.pointerId);
    load(season, true);
  });
  // The width of the picture is half a turn.
  stage.addEventListener('pointermove', event => {
    if (grip) turnTo(grip.turn - (event.clientX - grip.x) / stage.clientWidth * TURNS / 2);
  });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(end, () => { grip = null; });
  if (!navigator.connection?.saveData) addEventListener('load', () => setTimeout(() => load('summer', false), 800));

  const rise = document.querySelector('.rise'), clock = document.querySelector('.clock');
  const pictures = Array.from(rise.querySelectorAll('picture')), slider = clock.elements.stage;
  const times = clock.dataset.times.split(','), stages = clock.dataset.stages.split('|');
  const time = document.querySelector('.summer time'), label = clock.querySelector('span');
  let playing = 0;

  function build(n) {
    pictures.forEach((picture, i) => picture.classList.toggle('shown', i <= n));
    slider.value = n;
    slider.setAttribute('aria-valuetext', `${times[n]}, ${stages[n]}`);
    time.textContent = times[n];
    label.textContent = stages[n];
  }

  clock.hidden = false;
  clock.addEventListener('submit', event => event.preventDefault());
  build(6);
  slider.addEventListener('input', () => { clearInterval(playing); build(+slider.value); });

  // Built once as you reach it, unless you would rather things kept still.
  if (!still.matches) {
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      const images = pictures.map(picture => picture.querySelector('img'));
      for (const image of images) image.loading = 'eager';
      Promise.all(images.map(image => image.decode().catch(() => {}))).then(() => {
        let n = 0;
        build(0);
        playing = setInterval(() => { build(++n); if (n === 6) clearInterval(playing); }, 900);
      });
    }, { threshold: .45 });
    seen.observe(rise);
  }
})();
