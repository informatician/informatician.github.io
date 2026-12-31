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
  // Keep the gallery readable even when scripting is unavailable.
  const data = JSON.parse($('#collection-data').textContent);
  const gallery = $('.gallery'), viewButtons = [...document.querySelectorAll('.views button')];
  const field = $('#query'), sort = $('#order'), toggle = $('#filters'), panel = $('#options');
  const groups = ['Poet', 'Mood', 'Theme', 'Imagery', 'Artistic style'];
  const selections = new Map(groups.map(key => [key, new Set()]));
  const storageKey = 'mkh.gallery.v2';
  const collate = new Intl.Collator('en-CA', {sensitivity:'base',numeric:true});
  const normal = text => text.normalize('NFKD').toLowerCase()
    .replace(/[\p{M}\u0640\u200b-\u200f\ufeff]/gu, '')
    .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[ةۀ]/g,'ہ')
    .replace(/[٠-٩۰-۹]/g, c => String(c.charCodeAt(0) & 15))
    .replace(/['’‘ʼʻ]/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const works = [...gallery.children].map((tile, rank) => {
    const code = tile.querySelector('.micro span').textContent;
    const title = tile.querySelector('h3').textContent, poet = tile.dataset.poet;
    const {text,...attributes} = data[code];
    attributes.Poet = [poet];
    const search = normal([code, title, tile.querySelector('.scene').textContent, tile.querySelector('img').alt,
      poet, ...Object.values(attributes).flat(), ...text].join(' '));
    return {tile,rank,code,title,poet,attributes,search};
  });
  const button = (text, parent) => {
    const el = document.createElement('button');
    el.type = 'button'; el.textContent = text; parent.append(el); return el;
  };
  let listMode = false, active = 'Poet';
  const controls = new Map();
  const values = key => [...new Set(works.flatMap(w => w.attributes[key]))].sort(collate.compare);
  function show(key) {
    active = key;
    controls.forEach(({heading,box}, group) => {
      heading.setAttribute('aria-pressed', String(group === active));
      box.hidden = group !== active;
    });
  }
  function expand(open) {
    toggle.setAttribute('aria-expanded', String(open));
    panel.hidden = !open;
    if (open) show(active);
  }
  groups.forEach((key,i) => {
    const heading = button(key,$('#facets'));
    const box = document.createElement('div');
    box.id = 'choices-'+i; box.setAttribute('role','group'); box.setAttribute('aria-label',key);
    heading.setAttribute('aria-controls',box.id);
    heading.addEventListener('click', () => {show(key); save();});
    $('#choices').append(box);
    const items = values(key).map(value => {
      const el = button(value,box);
      el.addEventListener('click', () => {
        const picked = selections.get(key);
        if(picked.has(value)) picked.delete(value); else picked.add(value);
        update();
      });
      return {el,value};
    });
    controls.set(key,{heading,box,items});
  });
  function save(){
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({
        listMode, order:sort.value, q:field.value, active, open:!panel.hidden,
        picks:Object.fromEntries(groups.map(k=>[k,[...selections.get(k)]]))
      }));
    } catch {}
  }
  function update() {
    const tokens = normal(field.value).split(' ').filter(Boolean);
    const matching = works.filter(w => tokens.every(t => /^\d+$/.test(t)
      ? Number(w.code) === Number(t) || w.search.split(' ').includes(t)
      : w.search.includes(t)));
    const passes = (w,skip) => groups.every(key => {
      const choices = selections.get(key);
      return key === skip || !choices.size || w.attributes[key].some(v => choices.has(v));
    });
    const accepted = new Set(matching.filter(w=>passes(w)));
    const order = sort.value;
    const sorted = [...works].sort((a,b) => {
      if(order === 'reverse') return b.rank-a.rank;
      if(order === 'poet' || order === 'title') return collate.compare(a[order],b[order]) || a.rank-b.rank;
      return a.rank-b.rank;
    });
    sorted.forEach((w,i) => {
      w.tile.hidden = !accepted.has(w);
      if(gallery.children[i] !== w.tile) gallery.insertBefore(w.tile,gallery.children[i] || null);
    });
    gallery.classList.toggle('list',listMode);
    viewButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(!!i===listMode)));
    const applied=$('#applied');
    applied.replaceChildren();
    controls.forEach(({heading,items},key)=>{
      const selected=selections.get(key);
      heading.textContent=key+(selected.size?' ('+selected.size+')':'');
      const context = matching.filter(w=>passes(w,key));
      items.forEach(({el,value})=>{
        const picked=selected.has(value);
        const n=context.filter(w=>w.attributes[key].includes(value)).length;
        el.setAttribute('aria-pressed',String(picked));
        el.dataset.matches=String(n);
        el.title=n+' matching '+(n===1?'print':'prints');
        if(picked){
          const chip=button(value, applied);
          chip.setAttribute('aria-label','Remove '+key.toLowerCase()+' filter, '+value);
          chip.addEventListener('click',()=>{
            selected.delete(value);update();
            (applied.querySelector('button') || toggle).focus();
          });
        }
      });
    });
    const num=applied.childElementCount, size=accepted.size;
    $('#count').textContent=num?' ('+num+')':'';
    $('#erase').hidden = !field.value;
    $('#selection').hidden = !field.value && !num && panel.hidden;
    $('#reset').hidden = !field.value && !num;
    $('#empty').hidden = size!==0;
    $('#result').textContent = size===works.length ? size+' prints' : size+' of '+works.length+' prints';
    save();
  }
  function restore(){
    let state;
    try {state=JSON.parse(sessionStorage.getItem(storageKey));} catch {}
    if(state && typeof state === 'object'){
      field.value=typeof state.q==='string' ? state.q.slice(0,180) : '';
      sort.value=['original','reverse','title','poet'].includes(state.order)?state.order:'original';
      listMode=!!state.listMode;
      active=groups.includes(state.active)?state.active:'Poet';
      groups.forEach(key=>{
        const saved=state.picks?.[key];
        selections.set(key,new Set(Array.isArray(saved)?values(key).filter(v=>saved.includes(v)):[]));
      });
      expand(!!state.open);
    }
    update();
  }
  toggle.addEventListener('click',()=>{expand(panel.hidden);update();});
  panel.addEventListener('keydown',e=>{
    if(e.key==='Escape'){expand(false);toggle.focus();update();}
  });
  $('#erase').addEventListener('click',()=>{field.value='';field.focus();update();});
  $('#reset').addEventListener('click',()=>{
    field.value=''; selections.forEach(s=>s.clear());update();
    (panel.hidden?field:controls.get(active).heading).focus({preventScroll:true});
  });
  field.addEventListener('input',update);
  field.addEventListener('keydown',e=>{if(e.key==='Escape'){field.value='';update();}});
  sort.addEventListener('change',update);
  viewButtons.forEach((b,i)=>b.addEventListener('click',()=>{listMode=!!i;update();}));
  $('#browse').hidden=false;
  restore();
  window.addEventListener('pageshow',e=>{if(e.persisted)restore();});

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
