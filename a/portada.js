const tabs = [...document.querySelectorAll('[role="tab"]')];
const botonMenu = document.querySelector('.menu-boton');
const menu = document.getElementById('menu');

function poner(mundo) {
  document.body.dataset.mundo = mundo;
  tabs.forEach(t => {
    const activa = t.id === 'tab-' + mundo;
    t.setAttribute('aria-selected', activa);
    t.tabIndex = activa ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = !activa;
  });
  document.title = mundo === 'luna' ? 'Luna Finita by La Tía Pili' : 'La Tía Pili';
}

// Cambia de mundo con un fundido corto, sin recargar.
async function ir(mundo, ancla) {
  if (document.body.dataset.mundo !== mundo) {
    const cambiar = () => { poner(mundo); scrollTo(0, 0); history.replaceState(null, '', mundo === 'luna' ? '#luna' : '#pili'); };
    if (document.startViewTransition) {
      const t = document.startViewTransition(cambiar);
      t.ready.catch(() => {}); // si otro toque la interrumpe, el cambio igual se hace
      await t.updateCallbackDone;
    } else cambiar();
  }
  if (ancla) document.querySelector(ancla).scrollIntoView();
}

tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => ir(tab.id.slice(4)));
  tab.addEventListener('keydown', e => {
    const paso = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (paso === undefined) return;
    e.preventDefault();
    const otra = tabs[(paso + tabs.length) % tabs.length];
    otra.focus();
    ir(otra.id.slice(4));
  });
});

document.querySelector('.carta').addEventListener('click', async () => {
  await ir('luna');
  document.getElementById('tab-luna').focus({ preventScroll: true });
});

function abrirMenu(abierto) {
  menu.classList.toggle('abierto', abierto);
  botonMenu.setAttribute('aria-expanded', abierto);
}
botonMenu.addEventListener('click', () => abrirMenu(!menu.classList.contains('abierto')));
addEventListener('click', e => { if (!e.target.closest('.menu, .menu-boton')) abrirMenu(false); });
addEventListener('keydown', e => {
  if (e.key === 'Escape' && menu.classList.contains('abierto')) { abrirMenu(false); botonMenu.focus(); }
});
menu.querySelectorAll('a').forEach(a => a.addEventListener('click', e => {
  e.preventDefault();
  abrirMenu(false);
  if (a.dataset.ir) ir(a.dataset.ir, a.getAttribute('href'));
}));
document.querySelectorAll('main [data-provisorio]').forEach(a => a.addEventListener('click', e => e.preventDefault()));

if (location.hash === '#luna') poner('luna');
