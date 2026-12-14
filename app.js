'use strict';
const $ = selector => document.querySelector(selector);
const icon = id => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
const groups = ['Alle', 'Grundlage', 'Hauptzutat', 'Gemüse', 'Saucen', 'Extras'];
const byId = id => foods[id-1];
const search = $('#search');
const board = $('#gridbox');
const nav = $('nav');
const recipe = $('#recipe');
const shopping = $('#shopping');
const basketButton = $('#basketButton');
const key = 'kochbaukasten:einkauf';
const closeButton = '<form method="dialog"><button aria-label="Schliessen">×</button></form>';
let category = 0;
let selected = new Set();
try {
  selected = new Set(JSON.parse(localStorage.getItem(key)).filter(id => byId(id)?.id === id));
} catch { /* A temporary list also works without local storage. */ }

nav.innerHTML = groups.map((name,i) => `<button data-cat="${i}">${i ? '' : icon('grid')}${name} <small>${foods.filter(f => !i || f.group===i).length}</small></button>`).join('');

function duration(food) {
  return food.days === 1 ? '24 Std.' : '2 Tage';
}
function badges(food) {
  return `<span class="badges"><span class="score ${food.score}" aria-label="Nutri-Score ${food.score}, eigene Einschätzung"><b>${food.score}</b></span>
    <span aria-label="Gekühlt haltbar für ${duration(food)}">${icon('fridge')}${duration(food)}</span></span>`;
}
function card(f,i) {
  return `<article>
    <button class="open" data-open="${f.id}" aria-haspopup="dialog">
      <span class="photo"><img src="bilder/${f.id}.webp" alt="" loading="${i<8?'eager':'lazy'}">${badges(f)}</span>
      <span class="copy"><span class="tag">${groups[f.group]}</span><strong>${f.name}</strong></span>
    </button>
    <button class="toggle" data-pick="${f.id}" aria-label="${f.name} auf der Einkaufsliste"></button>
  </article>`;
}
function refreshSelection() {
  basketButton.querySelector('b').textContent=selected.size;
  basketButton.setAttribute('aria-label', 'Einkaufsliste öffnen, '+selected.size+' ausgewählt');
  for (const btn of document.querySelectorAll('[data-pick]')) {
    const active=selected.has(Number(btn.dataset.pick));
    btn.setAttribute('aria-pressed',active);
    btn.innerHTML=icon(active?'check':'plus')+(btn.closest('dialog') ? (active?'Von der Liste entfernen':'Auf die Einkaufsliste') : '');
  }
}
function toggle(id) {
  if (selected.has(id)) selected.delete(id);
  else selected.add(id);
  saveSelection();
}
function saveSelection() {
  try { localStorage.setItem(key,JSON.stringify([...selected])); } catch {}
  refreshSelection();
}
function normalize(value) {
  return value.toLowerCase().replaceAll('ä','ae').replaceAll('ö','oe').replaceAll('ü','ue').replaceAll('ß','ss').replace(/[^a-z0-9]/g,'');
}
function render() {
  const q=normalize(search.value);
  const list=foods.filter(f =>
    (!category || category===f.group) && normalize(f.name).includes(q));
  [...nav.children].forEach((btn,i)=>btn.setAttribute('aria-pressed',category===i));
  let position=0;
  const sections=groups.slice(1).map((name,index)=>{
    const entries=list.filter(f=>f.group===index+1);
    if (!entries.length) return '';
    const heading=category ? '' : `<h2 class="groupTitle">${name} <small>${entries.length}</small></h2>`;
    return heading+entries.map(f=>card(f,position++)).join('');
  });
  board.innerHTML=sections.join('') || '<div class="empty"><h2>Keine Treffer</h2><button class="action" id="reset">Alle anzeigen</button></div>';
  refreshSelection();
}
function showRecipe(f) {
  const rice=[1,15,26,30,36,38].includes(f.id);
  recipe.innerHTML=`${closeButton}
    <div class="tag">${groups[f.group]}</div><h2 id="recipeTitle">${f.name}</h2>
    <h3>Für 1 Portion</h3><p>${f.portion}</p>
    <h3>Zubereitung</h3><p>${f.prep}</p>
    <p class="storage">${icon('fridge')}<span>Bei höchstens 4 °C bis zu ${duration(f)} haltbar. Innert ${rice?'1 Stunde':'2 Stunden'} kühlen.</span></p>
    <button class="action" data-pick="${f.id}"></button>`;
  refreshSelection();
  recipe.showModal();
}
function listText() {
  const lines=['Einkaufsliste · Kochbaukasten','Je 1 Portion'];
  for (let i=1;i<groups.length;i++) {
    const entries=[...selected].map(byId).filter(f=>f.group===i);
    if (entries.length) lines.push('',groups[i],...entries.map(f=>'☐ '+f.name+' – '+f.portion));
  }
  return lines.join('\n');
}
let cleared=null;
shopping.addEventListener('close',()=>{ cleared=null; });

function showList(asText=false) {
  shopping.innerHTML=`${closeButton}<h2 id="listTitle">Einkaufsliste</h2>
    ${selected.size ? `<div class="listTools">
      <button id="switchView">${asText?'Auswahl bearbeiten':'Als Text anzeigen'}</button>
      <button id="clearList">Liste leeren</button>
    </div>
    ${asText ? '<textarea id="listText" aria-label="Einkaufsliste als Text" readonly></textarea>' :
    `<p>Für je 1 Portion</p>
    <ul>${[...selected].map(byId).map(f=>`<li>
      <img src="bilder/${f.id}.webp" alt=""><div><strong>${f.name}</strong><p>${f.portion}</p></div>
      <button data-remove="${f.id}" aria-label="${f.name} entfernen">×</button></li>`).join('')}</ul>`}
    <div class="listActions"><button class="action" id="copyList">${icon('copy')}Liste kopieren</button>
    <p role="status" id="copyStatus"></p></div>` :
    cleared ? '<p>Die Einkaufsliste ist leer.</p><button id="undoClear">Rückgängig</button>' :
    '<p>Tippe auf das Plus bei einem Lebensmittel, um es zur Liste hinzuzufügen.</p>'}`;
  if ($('#listText')) $('#listText').value=listText();
  if (!shopping.open) shopping.showModal();
  shopping.scrollTop=0;
}
async function copyList() {
  const status=$('#copyStatus');
  try {
    await navigator.clipboard.writeText(listText());
    status.textContent='In die Zwischenablage kopiert.';
  } catch {
    if (!status.isConnected) return;
    showList(true);
    const field=$('#listText');
    field.focus();
    field.select();
    $('#copyStatus').textContent='Automatisches Kopieren ist gesperrt. Kopiere den markierten Text manuell.';
  }
}
document.addEventListener('click',event=>{
  const btn=event.target.closest('button');
  if (!btn) return;
  const {cat,open,pick,remove}=btn.dataset;
  if (pick) toggle(Number(pick));
  if (open) showRecipe(byId(Number(open)));
  if (remove) {
    const top=shopping.scrollTop;
    toggle(Number(remove));
    showList();
    shopping.scrollTop=top;
  }
  if (btn===basketButton) showList();
  if (btn.id==='switchView') showList(!$('#listText'));
  if (btn.id==='copyList') copyList();
  if (btn.id==='clearList') {
    cleared=selected;
    selected=new Set();
    saveSelection();
    showList();
  }
  if (btn.id==='undoClear' && cleared) {
    selected=cleared;
    cleared=null;
    saveSelection();
    showList();
  }
  if (btn.id==='info') $('#infoDialog').showModal();
  if (cat!==undefined || btn.id==='reset') {
    category=Number(cat || 0);
    if (btn.id==='reset') search.value='';
    render();
  }
});
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.addEventListener('click',event=>{
    if (event.target!==dialog) return;
    const box=dialog.getBoundingClientRect();
    if (event.clientX<box.left || event.clientX>box.right || event.clientY<box.top || event.clientY>box.bottom) dialog.close();
  });
}
search.oninput=()=>{render();window.scrollTo(0,0);};
render();
