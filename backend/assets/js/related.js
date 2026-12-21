(() => {
  const track = document.querySelector('.related-track');
  if (!track || track.children.length < 2) return;
  const controls = document.getElementById('relatedControls');
  const [prev, toggle, next] = controls.querySelectorAll('button');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let direction = 1;
  let paused = reduce.matches;
  let interacting = false;
  let timer;

  function move(step) {
    const end = track.scrollWidth - track.clientWidth;
    const positions = Array.from(track.children, item =>
      Math.min(end, item.offsetLeft - track.firstElementChild.offsetLeft));
    const target = step > 0
      ? positions.find(x => x > track.scrollLeft + 2) ?? 0
      : positions.reverse().find(x => x < track.scrollLeft - 2) ?? end;
    track.scrollTo({left: target, behavior: reduce.matches ? 'instant' : 'smooth'});
    direction = target >= end - 2 ? -1 : target <= 2 ? 1 : step;
  }

  function schedule() {
    clearTimeout(timer);
    if (paused || interacting || document.hidden || track.matches(':focus-within')) return;
    timer = setTimeout(() => {
      if (track.scrollLeft <= 2) direction = 1;
      else if (track.scrollLeft + track.clientWidth >= track.scrollWidth - 2) direction = -1;
      move(direction);
      schedule();
    }, 3600);
  }

  function sync() {
    toggle.textContent = paused ? '▶' : 'Ⅱ';
    toggle.setAttribute('aria-label', paused ? 'Play slideshow' : 'Pause slideshow');
    schedule();
  }
  prev.onclick = () => { move(-1); schedule(); };
  next.onclick = () => { move(1); schedule(); };
  toggle.onclick = () => { paused = !paused; sync(); };
  track.onpointerenter = () => { interacting = true; schedule(); };
  track.onpointerleave = track.onpointercancel = () => { interacting = false; schedule(); };
  track.onfocusin = schedule;
  track.onfocusout = () => requestAnimationFrame(schedule);
  track.addEventListener('scroll', schedule, {passive: true});
  document.addEventListener('visibilitychange', schedule);
  controls.hidden = false;
  sync();
})();
