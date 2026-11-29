/* ---------- Slides and header ---------- */
const nav = document.querySelector('.nav');
const deck = document.querySelector('.deck');
const slides = [...deck.querySelectorAll(':scope > .slide')];
const highlights = document.getElementById('highlights');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// A slide shorter than the screen sticks at the top. A taller one scrolls
// until its bottom is visible and only then sticks, so nothing is cut off.
function placeSlides() {
  deck.classList.toggle('deck--stacked', !reducedMotion.matches);
  // the last slide never sticks: nothing slides over it
  slides.slice(0, -1).forEach(slide => {
    slide.style.top = `${Math.min(0, innerHeight - slide.offsetHeight)}px`;
  });
}

// The header appears once the second page arrives, in that page's colours.
function updateHeader() {
  const line = nav.offsetHeight / 2;
  nav.classList.toggle('is-visible', highlights.getBoundingClientRect().top <= nav.offsetHeight);

  const under = [...slides]
    .filter(page => page.getBoundingClientRect().top <= line)
    .pop();
  nav.classList.toggle('nav--light', Boolean(under?.classList.contains('slide--light')));
}

const slideSizes = new ResizeObserver(() => { placeSlides(); updateHeader(); });
slides.forEach(slide => slideSizes.observe(slide));
addEventListener('resize', () => { placeSlides(); updateHeader(); });
addEventListener('scroll', updateHeader, { passive: true });
reducedMotion.addEventListener('change', placeSlides);

/* ---------- Smooth scrolling ---------- */
const WHEEL_SPEED = 0.8; // distance per wheel movement; lower is slower
const EASE = 0.075;      // how fast it catches up; lower is floatier

let target = 0;
let current = 0;
let frame = 0;

const jumpTo = top => scrollTo({ top, behavior: 'instant' });
const maxScroll = () => document.documentElement.scrollHeight - innerHeight;

function stopScrolling() {
  cancelAnimationFrame(frame);
  frame = 0;
}

// Mouse wheel and trackpad. Touch screens keep their own native scrolling.
addEventListener('wheel', event => {
  if (reducedMotion.matches || event.ctrlKey || event.defaultPrevented) return;
  if (document.querySelector('dialog[open]')) return;
  if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
  event.preventDefault();

  const unit = event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? innerHeight : 1;
  if (!frame) target = current = scrollY;
  target = Math.max(0, Math.min(maxScroll(), target + event.deltaY * unit * WHEEL_SPEED));

  if (!frame) {
    let last = performance.now();
    const step = now => {
      // same feel on 60Hz and 120Hz screens
      current += (target - current) * (1 - Math.pow(1 - EASE, Math.max(0, now - last) / 16.7));
      last = now;
      const done = Math.abs(target - current) < 0.5;
      jumpTo(done ? target : current);
      frame = done ? 0 : requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }
}, { passive: false });

// keyboard, scrollbar and touch take over immediately
['keydown', 'mousedown', 'touchstart'].forEach(type => addEventListener(type, stopScrolling, { passive: true }));

// Where a section begins. A stuck slide reports its stuck position, so for
// slides the heights of the ones before it are added up instead.
function pageTop(element) {
  const index = slides.findIndex(slide => slide.contains(element));
  if (index === -1) return element.getBoundingClientRect().top + scrollY;
  const deckTop = deck.getBoundingClientRect().top + scrollY;
  return slides.slice(0, index).reduce((sum, slide) => sum + slide.getBoundingClientRect().height, deckTop);
}

function glideTo(top, done) {
  stopScrolling();
  const from = scrollY;
  const distance = Math.min(top, maxScroll()) - from;
  if (reducedMotion.matches || !distance) {
    jumpTo(from + distance);
    done?.();
    return;
  }

  const duration = Math.min(1600, 800 + Math.abs(distance) * 0.2);
  const start = performance.now();
  const step = now => {
    const t = Math.max(0, Math.min(1, (now - start) / duration));
    const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    jumpTo(from + distance * eased);
    if (t < 1) {
      frame = requestAnimationFrame(step);
    } else {
      frame = 0;
      done?.();
    }
  };
  frame = requestAnimationFrame(step);
}

// Menu links, buttons and "Back to top" glide to their section
document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener('click', event => {
    const section = document.querySelector(link.hash);
    if (!section || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    history.pushState(null, '', link.hash);

    glideTo(section === document.body ? 0 : pageTop(section), () => {
      section.setAttribute('tabindex', '-1');
      section.focus({ preventScroll: true });
    });
  });
});

// #about and the like typed into the address bar
function jumpToHash() {
  const section = location.hash && document.querySelector(location.hash);
  if (section && section !== document.body) jumpTo(pageTop(section));
}
addEventListener('load', jumpToHash);
addEventListener('hashchange', jumpToHash);

// Tabbing back onto a slide that is covered by the next one scrolls to it
deck.addEventListener('focusin', event => {
  if (!event.target.matches(':focus-visible:not([tabindex="-1"])')) return;
  const index = slides.findIndex(slide => slide.contains(event.target));
  const next = slides[index + 1];
  if (!next) return;

  const box = event.target.getBoundingClientRect();
  if (next.getBoundingClientRect().top >= box.bottom) return;

  // scroll just far enough to show all of it, before the next slide arrives
  const bottomInSlide = box.bottom - slides[index].getBoundingClientRect().top;
  jumpTo(pageTop(slides[index]) + Math.max(0, bottomInSlide - innerHeight));
});

/* ---------- Swipe helper ---------- */

/* Calls onSwipe(1) for a swipe left, onSwipe(-1) for a swipe right */
function onHorizontalSwipe(element, onSwipe) {
  let startX = null;
  let swiped = false;

  element.addEventListener('pointerdown', event => {
    startX = event.clientX;
    swiped = false;
  });

  element.addEventListener('pointerup', event => {
    if (startX === null) return;
    const distance = event.clientX - startX;
    startX = null;
    if (Math.abs(distance) < 40) return;
    swiped = true;
    onSwipe(distance < 0 ? 1 : -1);
  });

  element.addEventListener('pointercancel', () => { startX = null; });

  // a swipe must not also count as a click
  element.addEventListener('click', event => {
    if (!swiped) return;
    swiped = false;
    event.preventDefault();
    event.stopPropagation();
  }, true);
}

/* ---------- Full-screen image viewer ---------- */
const viewer = document.getElementById('viewer');
const viewerImage = document.getElementById('viewer-image');
const viewerTitle = document.getElementById('viewer-title');
const viewerDesc = document.getElementById('viewer-desc');
const viewerCount = document.getElementById('viewer-count');

let gallery = [];
let position = 0;

function showImage(index) {
  position = (index + gallery.length) % gallery.length;
  const link = gallery[position];

  viewerImage.src = link.href;
  viewerImage.alt = link.dataset.title;
  viewerTitle.textContent = link.dataset.title;
  viewerDesc.textContent = link.dataset.desc;
  viewerCount.textContent = `${position + 1} / ${gallery.length}`;
}

document.querySelectorAll('[data-gallery]').forEach(link => {
  link.addEventListener('click', event => {
    // let ctrl/cmd-click open the image in a new tab as usual
    if (event.metaKey || event.ctrlKey || event.shiftKey || !viewer.showModal) return;
    event.preventDefault();

    gallery = [...document.querySelectorAll(`[data-gallery="${link.dataset.gallery}"]`)];
    showImage(gallery.indexOf(link));
    viewer.showModal();
  });
});

viewer.querySelector('[data-close]').addEventListener('click', () => viewer.close());

viewer.querySelectorAll('[data-move]').forEach(button => {
  button.addEventListener('click', () => showImage(position + Number(button.dataset.move)));
});

viewer.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft') showImage(position - 1);
  if (event.key === 'ArrowRight') showImage(position + 1);
});

viewerImage.draggable = false;
viewerImage.style.touchAction = 'pan-y pinch-zoom';
onHorizontalSwipe(viewerImage, step => showImage(position + step));
