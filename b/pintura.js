/* Pintura a pincel seco sobre canvas. Cada trazo son muchas cerdas finas con huecos.
   Se pinta una sola vez por tamaño: no hay animación en el canvas. */
(function () {
  'use strict';

  let semilla = 1;
  const azar = (a = 0, b = 1) => {
    semilla = (semilla * 16807) % 2147483647;
    return a + (semilla / 2147483647) * (b - a);
  };

  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const tono = (hex, luz, alfa = 1) => {
    const c = rgb(hex).map((v) => Math.round(Math.max(0, Math.min(255, v + luz))));
    return `rgba(${c[0]},${c[1]},${c[2]},${alfa})`;
  };

  /* Un trazo de (x0,y0) a (x1,y1) con curvatura `arco` y ancho `w`. */
  function trazo(ctx, x0, y0, x1, y1, w, color, o = {}) {
    const { arco = 0, alfa = 0.9, seco = 0.35, variar = 16, punta = 0.18 } = o;
    const dx = x1 - x0, dy = y1 - y0;
    const largo = Math.hypot(dx, dy) || 1;
    const nx = -dy / largo, ny = dx / largo;
    const cerdas = Math.max(w < 7 ? 3 : 5, Math.round(w / 1.7));
    const grosor = Math.min(1, 0.25 + w / 10); /* los trazos chicos usan cerdas finas */
    const pasos = Math.max(6, Math.round(largo / 14));
    ctx.lineCap = 'round';
    for (let i = 0; i < cerdas; i++) {
      const k = i / (cerdas - 1) - 0.5;
      const borde = Math.abs(k) * 2; /* 0 centro, 1 orilla */
      const ini = azar(-0.02, punta * borde);
      const fin = 1 - azar(-0.02, punta * (0.4 + borde));
      const corr = k * w + azar(-1, 1);
      const fase = azar(0, 6.28);
      ctx.strokeStyle = tono(color, azar(-variar, variar), alfa * azar(0.7, 1) * (1 - borde * 0.25));
      ctx.lineWidth = azar(1.2, 3.4) * grosor;
      ctx.beginPath();
      let abierto = false;
      for (let p = 0; p <= pasos; p++) {
        const t = ini + (fin - ini) * (p / pasos);
        const comba = arco * 4 * t * (1 - t);
        const off = corr + comba + Math.sin(t * 7 + fase) * 1.1;
        const x = x0 + dx * t + nx * off;
        const y = y0 + dy * t + ny * off;
        /* el pincel se queda sin pintura hacia el final */
        const hueco = azar() < seco * Math.pow(Math.max(0, t), 3) * (0.5 + borde);
        if (!abierto || hueco) { ctx.moveTo(x, y); abierto = true; }
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  /* Forma llena de pintura: base con borde tembloroso y cerdas encima. */
  function mancha(ctx, puntos, color, o = {}) {
    const { temblor = 3, variar = 12, densidad = 1, angulo = 0 } = o;
    const xs = puntos.map((p) => p[0]), ys = puntos.map((p) => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    ctx.save();
    ctx.beginPath();
    puntos.forEach((p, i) => {
      const s = puntos[(i + 1) % puntos.length];
      const n = Math.max(1, Math.round(Math.hypot(s[0] - p[0], s[1] - p[1]) / 9));
      for (let j = 0; j < n; j++) {
        const x = p[0] + (s[0] - p[0]) * (j / n) + azar(-temblor, temblor);
        const y = p[1] + (s[1] - p[1]) * (j / n) + azar(-temblor, temblor);
        ctx[i === 0 && j === 0 ? 'moveTo' : 'lineTo'](x, y);
      }
    });
    ctx.closePath();
    ctx.fillStyle = tono(color, 0);
    ctx.fill();
    ctx.clip();
    const alto = maxY - minY, ancho = maxX - minX;
    const cant = Math.round(((alto + 10) / 9) * densidad);
    for (let i = 0; i < cant; i++) {
      const y = minY + azar(-4, alto + 4);
      const x = minX + azar(-ancho * 0.2, ancho * 0.6);
      const l = azar(ancho * 0.3, ancho * 0.8);
      trazo(ctx, x, y, x + Math.cos(angulo) * l, y + Math.sin(angulo) * l, azar(7, 18), color, { variar, alfa: 0.75, seco: 0.5 });
    }
    ctx.restore();
  }

  /* Raspa el borde para que la pintura termine como pincel y no como recorte. */
  function raspar(ctx, fn) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    fn();
    ctx.restore();
  }

  const mezclar = (a, b, t) => {
    const A = rgb(a), B = rgb(b);
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
  };
  const enEscala = (paradas, t) => {
    for (let i = 1; i < paradas.length; i++) {
      if (t <= paradas[i][0]) {
        const [a, ca] = paradas[i - 1], [b, cb] = paradas[i];
        return mezclar(ca, cb, Math.max(0, (t - a) / (b - a)));
      }
    }
    return paradas[paradas.length - 1][1];
  };

  function fondo(ctx, w, h, paradas, anchoTrazo) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    paradas.forEach(([t, c]) => g.addColorStop(t, c));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    /* trazos anchos, cada uno de un solo color: es lo que rompe el degradé */
    const paso = anchoTrazo * 0.55;
    for (let y = -paso; y < h + paso; y += paso) {
      let x = -azar(20, 180);
      while (x < w) {
        const l = azar(w * 0.22, w * 0.55) + 60;
        const t = Math.max(0, Math.min(1, (y + azar(-paso, paso)) / h));
        const yy = y + azar(-6, 6);
        trazo(ctx, x, yy, x + l, yy + azar(-l * 0.07, l * 0.04), anchoTrazo * azar(0.6, 1.15), enEscala(paradas, t), {
          arco: azar(-9, 9), alfa: 0.82, variar: 13, seco: 0.55
        });
        x += l * azar(0.6, 0.85);
      }
    }
  }

  /* Cuchilla: loma baja con cresta suave. */
  function loma(ctx, w, h, base, alto, fase, color) {
    const pts = [];
    for (let x = -20; x <= w + 20; x += 18) {
      const t = x / w;
      pts.push([x, base - alto * (0.5 + 0.4 * Math.sin(t * 3.4 + fase) + 0.1 * Math.sin(t * 7.3 + fase * 2))]);
    }
    pts.push([w + 20, h + 20], [-20, h + 20]);
    mancha(ctx, pts, color, { temblor: 1.6, variar: 14, angulo: -0.04 });
  }

  /* Ombú: copa baja y muy ancha, tronco corto que se abre en la base. */
  function ombu(ctx, x, y, a, color) {
    mancha(ctx, [[x - a * 0.3, y + 2], [x - a * 0.11, y - a * 0.14], [x - a * 0.08, y - a * 0.34], [x + a * 0.09, y - a * 0.34], [x + a * 0.13, y - a * 0.13], [x + a * 0.34, y + 2]], color, { temblor: 1, variar: 5 });
    const copa = [[-0.82, -0.38], [-0.7, -0.55], [-0.45, -0.6], [-0.28, -0.74], [0.02, -0.71], [0.24, -0.78], [0.5, -0.65], [0.72, -0.6], [0.84, -0.42], [0.6, -0.3], [0.3, -0.34], [0.05, -0.27], [-0.25, -0.33], [-0.56, -0.28]];
    mancha(ctx, copa.map(([px, py]) => [x + px * a, y + py * a]), color, { temblor: a * 0.035, variar: 6 });
    [[-0.9, -0.42, -0.35, -0.6], [-0.2, -0.75, 0.55, -0.68], [0.3, -0.44, 0.92, -0.42]].forEach(([x0, y0, x1, y1]) => {
      trazo(ctx, x + x0 * a, y + y0 * a, x + x1 * a, y + y1 * a, Math.max(4, a * 0.1), color, { arco: -a * 0.04, alfa: 1, variar: 6, seco: 0.6, punta: 0.3 });
    });
  }

  /* Luna creciente finita. `giro` apunta hacia donde está la luz (abajo y a la izquierda). */
  function luna(ctx, cx, cy, r, color, giro = (116 * Math.PI) / 180, hilo = 0.2) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(giro);
    const forma = () => {
      ctx.beginPath();
      ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
      ctx.ellipse(0, 0, r * (1 - hilo), r, 0, Math.PI / 2, -Math.PI / 2, true);
      ctx.closePath();
    };
    forma();
    ctx.fillStyle = color;
    ctx.fill();
    for (let i = 0; i < 26; i++) { /* orilla de pincel */
      const a0 = azar(-1.45, 0.9), a1 = a0 + azar(0.3, 0.6);
      const rr = r * azar(1 - hilo * 0.75, 1.015);
      ctx.strokeStyle = tono(color, azar(-14, 8), azar(0.4, 0.9));
      ctx.lineWidth = azar(0.6, 1.6);
      ctx.beginPath();
      ctx.arc(azar(-0.6, 0.6), 0, rr, a0, Math.min(a1, 1.5));
      ctx.stroke();
    }
    ctx.restore();
  }

  const cielos = {
    /* Anochecer: tinta arriba, todavía luz en el horizonte. */
    noche(ctx, w, h, m) {
      const ancho = m.grande ? 76 : 46;
      fondo(ctx, w, h, [[0, '#1c2f61'], [0.3, '#2b4680'], [0.52, '#4a6a9f'], [0.66, '#8294b8'], [0.76, '#d8a89c'], [0.84, '#f0b283'], [1, '#e8895f']], ancho);
      for (let i = 0; i < 9; i++) { /* nubes bajas, largas */
        const y = h * azar(0.58, 0.77), x = azar(-60, w * 0.85), l = azar(w * 0.2, w * 0.45);
        trazo(ctx, x, y, x + l, y - azar(0, 8), azar(5, m.grande ? 17 : 11), i % 2 ? '#f6c9a0' : '#5d6c9b', { arco: azar(-5, 5), alfa: 0.75, seco: 0.8, punta: 0.45 });
      }
      /* campo: cuchillas bajas y tendidas */
      loma(ctx, w, h, h * 0.935, h * 0.045, 1.3, '#47578a');
      loma(ctx, w, h, h * 0.99, h * 0.05, 3.9, '#182a55');
      if (m.ombu) ombu(ctx, m.ombu[0] * w, m.ombu[1] * h, m.ombu[2], '#182a55');
      luna(ctx, m.luna[0] * w, m.luna[1] * h, m.luna[2], '#fdf6e8');
    },

    /* El mismo trazo, de día, con hierbas. */
    dia(ctx, w, h, m) {
      const ancho = m.grande ? 80 : 48;
      fondo(ctx, w, h, [[0, '#8fbcdc'], [0.35, '#abd0e6'], [0.65, '#cbe2ea'], [1, '#e9eee4']], ancho);
      const nubes = m.grande ? 6 : 4;
      for (let i = 0; i < nubes; i++) {
        const x = azar(-40, w * 0.8), y = h * azar(0.08, 0.55), l = azar(w * 0.18, w * 0.34) + 30;
        for (let j = 0; j < 4; j++) {
          trazo(ctx, x + azar(-20, 30), y + j * 7, x + l + azar(-30, 20), y + j * 7 - azar(2, 12), azar(9, m.grande ? 24 : 15), '#fbfbf6', { arco: azar(-12, 2), alfa: 0.7, variar: 5, seco: 0.85, punta: 0.4 });
        }
      }
      luna(ctx, m.luna[0] * w, m.luna[1] * h, m.luna[2], '#fffef8');
      loma(ctx, w, h, h * 0.97, h * 0.11, 2.2, '#9db79a');
      loma(ctx, w, h, h * 1.03, h * 0.09, 5.1, '#6f9270');
      /* matas a los costados y pocas flores bajas al medio, como crecen */
      const u = h * (m.grande ? 0.3 : 0.27), k = w < 620 ? 0.82 : 1;
      [['romero', 0.02, 0.82, -0.2], ['lavanda', 0.07, 1, -0.08], ['lavanda', 0.15, 0.7, 0.2], ['manzanilla', 0.12, 0.62, -0.1],
        ['manzanilla', 0.23, 0.42, 0.15], ['romero', 0.31, 0.3, 0.3], ['manzanilla', 0.47, 0.24, -0.2], ['lavanda', 0.63, 0.3, 0.12],
        ['manzanilla', 0.73, 0.46, 0.05], ['romero', 0.8, 0.68, -0.22], ['lavanda', 0.88, 0.92, 0.04], ['manzanilla', 0.93, 0.66, 0.2],
        ['romero', 0.99, 0.9, 0.16]].forEach(([que, x, alto, incl]) => hierbas[que](ctx, x * w, h + 4, u * alto * k, incl));
    }
  };

  const hierbas = {
    lavanda(ctx, x, y, a, incl) {
      for (let s = -1; s <= 1; s++) {
        const alto = a * (s === 0 ? 1.15 : azar(0.75, 0.95));
        const tx = x + Math.sin(incl + s * 0.24) * alto, ty = y - Math.cos(incl + s * 0.24) * alto;
        trazo(ctx, x, y, tx, ty, 3.2, '#587a52', { arco: s * 3, seco: 0.1, variar: 8 });
        for (let i = 0; i < 9; i++) {
          const t = 1 - i * 0.045;
          const px = x + (tx - x) * t, py = y + (ty - y) * t;
          const lado = i % 2 ? 1 : -1, r = a * 0.028 + i * a * 0.0035;
          trazo(ctx, px, py + r, px + lado * r * 1.2, py - r * 0.9, Math.max(3.5, r * 1.3), i % 3 ? '#6275b3' : '#8796c9', { seco: 0.15, alfa: 0.95, punta: 0.2 });
        }
      }
    },
    romero(ctx, x, y, a, incl) {
      const tx = x + Math.sin(incl) * a, ty = y - Math.cos(incl) * a;
      trazo(ctx, x, y, tx, ty, 3.6, '#6d6a4c', { arco: 4, seco: 0.05 });
      for (let i = 1; i <= 13; i++) {
        const t = i / 13;
        const px = x + (tx - x) * t, py = y + (ty - y) * t;
        const l = a * 0.17 * (1.15 - t * 0.6);
        [-1, 1].forEach((s) => trazo(ctx, px, py, px + s * l * 0.75, py - l * azar(0.6, 0.95), Math.max(2.4, a * 0.032), i % 2 ? '#3f6b52' : '#58835f', { arco: s * 2, seco: 0.2 }));
      }
    },
    manzanilla(ctx, x, y, a, incl) {
      [[0, 1], [-0.45, 0.72], [0.5, 0.62]].forEach(([d, k]) => {
        const fx = x + Math.sin(incl + d) * a * k, fy = y - Math.cos(incl + d) * a * k;
        trazo(ctx, x, y, fx, fy, 2.6, '#6a8a55', { arco: d * 8, seco: 0.05 });
        const r = a * 0.15 * (0.7 + k * 0.3);
        for (let i = 0; i < 12; i++) {
          const g = (i / 12) * 6.283 + azar(-0.15, 0.15);
          trazo(ctx, fx, fy, fx + Math.cos(g) * r, fy + Math.sin(g) * r * 0.62, Math.max(3, r * 0.3), '#fdfcf6', { seco: 0.1, variar: 4, alfa: 1 });
        }
        trazo(ctx, fx - r * 0.34, fy - r * 0.04, fx + r * 0.34, fy - r * 0.04, Math.max(4, r * 0.48), '#e2a832', { seco: 0, variar: 14, alfa: 1 });
      });
    }
  };

  function preparar(canvas, extra = '') {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return null;
    const clave = w + 'x' + h + extra;
    if (canvas.dataset.pintado === clave) return null;
    canvas.dataset.pintado = clave;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    return { ctx, w, h };
  }

  /* Cielo de portada. Los bordes se raspan: abajo en el celular; abajo, arriba no y a la izquierda en escritorio. */
  function pintarCielo(canvas, tipo, medidas) {
    const l = preparar(canvas, JSON.stringify(medidas));
    if (!l) return false;
    const { ctx, w, h } = l;
    semilla = tipo === 'noche' ? 4177 : 913;
    cielos[tipo](ctx, w, h, medidas);
    const lado = medidas.grande;
    raspar(ctx, () => {
      for (let x = -40; x < w; x += 46) {
        const y = h - azar(-3, 6);
        trazo(ctx, x, y + 3, x + azar(70, 130), y + azar(-6, 3), azar(9, 17), '#000000', { seco: 0.8, alfa: 1, punta: 0.35 });
      }
      if (lado) {
        for (let y = -10; y < h + 20; y += 17) {
          const l2 = azar(40, 150);
          trazo(ctx, -30, y + azar(-5, 5), l2, y - azar(0, 16), azar(18, 30), '#000000', { seco: 0.95, alfa: 1, punta: 0.3, arco: azar(-4, 4) });
          trazo(ctx, -30, y, azar(8, 40), y - 4, 24, '#000000', { seco: 0.2, alfa: 1 });
        }
      }
    });
    return true;
  }

  /* Marco de papel pintado alrededor de una foto. */
  function pintarMarco(canvas, color, luz) {
    const l = preparar(canvas);
    if (!l) return;
    const { ctx, w, h } = l;
    semilla = 77 + Math.round(w);
    const m = 13; /* margen del canvas fuera del papel */
    mancha(ctx, [[m, m + 2], [w - m - 3, m - 1], [w - m, h - m], [m - 2, h - m - 3]], color, { temblor: 1.4, variar: 5 });
    const t = (x0, y0, x1, y1) => trazo(ctx, x0, y0, x1, y1, 13, color, { variar: 6, seco: 0.7, alfa: 0.95, punta: 0.25, arco: azar(-3, 3) });
    t(m - 9, m + 3, w - m + 7, m);
    t(w - m - 2, m - 9, w - m + 1, h - m + 6);
    t(w - m + 9, h - m - 2, m - 6, h - m + 1);
    t(m + 1, h - m + 9, m + 3, m - 6);
    /* la luz del horizonte toca el borde de abajo */
    if (luz) trazo(ctx, w * 0.34, h - m + 4, w - 2, h - m - 1, 9, luz, { seco: 0.7, alfa: 0.9, punta: 0.3 });
  }

  /* Dibujo chico de un producto sin foto. */
  function pintarMuestra(canvas, que) {
    const l = preparar(canvas);
    if (!l) return;
    const { ctx, w, h } = l;
    semilla = 300 + que.length * 31;
    const fondos = { flores: '#cbe0ea', bruma: '#bcd7e8', aceite: '#e4e8d2', unguento: '#dce6dc', muneca: '#e3e4ee' };
    mancha(ctx, [[w * 0.1, h * 0.14], [w * 0.55, h * 0.05], [w * 0.93, h * 0.2], [w * 0.95, h * 0.72], [w * 0.62, h * 0.95], [w * 0.12, h * 0.86], [w * 0.04, h * 0.48]], fondos[que], { temblor: 2.2, variar: 7, angulo: -0.35 });
    const base = h * 0.92;
    if (que === 'flores') { hierbas.manzanilla(ctx, w * 0.45, base, h * 0.64, 0.05); hierbas.lavanda(ctx, w * 0.64, base, h * 0.56, 0.3); }
    if (que === 'bruma') {
      hierbas.lavanda(ctx, w * 0.42, base, h * 0.66, -0.1);
      for (let i = 0; i < 5; i++) trazo(ctx, w * 0.5, h * (0.16 + i * 0.07), w * 0.9, h * (0.1 + i * 0.12), 4, '#fbfcfa', { arco: -6, seco: 0.9, punta: 0.45, variar: 3 });
    }
    if (que === 'aceite') { hierbas.romero(ctx, w * 0.42, base, h * 0.8, -0.22); hierbas.lavanda(ctx, w * 0.6, base, h * 0.58, 0.28); }
    if (que === 'unguento') { hierbas.manzanilla(ctx, w * 0.5, base, h * 0.7, -0.04); hierbas.romero(ctx, w * 0.32, base, h * 0.5, -0.4); }
  }

  /* Pincelada bajo cada servicio: los seis colores del cielo, de arriba al horizonte. */
  function pintarRaya(canvas, i) {
    const l = preparar(canvas);
    if (!l) return;
    const { ctx, w, h } = l;
    semilla = 500 + i * 97;
    const color = ['#1c2f61', '#2b4680', '#4a6a9f', '#8294b8', '#d8a89c', '#e8895f'][i];
    trazo(ctx, 6, h / 2 + azar(-2, 2), w * azar(0.78, 0.97), h / 2 + azar(-3, 1), h * 0.62, color, { arco: azar(-3, 3), alfa: 1, variar: 12, seco: 0.85, punta: 0.22 });
  }

  window.Pintura = { pintarCielo, pintarMarco, pintarMuestra, pintarRaya };
})();
