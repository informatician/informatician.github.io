'use strict';
const $ = q => document.querySelector(q);
const hero = $('.hero');
if (hero) {
  const slides = JSON.parse(hero.dataset.slides);
  let current = 0;
  const caption = $('.carousel a'), banner = $('.banner');
  function changeSlide(delta) {
    current = (current + delta + slides.length) % slides.length;
    const [id, title, scene] = slides[current];
    banner.src = 'art/' + id + '-banner.webp';
    banner.classList.toggle('secondary', current !== 0);
    banner.dataset.art = id;
    caption.textContent = title;
    caption.setAttribute('aria-label', title + ', ' + scene);
    caption.href = id + '/index.html';
  }
  document.querySelectorAll('.carousel button').forEach((btn,i) => btn.addEventListener('click', () => changeSlide(i ? 1 : -1)));
  const select = $('select'), gallery = $('.gallery'), layout = document.querySelectorAll('.views button');
  function update(listMode) {
    const poet = select.value;
    let count = 0;
    for(const tile of gallery.children){
      tile.hidden = Boolean(poet && tile.dataset.poet !== poet);
      if (!tile.hidden) count++;
    }
    $('#result').textContent = count + (count === 1 ? ' print' : ' prints') + (poet ? ' with poetry by '+poet : '');
    gallery.classList.toggle('list',listMode);
    layout.forEach((b,i) => b.setAttribute('aria-pressed',String(!!i === listMode)));
    try { sessionStorage.setItem('mkhGallery',JSON.stringify({poet,listMode})); } catch {}
  }
  select.addEventListener('change', () => update(gallery.classList.contains('list')));
  layout.forEach((button,i) => button.addEventListener('click',() => update(!!i)));
  window.addEventListener('pageshow', () => {
    let state;
    try {state = JSON.parse(sessionStorage.getItem('mkhGallery'))} catch {}
    select.value = state?.poet || '';
    if (select.selectedIndex < 0) select.selectedIndex=0;
    update(!!state?.listMode);
  });
}
const viewer = $('dialog');
if (viewer) {
  const zoom = $('.zoom'), viewport = $('.zoomarea');
  function scale(large) {
    viewport.classList.toggle('large',large);
    zoom.setAttribute('aria-pressed',String(large));
    zoom.setAttribute('aria-label',large?'Fit to screen':'Zoom in');
    viewport.scrollTo((viewport.scrollWidth - viewport.clientWidth)/2,(viewport.scrollHeight - viewport.clientHeight)/2);
  }
  $('.frame').addEventListener('click',()=>{
    viewer.showModal();
    $('.close').focus();
  });
  $('.close').addEventListener('click',()=>viewer.close());
  viewer.addEventListener('close',()=>scale(false));
  [zoom,viewport].forEach(el=>el.addEventListener('click',()=>scale(!viewport.classList.contains('large'))));
}

// Preserve the code as a navigation target in the enlarged print, including letterboxing.
if (viewer) {
  const sheet = $('.zoomarea img');
  sheet.addEventListener('click', event => {
    const box = sheet.getBoundingClientRect();
    const scale = Math.min(box.width / 792, box.height / 612);
    const x = (event.clientX - box.left - box.width / 2) / scale + 396;
    const y = (event.clientY - box.top - box.height / 2) / scale + 306;
    if (x < 39 || x > 95 || y < 517 || y > 573) return;
    event.stopPropagation();
    viewer.close();
    $('#verse').focus({preventScroll:true});
    $('#verse').scrollIntoView({block:'start'});
  });
}

// Store only this reader's verse size on this device.
(() => {
  const verse = document.getElementById('verse');
  const tools = verse?.querySelector('.size-tools');
  if (!tools) return;
  const smaller = tools.querySelector('[data-smaller]');
  const reset = tools.querySelector('[data-reset]');
  const larger = tools.querySelector('[data-larger]');
  const key = 'manzar.verseSize';
  const steps = [85, 100, 115, 130, 150, 175];
  let index = 1;
  function apply(i, save = false) {
    index = i;
    const percent = steps[i];
    verse.style.setProperty('--read-scale', String(percent / 100));
    reset.textContent = percent + '%';
    reset.setAttribute('aria-label', 'Verse size ' + percent + ' percent. Reset to 100 percent');
    smaller.disabled = i === 0;
    larger.disabled = i === steps.length - 1;
    if (save) { try { localStorage.setItem(key, String(percent)); } catch {} }
  }
  function restore() {
    try {
      const saved = steps.indexOf(Number(localStorage.getItem(key)));
      if (saved >= 0) apply(saved);
    } catch {}
  }
  smaller.addEventListener('click', () => apply(Math.max(0, index - 1), true));
  reset.addEventListener('click', () => apply(1, true));
  larger.addEventListener('click', () => apply(Math.min(steps.length - 1, index + 1), true));
  window.addEventListener('pageshow', restore);
  apply(index);
  restore();
  tools.hidden = false;
})();
