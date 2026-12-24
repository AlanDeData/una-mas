// Overload · cálculos. Aquí no hay nada de pantalla: solo funciones que reciben
// datos y devuelven resultados, para poder probarlas con `node --test pruebas/`.

export const RUTINAS = ['A', 'B', 'C'];
const KG_POR_LB = 0.45359237;
const TOPE_SUBIDA = 0.10;      // ACSM: subir entre 2 y 10 %
const MAX_REPS_1RM = 12;       // con más reps el 1RM estimado deja de ser confiable
const MISMO_PESO = 0.05;       // kg de tolerancia al comparar pesos

// Tipos de equipo: el "paso" es el salto de peso más chico que suele haber en un gym.
export const TIPOS = {
  barra: { nombre: 'Barra', paso: { kg: 2.5, lb: 5 }, inicio: { kg: 20, lb: 45 }, ayuda: 'Peso total, con la barra incluida.' },
  mancuernas: { nombre: 'Mancuernas', paso: { kg: 2, lb: 5 }, inicio: { kg: 10, lb: 20 }, ayuda: 'Peso de una sola mancuerna.' },
  maquina: { nombre: 'Máquina de placas', paso: { kg: 5, lb: 10 }, inicio: { kg: 20, lb: 40 }, ayuda: 'El peso que marca la máquina.' },
  discos: { nombre: 'Máquina de discos', paso: { kg: 2.5, lb: 5 }, inicio: { kg: 20, lb: 45 }, ayuda: 'La suma de los discos que pones, sin contar la máquina.' },
  polea: { nombre: 'Polea', paso: { kg: 2.5, lb: 5 }, inicio: { kg: 10, lb: 20 }, ayuda: 'El peso que marca la polea.' },
  corporal: { nombre: 'Peso corporal', paso: { kg: 2.5, lb: 5 }, inicio: { kg: 0, lb: 0 }, ayuda: 'Solo el lastre que agregas; 0 si no usas.' },
};

// ---------- Números y unidades ----------

export const redondear = (n, dec = 2) => Math.round((n + Number.EPSILON) * 10 ** dec) / 10 ** dec;
export const aKg = (peso, unidad) => (unidad === 'lb' ? peso * KG_POR_LB : peso);

export function convertir(peso, de, a) {
  if (de === a) return peso;
  return redondear(de === 'lb' ? peso * KG_POR_LB : peso / KG_POR_LB, 1);
}

// Fórmula de Epley: peso × (1 + reps / 30). Con 1 rep es el peso mismo.
export function unRM(peso, reps) {
  if (!(peso > 0) || !(reps > 0)) return null;
  return reps === 1 ? peso : peso * (1 + reps / 30);
}

// Epley al revés: ¿cuántas reps saldrían con otro peso?
const repsEsperadas = (rm, peso) => (rm / peso - 1) * 30;

// ---------- Esfuerzo: RIR (reps que quedaban) y RPE (@) ----------

// serie.rir es opcional: 0 = no salía otra, 5 = cinco o más. Sin dato se omite; nunca se pone 0.
export const RIR_MAX = 5;
const CAMBIO_RIR = 1.5;        // el RIR se estima con ±1 rep de error: un cambio de 1 no dice nada
export const sinRIR = (rir) => rir === null || rir === undefined;
export const rpeTxt = (rir) => (sinRIR(rir) ? '' : rir >= RIR_MAX ? '@≤5' : `@${10 - rir}`);

// meta: el RIR con el que se calcula el siguiente peso. minimo: con menos que eso, primero se consolida.
export function objetivoRIR({ max }) {
  if (max <= 8) return { meta: 2, minimo: 1, texto: 'Deja unas 2 reps en reserva.' };
  if (max <= 10) return { meta: 2, minimo: 1, texto: 'Deja 1 o 2 reps en reserva.' };
  return { meta: 1, minimo: 0, texto: 'Deja 1 rep en reserva; la última serie puede llegar a 0.' };
}

// ---------- Resumen de un ejercicio en una sesión ----------

export const efectivas = (entrada) => entrada.series.filter((s) => !s.cal);

// El "peso de trabajo" es el más alto del día, sin contar calentamiento.
export function resumir(entrada, unidad) {
  const series = efectivas(entrada).map((s) => ({ ...s, peso: convertir(s.peso, s.unidad, unidad), unidad }));
  if (!series.length) return null;
  const peso = Math.max(...series.map((s) => s.peso));
  const deTrabajo = series.filter((s) => s.peso === peso);
  const reps = deTrabajo.map((s) => s.reps);
  const rms = series.map((s) => unRM(s.peso, s.reps)).filter((x) => x !== null);
  return {
    peso,
    reps,
    rir: deTrabajo.at(-1).rir ?? null, // el de la última serie de trabajo
    series,
    totalReps: series.reduce((t, s) => t + s.reps, 0),
    rm: rms.length ? Math.max(...rms) : null,
  };
}

// ---------- La marca va en kg; cada gimnasio la traduce a lo que se puede cargar ----------

// Los ejercicios compartidos entre gimnasios (los que no tienen gimnasio propio) se miden
// siempre en kg, en pasos de 2.5. Un peso en libras cuenta como la marca en kg más cercana:
// así 60 kg y 135 lb (barra + 45 por lado) son el mismo peso y se comparan solo por reps.
const REJILLA = 2.5;
const DISCOS = { kg: [20, 15, 10, 5, 2.5, 1.25], lb: [45, 35, 25, 10, 5, 2.5] };
export const compartido = (ej) => !ej.gimnasio;

export const aMarca = (peso, unidad) => (unidad === 'kg' || !(peso > 0) ? peso
  : Math.max(REJILLA, Math.round((peso * KG_POR_LB) / REJILLA) * REJILLA));

// Al revés: cuánto cargar para esos kg. Si dos cargas cuentan igual (130 y 135 lb), la más pesada.
export function cargaDe(kg, unidad, paso) {
  if (unidad === 'kg' || !(kg > 0)) return kg;
  const w = redondear(Math.floor((kg + REJILLA / 2) / KG_POR_LB / paso - 1e-9) * paso);
  return w > 0 && aMarca(w, 'lb') === kg ? w : convertirCargable(kg, 'kg', 'lb', paso);
}

// El peso de una serie, visto en la unidad de ese ejercicio en ese gimnasio.
export function pesoEn(s, ej) {
  if (s.unidad === ej.unidad) return s.peso;
  if (!compartido(ej)) return convertir(s.peso, s.unidad, ej.unidad);
  return ej.unidad === 'kg' ? aMarca(s.peso, s.unidad) : cargaDe(s.peso, ej.unidad, ej.paso);
}
export const entradaEn = (entrada, ej) => ({ ...entrada, series: entrada.series.map((s) => ({ ...s, peso: pesoEn(s, ej), unidad: ej.unidad })) });
export const resumirEn = (entrada, ej) => resumir(entradaEn(entrada, ej), ej.unidad);

// El mismo ejercicio medido como marca: en kg si es compartido; si no, tal cual (cada máquina en lo suyo).
export const enKg = (ej) => (!compartido(ej) || ej.unidad === 'kg' ? ej : { ...ej, unidad: 'kg', paso: Math.max(REJILLA, ej.paso / 2) });

// Discos por lado con la barra incluida en el total. null = pesa menos que la barra.
export function discosPorLado(total, unidad) {
  const barra = TIPOS.barra.inicio[unidad];
  if (total < barra) return null;
  let falta = (total - barra) / 2;
  const discos = [];
  for (const d of DISCOS[unidad]) while (falta >= d - 1e-9) { discos.push(d); falta = redondear(falta - d, 3); }
  return { barra, discos, falta };
}

// Marca inicial: { peso (kg), reps, fecha }. Una por ejercicio, en el original, para todos los gimnasios.
const original = (estado, exId) => estado.ejercicios[exId.split('@')[0]] ?? estado.ejercicios[exId];
export const marcaDe = (estado, exId) => original(estado, exId)?.marca ?? null;
export function ponerMarca(estado, exId, marca) {
  const e = original(estado, exId);
  if (marca) e.marca = marca; else delete e.marca;
}

// Primera sesión a partir de la marca: superarla por una rep en la primera serie.
function desdeMarca(marca, plan, ej) {
  const { series, min, max } = plan;
  const corporal = ej.tipo === 'corporal';
  const peso = convertirCargable(marca.peso, 'kg', ej.unidad, ej.paso);
  const base = `Tu marca: ${fmt(marca.peso)} kg × ${marca.reps}.`;
  const reps = Array.from({ length: series }, () => min);
  if (marca.reps > max) {
    const s = siguientePeso(peso, marca.reps, min, ej.paso, corporal);
    return { tipo: 'sube', peso: s.peso, antes: peso, reps, nota: null, motivo: `${base} Pasa de ${max} reps: sube y busca ${min}.` };
  }
  if (marca.reps < min && !corporal && peso > 0) {
    return { tipo: 'baja', peso: pesoMenor(peso, marca.reps, min, ej.paso), antes: peso, reps, nota: null, motivo: `${base} Son menos de ${min} reps: empieza más ligero y súbela desde ahí.` };
  }
  const igual = Math.max(min, marca.reps);
  return { tipo: 'repite', peso, reps: reps.map((_, i) => (i ? Math.min(igual, max - 1) : Math.min(max, Math.max(min, marca.reps + 1)))), nota: null,
    motivo: `${base} Mismo peso${marca.reps < max ? ', una rep más en la primera serie' : `: llega a ${max} en la primera serie y a ${max - 1} en las demás`}.` };
}

// Lo que toca hoy en ese gimnasio. peso: lo que se carga ahí; marca: lo mismo en kg (solo compartidos).
export function proponer(estado, exId, plan, gym, entradas, conAlivio = true) {
  const ej = ejercicioEn(estado, exId, gym);
  const base = enKg(ej);
  const marca = marcaDe(estado, exId);
  const ultima = entradas.find((e) => efectivas(e).length);
  const r = marca && !ultima ? desdeMarca(marca, plan, base)
    : recomendar(compartido(ej) ? entradas.map((e) => entradaEn(e, base)) : entradas, plan, base, conAlivio);
  if (!compartido(ej) || r.peso === null) return r;
  return { ...r, marca: r.peso, marcaAntes: r.antes, peso: cargaDe(r.peso, ej.unidad, ej.paso) };
}

// ---------- Doble progresión: primero reps, luego peso ----------

// Cuánto cargar al llegar al tope del rango: el peso con el que, según tu 1RM
// estimado, vuelves a quedar en el mínimo de reps. Nunca más de 10 %, y siempre
// en saltos que existan en tu gym (paso). Con esfuerzo ({ rir, meta }) cuenta las
// reps que quedaban y busca volver al mínimo dejando "meta" en reserva.
export function siguientePeso(peso, reps, min, paso, corporal = false, esfuerzo = null) {
  if (corporal || !(peso > 0)) return { peso: redondear(peso + paso), justo: true };
  const rm = esfuerzo ? peso * (1 + (reps + esfuerzo.rir) / 30) : unRM(peso, reps);
  const buscadas = min + (esfuerzo?.meta ?? 0);
  const ideal = Math.min(rm / (1 + buscadas / 30), peso * (1 + TOPE_SUBIDA));
  const pasos = Math.max(1, Math.floor((ideal - peso) / paso + 1e-9));
  const nuevo = redondear(peso + pasos * paso);
  const justo = repsEsperadas(rm, nuevo) >= min - 0.5;
  // Si el salto más chico es demasiado grande: ¿con cuántas reps ya convendría?
  const repsAntes = Math.ceil(((nuevo * (1 + min / 30)) / peso - 1) * 30 - 1e-9);
  return { peso: nuevo, justo, repsAntes, conReserva: Boolean(esfuerzo) && repsEsperadas(rm, nuevo) >= buscadas - 0.5 };
}

function pesoMenor(peso, reps, min, paso) {
  const rm = unRM(peso, Math.max(1, reps));
  const pasos = Math.max(1, Math.ceil((peso - rm / (1 + (min + 1) / 30)) / paso - 1e-9));
  return Math.max(0, redondear(peso - pasos * paso));
}

const promedio = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const quedoCorto = (r, min) => Math.round(promedio(r.reps)) < min;

// Ya toca subir: la primera serie llegó al tope y ninguna otra quedó a más de una rep.
export const llegoAlTope = (reps, pedidas, max) => reps.length >= pedidas && reps[0] >= max && Math.min(...reps) >= max - 1;

const ESTANCADO = 3;           // sesiones seguidas sin sumar reps con el mismo peso
const ALIVIO = 0.1;            // cuánto baja la sesión ligera

function estancado(ultimas) {
  const tres = ultimas.slice(0, ESTANCADO);
  return tres.length === ESTANCADO && tres.every((r) => r.peso === tres[0].peso)
    && Math.max(...tres.slice(0, -1).map((r) => sumar(r.reps))) <= sumar(tres.at(-1).reps);
}
// Con 3 o más en reserva no hace falta descansar, sino acercarse más al límite.
function sobraba(ultimas) {
  const rirs = ultimas.slice(0, ESTANCADO).map((r) => r.series.map((s) => s.rir).filter((x) => !sinRIR(x)));
  return rirs.every((x) => x.length) && promedio(rirs.map(promedio)) >= 3;
}
// ¿La última sesión fue la ligera? No se guarda: sale de las sesiones, así que corregir una lo corrige.
// Si venía de quedar debajo del mínimo, bajar no fue un descanso sino el nuevo punto de partida.
function vieneDeLigera(ultimas, min) {
  const antes = ultimas.slice(1);
  return estancado(antes) && ultimas[0].peso < antes[0].peso && !sobraba(antes) && !(quedoCorto(antes[0], min) && quedoCorto(antes[1], min));
}
export function fueLigera(estado, sesion, entrada) {
  const ej = enKg(ejercicioEn(estado, entrada.exId, gimnasioDe(estado, sesion)));
  const antes = previas(estado, sesion.rutina, entrada.exId, sesion.inicio).map((f) => f.entrada);
  const ultimas = [entrada, ...antes].filter((e) => efectivas(e).length).map((e) => resumirEn(e, ej));
  return efectivas(entrada).length > 0 && vieneDeLigera(ultimas, entrada.plan.min);
}

// Las reps de la última vez dentro del rango y, si eso no las supera, una más en la serie más floja.
function mismasReps(reps, n, { min, max }) {
  return Array.from({ length: n }, (_, i) => Math.min(max, Math.max(min, reps[i] ?? reps.at(-1))));
}
function unaMas(reps, n, plan) {
  const metas = mismasReps(reps, n, plan);
  const floja = metas.indexOf(Math.min(...metas));
  if (sumar(metas) <= sumar(reps.slice(0, n)) && metas[floja] < plan.max) metas[floja]++;
  return metas;
}

// previas: entradas anteriores del ejercicio, de la más nueva a la más vieja.
// Devuelve { tipo, peso, reps[], motivo, nota }.
export function recomendar(previas, plan, ej, conAlivio = true) {
  const { series: n, min, max } = plan;
  const u = ej.unidad;
  const corporal = ej.tipo === 'corporal';
  const llenar = (reps) => Array.from({ length: n }, () => reps);
  const ultimas = previas.map((e) => resumir(e, u)).filter(Boolean);

  if (!ultimas.length) {
    return {
      tipo: 'inicio', peso: null, reps: llenar(min), nota: null,
      motivo: `Primera vez. Elige un peso con el que saques unas ${min} reps con buena técnica.`,
    };
  }

  const ult = ultimas[0];
  const hechas = ult.reps.length;
  const pedidas = previas.find((e) => efectivas(e).length).plan.series;
  const peorSerie = Math.min(...ult.reps);
  // Si la vez pasada fue en la otra unidad, el peso convertido se ajusta a uno que se pueda cargar.
  const pasada = efectivas(previas.find((e) => efectivas(e).length));
  const otraUnidad = ult.peso > 0 && pasada.some((s) => s.unidad !== u);
  const cargable = (w, modo) => (otraUnidad ? redondear(Math.max(1, Math[modo](w / ej.paso + (modo === 'floor' ? 1e-9 : 0))) * ej.paso) : w);

  const penult = ultimas[1];
  // 0. La última fue la sesión ligera: vuelve al peso de antes.
  if (vieneDeLigera(ultimas, min)) {
    return {
      tipo: 'vuelve', peso: cargable(penult.peso, 'round'), reps: unaMas(penult.reps, n, plan), nota: null,
      motivo: `Ya hiciste la sesión ligera. Vuelve a ${fmt(penult.peso)} ${u} y busca una rep más en total.`,
    };
  }

  // 1. Primera serie al tope y las demás a una rep o menos: sube. Si fue sin margen, primero se repite una vez.
  // Si no llegaron todas, solo sube cuando el salto de peso deja a la peor serie dentro del rango.
  const todas = peorSerie >= max;
  let saltoGrande = false;
  if (llegoAlTope(ult.reps, pedidas, max)) {
    const objetivo = objetivoRIR(plan);
    const conRIR = !sinRIR(ult.rir);
    const s = siguientePeso(ult.peso, peorSerie, min, ej.paso, corporal, conRIR ? { rir: ult.rir, meta: objetivo.meta } : null);
    saltoGrande = !todas && !s.justo;
    if (!saltoGrande) {
      const llego = todas ? `Llegaste a ${max} reps en todas las series con ${fmt(ult.peso)} ${u}` : `Llegaste a ${max} reps en la primera serie y a ${max - 1} o más en las demás, con ${fmt(ult.peso)} ${u}`;
      const yaRepetido = penult && penult.peso === ult.peso && llegoAlTope(penult.reps, pedidas, max);
      if (conRIR && ult.rir < objetivo.minimo && !yaRepetido) {
        return {
          tipo: 'repite', peso: cargable(ult.peso, 'round'), reps: mismasReps(ult.reps, n, plan), nota: null,
          motivo: `${llego}, pero al límite. Repítelo una vez; si vuelves a llegar, subes.`,
        };
      }
      s.peso = cargable(s.peso, 'floor');
      const rm = unRM(ult.peso, peorSerie);
      return {
        tipo: 'sube', peso: s.peso, reps: llenar(min), antes: ult.peso,
        motivo: `${llego}.`
          + (conRIR && !corporal ? ` Con ${fmt(s.peso)} vuelves a unas ${min} reps${s.conReserva ? `, con ${objetivo.meta} en reserva` : ''}.` : rm && !corporal ? ` Con ${fmt(s.peso)} vuelves a unas ${min} reps.` : ` Sube y vuelve a ${min} reps.`),
        nota: s.justo ? null
          : `El salto más chico es de ${fmt((s.peso / ult.peso - 1) * 100, 0)} %, que es mucho. Si no sacas ${min} reps, quédate en ${fmt(ult.peso)} ${u} hasta llegar a ${s.repsAntes}.`,
      };
    }
  }

  // 2. Dos sesiones seguidas por debajo del mínimo con el mismo peso: baja.
  if (!corporal && ult.peso > 0 && quedoCorto(ult, min) && penult && penult.peso === ult.peso && quedoCorto(penult, min)) {
    return {
      tipo: 'baja', peso: cargable(pesoMenor(ult.peso, Math.round(promedio(ult.reps)), min, ej.paso), 'floor'), reps: llenar(min), antes: ult.peso,
      motivo: `Dos sesiones seguidas por debajo de ${min} reps con ${fmt(ult.peso)} ${u}. Baja un poco y vuelve a subir.`,
      nota: null,
    };
  }

  // 3. Mismo peso, una repetición más en total.
  const metas = unaMas(ult.reps, n, plan);
  let motivo = `Mismo peso. Con una rep más en total ya avanzas; si te salen más, hazlas. ${n > 1 ? `Subes cuando la primera serie llegue a ${max} y las demás a ${max - 1}` : `Al llegar a ${max}, subes`}.`;
  if (quedoCorto(ult, min)) motivo = `Quedaste abajo de ${min} reps, normal al subir de peso. Repite ${fmt(ult.peso)} ${u}.`;
  else if (saltoGrande) motivo = `Ya casi: el siguiente peso es un salto grande, así que aquí conviene llegar a ${max} en todas las series.`;
  else if (hechas < pedidas && peorSerie >= max - 1 && ult.reps[0] >= max) motivo = `Llegaste al tope, pero solo en ${hechas} de ${pedidas} series con ${fmt(ult.peso)} ${u}. Complétalas para subir.`;

  const peso = cargable(ult.peso, 'round');
  if (otraUnidad) {
    const s = pasada.reduce((m, x) => (aKg(x.peso, x.unidad) > aKg(m.peso, m.unidad) ? x : m));
    motivo = `La vez pasada: ${fmt(s.peso)} ${s.unidad}, que son ${fmt(ult.peso)} ${u}. Lo más cercano que puedes cargar es ${fmt(peso)} ${u}.`;
  }

  // 4. Estancado: una sesión ligera solo en este ejercicio y se vuelve al mismo peso.
  let nota = null;
  if (estancado(ultimas)) {
    const ligero = cargable(redondear(ult.peso - Math.max(1, Math.round((ult.peso * ALIVIO) / ej.paso)) * ej.paso), 'floor');
    if (sobraba(ultimas)) nota = `Llevas ${ESTANCADO} sesiones sin sumar reps y te quedaban 3 o más. Acércate más al límite antes de cambiar otra cosa.`;
    else if (conAlivio && ligero > 0) {
      return {
        tipo: 'alivio', peso: ligero, reps: mismasReps(ult.reps, n, plan), antes: ult.peso, nota: null,
        motivo: `Llevas ${ESTANCADO} sesiones sin sumar reps con ${fmt(ult.peso)} ${u}. Hoy haz las mismas reps con ${fmt(ligero)} ${u}, sin forzar, y la próxima vuelves a ${fmt(ult.peso)}.`,
      };
    } else nota = `Llevas ${ESTANCADO} sesiones sin sumar reps. Descansa más entre series.`;
  }
  return { tipo: 'repite', peso, reps: metas, motivo, nota };
}

const sumar = (xs) => xs.reduce((a, b) => a + b, 0);

// ---------- Comparar dos sesiones del mismo ejercicio ----------

// dir: 'sube' | 'igual' | 'baja' | 'nuevo'
export function comparar(antes, ahora, unidad) {
  if (!ahora) return null;
  if (!antes) return { dir: 'nuevo', texto: 'Primera vez' };
  const dPeso = redondear(ahora.peso - antes.peso);
  const dReps = ahora.totalReps - antes.totalReps;
  const dSeries = ahora.series.length - antes.series.length;
  const signo = (n) => (n > 0 ? '+' : '−') + fmt(Math.abs(n));
  const partes = [];
  if (dPeso) partes.push(`${signo(dPeso)} ${unidad}`);
  if (dSeries) partes.push(`${signo(dSeries)} ${Math.abs(dSeries) === 1 ? 'serie' : 'series'}`);
  if (dReps) partes.push(`${signo(dReps)} ${Math.abs(dReps) === 1 ? 'rep' : 'reps'}`);
  const manda = dPeso || dReps;
  // Con el mismo peso, ¿costó distinto? Solo se comparan series que tengan RIR en ambos días.
  const cambios = dPeso ? [] : ahora.series
    .map((s, i) => [antes.series[i], s])
    .filter(([a, b]) => a && a.peso === b.peso && !sinRIR(a.rir) && !sinRIR(b.rir))
    .map(([a, b]) => b.rir - a.rir);
  const dRIR = cambios.length ? promedio(cambios) : 0;
  const esfuerzo = dRIR >= CAMBIO_RIR ? 'más fácil' : dRIR <= -CAMBIO_RIR ? 'costó más' : null;
  if (esfuerzo) partes.push(partes.length ? esfuerzo : `Mismo peso y reps, ${esfuerzo}`);
  return {
    dir: manda > 0 ? 'sube' : manda < 0 ? 'baja' : 'igual',
    texto: partes.length ? partes.join(', ') : 'Igual',
    dPeso, dReps,
  };
}

// ---------- Gimnasios ----------

// Solo estos tres con barra (y el peso corporal) comparten historial entre
// gimnasios. Todo lo demás es otro ejercicio, con su historial, en cada uno.
const PESO_LIBRE = ['press banca', 'press banca plano', 'sentadilla', 'peso muerto'];
export const esLibre = (e) => e.tipo === 'corporal' || (e.tipo === 'barra' && PESO_LIBRE.includes(e.nombre.trim().toLowerCase()));
export const gimnasiosActivos = (estado) => estado.gimnasios.filter((g) => !g.borrado);
export const gimnasioDe = (estado, sesion) => sesion.gimnasio ?? estado.gimnasios[0].id;

// Qué ejercicio toca en ese gimnasio. null = ahí no se hace.
export function resolver(estado, item, gym) {
  if (item.por && gym in item.por) return item.por[gym];
  const base = estado.ejercicios[item.exId];
  if (!base.gimnasio || base.gimnasio === gym) return item.exId;
  // La misma máquina conserva un solo historial por gimnasio, sin importar desde cuál se agregó.
  const raiz = item.exId.split('@')[0];
  return estado.ejercicios[raiz]?.gimnasio === gym ? raiz : `${raiz}@${gym}`;
}

// Crea la versión de cada máquina que falte en cada gimnasio. Se puede repetir sin efecto.
export function completar(estado) {
  for (const e of Object.values(estado.ejercicios)) {
    if (e.gimnasio) continue; // ya es de un gimnasio
    // La marca se queda aunque después le cambies el nombre.
    if (esLibre(e) || (e.libre && e.tipo === 'barra')) e.libre = true;
    else { delete e.libre; delete e.medidas; e.gimnasio = estado.gimnasio; }
  }
  for (const item of RUTINAS.flatMap((r) => estado.rutinas[r])) {
    for (const g of gimnasiosActivos(estado)) {
      const id = resolver(estado, item, g.id);
      if (id && !estado.ejercicios[id]) {
        estado.ejercicios[id] = { ...estado.ejercicios[item.exId], ...medidaDe(estado, item.exId, g.id), id, gimnasio: g.id };
        delete estado.ejercicios[id].marca; // viven en el original
      }
    }
  }
  return estado;
}

// Unidad y salto de peso de un ejercicio en ese gimnasio.
const medidaDe = (estado, exId, gym) => {
  const e = estado.ejercicios[exId];
  if (e.medidas?.[gym]) return e.medidas[gym];
  const unidad = estado.gimnasios.find((g) => g.id === gym)?.unidad ?? e.unidad;
  return { unidad, paso: unidad === e.unidad ? e.paso : TIPOS[e.tipo].paso[unidad] };
};

// El ejercicio tal como se usa en ese gimnasio: los compartidos pueden ir en kg en uno y en lb en otro.
export function ejercicioEn(estado, exId, gym) {
  const e = estado.ejercicios[exId];
  return e && !e.gimnasio ? { ...e, ...medidaDe(estado, exId, gym) } : e;
}

export function ponerMedida(estado, exId, gym, { unidad, paso }) {
  const e = estado.ejercicios[exId];
  if (e.gimnasio) Object.assign(e, { unidad, paso });
  else e.medidas = { ...e.medidas, [gym]: { unidad, paso } };
}

// Pone todo el gimnasio en una unidad. Lo ya registrado conserva la suya.
export function ponerUnidadGimnasio(estado, gym, unidad) {
  estado.gimnasios.find((g) => g.id === gym).unidad = unidad;
  for (const e of Object.values(estado.ejercicios)) {
    if (e.gimnasio === gym && e.unidad !== unidad) Object.assign(e, { unidad, paso: TIPOS[e.tipo].paso[unidad] });
    if (e.medidas) delete e.medidas[gym];
  }
}

// Convierte un peso y lo deja en un número que se pueda cargar (60 kg → 130 lb, no 132.3).
export function convertirCargable(peso, de, a, paso) {
  return de === a || !(peso > 0) ? peso : redondear(Math.max(1, Math.round(convertir(peso, de, a) / paso)) * paso);
}

// Cambia el ejercicio de un lugar de la rutina solo en ese gimnasio.
export function ponerEnGimnasio(estado, item, gym, exId) {
  item.por = { ...item.por, [gym]: exId };
}

// Lo que hay en cada gimnasio: gimnasios[].hay[ejercicio] es true (sí), false (no) o falta (sin revisar).
export const hayEn = (estado, gym, exId) => estado.gimnasios.find((g) => g.id === gym)?.hay?.[exId];
export function marcarHay(estado, gym, exId, si) {
  const g = estado.gimnasios.find((x) => x.id === gym);
  g.hay = { ...g.hay, [exId]: si };
}

// No hay esa máquina: se usa otra (o null = nada) en todas las rutinas de ese gimnasio, y en el
// entrenamiento en curso si aún no tiene series. Donde la nueva ya estaba, no se repite: devuelve esas rutinas.
export function cambiarMaquina(estado, gym, de, a) {
  marcarHay(estado, gym, de, false);
  if (a) marcarHay(estado, gym, a, true);
  const repetida = [];
  for (const r of RUTINAS) {
    for (const item of estado.rutinas[r]) {
      if (resolver(estado, item, gym) !== de) continue;
      const ya = a && estado.rutinas[r].some((x) => resolver(estado, x, gym) === a);
      if (ya) repetida.push(r);
      ponerEnGimnasio(estado, item, gym, ya ? null : a);
    }
  }
  const activa = estado.activa;
  if (activa && gimnasioDe(estado, activa) === gym) {
    const ya = activa.entradas.some((e) => e.exId === a);
    activa.entradas = activa.entradas
      .map((e) => (e.exId === de && !e.series.length ? { ...e, exId: ya ? null : a } : e))
      .filter((e) => e.exId);
  }
  return repetida;
}

// Máquinas que hay en el gimnasio y no salen en ninguna rutina de ahí.
export function otrasMaquinas(estado, gym) {
  const usadas = new Set(RUTINAS.flatMap((r) => estado.rutinas[r]).map((it) => resolver(estado, it, gym)));
  const hay = estado.gimnasios.find((g) => g.id === gym)?.hay ?? {};
  return Object.keys(hay).filter((id) => hay[id] && estado.ejercicios[id] && !usadas.has(id));
}

// ---------- Historial ----------

const porFecha = (a, b) => (a.inicio < b.inicio ? -1 : a.inicio > b.inicio ? 1 : 0);
export const sesionesDe = (estado, rutina) => estado.sesiones.filter((s) => !rutina || s.rutina === rutina).sort(porFecha);

export function historial(estado, exId) {
  const filas = [];
  for (const sesion of sesionesDe(estado)) {
    for (const entrada of sesion.entradas) {
      if (entrada.exId === exId && efectivas(entrada).length) filas.push({ sesion, entrada });
    }
  }
  return filas;
}

// Lo que se hizo antes, de lo más nuevo a lo más viejo. Se compara A con A; si
// el ejercicio nunca se ha hecho en esa rutina, se usa cualquier otra.
export function previas(estado, rutina, exId, antesDe = null) {
  const todas = historial(estado, exId).filter((f) => !antesDe || f.sesion.inicio < antesDe).reverse();
  const mismas = todas.filter((f) => f.sesion.rutina === rutina);
  return mismas.length ? mismas : todas;
}

// ---------- La misma máquina en otro gimnasio ----------

// 80 kg en una máquina no pesan lo mismo en otra. La equivalencia no se guarda: sale de las
// sesiones, así que se corrige sola si corriges una serie. Cada vez que se pasó de un gimnasio al
// otro, el cociente de los máximos estimados es una muestra; se promedian las últimas, y como van
// en los dos sentidos, lo que se progresó entre una y otra casi se cancela.
const MUESTRAS = 4;
const CAMBIO_ENTRE = 2;        // % de diferencia que ya cuenta como cambio (una rep son unos 2.5)
const DE_PLACAS = ['maquina', 'polea'];
const sinMarcas = (t) => t.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

export function mismaMaquina(estado, a, b) {
  const x = estado.ejercicios[a]; const y = estado.ejercicios[b];
  if (a === b) return true;
  if (!x?.gimnasio || !y?.gimnasio || x.gimnasio === y.gimnasio) return false;
  return (a.split('@')[0] === b.split('@')[0] || sinMarcas(x.nombre) === sinMarcas(y.nombre))
    && (x.tipo === y.tipo || (DE_PLACAS.includes(x.tipo) && DE_PLACAS.includes(y.tipo)));
}

// Por cuánto multiplicar los kg de una para tener los de la otra. null = aún no se sabe.
export function equivalencia(estado, de, a, antesDe = null) {
  if (estado.ejercicios[de].tipo === 'mancuernas') return 1; // una mancuerna pesa igual en todos lados
  const filas = [...historial(estado, de), ...historial(estado, a)]
    .filter((f) => !antesDe || f.sesion.inicio < antesDe)
    .filter((f) => !fueLigera(estado, f.sesion, f.entrada)) // no muestran lo que puedes
    .sort((x, y) => porFecha(x.sesion, y.sesion))
    .map((f) => ({ ex: f.entrada.exId, rutina: f.sesion.rutina, rm: resumir(f.entrada, 'kg').rm }))
    .filter((f) => f.rm);
  const cambios = (xs) => xs.slice(1).flatMap((y, i) => {
    const x = xs[i];
    return x.ex === y.ex ? [] : [Math.log(y.ex === a ? y.rm / x.rm : x.rm / y.rm)];
  });
  const porRutina = RUTINAS.flatMap((r) => cambios(filas.filter((f) => f.rutina === r)));
  const muestras = (porRutina.length ? porRutina : cambios(filas)).slice(-MUESTRAS);
  return muestras.length ? Math.exp(promedio(muestras)) : null;
}

// Pasa lo que tocaría en un gimnasio a un peso que se pueda cargar en el otro, y ajusta las reps al redondeo.
function traducir(r, factor, de, a, { min, max }) {
  const kg = aKg(r.peso, de.unidad) * factor;
  const ideal = a.unidad === 'lb' ? kg / KG_POR_LB : kg;
  const repsCon = (w) => r.reps.map((x) => Math.round(repsEsperadas(ideal * (1 + x / 30), w)));
  let pasos = Math.max(1, Math.round(ideal / a.paso));
  if (pasos > 1 && Math.min(...repsCon(pasos * a.paso)) < min) pasos--;
  const peso = redondear(pasos * a.paso);
  return { peso, reps: repsCon(peso).map((x) => Math.min(max, Math.max(min, x))) };
}

// Lo que toca hoy: si la última vez fue en otro gimnasio, parte de ahí en vez de empezar de cero.
export function sugerir(estado, rutina, exId, plan, gym, antesDe = null) {
  const filas = previas(estado, rutina, exId, antesDe);
  const propia = () => ({ reco: proponer(estado, exId, plan, gym, filas.map((f) => f.entrada)), filas });
  if (!estado.ejercicios[exId].gimnasio) return propia();
  const todas = sesionesDe(estado).filter((s) => !antesDe || s.inicio < antesDe).reverse()
    .flatMap((sesion) => sesion.entradas.filter((e) => efectivas(e).length && mismaMaquina(estado, exId, e.exId)).map((entrada) => ({ sesion, entrada })));
  const ultima = todas.find((f) => f.sesion.rutina === rutina) ?? todas[0];
  if (!ultima || ultima.entrada.exId === exId) return propia();

  const otro = ultima.entrada.exId;
  const alla = proponer(estado, otro, plan, gimnasioDe(estado, ultima.sesion), previas(estado, rutina, otro, antesDe).map((f) => f.entrada), false);
  if (!(alla.peso > 0)) return propia();
  const sabida = equivalencia(estado, otro, exId, antesDe);
  const de = estado.ejercicios[otro]; const a = estado.ejercicios[exId];
  const t = traducir(alla, sabida ?? 1, de, a, plan);
  const nombre = estado.gimnasios.find((g) => g.id === gimnasioDe(estado, ultima.sesion))?.nombre ?? 'el otro gimnasio';
  const iguales = alla.reps.every((x) => x === alla.reps[0]);
  return { filas, reco: {
    tipo: 'traduce', ...t, nota: null, otro: { ...ultima, ej: de, gimnasio: nombre, sabida: sabida !== null },
    motivo: `En ${nombre} te tocarían ${fmt(alla.peso)} ${de.unidad} × ${iguales ? alla.reps[0] : alla.reps.join(' · ')}. Aquí equivale a unos ${fmt(t.peso)} ${a.unidad}${sabida !== null ? (a.tipo === 'mancuernas' ? '' : ', según tus sesiones en los dos gimnasios') : ', solo convirtiendo la unidad'}.`,
  } };
}

// Compara la misma máquina en dos gimnasios, en porcentaje. La equivalencia sale de sesiones
// anteriores a las dos: si se usara esta misma, siempre saldría "igual".
export function compararEntre(estado, antes, ahora) {
  const hasta = [antes, ahora].map((f) => f.sesion.inicio).sort()[1];
  const factor = equivalencia(estado, antes.entrada.exId, ahora.entrada.exId, hasta);
  const x = resumir(antes.entrada, 'kg')?.rm; const y = resumir(ahora.entrada, 'kg')?.rm;
  if (factor === null || !x || !y) return { dir: 'nuevo', texto: 'Punto de partida', pct: null };
  const pct = (y / (x * factor) - 1) * 100;
  if (Math.abs(pct) < CAMBIO_ENTRE) return { dir: 'igual', texto: 'Casi igual', pct };
  return { dir: pct > 0 ? 'sube' : 'baja', texto: `${pct > 0 ? '+' : '−'}${fmt(Math.abs(pct), 0)} % aprox.`, pct };
}

// ---------- PRs ----------

// Repasa todo en orden cronológico, así que si corriges o borras una serie los
// PRs se recalculan solos. La primera sesión del ejercicio es punto de partida.
export function calcularPRs(estado, exId) {
  const filas = historial(estado, exId);
  if (estado.activa) {
    for (const entrada of estado.activa.entradas) {
      if (entrada.exId === exId && efectivas(entrada).length) filas.push({ sesion: estado.activa, entrada });
    }
  }
  const porSerie = new Map();
  const vistas = [];
  let mejorPeso = null;
  let mejorRM = null;
  // En peso corporal solo se conoce el lastre, así que no hay 1RM que estimar.
  const ej = estado.ejercicios[exId];
  const conRM = ej?.tipo !== 'corporal';
  const comun = Boolean(ej) && compartido(ej);
  // Con marca inicial, el punto de partida es ella: superarla ya es PR. Cada máquina es distinta y no la usa.
  const marca = comun ? marcaDe(estado, exId) : null;
  const base = marca ? null : filas[0]?.sesion.id;
  if (marca) {
    const rm = conRM && marca.reps <= MAX_REPS_1RM ? unRM(marca.peso, marca.reps) : null;
    mejorPeso = { serie: { peso: marca.peso, unidad: 'kg', reps: marca.reps }, kg: marca.peso, rm, fecha: marca.fecha };
    if (rm) mejorRM = mejorPeso;
    vistas.push(mejorPeso);
  }

  for (const { sesion, entrada } of filas) {
    for (const s of efectivas(entrada)) {
      const kg = comun ? aMarca(s.peso, s.unidad) : aKg(s.peso, s.unidad);
      const rm = conRM && s.reps <= MAX_REPS_1RM ? unRM(kg, s.reps) : null;
      const dato = { serie: s, kg, rm, fecha: sesion.inicio };
      if (sesion.id !== base) {
        const tipos = [];
        const mismoPeso = vistas.filter((v) => Math.abs(v.kg - kg) < MISMO_PESO);
        const igualOMas = vistas.filter((v) => v.kg > kg - MISMO_PESO);
        if (kg > mejorPeso.kg + MISMO_PESO) tipos.push('peso');
        if (mismoPeso.length && igualOMas.every((v) => v.serie.reps < s.reps)) tipos.push('reps');
        if (rm && mejorRM && rm > mejorRM.rm + MISMO_PESO) tipos.push('rm');
        if (tipos.length) porSerie.set(s.id, tipos);
      }
      vistas.push(dato);
      if (!mejorPeso || kg > mejorPeso.kg + MISMO_PESO || (Math.abs(kg - mejorPeso.kg) < MISMO_PESO && s.reps > mejorPeso.serie.reps)) mejorPeso = dato;
      if (rm && (!mejorRM || rm > mejorRM.rm)) mejorRM = dato;
    }
  }
  const mejorReps = vistas.reduce((m, v) => (!m || v.serie.reps > m.serie.reps ? v : m), null);
  return { porSerie, mejorPeso, mejorRM, mejorReps };
}

export const NOMBRE_PR = { peso: 'Peso máximo', reps: 'Más reps con ese peso', rm: 'Máximo estimado' };

// ---------- Fechas ----------

const DIA = 86400000;
function lunes(iso) {
  const d = new Date(iso);
  const utc = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return utc - ((d.getDay() + 6) % 7) * DIA;
}

// Semana 1 = la semana (de lunes a domingo) del primer entrenamiento.
export function numeroSemana(estado, iso) {
  const primera = sesionesDe(estado)[0]?.inicio ?? iso;
  return Math.round((lunes(iso) - lunes(primera)) / (7 * DIA)) + 1;
}

export const mismaSemana = (a, b) => lunes(a) === lunes(b);

export function siguienteRutina(estado) {
  const ultima = sesionesDe(estado).at(-1)?.rutina;
  const desde = ultima ? RUTINAS.indexOf(ultima) + 1 : 0;
  const orden = RUTINAS.map((_, i) => RUTINAS[(desde + i) % RUTINAS.length]);
  return orden.find((r) => estado.rutinas[r].length) ?? 'A';
}

// ---------- Volumen: series por músculo a la semana ----------

// Suma 1 por serie directa y ½ por indirecta. `trabajoDe` dice qué músculos mueve cada ejercicio.
function sumarVolumen(estado, lista, trabajoDe) {
  const musculos = {};
  const sinMusculo = new Set();
  for (const { exId, series } of lista) {
    if (!series) continue;
    const t = trabajoDe(estado.ejercicios[exId]);
    if (!t) { sinMusculo.add(exId); continue; }
    for (const [tipo, nombres] of Object.entries(t)) {
      for (const m of nombres) (musculos[m] ??= { directos: 0, indirectos: 0 })[tipo] += series;
    }
  }
  for (const m of Object.values(musculos)) m.total = m.directos + m.indirectos / 2;
  return { musculos, sinMusculo: [...sinMusculo] };
}

// Lo hecho en esa semana. Los calentamientos no cuentan.
export const volumenSemana = (estado, semana, trabajoDe) => sumarVolumen(estado, sesionesDe(estado)
  .filter((s) => numeroSemana(estado, s.inicio) === semana)
  .flatMap((s) => s.entradas.map((e) => ({ exId: e.exId, series: efectivas(e).length }))), trabajoDe);

// Lo que suman A, B y C en ese gimnasio si se hacen una vez cada una.
export const volumenPlan = (estado, gym, trabajoDe) => sumarVolumen(estado, RUTINAS
  .flatMap((r) => estado.rutinas[r])
  .map((it) => ({ it, exId: resolver(estado, it, gym) }))
  .filter((x) => x.exId)
  .map(({ it, exId }) => ({ exId, series: it.series })), trabajoDe);

// ---------- Textos, exportar y restaurar ----------

export const fmt = (n, dec = 2) => redondear(n, dec).toLocaleString('es-MX', { maximumFractionDigits: dec });

export function aCSV(estado) {
  const filas = [['fecha', 'semana', 'rutina', 'orden', 'ejercicio', 'serie', 'tipo', 'peso', 'unidad', 'reps', 'maximo_estimado', 'pr', 'gimnasio', 'equipo', 'rir', 'rpe']];
  const prs = new Map();
  for (const sesion of sesionesDe(estado)) {
    sesion.entradas.forEach((e, i) => {
      if (!prs.has(e.exId)) prs.set(e.exId, calcularPRs(estado, e.exId).porSerie);
      e.series.forEach((s, j) => {
        const rm = s.cal || estado.ejercicios[e.exId]?.tipo === 'corporal' ? null : unRM(s.peso, s.reps);
        const d = new Date(sesion.inicio);
        const fecha = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('-');
        filas.push([
          fecha, numeroSemana(estado, sesion.inicio), sesion.rutina, i + 1, estado.ejercicios[e.exId]?.nombre ?? '',
          j + 1, s.cal ? 'calentamiento' : 'efectiva', s.peso, s.unidad, s.reps,
          rm === null ? '' : redondear(rm, 1), (prs.get(e.exId).get(s.id) ?? []).map((t) => NOMBRE_PR[t]).join(' + '),
          estado.gimnasios.find((g) => g.id === gimnasioDe(estado, sesion))?.nombre ?? '', estado.ejercicios[e.exId]?.tipo ?? '',
          s.rir ?? '', sinRIR(s.rir) ? '' : 10 - s.rir,
        ]);
      });
    });
  }
  const celda = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v));
  return filas.map((f) => f.map(celda).join(',')).join('\r\n');
}

export const estadoVacio = () => ({
  v: 1, gimnasios: [{ id: 'g1', nombre: 'Mi gimnasio' }], gimnasio: 'g1', ejercicios: {}, rutinas: { A: [], B: [], C: [] }, sesiones: [], activa: null,
  respaldo: { fecha: null, sesiones: 0 },
});

// Hubo un ciclo de fuerza que solo se probó en la Mac: sus sesiones pasan al plan de la rutina.
function quitarCiclo(datos) {
  for (const e of Object.values(datos.ejercicios)) delete e?.ciclo;
  for (const s of [...(Array.isArray(datos.sesiones) ? datos.sesiones : []), datos.activa]) {
    for (const e of Array.isArray(s?.entradas) ? s.entradas : []) if (e?.plan?.ciclo?.base) e.plan = e.plan.ciclo.base;
  }
}

// Revisa una copia antes de aceptarla; si algo no cuadra, lanza un error claro.
export function validar(datos) {
  const mal = (que) => { throw new Error(`Este archivo no es una copia válida de Overload: ${que}.`); };
  const esObjeto = (x) => x && typeof x === 'object' && !Array.isArray(x);
  if (!esObjeto(datos) || datos.v !== 1) mal('no reconozco el formato');
  if (!esObjeto(datos.ejercicios)) mal('faltan los ejercicios');
  quitarCiclo(datos);
  for (const [id, e] of Object.entries(datos.ejercicios)) {
    if (e?.id !== id || typeof e.nombre !== 'string' || !(e.paso > 0) || !['kg', 'lb'].includes(e.unidad)
      || (e.marca !== undefined && !(Number.isFinite(e.marca?.peso) && e.marca.peso >= 0 && Number.isInteger(e.marca.reps) && e.marca.reps > 0 && !Number.isNaN(Date.parse(e.marca.fecha))))
      || Object.values(e.medidas ?? {}).some((m) => !(m?.paso > 0) || !['kg', 'lb'].includes(m.unidad))) mal('hay un ejercicio dañado');
  }
  if (datos.gimnasios !== undefined) { // las copias viejas no lo traen
    if (!Array.isArray(datos.gimnasios) || !datos.gimnasios.every((g) => g?.id && typeof g.nombre === 'string' && [undefined, 'kg', 'lb'].includes(g.unidad) && (g.hay === undefined || esObjeto(g.hay)))) mal('hay un gimnasio dañado');
    if (!datos.gimnasios.some((g) => g.id === datos.gimnasio && !g.borrado)) mal('falta el gimnasio elegido');
  }
  const plan = (p) => Number.isInteger(p?.series) && p.series > 0 && Number.isInteger(p.min) && Number.isInteger(p.max) && p.min > 0 && p.min < p.max;
  for (const r of RUTINAS) {
    if (!Array.isArray(datos.rutinas?.[r])) mal(`falta la rutina ${r}`);
    for (const it of datos.rutinas[r]) {
      if (!datos.ejercicios[it?.exId] || !plan(it) || Object.values(it.por ?? {}).some((id) => id !== null && !datos.ejercicios[id])) mal(`la rutina ${r} está dañada`);
    }
  }
  const sesion = (s) => {
    if (!esObjeto(s) || !s.id || !RUTINAS.includes(s.rutina) || Number.isNaN(Date.parse(s.inicio)) || !Array.isArray(s.entradas)) mal('hay un entrenamiento dañado');
    for (const e of s.entradas) {
      if (!datos.ejercicios[e?.exId] || !plan(e.plan) || !Array.isArray(e.series)) mal('hay un entrenamiento dañado');
      for (const x of e.series) {
        if (!x?.id || !Number.isFinite(x.peso) || x.peso < 0 || !Number.isInteger(x.reps) || x.reps < 1 || !['kg', 'lb'].includes(x.unidad)
          || !(sinRIR(x.rir) || (Number.isInteger(x.rir) && x.rir >= 0 && x.rir <= RIR_MAX))) mal('hay una serie dañada');
      }
    }
  };
  if (!Array.isArray(datos.sesiones)) mal('faltan los entrenamientos');
  datos.sesiones.forEach(sesion);
  if (datos.activa) sesion(datos.activa);
  return completar({ ...estadoVacio(), ...datos, respaldo: datos.respaldo ?? { fecha: null, sesiones: 0 } });
}
