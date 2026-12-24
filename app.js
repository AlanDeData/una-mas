// Overload · pantallas. Los cálculos están en logica.js.
import {
  RUTINAS, NOMBRE_PR, efectivas, resumirEn, entradaEn, pesoEn, enKg, compartido, cargaDe, aMarca, discosPorLado, marcaDe, ponerMarca, sugerir, mismaMaquina, compararEntre, recomendar, comparar, siguientePeso, unRM, convertir,
  sesionesDe, historial, previas, calcularPRs, numeroSemana, mismaSemana, siguienteRutina,
  ejercicioEn, ponerMedida, ponerUnidadGimnasio, convertirCargable, esLibre, gimnasiosActivos, gimnasioDe, resolver, completar, ponerEnGimnasio,
  hayEn, marcarHay, cambiarMaquina, otrasMaquinas,
  llegoAlTope, fueLigera,
  RIR_MAX, sinRIR, rpeTxt, objetivoRIR, volumenSemana, volumenPlan,
  fmt, redondear, aCSV, estadoVacio, validar,
} from './logica.js';
import { alternativasDe, CATALOGO, MUSCULOS, TIPOS, conRutinaInicial, trabajoDe } from './catalogo.js';

const CLAVE = 'una-mas:v1'; // nombre anterior de la app: no cambiar, ahí viven los entrenamientos
const CADA_CUANTO_RESPALDAR = 5;
const $ = (id) => document.getElementById(id);
const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const ahora = () => new Date().toISOString();

// ---------- Datos: todo vive en este teléfono (localStorage) ----------

let guardadoRoto = false;
function cargar() {
  const crudo = localStorage.getItem(CLAVE);
  if (!crudo) return conRutinaInicial(estadoVacio());
  try {
    return conRutinaInicial(validar(JSON.parse(crudo)));
  } catch (e) {
    // Nunca se pisa lo que había: se aparta para poder rescatarlo.
    localStorage.setItem(`${CLAVE}:danado`, crudo);
    guardadoRoto = true;
    return estadoVacio();
  }
}
let estado = cargar();

function guardar() {
  completar(estado);
  try {
    localStorage.setItem(CLAVE, JSON.stringify(estado));
    return true;
  } catch (e) {
    avisar('No se pudo guardar en el teléfono. Haz una copia ahora en Ajustes.', 'error', 8000);
    return false;
  }
}

// ---------- Ayudas de pantalla ----------

// h('p', {class: 'x'}, 'texto') crea un elemento. El texto nunca se interpreta como HTML.
function h(etiqueta, props = {}, ...hijos) {
  const el = document.createElement(etiqueta);
  ponerProps(el, props);
  el.append(...hijos.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}
function svg(etiqueta, props = {}, ...hijos) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', etiqueta);
  ponerProps(el, props);
  el.append(...hijos.flat(Infinity).filter(Boolean));
  return el;
}
function ponerProps(el, props) {
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
}

let relojAviso;
function avisar(texto, clase = '', ms = 2600) {
  clearTimeout(relojAviso);
  $('aviso').replaceChildren(h('div', { class: clase }, texto));
  relojAviso = setTimeout(() => $('aviso').replaceChildren(), ms);
}

function abrirDialogo(...contenido) {
  const d = $('dialogo');
  d.className = '';
  d.replaceChildren(h('div', { class: 'pila' }, contenido));
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  return d;
}
const cerrarDialogo = () => $('dialogo').close();

function confirmar({ titulo, texto, si, peligro }, alConfirmar) {
  abrirDialogo(
    h('h2', {}, titulo),
    h('p', {}, texto),
    h('div', { class: 'acciones' },
      h('button', { class: 'boton', onclick: cerrarDialogo }, 'Cancelar'),
      h('button', { class: `boton ${peligro ? 'peligro' : 'primario'}`, onclick: () => { cerrarDialogo(); alConfirmar(); } }, si)),
  );
}

const fechaCorta = (iso) => new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
const fechaLarga = (iso) => new Date(iso).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
const nombreGym = (id) => estado.gimnasios.find((g) => g.id === id)?.nombre ?? 'Otro gimnasio';
const variosGyms = () => estado.gimnasios.length > 1;
const nombreEj = (ej) => (ej.gimnasio && variosGyms() ? `${ej.nombre} (${nombreGym(ej.gimnasio)})` : ej.nombre);
const etiquetaSesion = (s) => `Sem ${numeroSemana(estado, s.inicio)} · ${fechaCorta(s.inicio)}${variosGyms() ? ` · ${nombreGym(gimnasioDe(estado, s))}` : ''}`;
const pesoTxt = (peso, ej) => (ej.tipo === 'corporal' && !peso ? 'Sin lastre' : `${ej.tipo === 'corporal' ? '+' : ''}${fmt(peso)} ${ej.unidad}`);
const repsTxt = (s) => [s.reps, rpeTxt(s.rir)].filter(Boolean).join(' '); // "8 @8"
const seriesTxt = (r, ej) => {
  const iguales = r.series.every((s) => s.peso === r.peso);
  return iguales
    ? `${pesoTxt(r.peso, ej)} × ${r.series.map(repsTxt).join(' · ')}`
    : r.series.map((s) => `${fmt(s.peso)}×${repsTxt(s)}`).join(' · ');
};
const planTxt = (p) => `${p.series} × ${p.min}–${p.max}`;
const descansoTxt = (p) => (p.descanso ? `Descansa ${p.descanso} min` : null);
const metaTxt = (reps) => (reps.every((x) => x === reps[0]) ? String(reps[0]) : reps.join(' · '));
const FLECHA = { cumple: '✓', sube: '▲', baja: '▼', igual: '=', nuevo: '•' };
const etiquetaDir = (c) => h('span', { class: `etq ${c.dir}` }, h('span', { 'aria-hidden': 'true' }, FLECHA[c.dir]), c.texto);

const ejDe = (exId, gym) => ejercicioEn(estado, exId, gym);
function recoDe(rutina, exId, plan, gym, antesDe = null) {
  const { reco, filas } = sugerir(estado, rutina, exId, plan, gym, antesDe);
  return { reco, anterior: filas[0] ?? null, filas };
}

const enLibras = (ej) => compartido(ej) && ej.unidad !== 'kg'; // aquí se carga en lb, pero la marca va en kg
const marcaTxt = (m, ej) => `${pesoTxt(m.peso, { ...ej, unidad: 'kg' })} × ${m.reps}`;
// "Barra de 45 lb y 45 por lado. Cuenta como 60 kg."
function cargaTxt(peso, ej) {
  const partes = [];
  if (ej.tipo === 'barra' && compartido(ej)) {
    const d = discosPorLado(peso, ej.unidad);
    partes.push(!d ? `Menos que la barra de ${TIPOS.barra.inicio[ej.unidad]} ${ej.unidad}.`
      : `Barra de ${d.barra} ${ej.unidad}${d.discos.length ? ` y ${d.discos.map((x) => fmt(x)).join(' + ')} por lado` : ' sola'}${d.falta ? ` (faltan ${fmt(d.falta)} por lado)` : ''}.`);
  }
  if (enLibras(ej) && peso > 0) partes.push(`Cuenta como ${fmt(aMarca(peso, ej.unidad))} kg.`);
  else if (ej.unidad === 'lb' && peso > 0) partes.push(`Son ${fmt(convertir(peso, 'lb', 'kg'))} kg.`);
  return partes.join(' ');
}

// ---------- Navegación ----------

let vista = { n: 'hoy' };
function ir(nueva) {
  abiertos.clear();
  vista = nueva;
  pintar();
  scrollTo(0, 0);
  const titulo = $('pantalla').querySelector('h1');
  if (titulo) { titulo.tabIndex = -1; titulo.focus({ preventScroll: true }); }
}

const ICONOS = {
  hoy: 'M4 9v6M7 6v12M17 6v12M20 9v6M7 12h10',
  comparar: 'M7 20V10M12 20V4M17 20v-7',
  progreso: 'M4 17l5-5 4 3 7-8M15 7h5v5',
  ajustes: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',
};
const PESTANAS = [['hoy', 'Hoy'], ['comparar', 'Comparar'], ['progreso', 'Progreso'], ['ajustes', 'Ajustes']];

function pintar() {
  const p = PANTALLAS[vista.n]();
  $('pantalla').replaceChildren(h('div', { class: 'pila' }, p.cuerpo));
  document.body.classList.toggle('con-guardar', Boolean(p.pie));
  $('pie').replaceChildren(p.pie ?? h('nav', { class: 'pestanas', 'aria-label': 'Secciones' }, PESTANAS.map(([n, nombre]) => h('button', {
    'aria-current': (p.pestana ?? vista.n) === n ? 'page' : null, onclick: () => ir({ n }),
  }, svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: ICONOS[n] })), nombre))));
  p.despues?.();
}

const volver = (texto, destino) => h('div', {}, h('button', { class: 'enlace', onclick: () => ir(destino) }, `‹ ${texto}`));

// ---------- Hoy ----------

function pantallaHoy() {
  const hechas = estado.sesiones.filter((s) => mismaSemana(s.inicio, ahora())).map((s) => s.rutina);
  const cabeza = h('div', { class: 'fila' },
    h('div', { class: 'crece' }, h('h1', {}, 'Overload'), h('p', { class: 'chico' }, `Semana ${numeroSemana(estado, ahora())}, ${fechaLarga(ahora())}`)),
    h('div', { class: 'semana', role: 'img', 'aria-label': `Esta semana: ${hechas.length ? hechas.join(', ') : 'ninguna rutina todavía'}` },
      RUTINAS.map((r) => h('span', { class: hechas.includes(r) ? 'hecha' : '' }, r))));

  if (estado.activa) {
    const total = estado.activa.entradas.reduce((t, e) => t + efectivas(e).length, 0);
    return { cuerpo: [cabeza, h('section', { class: 'placa pila' },
      h('div', { class: 'fila' }, h('div', { class: 'letra' }, estado.activa.rutina),
        h('div', { class: 'crece' }, h('h2', {}, 'Entrenamiento en curso'), h('p', { class: 'chico' }, `${total} ${total === 1 ? 'serie guardada' : 'series guardadas'}`))),
      h('button', { class: 'boton primario ancho', onclick: () => ir({ n: 'entreno' }) }, 'Continuar'))] };
  }

  const elegida = vista.rutina ?? siguienteRutina(estado);
  const gym = estado.gimnasio;
  const items = estado.rutinas[elegida].map((it) => ({ it, exId: resolver(estado, it, gym) })).filter((x) => x.exId)
    .map(({ it, exId }) => ({ ...it, exId }));
  const pendientes = estado.sesiones.length - estado.respaldo.sesiones;
  return { cuerpo: [
    cabeza,
    h('div', { class: 'fila al-pie' }, selectorGym(), h('button', { class: 'boton fondo-suelto', onclick: () => ir({ n: 'gimnasio', id: gym, atras: { n: 'hoy', rutina: elegida } }) }, 'Máquinas')),
    !estado.sesiones.length && h('section', { class: 'placa' }, h('h2', {}, 'Cómo funciona'), h('ol', { class: 'pasos' },
      h('li', {}, 'Pon tus marcas en kg, por ejemplo 60 kg × 5.'),
      h('li', {}, 'Toca Empezar y elige tu gimnasio.'),
      h('li', {}, 'Guarda cada serie con su peso y sus reps.'),
      h('li', {}, 'La próxima vez, la app te dice cuánto cargar.')),
      h('button', { class: 'boton ancho', onclick: () => ir({ n: 'marcas', atras: { n: 'hoy', rutina: elegida } }) }, 'Poner mis marcas')),
    h('div', { class: 'segmentos letras', role: 'group', 'aria-label': 'Rutina de hoy' }, RUTINAS.map((r) => h('button', {
      'aria-pressed': String(r === elegida), 'aria-label': `Rutina ${r}`, onclick: () => ir({ n: 'hoy', rutina: r }),
    }, r))),
    items.length
      ? [
        h('section', { class: 'placa pila portada' },
          h('div', {}, h('p', { class: 'chico' }, elegida === siguienteRutina(estado) ? 'Hoy te toca' : 'Elegiste'),
            h('h2', { class: 'titular' }, `Rutina ${elegida}`),
            h('p', { class: 'chico' }, `${items.length} ejercicios, ${items.reduce((t, it) => t + it.series, 0)} series`)),
          h('button', { class: 'boton primario ancho', onclick: () => preguntarGym(elegida) }, 'Empezar')),
        h('ol', { class: 'lista' }, items.map((it, i) => {
          const ej = ejDe(it.exId, gym);
          const { reco } = recoDe(elegida, it.exId, it, gym);
          return h('li', {}, h('div', { class: 'renglon' },
            h('span', { class: 'orden' }, String(i + 1)),
            h('div', { class: 'crece' }, h('strong', {}, ej.nombre), h('span', { class: 'chico' }, [`${planTxt(it)} reps`, descansoTxt(it)].filter(Boolean).join('. '))),
            cargaReco(reco, ej, it)));
        })),
      ]
      : h('div', { class: 'placa vacio' },
        h('p', {}, estado.rutinas[elegida].length ? `En ${nombreGym(gym)} no hay ejercicios de la rutina ${elegida}.` : `La rutina ${elegida} todavía no tiene ejercicios.`),
        h('button', { class: 'boton primario', onclick: () => ir({ n: 'rutina', rutina: elegida }) }, `Armar rutina ${elegida}`)),
    pendientes >= CADA_CUANTO_RESPALDAR && h('div', { class: 'placa fila' },
      h('p', { class: 'crece' }, `Llevas ${pendientes} entrenamientos sin respaldar.`),
      h('button', { class: 'boton', onclick: respaldar }, 'Guardar copia')),
  ] };
}

function cargaReco(reco, ej, plan) {
  if (reco.peso === null) return h('div', { class: 'carga' }, h('small', {}, 'Primera vez'));
  return h('div', { class: 'carga' }, pesoTxt(reco.marca ?? reco.peso, enKg(ej)),
    enLibras(ej) && reco.peso > 0 && h('small', {}, `aquí ${pesoTxt(reco.peso, ej)}`),
    h('small', {}, reco.tipo === 'sube' ? h('span', { class: 'etq amarilla' }, `Subes, busca ${reco.reps[0]}`) : `${reco.tipo === 'alivio' ? 'ligera, ' : ''}busca ${metaTxt(reco.reps)}`));
}

// Al empezar siempre se confirma dónde: de ahí salen las máquinas y los pesos.
function preguntarGym(rutina) {
  const recientes = sesionesDe(estado).reverse().map((s) => gimnasioDe(estado, s));
  const lugar = (g) => (g.id === estado.gimnasio ? -1 : recientes.includes(g.id) ? recientes.indexOf(g.id) : Infinity);
  const gyms = gimnasiosActivos(estado).map((g) => [lugar(g), g]).sort(([a], [b]) => (a === b ? 0 : a - b)).map(([, g]) => g);
  abrirDialogo(
    h('h2', {}, '¿En qué gimnasio estás?'),
    gyms.map((g, i) => h('button', { class: `boton ancho ${i ? '' : 'primario'}`, onclick: () => {
      cerrarDialogo();
      estado.gimnasio = g.id;
      if (estado.rutinas[rutina].some((it) => resolver(estado, it, g.id))) empezar(rutina);
      else { guardar(); ir({ n: 'hoy', rutina }); }
    } }, g.nombre)),
    h('button', { class: 'enlace', onclick: nuevoGym }, '+ Agregar gimnasio'),
    h('button', { class: 'enlace', onclick: cerrarDialogo }, 'Cancelar'),
  );
}

function empezar(rutina) {
  estado.activa = {
    id: nuevoId(), rutina, gimnasio: estado.gimnasio, inicio: ahora(), fin: null,
    entradas: estado.rutinas[rutina]
      .map((it) => ({ exId: resolver(estado, it, estado.gimnasio), plan: { series: it.series, min: it.min, max: it.max, descanso: it.descanso }, series: [] }))
      .filter((e) => e.exId),
  };
  guardar();
  navigator.storage?.persist?.().catch(() => {});
  ir({ n: 'entreno' });
}

// ---------- Entrenamiento: lista en orden ----------

function pantallaEntreno() {
  const a = estado.activa;
  if (!a) return pantallaHoy();
  const falta = a.entradas.findIndex((e) => efectivas(e).length < e.plan.series);
  return {
    pie: falta >= 0 ? h('div', { class: 'guardar' }, h('button', { class: 'boton primario', onclick: () => ir({ n: 'serie', i: falta }) }, `${a.entradas.some((e) => e.series.length) ? 'Seguir con' : 'Empezar con'} ${estado.ejercicios[a.entradas[falta].exId].nombre}`)) : null,
    pestana: 'hoy',
    cuerpo: [
      volver('Hoy', { n: 'hoy' }),
      h('div', {}, h('h1', {}, `Rutina ${a.rutina}`), variosGyms() && h('p', { class: 'chico' }, nombreGym(gimnasioDe(estado, a)))),
      h('ol', { class: 'lista' }, a.entradas.map((e, i) => {
        const ej = ejDe(e.exId, gimnasioDe(estado, a));
        const n = efectivas(e).length;
        const { reco } = recoDe(a.rutina, e.exId, e.plan, gimnasioDe(estado, a));
        return h('li', {}, h('button', { class: 'renglon', onclick: () => ir({ n: 'serie', i }) },
          h('span', { class: 'orden' }, String(i + 1)),
          h('div', { class: 'crece' }, h('strong', {}, ej.nombre),
            h('span', { class: 'chico' }, n >= e.plan.series ? `✓ ${n} series` : `${n} de ${e.plan.series} series`)),
          n ? h('div', { class: 'carga' }, seriesTxtCorto(e, ej)) : cargaReco(reco, ej, e.plan)));
      })),
      h('button', { class: 'enlace', onclick: () => elegirEjercicio(agregarSoloHoy, { gym: gimnasioDe(estado, a) }) }, '+ Agregar un ejercicio solo hoy'),
      h('button', { class: `boton ancho ${falta >= 0 ? 'fondo-suelto' : 'primario'}`, onclick: terminar }, 'Terminar entrenamiento'),
    ],
  };
}
const seriesTxtCorto = (e, ej) => {
  const r = resumirEn(e, ej);
  return [pesoTxt(r.peso, ej), h('small', {}, r.series.map((s) => s.reps).join(' · '))];
};

function agregarSoloHoy(exId, plan) {
  estado.activa.entradas.push({ exId, plan, series: [] });
  guardar();
  ir({ n: 'serie', i: estado.activa.entradas.length - 1 });
}

function terminar() {
  const a = estado.activa;
  const conDatos = a.entradas.filter((e) => e.series.length);
  if (!conDatos.length) {
    confirmar({ titulo: 'No registraste ninguna serie', texto: 'Si sales, este entrenamiento no se guarda.', si: 'Salir sin guardar', peligro: true },
      () => { estado.activa = null; guardar(); ir({ n: 'hoy' }); });
    return;
  }
  const faltan = a.entradas.filter((e) => efectivas(e).length < e.plan.series).length;
  const cerrar = () => {
    estado.sesiones.push({ ...a, fin: ahora(), entradas: conDatos });
    estado.activa = null;
    guardar();
    ir({ n: 'sesion', id: a.id, recien: true });
  };
  if (!faltan) cerrar();
  else confirmar({ titulo: '¿Terminar ya?', texto: `${faltan === 1 ? 'Queda 1 ejercicio' : `Quedan ${faltan} ejercicios`} sin completar. Lo que ya registraste se guarda.`, si: 'Terminar' }, cerrar);
}

// ---------- Registrar series ----------

let borrador = null; // lo que está escrito y aún no se guarda
const abiertos = new Set(); // secciones desplegadas: siguen abiertas al volver a pintar
const desplegable = (titulo, ...hijos) => h('details', { open: abiertos.has(titulo), ontoggle: (ev) => { if (ev.target.open) abiertos.add(titulo); else abiertos.delete(titulo); } },
  h('summary', {}, titulo), h('div', { class: 'pila' }, hijos));

function pantallaSerie() {
  const a = estado.activa;
  const e = a?.entradas[vista.i];
  if (!e) return pantallaEntreno();
  const gym = gimnasioDe(estado, a);
  const ej = ejDe(e.exId, gym);
  const { reco, anterior, filas } = recoDe(a.rutina, e.exId, e.plan, gym);
  const antes = anterior && resumirEn(anterior.entrada, ej);
  const hechas = efectivas(e);
  const n = hechas.length;
  const completas = n >= e.plan.series;
  const llave = `${a.id}:${vista.i}:${e.series.length}`;
  if (borrador?.llave !== llave) {
    const ultima = hechas.at(-1);
    borrador = {
      llave, cal: false, extra: false,
      peso: ultima ? pesoEn(ultima, ej) : reco.peso ?? TIPOS[ej.tipo].inicio[ej.unidad],
      reps: reco.reps[Math.min(n, reco.reps.length - 1)],
    };
  }
  const { porSerie } = calcularPRs(estado, e.exId);
  const sigue = [...a.entradas.keys()].map((k) => (vista.i + 1 + k) % a.entradas.length)
    .find((k) => k !== vista.i && efectivas(a.entradas[k]).length < a.entradas[k].plan.series);

  const zonaEscalera = h('div');
  const dibujarEscalera = () => zonaEscalera.replaceChildren(escalera(e, ej, anterior, filas));
  dibujarEscalera();

  const registrando = !completas || borrador.extra; // hay una serie abierta en la tabla
  const botonGuardar = registrando
    ? h('button', { class: 'boton primario', onclick: () => guardarSerie(e, ej) })
    : h('button', { class: 'boton', onclick: () => { borrador.extra = true; pintar(); } }, 'Otra serie');
  const rotular = () => {
    if (!registrando) return;
    const que = borrador.cal ? 'calentamiento' : `serie ${n + 1}`;
    botonGuardar.replaceChildren(h('span', {}, `Guardar ${que}`), h('small', {}, `${pesoTxt(borrador.peso, ej)} × ${borrador.reps}`));
  };
  rotular();
  const lineaCarga = h('p', { class: 'chico', 'aria-live': 'polite' });
  const dibujarCarga = () => { lineaCarga.textContent = cargaTxt(borrador.peso, ej); lineaCarga.hidden = !lineaCarga.textContent; };
  dibujarCarga();
  const tabla = tablaSeries(e, ej, antes, porSerie, reco, registrando, () => { dibujarEscalera(); rotular(); dibujarCarga(); }, lineaCarga);
  const botonSeguir = !registrando && h('button', { class: 'boton primario', onclick: () => ir(sigue === undefined ? { n: 'entreno' } : { n: 'serie', i: sigue }) },
    sigue === undefined ? 'Volver a la lista' : `Sigue: ${estado.ejercicios[a.entradas[sigue].exId].nombre}`);

  return {
    pie: h('div', {}, preguntaRIR(e, n), h('div', { class: 'guardar' }, botonGuardar, botonSeguir)),
    cuerpo: [
      volver(`Rutina ${a.rutina}`, { n: 'entreno' }),
      h('div', {}, h('p', { class: 'chico' }, `Ejercicio ${vista.i + 1} de ${a.entradas.length}`), h('h1', {}, ej.nombre)),
      h('section', { class: 'pila junta' },
        reco.peso === null ? h('p', {}, `Primera vez: elige un peso con el que te salgan de ${e.plan.min} a ${e.plan.max} reps.`) : h('div', { class: 'meta-hoy' },
          h('span', {}, 'Tu meta'),
          h('span', { class: 'num' }, `${pesoTxt(reco.marca ?? reco.peso, enKg(ej))} × ${metaTxt(reco.reps)}`),
          reco.tipo === 'sube' && h('span', { class: 'etq amarilla' }, `Subes ${fmt(redondear((reco.marca ?? reco.peso) - reco.antes))} ${enKg(ej).unidad}`),
          reco.tipo === 'alivio' && h('span', { class: 'etq' }, 'Sesión ligera')),
        reco.tipo === 'alivio' && h('p', {}, reco.motivo),
        enLibras(ej) && reco.peso > 0 && h('p', {}, `Aquí carga ${pesoTxt(reco.peso, ej)}.`),
        reco.otro && h('p', {}, `Lo último fue en ${reco.otro.gimnasio}: ${seriesTxt(resumirEn(reco.otro.entrada, reco.otro.ej), reco.otro.ej)}.`),
        reco.otro && !reco.otro.sabida && h('p', { class: 'chico' }, 'Es tu primera vez con esta máquina aquí. Si la sientes distinta, cambia el peso: la app aprende la diferencia.'),
        reco.nota && h('p', { class: 'chico' }, reco.nota),
        h('p', { class: 'chico' }, [e.plan.descanso && `${descansoTxt(e.plan)} entre series.`, reco.tipo === 'alivio' ? 'Termina cada serie sin llegar al límite.' : objetivoRIR(e.plan).texto].filter(Boolean).join(' '))),
      !filas.length && !reco.otro && botonMarca(e.exId, gym),
      tabla,
      h('section', { class: 'placa' }, desplegable('Más opciones',
        !e.series.length && h('button', { class: 'boton ancho', onclick: () => pedirSustituto(gym, e.exId, a.rutina) }, '¿No hay esta máquina? Cambiar ejercicio'),
        h('label', { class: 'casilla' }, h('input', { type: 'checkbox', checked: borrador.cal, onchange: (ev) => { borrador.cal = ev.target.checked; if (completas) borrador.extra = true; pintar(); } }), 'Es calentamiento (no cuenta)'),
        h('p', { class: 'chico' }, `${TIPOS[ej.tipo].ayuda} Toca el número para escribirlo.`),
        (filas.length > 0 || reco.otro) && botonMarca(e.exId, gym),
        unidades('Unidad del peso', ej.unidad, (u) => {
          const paso = TIPOS[ej.tipo].paso[u];
          borrador.peso = compartido(ej) ? pesoEn({ peso: borrador.peso, unidad: ej.unidad }, { ...ej, unidad: u, paso }) : convertirCargable(borrador.peso, ej.unidad, u, paso);
          ponerMedida(estado, e.exId, gym, { unidad: u, paso });
          guardar(); pintar();
        }))),
      reco.tipo !== 'alivio' && h('section', { class: 'placa pila' },
        h('h2', {}, 'Cuánto te falta para subir de peso'),
        zonaEscalera,
        h('p', { class: 'chico' }, `Cada columna es una repetición y cada raya, una serie: fuerte lo de hoy, tenue lo de la vez pasada. ${e.plan.series === 1 ? `Cuando tu serie llegue a ${e.plan.max}` : `Cuando la primera llegue a ${e.plan.max} y las demás a ${e.plan.max - 1}`}, toca subir.`),
        reco.peso !== null && h('p', { class: 'chico' }, reco.motivo)),
    ],
  };
}

// Todas las series a la vista: hechas (se tocan para corregir), la que toca (con controles) y las que faltan.
function tablaSeries(e, ej, antes, porSerie, reco, registrando, alCambiar, lineaCarga) {
  const previa = (i) => h('span', { class: 'previa' }, antes?.series[i] ? `${fmt(antes.series[i].peso)} × ${repsTxt(antes.series[i])}` : '–');
  const pesos = []; // las que faltan siguen al peso que se está escribiendo
  let k = 0;
  const filas = e.series.map((s) => {
    const i = s.cal ? null : k++;
    return h('li', {}, h('button', { class: 'renglon-serie hecha', 'aria-label': `Editar ${s.cal ? 'calentamiento' : `serie ${i + 1}`}: ${fmt(pesoEn(s, ej))} ${ej.unidad} por ${s.reps}`, onclick: () => editarSerie(e, s, ej) },
      h('span', { class: 'marca' }, s.cal ? 'C' : '✓'),
      i === null ? h('span', { class: 'previa' }, 'Calent.') : previa(i),
      h('span', { class: 'dato' }, fmt(pesoEn(s, ej))),
      h('span', { class: 'dato' }, String(s.reps), rpeTxt(s.rir) && h('small', {}, rpeTxt(s.rir))),
      porSerie.has(s.id) && h('span', { class: 'etq amarilla pr' }, 'PR')));
  });
  if (registrando) {
    filas.push(h('li', { class: 'serie-activa' },
      h('div', { class: 'fila' }, h('span', { class: 'marca' }, borrador.cal ? 'C' : String(k + 1)),
        h('h2', { class: 'crece' }, borrador.cal ? 'Calentamiento' : `Serie ${k + 1}`),
        !borrador.cal && antes?.series[k] && h('span', { class: 'chico' }, `Antes ${fmt(antes.series[k].peso)} × ${repsTxt(antes.series[k])}`)),
      h('div', { class: 'dos' },
        control('Peso', ej, borrador.peso, ej.paso, 0, (v) => { borrador.peso = v; for (const p of pesos) p.textContent = fmt(v); alCambiar(); }),
        control('Repeticiones', null, borrador.reps, 1, 1, (v) => { borrador.reps = v; alCambiar(); })),
      lineaCarga));
    for (let i = borrador.cal ? k : k + 1; i < e.plan.series; i++) {
      const peso = h('span', { class: 'dato' }, fmt(borrador.peso));
      pesos.push(peso);
      filas.push(h('li', {}, h('div', { class: 'renglon-serie falta' }, h('span', { class: 'marca' }, String(i + 1)), previa(i), peso,
        h('span', { class: 'dato' }, String(reco.reps[Math.min(i, reco.reps.length - 1)])))));
    }
  }
  return h('section', { class: 'placa series' },
    h('div', { class: 'renglon-serie cabeza', 'aria-hidden': 'true' }, h('span', {}, 'Serie'), h('span', {}, 'Vez pasada'), h('span', {}, ej.unidad), h('span', {}, 'Reps')),
    h('ol', {}, filas));
}

// Botones 0 a 5+. Tocar el elegido lo quita.
const botonesRIR = (actual, alElegir) => h('div', { class: 'segmentos rir', role: 'group', 'aria-label': 'Repeticiones que te quedaban' },
  Array.from({ length: RIR_MAX + 1 }, (_, v) => h('button', {
    type: 'button', 'aria-pressed': String(actual === v), 'aria-label': v === 0 ? '0, no salía otra' : v === RIR_MAX ? '5 o más' : String(v),
    onclick: () => alElegir(actual === v ? null : v),
  }, v === RIR_MAX ? '5+' : String(v))));
const ponerRIR = (s, v) => { if (sinRIR(v)) delete s.rir; else s.rir = v; };

// Sale al guardar la última serie, junto al botón, y no frena el registro.
function preguntaRIR(e, n) {
  const s = e.series.at(-1);
  if (!s || s.cal || n < e.plan.series) return null;
  return h('div', { class: 'pregunta-rir' },
    h('p', { class: 'chico' }, 'Última serie: ¿cuántas reps más te salían? (opcional)'),
    botonesRIR(s.rir, (v) => {
      const previo = s.rir;
      ponerRIR(s, v);
      if (!guardar()) ponerRIR(s, previo);
      pintar();
    }));
}

// Escalera de la doble progresión: columnas = reps del rango, rayas = series.
function escalera(e, ejAqui, anterior, filas) {
  const ej = enKg(ejAqui); // la barra se mide en kg aunque aquí se cargue en lb
  const antes = anterior && resumirEn(anterior.entrada, ej);
  const { min, max, series } = e.plan;
  const hoy = resumirEn(e, ej);
  const peso = hoy?.peso ?? pesoEn({ peso: borrador.peso, unidad: ejAqui.unidad }, ej);
  const repsHoy = hoy?.reps ?? [];
  const repsAntes = antes && antes.peso === peso ? antes.reps : [];
  const cuantas = Math.max(series, repsHoy.length);
  const listo = llegoAlTope(repsHoy, series, max);
  // Ya completas: lo mismo que se va a proponer la próxima vez. Antes: un cálculo aproximado.
  const proxima = listo ? recomendar([e, ...filas.map((f) => f.entrada)].map((x) => (compartido(ej) ? entradaEn(x, ej) : x)), e.plan, ej) : null;
  const objetivo = objetivoRIR(e.plan).meta;
  const usaRIR = [...(hoy?.series ?? []), ...(antes?.series ?? [])].some((s) => !sinRIR(s.rir));
  const con = (reps) => siguientePeso(peso, reps, min, ej.paso, ej.tipo === 'corporal', usaRIR ? { rir: objetivo, meta: objetivo } : null);
  const pronto = con(series > 1 ? max - 1 : max); // si el salto es grande, hacen falta todas al tope
  const meta = proxima?.peso ?? (pronto.justo ? pronto : con(max)).peso;
  const repite = proxima && proxima.tipo !== 'sube';
  const escalones = Array.from({ length: max - min + 1 }, (_, k) => min + k);
  return h('div', { class: 'escalera', role: 'img', 'aria-label': `Rango de ${min} a ${max} reps con ${pesoTxt(peso, ej)}. Hoy: ${repsHoy.join(', ') || 'nada todavía'}. Vez pasada: ${repsAntes.join(', ') || 'otro peso o sin registro'}. ${proxima ? `La próxima: ${pesoTxt(meta, ej)}` : `Al llegar al tope subes a ${pesoTxt(meta, ej)}`}.` },
    escalones.map((r) => h('div', { class: 'escalon' },
      h('div', { class: 'rayas' }, Array.from({ length: cuantas }, (_, i) => h('i', { class: repsHoy[i] >= r ? 'hoy' : repsAntes[i] >= r ? 'antes' : '' }))),
      h('b', {}, String(r)))),
    h('div', { class: `escalon fin ${listo && !repite ? 'listo' : ''}` }, h('span', {}, repite ? 'repite' : listo ? 'la próxima' : 'y subes a'), h('b', {}, enLibras(ejAqui) ? `${fmt(meta)} kg` : fmt(meta))));
}

const unidades = (etiqueta, actual, alCambiar) => h('div', { class: 'segmentos unidades', role: 'group', 'aria-label': etiqueta },
  ['kg', 'lb'].map((u) => h('button', { type: 'button', 'aria-pressed': String(u === actual), onclick: () => { if (u !== actual) alCambiar(u); } }, u)));

function control(nombre, ej, valor, paso, minimo, alCambiar) {
  const id = `campo-${nombre}`;
  const entero = !ej;
  const campo = h('input', { id, inputmode: entero ? 'numeric' : 'decimal', autocomplete: 'off', value: String(valor), onfocus: (ev) => ev.target.select(), onchange: () => poner(leerNumero(campo.value)) });
  function poner(v) {
    if (!Number.isFinite(v)) v = valor;
    valor = Math.max(minimo, redondear(entero ? Math.round(v) : v));
    campo.value = String(valor);
    alCambiar(valor);
  }
  const mover = (s) => poner(redondear((Number.isFinite(leerNumero(campo.value)) ? leerNumero(campo.value) : valor) + s * paso));
  return h('div', { class: 'control' },
    h('button', { type: 'button', 'aria-label': `Menos ${nombre.toLowerCase()}`, onclick: () => mover(-1) }, '−'),
    h('div', {}, campo, h('label', { for: id }, ej ? `${nombre} (${ej.unidad})` : nombre)),
    h('button', { type: 'button', 'aria-label': `Más ${nombre.toLowerCase()}`, onclick: () => mover(1) }, '+'));
}
const leerNumero = (t) => (String(t).trim() === '' ? NaN : Number(String(t).trim().replace(',', '.')));

function listaSeries(e, ej, antes, porSerie, alEditar = null) {
  let k = 0;
  const filas = e.series.map((s) => {
    const i = s.cal ? null : k++;
    const previa = i === null ? null : antes?.series[i];
    const prs = porSerie.get(s.id);
    return h('li', {}, h('button', { class: 'serie-hecha', 'aria-label': `Editar ${s.cal ? 'calentamiento' : `serie ${i + 1}`}`, onclick: () => editarSerie(e, s, ej, alEditar) },
      h('span', { class: 'n' }, s.cal ? 'Calent.' : `Serie ${i + 1}`),
      h('span', { class: 'num' }, `${fmt(pesoEn(s, ej))} × ${repsTxt(s)}`, s.unidad !== ej.unidad && h('small', {}, ` (${fmt(s.peso)} ${s.unidad})`)),
      prs && h('span', { class: 'etq amarilla' }, 'PR'),
      previa && h('span', { class: 'chico antes' }, `antes ${fmt(previa.peso)} × ${repsTxt(previa)}`)));
  });
  for (let i = k; antes && i < antes.series.length; i++) {
    filas.push(h('li', {}, h('div', { class: 'serie-hecha' }, h('span', { class: 'n' }, `Serie ${i + 1}`),
      h('span', { class: 'chico antes' }, `antes ${fmt(antes.series[i].peso)} × ${repsTxt(antes.series[i])}`))));
  }
  return h('ul', { class: 'lista', style: 'padding:0' }, filas);
}

// ---------- Marcas iniciales, siempre en kg ----------

const botonMarca = (exId, gym) => {
  const m = marcaDe(estado, exId);
  return h('button', { class: `boton ancho ${m ? 'fondo-suelto' : ''}`, onclick: () => pedirMarca(exId, gym) },
    m ? `Tu marca: ${marcaTxt(m, estado.ejercicios[exId])}. Cambiar` : 'Poner mi marca en kg');
};

function pedirMarca(exId, gym) {
  const ej = ejDe(exId, gym);
  const m = marcaDe(estado, exId);
  const enK = { ...ej, unidad: 'kg', paso: TIPOS[ej.tipo].paso.kg };
  const copia = { peso: m?.peso ?? TIPOS[ej.tipo].inicio.kg, reps: m?.reps ?? 5 };
  const detalle = h('p', { class: 'chico', 'aria-live': 'polite' });
  const dibujar = () => {
    const aqui = ej.unidad === 'kg' ? null : compartido(ej) ? cargaDe(copia.peso, 'lb', ej.paso) : convertirCargable(copia.peso, 'kg', 'lb', ej.paso);
    detalle.textContent = [cargaTxt(copia.peso, enK), aqui > 0 && `En ${nombreGym(gym)} son ${pesoTxt(aqui, ej)}. ${compartido(ej) ? cargaTxt(aqui, ej) : ''}`].filter(Boolean).join(' ');
  };
  dibujar();
  const listo = (marca) => { ponerMarca(estado, exId, marca); if (!estado.activa?.entradas[vista.i]?.series.length) borrador = null; guardar(); cerrarDialogo(); pintar(); };
  abrirDialogo(
    h('h2', {}, `Tu marca · ${ej.nombre}`),
    h('p', { class: 'chico' }, `Tu mejor serie hasta hoy, siempre en kg. ${TIPOS[ej.tipo].ayuda}`),
    control('Tu peso', enK, copia.peso, enK.paso, 0, (v) => { copia.peso = v; dibujar(); }),
    control('Tus reps', null, copia.reps, 1, 1, (v) => { copia.reps = v; }),
    detalle,
    h('div', { class: 'acciones' },
      m && h('button', { class: 'boton peligro', onclick: () => listo(null) }, 'Quitar'),
      h('button', { class: 'boton', onclick: cerrarDialogo }, 'Cancelar'),
      h('button', { class: 'boton primario', onclick: () => { document.activeElement?.blur?.(); listo({ ...copia, fecha: m?.fecha ?? ahora() }); } }, 'Guardar')),
  );
}

function pantallaMarcas() {
  const gym = estado.gimnasio;
  const vistos = new Set();
  return { pestana: vista.atras?.n ?? 'ajustes', cuerpo: [
    volver(vista.atras ? 'Hoy' : 'Ajustes', vista.atras ?? { n: 'ajustes' }),
    h('div', {}, h('h1', {}, 'Tus marcas'), h('p', { class: 'chico' }, 'Tu mejor serie de cada ejercicio, en kg. La app la pasa a lo que se carga en cada gimnasio y te propone superarla.')),
    RUTINAS.map((r) => {
      const ids = estado.rutinas[r].map((it) => resolver(estado, it, gym)).filter((id) => id && !vistos.has(id) && vistos.add(id));
      return ids.length > 0 && [h('h2', {}, `Rutina ${r}`), h('ul', { class: 'lista' }, ids.map((id) => {
        const m = marcaDe(estado, id);
        return h('li', {}, h('button', { class: 'renglon', onclick: () => pedirMarca(id, gym) },
          h('strong', { class: 'crece' }, estado.ejercicios[id].nombre),
          m ? h('div', { class: 'carga' }, pesoTxt(m.peso, { ...estado.ejercicios[id], unidad: 'kg' }), h('small', {}, `× ${m.reps}`)) : h('span', { class: 'chico' }, 'Poner marca')));
      }))];
    }),
  ] };
}

let ultimoGuardado = 0;
function guardarSerie(e, ej) {
  if (Date.now() - ultimoGuardado < 400) return; // un doble toque no guarda dos series
  ultimoGuardado = Date.now();
  document.activeElement?.blur?.(); // aplica lo que se estaba escribiendo
  const s = { id: nuevoId(), peso: borrador.peso, unidad: ej.unidad, reps: borrador.reps, cal: borrador.cal };
  e.series.push(s);
  marcarHay(estado, gimnasioDe(estado, estado.activa), e.exId, true); // si lo hiciste, lo hay
  if (!guardar()) { e.series.pop(); return; }
  const prs = calcularPRs(estado, e.exId).porSerie.get(s.id);
  pintar();
  if (prs) avisar(`PR: ${prs.map((t) => NOMBRE_PR[t].toLowerCase()).join(' y ')} · ${pesoTxt(s.peso, ej)} × ${s.reps}`, 'pr', 3600);
  else avisar(s.cal ? 'Calentamiento guardado' : `Serie guardada: ${pesoTxt(s.peso, ej)} × ${s.reps}`, '', 1600);
}

function editarSerie(e, s, ejVisto, alTerminar) {
  // Se corrige en la unidad en que se cargó.
  const ej = s.unidad === ejVisto.unidad ? ejVisto : { ...ejVisto, unidad: s.unidad, paso: TIPOS[ejVisto.tipo].paso[s.unidad] };
  const copia = { peso: s.peso, reps: s.reps, cal: s.cal };
  let rir = s.rir;
  const zonaRIR = h('div', { class: 'pila junta' });
  const conRIR = !sinRIR(s.rir) || (efectivas(e).at(-1) === s && efectivas(e).length >= e.plan.series);
  const dibujarRIR = () => zonaRIR.replaceChildren(...(copia.cal || !conRIR ? [] : [
    h('p', { class: 'chico' }, '¿Cuántas reps más te salían? (opcional)'), botonesRIR(rir, (v) => { rir = v; dibujarRIR(); })]));
  dibujarRIR();
  const listo = () => { guardar(); cerrarDialogo(); (alTerminar ?? pintar)(); };
  abrirDialogo(
    h('h2', {}, `Corregir serie · ${ej.nombre}`),
    control('Peso', ej, copia.peso, ej.paso, 0, (v) => { copia.peso = v; }),
    control('Repeticiones', null, copia.reps, 1, 1, (v) => { copia.reps = v; }),
    zonaRIR,
    h('label', { class: 'casilla' }, h('input', { type: 'checkbox', checked: copia.cal, onchange: (ev) => { copia.cal = ev.target.checked; dibujarRIR(); } }), 'Es calentamiento (no cuenta)'),
    h('div', { class: 'acciones' },
      h('button', { class: 'boton peligro', onclick: () => { e.series.splice(e.series.indexOf(s), 1); listo(); } }, 'Borrar'),
      h('button', { class: 'boton', onclick: cerrarDialogo }, 'Cancelar'),
      h('button', { class: 'boton primario', onclick: () => { Object.assign(s, copia, { unidad: ej.unidad }); ponerRIR(s, s.cal ? null : rir); listo(); } }, 'Guardar')),
  );
}

// ---------- Una sesión: resumen al terminar y detalle ----------

function pantallaSesion() {
  const s = estado.sesiones.find((x) => x.id === vista.id);
  if (!s) return pantallaHoy();
  const cuenta = { cumple: 0, sube: 0, igual: 0, baja: 0, nuevo: 0 };
  let totalPR = 0;
  const bloques = s.entradas.map((e) => {
    const aqui = ejDe(e.exId, gimnasioDe(estado, s));
    const ej = enKg(aqui);
    const r = resumirEn(e, ej);
    const anterior = previas(estado, s.rutina, e.exId, s.inicio)[0];
    const antes = anterior && resumirEn(anterior.entrada, ej);
    const c = r && fueLigera(estado, s, e) ? { dir: 'cumple', texto: 'Sesión ligera' } : comparar(antes, r, ej.unidad);
    if (c) cuenta[c.dir]++;
    const { porSerie } = calcularPRs(estado, e.exId);
    totalPR += e.series.filter((x) => porSerie.has(x.id)).length;
    // Solo tiene sentido decir "la próxima" si esta es la última vez que lo hizo.
    const filas = previas(estado, s.rutina, e.exId);
    const reco = r && filas[0]?.sesion.id === s.id ? recoDe(s.rutina, e.exId, planVigente(s, e), gimnasioDe(estado, s)).reco : null;
    return h('section', { class: 'placa' },
      h('div', { class: 'fila' }, h('h2', { class: 'crece' }, ej.nombre), c && etiquetaDir(c)),
      listaSeries(e, ej, antes, porSerie),
      reco && h('div', { class: 'proxima' }, h('span', { class: reco.tipo === 'sube' ? 'etq amarilla' : 'etq' }, `La próxima: ${pesoTxt(reco.marca ?? reco.peso, ej)}${enLibras(aqui) ? ` (${pesoTxt(reco.peso, aqui)})` : ''} × ${metaTxt(reco.reps)}`), h('p', { class: 'chico' }, reco.motivo)),
      reco?.nota && h('p', { class: 'chico' }, reco.nota));
  });
  const partes = [
    cuenta.sube && `${cuenta.sube} ${cuenta.sube === 1 ? 'ejercicio subió' : 'ejercicios subieron'}`,
    cuenta.cumple && `${cuenta.cumple} ${cuenta.cumple === 1 ? 'fue sesión ligera' : 'fueron sesión ligera'}`,
    cuenta.igual && `${cuenta.igual} igual`, cuenta.baja && `${cuenta.baja} abajo`, cuenta.nuevo && `${cuenta.nuevo} por primera vez`,
    totalPR && `${totalPR} ${totalPR === 1 ? 'PR' : 'PRs'}`,
  ].filter(Boolean);
  return {
    pestana: vista.recien ? 'hoy' : 'comparar',
    cuerpo: [
      volver(vista.recien ? 'Hoy' : vista.atras?.n === 'ejercicio' ? 'Ejercicio' : 'Comparar', vista.recien ? { n: 'hoy' } : vista.atras ?? { n: 'comparar', rutina: s.rutina }),
      h('div', {}, h('h1', {}, `Rutina ${s.rutina}, semana ${numeroSemana(estado, s.inicio)}`), h('p', { class: 'chico' }, `${fechaLarga(s.inicio)}${variosGyms() ? `, ${nombreGym(gimnasioDe(estado, s))}` : ''}. ${partes.join(', ')}.`)),
      bloques,
      h('p', { class: 'chico' }, 'Toca una serie para corregirla o anotar cuántas reps te quedaban (@8 = 2, @9 = 1, @10 = ninguna). Los PRs y la siguiente carga se recalculan.'),
      h('button', { class: 'boton peligro fondo-suelto ancho', onclick: () => confirmar({ titulo: '¿Borrar este entrenamiento?', texto: `Se borran todas las series de la rutina ${s.rutina} del ${fechaCorta(s.inicio)}. No se puede deshacer.`, si: 'Borrar', peligro: true },
        () => { estado.sesiones = estado.sesiones.filter((x) => x !== s); guardar(); ir({ n: 'comparar', rutina: s.rutina }); }) }, 'Borrar entrenamiento'),
    ],
  };
}
const planVigente = (s, e) => estado.rutinas[s.rutina].find((it) => resolver(estado, it, gimnasioDe(estado, s)) === e.exId) ?? e.plan;

// ---------- Comparar semanas ----------

function pantallaComparar() {
  const rutina = vista.rutina ?? sesionesDe(estado).at(-1)?.rutina ?? 'A';
  const ses = sesionesDe(estado, rutina);
  const cabeza = [
    h('h1', {}, 'Comparar semanas'),
    h('div', { class: 'segmentos letras', role: 'group', 'aria-label': 'Rutina' }, RUTINAS.map((r) => h('button', { 'aria-pressed': String(r === rutina), 'aria-label': `Rutina ${r}`, onclick: () => ir({ n: 'comparar', rutina: r }) }, r))),
  ];
  if (!ses.length) return { cuerpo: [cabeza, h('div', { class: 'placa vacio' }, `Cuando termines tu primera rutina ${rutina}, aquí la vas a comparar con la de la semana siguiente.`)] };

  const ahoraS = ses.find((s) => s.id === vista.b) ?? ses.at(-1);
  const gymDe = (s) => gimnasioDe(estado, s);
  const anteriores = ses.slice(0, ses.indexOf(ahoraS)).reverse();
  // Mejor contra la última vez en el mismo gimnasio: son las mismas máquinas.
  const antesS = ses.find((s) => s.id === vista.a) ?? anteriores.find((s) => gymDe(s) === gymDe(ahoraS)) ?? anteriores[0] ?? null;
  const elegir = (cual, etiqueta, actual) => h('label', { class: 'campo' }, etiqueta,
    h('select', { onchange: (ev) => { vista = { n: 'comparar', rutina, a: antesS?.id, b: ahoraS.id, [cual]: ev.target.value }; pintar(); } },
      ses.map((s) => { const o = h('option', { value: s.id }, etiquetaSesion(s)); o.selected = s === actual; return o; })));

  // Una fila por ejercicio: la misma máquina de otro gimnasio va en la misma fila, cada una en su unidad.
  const unicos = (xs) => xs.reduce((ya, id) => (ya.some((x) => mismaMaquina(estado, x, id)) ? ya : [...ya, id]), []);
  const ids = unicos([...ahoraS.entradas, ...(antesS?.entradas ?? [])].map((e) => e.exId));
  const buscar = (s, id) => {
    const entrada = s?.entradas.find((x) => x.exId === id) ?? s?.entradas.find((x) => mismaMaquina(estado, x.exId, id));
    if (!entrada) return null;
    const ej = enKg(ejDe(entrada.exId, gymDe(s)));
    const r = resumirEn(entrada, ej);
    return r && { sesion: s, entrada, ej, r };
  };
  const todos = unicos(ses.toReversed().flatMap((s) => s.entradas.map((e) => e.exId)));
  const juntas = (id) => new Set(ses.map((s) => buscar(s, id)?.entrada.exId).filter(Boolean)).size > 1;

  return { cuerpo: [
    cabeza,
    ses.length > 1
      ? h('div', { class: variosGyms() ? 'pila junta' : 'dos' }, elegir('a', 'Antes', antesS), elegir('b', 'Después', ahoraS))
      : h('p', { class: 'chico' }, `Solo hay una rutina ${rutina} registrada (${etiquetaSesion(ahoraS)}). La comparación aparece con la segunda.`),
    antesS && gymDe(antesS) !== gymDe(ahoraS) && h('p', { class: 'chico' }, 'Son gimnasios distintos. En las máquinas, el cambio es aproximado: la app usa la equivalencia que aprendió de tus sesiones anteriores en los dos. "Punto de partida" es la primera vez que pasas de uno a otro.'),
    antesS && antesS !== ahoraS && h('ul', { class: 'lista' }, ids.map((id) => {
      const x = buscar(antesS, id); const y = buscar(ahoraS, id);
      const { ej } = y ?? x ?? { ej: ejDe(id, gymDe(ahoraS)) };
      const entre = x && y && x.entrada.exId !== y.entrada.exId;
      const c = y && fueLigera(estado, y.sesion, y.entrada) ? { dir: 'cumple', texto: 'Sesión ligera' } : entre ? compararEntre(estado, x, y)
        : x && y ? comparar(resumirEn(x.entrada, ej), y.r, ej.unidad) : { dir: 'nuevo', texto: y ? 'Nuevo' : 'No se hizo' };
      const lado = (f, cls) => h('div', { class: cls }, f
        ? [h('div', { class: 'num' }, pesoTxt(f.r.peso, f.ej)), h('div', { class: 'chico' }, `${f.r.series.map(repsTxt).join(' · ')} reps`)]
        : h('div', { class: 'chico' }, 'Sin registro'));
      return h('li', { style: 'padding:14px 0' },
        h('div', { class: 'fila' }, h('h2', { class: 'crece' }, entre ? ej.nombre : nombreEj(ej)), etiquetaDir(c)),
        h('div', { class: 'versus' }, lado(x, 'vieja'), lado(y, '')));
    })),
    h('h2', {}, 'Todas las semanas'),
    h('div', { class: 'tabla', tabindex: '0', role: 'region', 'aria-label': `Todas las semanas de la rutina ${rutina}` }, h('table', {},
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Ejercicio'), ses.toReversed().map((s) => h('th', { scope: 'col' }, etiquetaSesion(s))))),
      h('tbody', {}, todos.map((id) => h('tr', {}, h('th', { scope: 'row' }, juntas(id) ? estado.ejercicios[id].nombre : nombreEj(estado.ejercicios[id])), ses.toReversed().map((s) => {
        const f = buscar(s, id);
        return h('td', {}, f ? [h('b', {}, pesoTxt(f.r.peso, f.ej)), f.r.series.map(repsTxt).join(' · ')] : '–');
      })))))),
    h('button', { class: 'boton fondo-suelto ancho', onclick: () => ir({ n: 'sesion', id: ahoraS.id }) }, `Abrir o corregir ${etiquetaSesion(ahoraS)}`),
  ] };
}

// ---------- Progreso por ejercicio ----------

const cabezaProgreso = (cual) => [
  h('h1', {}, 'Progreso'),
  h('div', { class: 'segmentos', role: 'group', 'aria-label': 'Qué ver' }, [['progreso', 'Récords'], ['volumen', 'Series por músculo']].map(([n, nombre]) => h('button', { 'aria-pressed': String(n === cual), onclick: () => ir({ n }) }, nombre))),
];

function pantallaVolumen() {
  const actual = Math.max(1, numeroSemana(estado, ahora()));
  const sem = Math.min(vista.sem ?? actual, actual);
  const hecho = volumenSemana(estado, sem, trabajoDe);
  const antes = sem > 1 ? volumenSemana(estado, sem - 1, trabajoDe).musculos : {};
  const plan = volumenPlan(estado, estado.gimnasio, trabajoDe);
  const nada = { directos: 0, indirectos: 0, total: 0 };
  const con = MUSCULOS.filter((m) => hecho.musculos[m] || plan.musculos[m]);
  const sin = MUSCULOS.filter((m) => !con.includes(m));
  const porElegir = [...new Set([...hecho.sinMusculo, ...plan.sinMusculo].map((id) => estado.ejercicios[id].nombre))];
  const mover = (a) => { vista = { n: 'volumen', sem: a }; pintar(); };
  const partes = (v) => [`${v.directos} ${v.directos === 1 ? 'directa' : 'directas'}`, v.indirectos && `${v.indirectos} ${v.indirectos === 1 ? 'indirecta' : 'indirectas'}`].filter(Boolean).join(' + ');

  return { pestana: 'progreso', cuerpo: [
    cabezaProgreso('volumen'),
    h('div', { class: 'fila iconitos' },
      h('button', { 'aria-label': 'Semana anterior', disabled: sem <= 1, onclick: () => mover(sem - 1) }, '‹'),
      h('h2', { class: 'crece centro', 'aria-live': 'polite' }, `Semana ${sem}${sem === actual ? ' (esta)' : ''}`),
      h('button', { 'aria-label': 'Semana siguiente', disabled: sem >= actual, onclick: () => mover(sem + 1) }, '›')),
    porElegir.length > 0 && h('section', { class: 'placa pila' },
      h('p', { class: 'chico' }, 'Estos ejercicios aún no cuentan. Elige el músculo principal de cada uno.'),
      porElegir.map((nombre) => h('label', { class: 'campo' }, nombre, h('select', { onchange: (ev) => {
        for (const e of Object.values(estado.ejercicios)) if (e.nombre === nombre) e.musculo = ev.target.value;
        guardar(); pintar();
      } }, h('option', { value: '' }, 'Elegir músculo'), MUSCULOS.map((m) => h('option', { value: m }, m)))))),
    con.length > 0 && h('ul', { class: 'lista' }, con.map((m) => {
      const v = hecho.musculos[m] ?? nada; const meta = plan.musculos[m]?.total ?? 0;
      return h('li', { class: 'musculo' },
        h('div', { class: 'fila' },
          h('div', { class: 'crece' }, h('strong', {}, m), h('p', { class: 'chico' }, partes(v))),
          h('div', { class: 'carga' }, fmt(v.total), meta > 0 && h('span', { class: 'meta-vol' }, ` de ${fmt(meta)}`), sem > 1 && h('small', {}, `Semana ${sem - 1}: ${fmt(antes[m]?.total ?? 0)}`))),
        h('div', { class: 'barra-vol', 'aria-hidden': 'true' }, h('i', { class: meta && v.total >= meta ? 'llena' : null, style: `width:${meta ? Math.min(100, (v.total / meta) * 100) : 100}%` })));
    })),
    sin.length > 0 && h('p', { class: 'chico' }, `Sin series en tu rutina: ${sin.join(', ')}.`),
    h('section', { class: 'placa metodo chico' },
      h('p', {}, `Una serie cuenta 1 para el músculo principal y ½ para los que ayudan: en press banca, 1 de pecho y ½ de tríceps. No cuentan los calentamientos ni el entrenamiento que aún no terminas.`),
      h('p', {}, `"De" es lo que suma tu rutina de hoy (A, B y C${variosGyms() ? ` en ${nombreGym(estado.gimnasio)}` : ''}); no es un número ideal. Más series suelen dar más músculo, pero cada una suma menos que la anterior.`)),
  ] };
}

function pantallaProgreso() {
  const ids = Object.keys(estado.ejercicios).filter((id) => historial(estado, id).length)
    .sort((a, b) => estado.ejercicios[a].nombre.localeCompare(estado.ejercicios[b].nombre, 'es'));
  return { cuerpo: [
    cabezaProgreso('progreso'),
    ids.length
      ? h('ul', { class: 'lista' }, ids.map((id) => {
        const ej = enKg(ejDe(id, estado.gimnasio));
        const filas = historial(estado, id);
        const { mejorPeso } = calcularPRs(estado, id);
        return h('li', {}, h('button', { class: 'renglon', onclick: () => ir({ n: 'ejercicio', id }) },
          h('div', { class: 'crece' }, h('strong', {}, nombreEj(ej)), h('span', { class: 'chico' }, `${filas.length} ${filas.length === 1 ? 'sesión' : 'sesiones'}`)),
          h('div', { class: 'carga' }, pesoTxt(pesoEn(mejorPeso.serie, ej), ej), h('small', {}, `récord × ${mejorPeso.serie.reps}`))));
      }))
      : h('div', { class: 'placa vacio' }, 'Aquí salen tus récords y la gráfica de cada ejercicio después de tu primer entrenamiento.'),
  ] };
}

function pantallaEjercicio() {
  const ej = estado.ejercicios[vista.id] && enKg(ejDe(vista.id, estado.gimnasio));
  const filas = historial(estado, vista.id);
  if (!ej || !filas.length) return pantallaProgreso();
  const { porSerie, mejorPeso, mejorRM, mejorReps } = calcularPRs(estado, vista.id);
  const corporal = ej.tipo === 'corporal';
  const medidas = corporal
    ? { reps: ['Mejor serie', (r) => Math.max(...r.series.map((s) => s.reps)), 'reps'], peso: ['Lastre', (r) => r.peso, ej.unidad] }
    : { rm: ['Máximo estimado', (r) => redondear(r.rm ?? 0, 1), ej.unidad], peso: ['Peso', (r) => r.peso, ej.unidad] };
  const medida = medidas[vista.m] ? vista.m : Object.keys(medidas)[0];
  const [, valor, unidad] = medidas[medida];
  const puntos = filas.map(({ sesion, entrada }) => {
    const r = resumirEn(entrada, ej);
    return { sesion, y: valor(r), detalle: seriesTxt(r, ej), pr: entrada.series.some((s) => porSerie.has(s.id)) };
  });
  const lectura = h('div', { class: 'lectura', 'aria-live': 'polite' });
  const zona = h('div', { class: 'grafica' });
  const enUnidad = (x) => (x ? pesoEn(x.serie, ej) : null);

  return {
    pestana: 'progreso',
    cuerpo: [
      volver('Progreso', { n: 'progreso' }),
      h('h1', {}, nombreEj(ej)),
      h('section', { class: 'placa datos' },
        h('div', {}, h('span', { class: 'chico' }, corporal ? 'Lastre récord' : 'Peso récord'), h('span', { class: 'num' }, pesoTxt(enUnidad(mejorPeso), ej)), h('span', { class: 'chico' }, `× ${mejorPeso.serie.reps}, ${fechaCorta(mejorPeso.fecha)}`)),
        !corporal && mejorRM && h('div', {}, h('span', { class: 'chico' }, 'Máx. estimado'), h('span', { class: 'num' }, `${fmt(unRM(enUnidad(mejorRM), mejorRM.serie.reps), 1)} ${ej.unidad}`), h('span', { class: 'chico' }, `${fmt(enUnidad(mejorRM))} × ${mejorRM.serie.reps}, ${fechaCorta(mejorRM.fecha)}`)),
        h('div', {}, h('span', { class: 'chico' }, 'Más reps'), h('span', { class: 'num' }, String(mejorReps.serie.reps)), h('span', { class: 'chico' }, `con ${fmt(enUnidad(mejorReps))} ${ej.unidad}`))),
      h('div', { class: 'segmentos', role: 'group', 'aria-label': 'Qué ver en la gráfica' }, Object.entries(medidas).map(([k, [nombre]]) => h('button', { 'aria-pressed': String(k === medida), onclick: () => { vista = { ...vista, m: k }; pintar(); } }, nombre))),
      h('section', { class: 'placa pila junta' }, lectura, zona,
        medida === 'rm' && h('p', { class: 'chico' }, 'Lo que podrías levantar una sola vez, calculado con tu mejor serie del día. Sirve para comparar 60 × 8 con 65 × 5. Arriba de 10 reps es menos exacto.')),
      h('h2', {}, 'Historial'),
      h('ul', { class: 'lista' }, puntos.toReversed().map((p) => h('li', {}, h('button', { class: 'renglon', onclick: () => ir({ n: 'sesion', id: p.sesion.id, atras: vista }) },
        h('div', { class: 'crece' }, h('strong', {}, p.detalle), h('span', { class: 'chico' }, `Rutina ${p.sesion.rutina}, ${etiquetaSesion(p.sesion)}`)),
        p.pr && h('span', { class: 'etq amarilla' }, 'PR'))))),
    ],
    despues: () => graficar(zona, lectura, puntos, unidad),
  };
}

function graficar(zona, lectura, puntos, unidad) {
  const W = zona.clientWidth || 320; const H = 200;
  const m = { l: 38, r: 14, t: 14, b: 26 };
  const ys = puntos.map((p) => p.y);
  let lo = Math.min(...ys); let hi = Math.max(...ys);
  const holgura = Math.max((hi - lo) * 0.15, hi * 0.03, 1);
  lo = Math.max(0, lo - holgura); hi += holgura;
  const bruto = (hi - lo) / 3; const mag = 10 ** Math.floor(Math.log10(bruto));
  const salto = Math.max(1, [1, 2, 2.5, 5, 10].map((k) => k * mag).find((k) => k >= bruto));
  const marcas = [];
  for (let v = Math.ceil(lo / salto) * salto; v <= hi + 1e-9; v += salto) marcas.push(redondear(v));
  const t = puntos.map((p) => Date.parse(p.sesion.inicio));
  const x = (i) => (puntos.length === 1 ? (m.l + W - m.r) / 2 : m.l + 6 + ((t[i] - t[0]) / (t.at(-1) - t[0])) * (W - m.l - m.r - 12));
  const y = (v) => H - m.b - ((v - lo) / (hi - lo)) * (H - m.t - m.b);

  const mira = svg('line', { class: 'mira', y1: m.t, y2: H - m.b });
  const foco = svg('circle', { r: 6.5 });
  let actual = puntos.length - 1;
  function mostrar(i) {
    actual = i;
    const p = puntos[i];
    mira.setAttribute('x1', x(i)); mira.setAttribute('x2', x(i));
    foco.setAttribute('cx', x(i)); foco.setAttribute('cy', y(p.y));
    lectura.replaceChildren(
      h('div', { class: 'fila' }, h('span', { class: 'num' }, `${fmt(p.y, 1)} ${unidad}`), p.pr && h('span', { class: 'etq amarilla' }, 'PR')),
      h('p', { class: 'chico' }, `${etiquetaSesion(p.sesion)}: ${p.detalle}`));
  }
  const cerca = (ev) => {
    const px = ((ev.clientX - dibujo.getBoundingClientRect().left) / dibujo.getBoundingClientRect().width) * W;
    let mejor = 0;
    puntos.forEach((_, i) => { if (Math.abs(x(i) - px) < Math.abs(x(mejor) - px)) mejor = i; });
    if (mejor !== actual) mostrar(mejor);
  };
  const extremos = puntos.length > 1 ? [[0, 'start', x(0) - 6], [puntos.length - 1, 'end', x(puntos.length - 1) + 6]] : [[0, 'middle', x(0)]];
  const dibujo = svg('svg', {
    viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', tabindex: '0',
    'aria-label': `Gráfica de ${puntos.length} sesiones, de ${fmt(ys[0], 1)} a ${fmt(ys.at(-1), 1)} ${unidad}. Usa las flechas para recorrerla.`,
    onpointerdown: cerca, onpointermove: cerca,
    onkeydown: (ev) => {
      const d = { ArrowLeft: -1, ArrowRight: 1 }[ev.key];
      if (d) { ev.preventDefault(); mostrar(Math.min(puntos.length - 1, Math.max(0, actual + d))); }
    },
  },
  svg('rect', { width: W, height: H, fill: 'transparent' }),
  marcas.map((v) => [svg('line', { class: 'reja', x1: m.l, x2: W - m.r, y1: y(v), y2: y(v) }), svg('text', { x: m.l - 7, y: y(v) + 4, 'text-anchor': 'end' }, fmt(v))]),
  extremos.map(([i, ancla, px]) => svg('text', { x: px, y: H - 7, 'text-anchor': ancla }, fechaCorta(puntos[i].sesion.inicio))),
  mira,
  puntos.length > 1 && svg('path', { class: 'linea', d: puntos.map((p, i) => `${i ? 'L' : 'M'}${x(i)} ${y(p.y)}`).join('') }),
  puntos.length <= 30 && puntos.map((p, i) => svg('circle', { cx: x(i), cy: y(p.y), r: 4 })),
  foco);
  zona.replaceChildren(dibujo);
  mostrar(actual);
}

// ---------- Ajustes y rutinas ----------

function pantallaAjustes() {
  const r = estado.respaldo;
  return { cuerpo: [
    h('h1', {}, 'Ajustes'),
    h('h2', {}, 'Tus rutinas'),
    h('ul', { class: 'lista' }, RUTINAS.map((x) => h('li', {}, h('button', { class: 'renglon', onclick: () => ir({ n: 'rutina', rutina: x }) },
      h('span', { class: 'orden' }, x),
      h('div', { class: 'crece' }, h('strong', {}, `Rutina ${x}`), h('span', { class: 'chico' }, estado.rutinas[x].map((it) => estado.ejercicios[it.exId].nombre).join(', ') || 'Sin ejercicios')),
      h('span', { 'aria-hidden': 'true' }, '›'))))),
    h('button', { class: 'boton fondo-suelto ancho', onclick: () => ir({ n: 'marcas' }) }, 'Tus marcas en kg'),
    h('h2', {}, 'Tus gimnasios'),
    h('ul', { class: 'lista' }, gimnasiosActivos(estado).map((g) => h('li', {}, h('button', { class: 'renglon', onclick: () => ir({ n: 'gimnasio', id: g.id }) },
      h('div', { class: 'crece' }, h('strong', {}, g.nombre), g.id === estado.gimnasio && h('span', { class: 'chico' }, 'Elegido ahora')),
      h('span', { 'aria-hidden': 'true' }, '›'))))),
    h('button', { class: 'boton fondo-suelto ancho', onclick: nuevoGym }, 'Agregar gimnasio'),
    h('h2', {}, 'Tus datos'),
    h('section', { class: 'placa pila' },
      h('p', { class: 'chico' }, `Todo se guarda solo en este teléfono. Si borras la app sin tener una copia, se pierde. ${r.fecha ? `Última copia: ${fechaCorta(r.fecha)}.` : 'Todavía no has guardado ninguna copia.'}`),
      h('button', { class: 'boton primario ancho', onclick: respaldar }, 'Guardar copia'),
      h('div', { class: 'acciones' },
        h('button', { class: 'boton', onclick: elegirCopia }, 'Restaurar copia'),
        h('button', { class: 'boton', onclick: exportarCSV }, 'Exportar CSV'))),
    h('h2', {}, 'Cómo se calcula tu siguiente peso'),
    h('section', { class: 'placa metodo' },
      h('p', {}, 'Con el mismo peso, buscas al menos una repetición más en total. Cuando la primera serie llega al tope del rango y las demás quedan a una rep o menos, la app te sube el peso y vuelves al mínimo. Si el salto de peso es grande, espera a que lleguen todas.'),
      h('p', {}, 'El peso nuevo sale de tu máximo estimado: peso × (1 + reps ÷ 30). Por ejemplo, 60 kg × 8 equivale a un máximo de 76 kg, y con 65 kg te quedas en unas 5 reps. Nunca sube más de 10 %, salvo que el salto más chico de tu equipo sea mayor.'),
      h('p', {}, 'Si en la última serie anotas cuántas reps más te salían, también cuenta: deja margen al subir y, si llegaste al tope sin margen, te pide repetir una vez. En el historial sale con arroba: @8 es que te quedaban 2, @9 que te quedaba 1 y @10 que no salía otra.'),
      h('p', {}, 'Si quedas dos sesiones seguidas por debajo del mínimo, te sugiere bajar un poco. Si llevas tres sin sumar reps, te propone una sesión ligera, con 10 % menos o lo más cercano que se pueda cargar, solo en ese ejercicio, y a la siguiente vuelves a tu peso. Es una guía: siempre puedes cambiar el peso al registrar.')),
    h('h2', {}, 'Acerca de'),
    h('section', { class: 'placa pila junta' }, h('strong', {}, 'Overload'), h('p', {}, 'Esta aplicación fue creada por Alan de Diego.')),
  ] };
}

// ---------- Gimnasios ----------

function selectorGym() {
  const campo = h('select', { onchange: () => {
    if (campo.value === '+') { campo.value = estado.gimnasio; nuevoGym(); return; }
    estado.gimnasio = campo.value;
    guardar(); pintar();
  } }, gimnasiosActivos(estado).map((g) => { const o = h('option', { value: g.id }, g.nombre); o.selected = g.id === estado.gimnasio; return o; }),
  h('option', { value: '+' }, '+ Agregar gimnasio'));
  return h('label', { class: 'campo crece' }, 'Gimnasio', campo);
}

function pedirNombreGym(titulo, actual, boton, alGuardar, conUnidad = false) {
  let unidad = 'kg';
  const zonaUnidad = h('div', { class: 'fila' });
  const pintarUnidad = () => zonaUnidad.replaceChildren(h('span', { class: 'crece' }, 'Pesos en'), unidades('Unidad de los pesos', unidad, (u) => { unidad = u; pintarUnidad(); }));
  if (conUnidad) pintarUnidad();
  const campo = h('input', { value: actual, autocomplete: 'off', maxlength: '40' });
  const error = h('p', { role: 'alert', class: 'etq baja', style: 'white-space:normal' });
  abrirDialogo(h('form', { class: 'pila', novalidate: true, onsubmit: (ev) => {
    ev.preventDefault();
    const nombre = campo.value.trim();
    const falla = !nombre ? 'Escribe el nombre del gimnasio.'
      : sinAcentos(nombre) !== sinAcentos(actual) && gimnasiosActivos(estado).some((g) => sinAcentos(g.nombre) === sinAcentos(nombre)) ? 'Ya tienes un gimnasio con ese nombre.' : null;
    if (falla) { error.textContent = falla; return; }
    cerrarDialogo();
    alGuardar(nombre, unidad);
  } }, h('h2', {}, titulo), h('label', { class: 'campo' }, 'Nombre', campo), conUnidad && zonaUnidad, error,
  h('div', { class: 'acciones' }, h('button', { type: 'button', class: 'boton', onclick: cerrarDialogo }, 'Cancelar'), h('button', { type: 'submit', class: 'boton primario' }, boton))));
}

function nuevoGym() {
  const atras = vista.n === 'hoy' ? { n: 'hoy', rutina: vista.rutina ?? siguienteRutina(estado) } : undefined;
  pedirNombreGym('Agregar gimnasio', '', 'Agregar', (nombre, unidad) => {
    // El primero ocupa el lugar de "Mi gimnasio", el de fábrica, si nunca se usó.
    const [g] = estado.gimnasios;
    const deFabrica = estado.gimnasios.length === 1 && g.nombre === 'Mi gimnasio' && !g.hay && !estado.sesiones.length && !estado.activa;
    const id = deFabrica ? g.id : nuevoId();
    if (deFabrica) { g.nombre = nombre; ponerUnidadGimnasio(estado, id, unidad); } else estado.gimnasios.push({ id, nombre, unidad });
    estado.gimnasio = id;
    guardar();
    ir({ n: 'gimnasio', id, atras });
  }, true);
}

// Qué se hace en este gimnasio en cada lugar de las rutinas.
function pantallaGimnasio() {
  const g = gimnasiosActivos(estado).find((x) => x.id === vista.id);
  if (!g) return pantallaAjustes();
  const primera = vista.atras?.rutina;
  const orden = RUTINAS.filter((r) => estado.rutinas[r].length).sort((a, b) => (b === primera) - (a === primera));
  const aqui = [...new Set(orden.flatMap((r) => estado.rutinas[r]).map((it) => resolver(estado, it, g.id)).filter(Boolean))];
  const faltan = aqui.filter((id) => !hayEn(estado, g.id, id));
  const extras = otrasMaquinas(estado, g.id);
  const marcar = (ids) => { ids.forEach((id) => marcarHay(estado, g.id, id, true)); guardar(); pintar(); };
  return {
    pestana: vista.atras ? 'hoy' : 'ajustes',
    cuerpo: [
      volver(vista.atras ? 'Hoy' : 'Ajustes', vista.atras ?? { n: 'ajustes' }),
      h('h1', {}, g.nombre),
      h('p', { class: 'chico' }, 'Marca si hay cada cosa; se guarda solo. Con No eliges qué hacer en su lugar. Toca el nombre para cambiar kilos o libras y el equipo.'),
      h('section', { class: 'placa pila junta' }, h('div', { class: 'fila' }, h('h2', { class: 'crece' }, 'Pesos en'),
        unidades('Unidad de los pesos en este gimnasio', g.unidad ?? 'kg', (u) => { ponerUnidadGimnasio(estado, g.id, u); guardar(); pintar(); })),
      h('p', { class: 'chico' }, 'Vale para todos los ejercicios de aquí. Si una máquina viene diferente, cámbiala al registrar.')),
      faltan.length > 0 && h('div', { class: 'fila' }, h('p', { class: 'crece' }, `${aqui.length - faltan.length} de ${aqui.length} revisados`),
        h('button', { class: 'boton fondo-suelto', onclick: () => marcar(faltan) }, 'Sí hay lo demás')),
      orden.map((r) => [
        h('h2', {}, `Rutina ${r}`),
        h('ul', { class: 'lista' }, estado.rutinas[r].map((it) => {
          const id = resolver(estado, it, g.id);
          const ej = ejDe(id, g.id); const base = estado.ejercicios[it.exId];
          const detalle = !ej ? 'No se hace aquí' : `${TIPOS[ej.tipo].nombre}, saltos de ${fmt(ej.paso)} ${ej.unidad}${it.por?.[g.id] && ej.nombre !== base.nombre ? `. En lugar de ${base.nombre}` : ''}`;
          const nombre = (ej ?? base).nombre;
          return h('li', { class: 'fila' }, h('button', { class: 'renglon crece', onclick: () => adaptar(r, it, g.id) },
            h('div', { class: `crece ${ej ? '' : 'omitido'}` }, h('strong', {}, nombre), h('span', { class: 'chico' }, detalle))),
          h('div', { class: 'segmentos hay', role: 'group', 'aria-label': `¿Hay ${nombre}?` },
            h('button', { 'aria-pressed': String(Boolean(ej && hayEn(estado, g.id, id))), onclick: () => {
              if (!ej) delete it.por[g.id];
              marcar([id ?? resolver(estado, it, g.id)]);
            } }, 'Sí'),
            h('button', { 'aria-pressed': String(!ej), onclick: () => ej && pedirSustituto(g.id, id, r) }, 'No')));
        })),
      ]),
      h('h2', {}, 'Otras máquinas de aquí'),
      extras.length > 0 && h('ul', { class: 'lista' }, extras.map((id) => {
        const ej = ejDe(id, g.id);
        return h('li', {}, h('button', { class: 'renglon', onclick: () => editarExtra(id, g) },
          h('div', { class: 'crece' }, h('strong', {}, ej.nombre), h('span', { class: 'chico' }, `${TIPOS[ej.tipo].nombre}, saltos de ${fmt(ej.paso)} ${ej.unidad}`)),
          h('span', { 'aria-hidden': 'true' }, '›')));
      })),
      h('p', { class: 'chico' }, 'Las que no están en tus rutinas. Salen primero cuando te falte una parecida.'),
      h('button', { class: 'boton fondo-suelto ancho', onclick: () => elegirEjercicio((id) => marcar([id]), {
        gym: g.id, excluir: new Set([...aqui, ...extras]), conPlan: false, tipoNuevo: 'maquina', titulo: 'Agregar máquina', boton: 'Agregar', yaEsta: 'Ya está en este gimnasio.',
      }) }, '+ Agregar máquina'),
      primera && h('button', { class: 'boton primario ancho', onclick: () => ir(vista.atras) }, `Listo, ir a la rutina ${primera}`),
      h('div', { class: 'acciones' },
        h('button', { class: 'boton fondo-suelto', onclick: () => pedirNombreGym('Cambiar nombre', g.nombre, 'Guardar', (nombre) => { g.nombre = nombre; guardar(); pintar(); }) }, 'Cambiar nombre'),
        gimnasiosActivos(estado).length > 1 && h('button', { class: 'boton peligro fondo-suelto', onclick: () => confirmar({ titulo: `¿Quitar ${g.nombre}?`, texto: 'Ya no saldrá para elegir. Los entrenamientos que hiciste ahí se conservan.', si: 'Quitar', peligro: true }, () => {
          g.borrado = true;
          if (estado.gimnasio === g.id) estado.gimnasio = gimnasiosActivos(estado)[0].id;
          guardar(); ir({ n: 'ajustes' });
        }) }, 'Quitar gimnasio')),
    ],
  };
}

function adaptar(rutina, it, gym) {
  const id = resolver(estado, it, gym);
  const ej = ejDe(id, gym); const base = estado.ejercicios[it.exId];
  const poner = (nuevo) => { ponerEnGimnasio(estado, it, gym, nuevo); marcarHay(estado, gym, nuevo, true); guardar(); pintar(); };
  const opcion = (texto, fn) => h('button', { class: 'boton ancho', onclick: () => { cerrarDialogo(); fn(); } }, texto);
  const usados = estado.rutinas[rutina].map((x) => resolver(estado, x, gym));
  abrirDialogo(
    h('div', {}, h('h2', {}, (ej ?? base).nombre), h('p', { class: 'chico' }, `${ej ? TIPOS[ej.tipo].nombre : 'No se hace'} en ${nombreGym(gym)}`)),
    ej && h('div', { class: 'fila' }, h('span', { class: 'crece' }, 'Pesos en'), unidades('Unidad del peso', ej.unidad, (u) => {
      ponerMedida(estado, id, gym, { unidad: u, paso: TIPOS[ej.tipo].paso[u] }); guardar(); pintar(); adaptar(rutina, it, gym);
    })),
    ej && opcion('Cambiar equipo o salto de peso', () => editarItem(rutina, it, gym, true)),
    opcion(`Usar otro ejercicio en la rutina ${rutina}`, () => elegirEjercicio(poner, { gym, excluir: new Set(usados), conPlan: false })),
    it.por && gym in it.por && opcion(`Volver a ${base.nombre}`, () => { delete it.por[gym]; marcarHay(estado, gym, resolver(estado, it, gym), true); guardar(); pintar(); }),
    ej && opcion('No hacerlo aquí', () => { ponerEnGimnasio(estado, it, gym, null); guardar(); pintar(); }),
    h('button', { class: 'enlace', onclick: cerrarDialogo }, 'Cancelar'));
}

// No hay esa máquina: primero ofrece las parecidas que ya marcaste, luego las demás del mismo grupo.
function pedirSustituto(gym, exId, rutina) {
  const { nombre } = estado.ejercicios[exId];
  const usados = new Set(estado.rutinas[rutina].map((it) => resolver(estado, it, gym)));
  if (estado.activa && gimnasioDe(estado, estado.activa) === gym) estado.activa.entradas.forEach((e) => usados.add(e.exId));
  const buscar = (n) => Object.values(estado.ejercicios).find((e) => e.nombre === n && (!e.gimnasio || e.gimnasio === gym))?.id;
  const propias = otrasMaquinas(estado, gym).map((id) => estado.ejercicios[id].nombre).filter((n) => !CATALOGO.some((c) => c.nombre === n));
  const hay = (n) => hayEn(estado, gym, buscar(n));
  const opciones = [...alternativasDe(nombre), ...propias]
    .filter((n) => n !== nombre && !usados.has(buscar(n)) && hay(n) !== false)
    .sort((a, b) => Boolean(hay(b)) - Boolean(hay(a)));
  const usar = (nuevo) => {
    const repetida = cambiarMaquina(estado, gym, exId, nuevo);
    borrador = null;
    guardar();
    if (vista.n === 'serie' && !nuevo) ir({ n: 'entreno' }); else pintar();
    if (repetida.length) avisar(`En la rutina ${repetida.join(' y ')} ya estaba ese ejercicio, así que ahí no se repite.`, '', 5000);
  };
  const usarNombre = (n) => {
    const { tipo } = CATALOGO.find((c) => c.nombre === n) ?? {};
    const unidad = unidadGym(gym);
    usar(buscar(n) ?? guardarEjercicio(null, { nombre: n, tipo, unidad, paso: TIPOS[tipo].paso[unidad] }, gym));
  };
  const opcion = (texto, fn) => h('button', { class: 'boton ancho', onclick: () => { cerrarDialogo(); fn(); } }, texto);
  abrirDialogo(
    h('div', {}, h('h2', {}, `No hay ${nombre}`), h('p', { class: 'chico' }, `¿Qué haces en su lugar en ${nombreGym(gym)}?`)),
    opciones.map((n) => opcion(hay(n) ? `${n} (sí hay)` : n, () => usarNombre(n))),
    opcion('Buscar otro o crear uno', () => elegirEjercicio(usar, { gym, excluir: usados, conPlan: false })),
    opcion('Nada, saltarlo aquí', () => usar(null)),
    h('button', { class: 'enlace', onclick: cerrarDialogo }, 'Cancelar'));
}

function editarExtra(id, g) {
  const quitar = () => { delete g.hay[id]; guardar(); cerrarDialogo(); pintar(); };
  dialogoEjercicio({ titulo: `Máquina en ${g.nombre}`, ej: ejDe(id, g.id), plan: null, boton: 'Guardar', quitar }, (ej) => {
    const nuevo = guardarEjercicio(id, ej, g.id);
    delete g.hay[id];
    marcarHay(estado, g.id, nuevo, true);
    guardar(); pintar();
  });
}

const unidadGym = (gym) => estado.gimnasios.find((g) => g.id === gym)?.unidad ?? 'kg';

// Guarda un ejercicio y devuelve su id. Si uno de peso libre se hace con otro equipo
// en este gimnasio, se crea aparte para no cambiarlo en los demás.
function guardarEjercicio(id, datos, gym) {
  const previo = estado.ejercicios[id];
  const aparte = previo && !previo.gimnasio && previo.tipo !== datos.tipo && gimnasiosActivos(estado).length > 1;
  if (previo && !aparte) {
    if (previo.gimnasio || previo.tipo !== datos.tipo) Object.assign(previo, datos);
    else { // compartido: la unidad y el salto son solo de este gimnasio
      previo.nombre = datos.nombre;
      ponerMedida(estado, id, gym, datos);
    }
    return id;
  }
  const nuevo = nuevoId();
  estado.ejercicios[nuevo] = { id: nuevo, ...datos, ...(aparte || !esLibre(datos) ? { gimnasio: gym } : { medidas: { [gym]: { unidad: datos.unidad, paso: datos.paso } } }) };
  return nuevo;
}

function pantallaRutina() {
  const { rutina } = vista;
  const gym = estado.gimnasio;
  const items = estado.rutinas[rutina];
  const cambiar = (fn) => { fn(); guardar(); pintar(); };
  const mover = (i, d) => cambiar(() => { const [x] = items.splice(i, 1); items.splice(i + d, 0, x); });
  return {
    pestana: 'ajustes',
    cuerpo: [
      volver('Ajustes', { n: 'ajustes' }),
      h('h1', {}, `Rutina ${rutina}`),
      estado.activa?.rutina === rutina && h('p', { class: 'chico' }, 'Tienes un entrenamiento de esta rutina en curso. Los cambios se ven desde el siguiente.'),
      gimnasiosActivos(estado).length > 1 && selectorGym(),
      items.length
        ? h('ol', { class: 'lista' }, items.map((it, i) => {
          const id = resolver(estado, it, gym);
          const ej = ejDe(id ?? it.exId, gym);
          return h('li', { class: 'fila' },
            h('button', { class: `renglon crece ${id ? '' : 'omitido'}`, onclick: () => (id ? editarItem(rutina, it, gym) : adaptar(rutina, it, gym)) },
              h('span', { class: 'orden' }, String(i + 1)),
              h('div', { class: 'crece' }, h('strong', {}, ej.nombre), h('span', { class: 'chico' }, id ? `${planTxt(it)} reps, saltos de ${fmt(ej.paso)} ${ej.unidad}` : `No se hace en ${nombreGym(gym)}`))),
            h('div', { class: 'iconitos' },
              h('button', { 'aria-label': `Subir ${ej.nombre} en el orden`, disabled: i === 0, onclick: () => mover(i, -1) }, '↑'),
              h('button', { 'aria-label': `Bajar ${ej.nombre} en el orden`, disabled: i === items.length - 1, onclick: () => mover(i, 1) }, '↓')));
        }))
        : h('div', { class: 'placa vacio' }, 'Agrega los ejercicios en el orden en que los haces.'),
      h('button', { class: 'boton primario ancho', onclick: () => elegirEjercicio((exId, plan) => cambiar(() => items.push({ exId, ...plan })), { gym, excluir: new Set(items.map((x) => resolver(estado, x, gym))) }) }, 'Agregar ejercicio'),
      items.length > 0 && h('p', { class: 'chico' }, gimnasiosActivos(estado).length > 1 ? 'El orden, las series y las reps valen para todos tus gimnasios. El equipo, solo para el elegido.' : 'Toca un ejercicio para cambiar series, reps o el salto de peso.'),
    ],
  };
}

// Elige del catálogo, de los propios, o crea uno nuevo.
function elegirEjercicio(alElegir, { gym, excluir = new Set(), conPlan = true, tipoNuevo = 'barra', titulo = conPlan ? 'Agregar ejercicio' : 'Usar este ejercicio', boton = conPlan ? 'Agregar' : 'Usar', yaEsta = 'Ese ejercicio ya está en la rutina.' }) {
  const propios = Object.values(estado.ejercicios).filter((e) => !e.gimnasio || e.gimnasio === gym);
  const nombres = new Set(propios.map((e) => sinAcentos(e.nombre)));
  const opciones = [
    ...propios.filter((e) => !excluir.has(e.id)).map((e) => ({ nombre: e.nombre, tipo: e.tipo, id: e.id })),
    ...CATALOGO.filter((c) => !nombres.has(sinAcentos(c.nombre))),
  ].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const lista = h('ul', { class: 'lista', style: 'padding:0' });
  const buscador = h('input', { type: 'search', placeholder: 'Buscar o escribir uno nuevo', autocomplete: 'off', oninput: () => llenar() });
  function llenar() {
    const texto = buscador.value.trim();
    const q = sinAcentos(texto);
    const hay = opciones.filter((o) => sinAcentos(o.nombre).includes(q));
    const nuevo = texto && !nombres.has(q) && !opciones.some((o) => sinAcentos(o.nombre) === q);
    lista.replaceChildren(
      ...hay.map((o) => h('li', {}, h('button', { class: 'renglon', onclick: () => formulario(o) },
        h('div', { class: 'crece' }, h('strong', {}, o.nombre), h('span', { class: 'chico' }, TIPOS[o.tipo].nombre)), h('span', { 'aria-hidden': 'true' }, '+')))),
      ...(nuevo ? [h('li', {}, h('button', { class: 'renglon', onclick: () => formulario({ nombre: texto, tipo: tipoNuevo, min: 5, max: 8 }) }, h('strong', { class: 'crece' }, `Crear "${texto}"`), '+'))] : []),
      ...(!nuevo && !hay.length ? [h('li', { class: 'vacio' }, yaEsta)] : []));
  }
  function formulario(o) {
    const usado = o.id && RUTINAS.flatMap((r) => estado.rutinas[r]).find((it) => resolver(estado, it, gym) === o.id);
    const cat = CATALOGO.find((c) => c.nombre === o.nombre);
    const plan = { series: usado?.series ?? 3, min: usado?.min ?? o.min ?? cat?.min ?? 5, max: usado?.max ?? o.max ?? cat?.max ?? 8 };
    const base = o.id ? ejDe(o.id, gym) : { nombre: o.nombre, tipo: o.tipo, unidad: unidadGym(gym), paso: null };
    dialogoEjercicio({ titulo, ej: base, plan: conPlan ? plan : null, boton },
      (ej, p) => alElegir(guardarEjercicio(o.id, ej, gym), p));
  }
  llenar();
  abrirDialogo(
    h('div', { class: 'fila' }, h('h2', { class: 'crece' }, 'Elige un ejercicio'), h('button', { class: 'enlace', onclick: cerrarDialogo }, 'Cerrar')),
    h('label', { class: 'campo' }, 'Ejercicio', buscador), lista).className = 'arriba'; // fijo, para que no brinque con el teclado
}
const sinAcentos = (t) => t.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

function editarItem(rutina, it, gym, soloEquipo = false) {
  const id = resolver(estado, it, gym);
  dialogoEjercicio({
    titulo: soloEquipo ? `Equipo en ${nombreGym(gym)}` : 'Editar ejercicio', ej: ejDe(id, gym), plan: soloEquipo ? null : it, boton: 'Guardar',
    quitar: !soloEquipo && (() => { estado.rutinas[rutina] = estado.rutinas[rutina].filter((x) => x !== it); guardar(); cerrarDialogo(); pintar(); avisar('Ejercicio quitado. Su historial sigue guardado.'); }),
  }, (ej, plan) => {
    const nuevo = guardarEjercicio(id, ej, gym);
    if (nuevo !== id) ponerEnGimnasio(estado, it, gym, nuevo);
    if (plan) Object.assign(it, plan);
    guardar(); pintar();
  });
}

function dialogoEjercicio({ titulo, ej, plan, boton, quitar }, alGuardar) {
  const entrada = (value, modo = 'numeric') => h('input', { inputmode: modo, autocomplete: 'off', value: String(value) });
  const opciones = (pares, actual) => h('select', {}, pares.map(([v, t]) => { const o = h('option', { value: v }, t); o.selected = v === actual; return o; }));
  const nombre = h('input', { value: ej.nombre, autocomplete: 'off' });
  const tipo = opciones(Object.entries(TIPOS).map(([k, t]) => [k, t.nombre]), ej.tipo);
  const unidad = opciones([['kg', 'kg'], ['lb', 'lb']], ej.unidad);
  const paso = entrada(ej.paso ?? TIPOS[ej.tipo].paso[ej.unidad], 'decimal');
  const p0 = plan ?? { series: 1, min: 1, max: 2 }; // sin plan solo se edita el equipo
  const series = entrada(p0.series); const min = entrada(p0.min); const max = entrada(p0.max);
  const error = h('p', { role: 'alert', class: 'etq baja', style: 'white-space:normal' });
  const pasoTipico = () => { paso.value = String(TIPOS[tipo.value].paso[unidad.value]); };
  tipo.addEventListener('change', pasoTipico);
  unidad.addEventListener('change', pasoTipico);
  const campo = (t, el) => h('label', { class: 'campo' }, t, el);
  const enviar = (ev) => {
    ev.preventDefault();
    const v = { series: leerNumero(series.value), min: leerNumero(min.value), max: leerNumero(max.value) };
    const p = leerNumero(paso.value);
    const falla = !nombre.value.trim() ? 'Escribe el nombre del ejercicio.'
      : !Object.values(v).every((x) => Number.isInteger(x) && x > 0) ? 'Series y repeticiones deben ser números enteros.'
        : v.series > 10 ? 'Usa 10 series como máximo.'
          : v.min >= v.max ? 'El máximo de reps debe ser mayor que el mínimo, por ejemplo de 5 a 8.'
            : v.max > 30 ? 'Usa 30 reps como máximo.'
              : !(p > 0) ? 'El salto de peso debe ser mayor que 0.' : null;
    if (falla) { error.textContent = falla; return; }
    cerrarDialogo();
    alGuardar({ nombre: nombre.value.trim(), tipo: tipo.value, unidad: unidad.value, paso: redondear(p) }, plan ? v : null);
  };
  abrirDialogo(h('form', { class: 'pila', onsubmit: enviar, novalidate: true },
    h('h2', {}, titulo),
    campo('Nombre', nombre),
    plan ? h('div', { class: 'dos' }, campo('Series', series), campo('Equipo', tipo)) : campo('Equipo', tipo),
    plan && h('div', { class: 'dos' }, campo('Reps mínimas', min), campo('Reps máximas', max)),
    h('div', { class: 'dos' }, campo('Unidad', unidad), campo('Salto mínimo', paso)),
    h('p', { class: 'chico' }, 'El salto es lo mínimo que puedes agregar en tu gym: con dos discos de 1.25 kg son 2.5 kg.'),
    error,
    h('div', { class: 'acciones' },
      quitar && h('button', { type: 'button', class: 'boton peligro', onclick: quitar }, 'Quitar'),
      h('button', { type: 'button', class: 'boton', onclick: cerrarDialogo }, 'Cancelar'),
      h('button', { type: 'submit', class: 'boton primario' }, boton))));
}

// ---------- Respaldo ----------

const hoyISO = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('-'); };

// En el iPhone abre la hoja de compartir ("Guardar en Archivos"); en la Mac descarga.
async function entregar(nombre, texto, tipo) {
  const archivo = new File([texto], nombre, { type: tipo });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [archivo] })) {
    try { await navigator.share({ files: [archivo] }); return true; } catch (e) {
      if (e.name === 'AbortError') return false;
    }
  }
  const url = URL.createObjectURL(archivo);
  const a = h('a', { href: url, download: nombre });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return true;
}

async function respaldar() {
  const marca = { fecha: ahora(), sesiones: estado.sesiones.length };
  if (!await entregar(`overload-copia-${hoyISO()}.json`, JSON.stringify({ ...estado, respaldo: marca }, null, 1), 'application/json')) return;
  estado.respaldo = marca;
  guardar(); pintar(); avisar('Copia lista');
}

async function exportarCSV() {
  if (!estado.sesiones.length) { avisar('Todavía no hay entrenamientos que exportar.'); return; }
  if (await entregar(`overload-${hoyISO()}.csv`, `\uFEFF${aCSV(estado)}`, 'text/csv')) avisar('CSV listo');
}

function elegirCopia() {
  const campo = h('input', { type: 'file', accept: '.json,application/json', onchange: async () => {
    const archivo = campo.files[0];
    if (!archivo) return;
    let nuevo;
    try { nuevo = validar(JSON.parse(await archivo.text())); } catch (e) {
      abrirDialogo(h('h2', {}, 'No se pudo restaurar'), h('p', {}, e instanceof SyntaxError ? 'El archivo no es una copia de Overload.' : e.message), h('p', { class: 'chico' }, 'Tus datos no cambiaron.'), h('button', { class: 'boton primario', onclick: cerrarDialogo }, 'Entendido'));
      return;
    }
    confirmar({
      titulo: '¿Reemplazar tus datos con esta copia?',
      texto: `La copia tiene ${nuevo.sesiones.length} entrenamientos. Lo que hay ahora en el teléfono (${estado.sesiones.length} entrenamientos) se reemplaza y no se puede deshacer.`,
      si: 'Reemplazar', peligro: true,
    }, () => { const previo = estado; estado = nuevo; if (!guardar()) { estado = previo; return; } ir({ n: 'hoy' }); avisar('Copia restaurada'); });
  } });
  campo.hidden = true;
  $('dialogo').after(campo);
  campo.click();
  setTimeout(() => campo.remove(), 120000);
}

// ---------- Arranque ----------

const PANTALLAS = {
  hoy: pantallaHoy, entreno: pantallaEntreno, serie: pantallaSerie, sesion: pantallaSesion, comparar: pantallaComparar,
  progreso: pantallaProgreso, volumen: pantallaVolumen, ejercicio: pantallaEjercicio, ajustes: pantallaAjustes, rutina: pantallaRutina, gimnasio: pantallaGimnasio, marcas: pantallaMarcas,
};

pintar();
if (guardadoRoto) avisar('No pude leer tus datos y los aparté sin borrarlos. Restaura tu última copia en Ajustes.', 'error', 12000);

// Si la app está abierta en dos ventanas, ambas muestran lo último guardado.
addEventListener('storage', (ev) => { if (ev.key === CLAVE) { estado = cargar(); pintar(); } });
addEventListener('resize', () => { if (vista.n === 'ejercicio') pintar(); });

// Sin internet: se activa al publicarla (https). En la Mac se prueba con ?offline.
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.search.includes('offline'))) {
  navigator.serviceWorker.register('sw.js');
}
