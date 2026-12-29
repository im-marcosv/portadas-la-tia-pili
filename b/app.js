(function () {
  'use strict';
  const pestanas = [...document.querySelectorAll('[role="tab"]')];
  const paneles = pestanas.map((p) => document.getElementById(p.getAttribute('aria-controls')));
  const botonMenu = document.querySelector('.boton-menu');
  const menu = document.getElementById('menu');

  /* Cruz del Sur: posiciones desde las coordenadas reales (ascensión recta y declinación). */
  const cruz = document.querySelector('.cruz');
  [[-0.15, -2.89, 1], [0.43, 3.1, 1.2], [-2.2, -0.31, 1.08], [1.85, -1.25, 0.74], [1.07, 0.4, 0.45]].forEach(([x, y, k], i) => {
    const e = document.createElement('i');
    e.style.left = `${50 + (x / 4.6) * 90}%`;
    e.style.top = `${50 + (y / 6) * 90}%`;
    e.style.setProperty('--t', `calc(${k} * clamp(6.5px, 0.72vw, 10px))`);
    e.style.setProperty('--d', `${4 + i * 0.9}s`);
    cruz.appendChild(e);
  });

  /* La luna se ubica según dónde quedó la foto, así nunca la toca.
     De noche va al costado; de día, arriba. El marco pintado sobresale 13 px. */
  function medidas(tipo, lienzo) {
    const w = lienzo.clientWidth, h = lienzo.clientHeight;
    const c = lienzo.getBoundingClientRect();
    const f = lienzo.parentElement.querySelector('.cuadro').getBoundingClientRect();
    const z = c.width / w || 1; /* si algo escala la página, se mide en px propios */
    const grande = innerWidth >= 1000, medio = innerWidth >= 620 && !grande;
    const rMax = grande ? 44 : medio ? 36 : 25;
    if (tipo === 'noche') {
      const borde = (f.right - c.left) / z + 13;
      const r = Math.min(rMax, (w - borde) / 2 - 14);
      const x = borde + (w - borde) / 2;
      const y = h * (grande ? 0.45 : 0.2);
      return { grande, luna: [x / w, y / h, r], ombu: grande ? [0.88, 0.935, 74] : medio ? [0.84, 0.935, 62] : [0.84, 0.935, 42] };
    }
    const techo = (f.top - c.top) / z - 13;
    const r = Math.min(grande ? 32 : medio ? 28 : 18, techo / 2 - 5);
    return { grande, luna: [grande ? 0.18 : 0.86, techo / 2 / h, r] };
  }

  function pintar() {
    document.querySelectorAll('[data-cielo]').forEach((c) => {
      if (c.clientWidth) Pintura.pintarCielo(c, c.dataset.cielo, medidas(c.dataset.cielo, c));
    });
    document.querySelectorAll('.marco').forEach((c) => Pintura.pintarMarco(c, c.dataset.papel, c.dataset.luz));
    document.querySelectorAll('.raya').forEach((c, i) => Pintura.pintarRaya(c, i));
    document.querySelectorAll('[data-muestra]').forEach((c) => Pintura.pintarMuestra(c, c.dataset.muestra));
  }

  function mostrar(id) {
    pestanas.forEach((p, i) => {
      const activa = p.getAttribute('aria-controls') === id;
      p.setAttribute('aria-selected', String(activa));
      p.tabIndex = activa ? 0 : -1;
      paneles[i].hidden = !activa;
    });
    document.body.dataset.mundo = id;
    document.title = id === 'luna' ? 'Luna Finita by La Tía Pili' : 'La Tía Pili';
    pintar(); /* un lienzo oculto no tiene tamaño: se pinta al mostrarlo */
  }

  /* Con teclado el cambio es instantáneo; al tocar, funde en 250 ms. */
  function cambiar(id, conFundido) {
    if (document.body.dataset.mundo === id) return;
    const aplicar = () => { mostrar(id); scrollTo({ top: 0, behavior: 'instant' }); };
    if (conFundido && document.startViewTransition) document.startViewTransition(aplicar);
    else aplicar();
  }

  pestanas.forEach((p, i) => {
    p.addEventListener('click', (e) => { cerrarMenu(); cambiar(p.getAttribute('aria-controls'), e.detail > 0); });
    p.addEventListener('keydown', (e) => {
      const paso = { ArrowRight: 1, ArrowLeft: -1, Home: -i, End: pestanas.length - 1 - i }[e.key];
      if (paso === undefined) return;
      e.preventDefault();
      const sig = pestanas[(i + paso + pestanas.length) % pestanas.length];
      cambiar(sig.getAttribute('aria-controls'), false);
      sig.focus();
    });
  });

  function cerrarMenu() {
    menu.hidden = true;
    botonMenu.setAttribute('aria-expanded', 'false');
  }
  botonMenu.addEventListener('click', () => {
    const abrir = menu.hidden;
    menu.hidden = !abrir;
    botonMenu.setAttribute('aria-expanded', String(abrir));
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) { cerrarMenu(); botonMenu.focus(); }
  });
  addEventListener('click', (e) => { if (!e.target.closest('#menu, .boton-menu')) cerrarMenu(); });
  menu.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    e.preventDefault();
    cerrarMenu();
    cambiar(a.dataset.ir, false);
    const destino = a.getAttribute('href').slice(1);
    if (destino !== a.dataset.ir) document.getElementById(destino).scrollIntoView();
    else scrollTo(0, 0);
  });
  document.querySelectorAll('[data-provisorio]').forEach((a) => a.addEventListener('click', (e) => e.preventDefault()));

  if (location.hash === '#luna' || location.hash === '#productos') mostrar('luna');
  else pintar();

  /* Repinta en el mismo cuadro en que cambia el tamaño: el cielo no llega a verse estirado. */
  const vigia = new ResizeObserver(pintar);
  document.querySelectorAll('canvas, .cuadro').forEach((e) => vigia.observe(e));
  addEventListener('resize', pintar);
})();
