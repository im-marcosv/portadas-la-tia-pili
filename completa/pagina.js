const tabs = [...document.querySelectorAll('[role="tab"]')];
const botonMenu = document.querySelector('.menu-boton');
const menu = document.getElementById('menu');
const fijo = document.querySelector('.fijo');
const titulos = {
  pili: 'La Tía Pili | Lecturas Lenormand en Uruguay y a distancia',
  luna: 'Luna Finita by La Tía Pili | Hecho a mano en Uruguay'
};

function poner(mundo) {
  document.body.dataset.mundo = mundo;
  if (mundo === 'luna') document.body.classList.add('sin-entrada'); // la portada no se vuelve a mover al regresar
  tabs.forEach(t => {
    const activa = t.id === 'tab-' + mundo;
    t.setAttribute('aria-selected', activa);
    t.tabIndex = activa ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = !activa;
  });
  document.title = titulos[mundo];
  document.querySelector('meta[name="theme-color"]').content = mundo === 'luna' ? '#e8ede4' : '#eef0ec';
  verFijo();
}

// Cambia de mundo con un fundido corto, sin recargar. Queda en el historial.
let pedido = document.body.dataset.mundo; // el último pedido, aunque todavía no se haya pintado
async function ir(mundo) {
  if (pedido === mundo) return;
  pedido = mundo;
  const cambiar = () => { poner(mundo); history.pushState(null, '', '#' + mundo); scrollTo(0, 0); };
  if (document.startViewTransition) {
    const t = document.startViewTransition(cambiar);
    t.ready.catch(() => {}); // si otro toque la interrumpe, el cambio igual se hace
    await t.updateCallbackDone;
  } else cambiar();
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

// mientras dura el fundido el navegador entrega los toques a <html>: se los pasamos a la pestaña tocada
addEventListener('click', e => {
  if (e.target !== document.documentElement) return;
  tabs.find(t => {
    const r = t.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  })?.click();
});

// atrás y adelante: se ve el mundo que dice la dirección
function segunDireccion() {
  const d = document.getElementById(location.hash.slice(1));
  const mundo = d?.closest('#luna') ? 'luna' : !location.hash || d?.closest('#pili') ? 'pili' : null;
  if (!mundo || mundo === pedido) return;
  pedido = mundo;
  poner(mundo);
  d?.scrollIntoView();
}
addEventListener('popstate', segunDireccion);
addEventListener('hashchange', segunDireccion);
// saltar al contenido no cambia la dirección
document.querySelector('.saltar').addEventListener('click', e => {
  e.preventDefault();
  document.getElementById('contenido').focus();
});

// la carta 32 (portada y costura) y "Ver los productos" pasan a Luna Finita
document.querySelectorAll('.carta, [data-ir-mundo]').forEach(b => b.addEventListener('click', async () => {
  await ir('luna');
  if (pedido === 'luna') document.getElementById('tab-luna').focus({ preventScroll: true });
}));

function abrirMenu(abierto) {
  menu.classList.toggle('abierto', abierto);
  botonMenu.setAttribute('aria-expanded', abierto);
}
botonMenu.addEventListener('click', () => abrirMenu(!menu.classList.contains('abierto')));
// se cierra al tocar afuera y cuando el foco sale de él
['click', 'focusin'].forEach(tipo => addEventListener(tipo, e => {
  if (!e.target.closest?.('.menu, .menu-boton')) abrirMenu(false);
}));
addEventListener('keydown', e => {
  if (e.key === 'Escape' && menu.classList.contains('abierto')) { abrirMenu(false); botonMenu.focus(); }
});

// enlaces internos: abren el plegable de destino
document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', () => {
  abrirMenu(false);
  const destino = document.getElementById(a.hash.slice(1));
  if (destino?.tagName === 'DETAILS') destino.open = true;
}));

// en computadora las variedades van todas abiertas; en el celular se abren al tocar
const ancha = matchMedia('(min-width:940px)');
function variedades() {
  document.querySelectorAll('.var').forEach(d => {
    d.open = ancha.matches;
    d.firstElementChild.tabIndex = ancha.matches ? -1 : 0;
  });
}
ancha.addEventListener('change', variedades);
variedades();

// lo que todavía no existe
const aviso = document.querySelector('.aviso');
let reloj;
document.querySelectorAll('[data-aviso]').forEach(b => b.addEventListener('click', () => {
  aviso.textContent = 'Esta parte la armamos después';
  aviso.classList.add('visto');
  clearTimeout(reloj);
  reloj = setTimeout(() => aviso.classList.remove('visto'), 3000);
}));

// país: el CSS muestra el precio y el medio de pago que corresponden
const consultas = document.getElementById('consultas');
// y los botones de cada servicio llevan ese país a la reserva
function ponerPais() {
  const pais = consultas.querySelector('[name="pais"]:checked').value;
  consultas.dataset.pais = pais;
  consultas.querySelectorAll('[data-consulta]').forEach(a => (a.href = `../reserva/?consulta=${a.dataset.consulta}&pais=${pais}`));
}
consultas.addEventListener('change', e => { if (e.target.name === 'pais') ponerPais(); });
addEventListener('pageshow', ponerPais); // al volver atrás el navegador puede reponer otro país
ponerPais();

// buscador: sin tildes ni mayúsculas
const llano = s => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
const campo = document.getElementById('busca');
const grupos = [...document.querySelectorAll('.grupo')];
const totales = grupos.map(g => g.querySelectorAll('li').length);
const resultados = document.querySelector('.resultados');
const vacio = document.querySelector('.vacio');
let abiertos = null; // cómo estaban los grupos antes de buscar

function buscar() {
  const q = llano(campo.value);
  const palabras = q.split(/\s+/);
  if (q && !abiertos) abiertos = grupos.map(g => g.open);
  let total = 0;
  grupos.forEach((g, i) => {
    let n = 0;
    g.querySelectorAll('li').forEach(li => {
      const texto = llano(li.textContent);
      li.hidden = !palabras.every(p => texto.includes(p));
      if (!li.hidden) n++;
    });
    total += n;
    g.hidden = !n;
    g.querySelector('.cuenta').textContent = q ? n : totales[i];
    if (q) g.open = n > 0;
    else if (abiertos) g.open = abiertos[i];
  });
  if (!q) abiertos = null;
  resultados.textContent = !q ? '' : !total ? 'Sin resultados' : total === 1 ? '1 resultado' : total + ' resultados';
  resultados.classList.toggle('oculto', !!q && !total); // a la vista ya está el cartel de abajo
  vacio.hidden = !q || total > 0;
  vacio.querySelector('h3').textContent = `No hay resultados para «${campo.value.trim()}»`;
  document.querySelector('.buscador .limpiar').hidden = !campo.value;
}
campo.addEventListener('input', buscar);
document.querySelectorAll('.limpiar').forEach(b => b.addEventListener('click', () => {
  campo.value = '';
  buscar();
  campo.focus();
}));
buscar();

// botón fijo en el celular: aparece pasada la portada y se corre donde estorbaría
const aLaVista = new Set();
function verFijo() {
  if (fijo) fijo.hidden = document.body.dataset.mundo !== 'pili' || aLaVista.size > 0;
}
const mirar = new IntersectionObserver(entradas => {
  entradas.forEach(e => aLaVista[e.isIntersecting ? 'add' : 'delete'](e.target));
  verFijo();
});
document.querySelectorAll('#pili .portada, #consultas, #trabajos .catalogo, .pie').forEach(el => mirar.observe(el));

// el botón fijo no tapa lo que tiene el foco del teclado
addEventListener('focusin', ({ target }) => requestAnimationFrame(() => {
  if (fijo.hidden || target === fijo || !target.matches(':focus-visible') || !target.closest('main, .pie')) return;
  const tapa = fijo.getBoundingClientRect();
  if (!tapa.height) return;
  const sobra = target.getBoundingClientRect().bottom - tapa.top + 12;
  if (sobra > 0) scrollBy({ top: sobra, behavior: 'instant' });
}));

// entrar directo a una sección de cualquiera de los dos mundos
const destino = document.getElementById(location.hash.slice(1));
if (destino?.closest('#luna')) {
  pedido = 'luna';
  poner('luna');
  if (destino.id !== 'luna') destino.scrollIntoView();
}

// las cartas se reparten una sola vez, a medida que están a la vista: juntas en computadora, de a una en el celular
const menosMovimiento = matchMedia('(prefers-reduced-motion:reduce)');
const cartas = [...document.querySelectorAll('.puesta img')];
const repartir = new IntersectionObserver(entradas => {
  entradas.filter(e => e.isIntersecting).forEach(({ target }, turno) => {
    repartir.unobserve(target);
    target.classList.remove('sin-repartir');
    const giro = cartas.indexOf(target) % 2 ? -7 : 7;
    const desde = menosMovimiento.matches ? 'none' : `translate(16px,-26px) rotate(${giro}deg) scale(1.1)`;
    target.animate([{ opacity: 0, transform: desde }, { opacity: 1, transform: 'none' }],
      { duration: 420, delay: turno * 110, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'backwards' });
  });
}, { rootMargin: '0px 0px -12% 0px' });
cartas.forEach(c => {
  // una carta que ya se ve al cargar se queda donde está
  if (c.getClientRects().length && c.getBoundingClientRect().top < innerHeight) return;
  c.classList.add('sin-repartir');
  repartir.observe(c);
});

// sin esto, Safari en iPhone no aplica :active al tocar
document.addEventListener('touchstart', () => {}, { passive: true });
