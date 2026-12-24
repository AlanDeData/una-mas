// Correr con: node --test proyectos/una-mas/pruebas/
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  unRM, siguientePeso, recomendar, resumir, comparar, calcularPRs, previas,
  numeroSemana, siguienteRutina, aCSV, validar, estadoVacio, convertir,
  resolver, completar, ponerEnGimnasio, ejercicioEn, ponerMedida, ponerUnidadGimnasio, convertirCargable,
  hayEn, marcarHay, cambiarMaquina, otrasMaquinas, volumenSemana, volumenPlan,
  aMarca, cargaDe, pesoEn, resumirEn, enKg, discosPorLado, marcaDe, ponerMarca, proponer,
  mismaMaquina, equivalencia, sugerir, compararEntre,
  llegoAlTope, fueLigera,
} from '../logica.js';
import { conRutinaInicial, alternativasDe, CATALOGO, MUSCULOS, trabajoDe } from '../catalogo.js';

const BANCA = { id: 'banca', nombre: 'Press banca', tipo: 'barra', unidad: 'kg', paso: 2.5, libre: true };
const PLAN = { series: 3, min: 5, max: 8 };
let n = 0;
const serie = (peso, reps, extra = {}) => ({ id: `s${++n}`, peso, reps, unidad: 'kg', cal: false, ...extra });
const entrada = (peso, reps, plan = PLAN) => ({ exId: 'banca', plan, series: reps.map((r) => serie(peso, r)) });

function estadoCon(...semanas) {
  const e = estadoVacio();
  e.ejercicios.banca = { ...BANCA };
  e.rutinas.A = [{ exId: 'banca', ...PLAN }];
  semanas.forEach((ent, i) => {
    const inicio = new Date(2027, 0, 4 + 7 * i, 18).toISOString();
    e.sesiones.push({ id: `ses${i}`, rutina: 'A', inicio, fin: inicio, entradas: [ent] });
  });
  return e;
}
const reco = (e, plan = PLAN, ej = BANCA) => recomendar(previas(e, 'A', 'banca').map((f) => f.entrada), plan, ej);

test('ejemplo: 60 kg de 5 a 8 reps y luego sube y vuelve a 5', () => {
  const semanas = [];
  for (const [hago, peso, meta] of [[5, 60, 6], [6, 60, 7], [7, 60, 8], [8, 65, 5]]) {
    semanas.push(entrada(60, [hago, hago, hago]));
    const r = reco(estadoCon(...semanas));
    assert.equal(r.peso, peso);
    assert.deepEqual(r.reps, r.tipo === 'sube' ? [5, 5, 5] : [meta, meta - 1, meta - 1]);
  }
  semanas.push(entrada(65, [5, 5, 5]));
  const r = reco(estadoCon(...semanas));
  assert.deepEqual([r.tipo, r.peso, r.reps[0]], ['repite', 65, 6]);
});

test('no sube si falta una serie o una se quedó corta', () => {
  assert.equal(reco(estadoCon(entrada(60, [8, 8, 6]))).tipo, 'repite');
  assert.deepEqual(reco(estadoCon(entrada(60, [8, 7, 6]))).reps, [8, 7, 7]);
  const dos = reco(estadoCon(entrada(60, [8, 8])));
  assert.equal(dos.tipo, 'repite');
  assert.match(dos.motivo, /2 de 3 series/);
});

test('el calentamiento no cuenta', () => {
  const e = entrada(60, [8, 8, 8]);
  e.series.unshift(serie(40, 5, { cal: true }));
  assert.equal(reco(estadoCon(e)).peso, 65);
  assert.equal(resumir(e, 'kg').totalReps, 24);
});

test('la subida nunca pasa de 10 % salvo que el paso no lo permita', () => {
  for (let peso = 25; peso <= 200; peso += 2.5) {
    for (const [min, max] of [[5, 8], [8, 12], [6, 15], [3, 5]]) {
      const s = siguientePeso(peso, max, min, 2.5).peso;
      assert.ok(s > peso && s <= peso * 1.1 + 1e-9, `${peso} -> ${s}`);
    }
  }
  assert.equal(siguientePeso(100, 8, 5, 2.5).peso, 107.5);
  const chico = siguientePeso(20, 8, 5, 2.5);
  assert.deepEqual([chico.peso, chico.justo, chico.repsAntes], [22.5, false, 10]);
});

test('salto grande avisa hasta cuántas reps esperar', () => {
  const r = reco(estadoCon(entrada(20, [8, 8, 8])));
  assert.equal(r.peso, 22.5);
  assert.match(r.nota, /quédate en 20 kg hasta llegar a 10/);
});

test('baja solo tras dos sesiones cortas con el mismo peso', () => {
  const una = reco(estadoCon(entrada(60, [8, 8, 8]), entrada(65, [4, 4, 3])));
  assert.deepEqual([una.tipo, una.peso, una.reps[0]], ['repite', 65, 5]);
  const dos = reco(estadoCon(entrada(60, [8, 8, 8]), entrada(65, [4, 4, 3]), entrada(65, [4, 4, 4])));
  assert.equal(dos.tipo, 'baja');
  assert.ok(dos.peso < 65 && dos.peso >= 60, String(dos.peso));
});

test('avisa estancamiento a las 3 sesiones sin sumar', () => {
  assert.equal(reco(estadoCon(entrada(60, [6, 6, 6]), entrada(60, [6, 6, 6]))).nota, null);
  assert.match(reco(estadoCon(entrada(60, [6, 6, 6]), entrada(60, [6, 6, 6]), entrada(60, [6, 6, 6]))).motivo, /3 sesiones/);
  assert.equal(reco(estadoCon(entrada(60, [6, 6, 6]), entrada(60, [6, 6, 6]), entrada(60, [7, 6, 6]))).nota, null);
  assert.equal(reco(estadoCon(entrada(60, [5, 5, 5]), entrada(60, [6, 6, 6]), entrada(60, [7, 5]))).nota, null);
});

test('peso corporal: sube lastre desde 0', () => {
  const r = reco(estadoCon(entrada(0, [8, 8, 8])), PLAN, { ...BANCA, tipo: 'corporal' });
  assert.deepEqual([r.tipo, r.peso, r.nota], ['sube', 2.5, null]);
});

test('peso corporal: PR por reps o lastre, nunca por máximo estimado', () => {
  const e = estadoCon(entrada(0, [5]), entrada(0, [6]), entrada(2.5, [5]), entrada(2.5, [6]));
  e.ejercicios.banca.tipo = 'corporal';
  const { porSerie, mejorRM } = calcularPRs(e, 'banca');
  assert.deepEqual([...porSerie.values()], [['reps'], ['peso'], ['reps']]);
  assert.equal(mejorRM, null);
});

test('PRs: la primera sesión es base; igualar no es PR; superar sí', () => {
  const e = estadoCon(entrada(60, [5, 6, 5]), entrada(60, [6, 7, 7]), entrada(65, [5, 5, 5]), entrada(62.5, [5, 5, 5]));
  const { porSerie, mejorPeso, mejorRM } = calcularPRs(e, 'banca');
  const tipos = e.sesiones.map((s) => s.entradas[0].series.map((x) => porSerie.get(x.id) ?? []));
  assert.deepEqual(tipos[0], [[], [], []]);
  assert.deepEqual(tipos[1], [[], ['reps', 'rm'], []]);
  assert.deepEqual(tipos[2], [['peso', 'rm'], [], []]);
  assert.deepEqual(tipos[3], [[], [], []]);
  assert.equal(mejorPeso.kg, 65);
  assert.equal(mejorRM.rm, unRM(65, 5));
});

test('más reps con menos peso no es PR si ya las hiciste con más', () => {
  const e = estadoCon(entrada(50, [5]), entrada(60, [8]), entrada(50, [8]), entrada(50, [9]));
  const { porSerie } = calcularPRs(e, 'banca');
  const t = (i) => porSerie.get(e.sesiones[i].entradas[0].series[0].id) ?? [];
  assert.deepEqual([t(1), t(2), t(3)], [['peso', 'rm'], [], ['reps']]);
});

test('corregir una serie recalcula los PRs', () => {
  const e = estadoCon(entrada(60, [5]), entrada(60, [8]), entrada(60, [7]));
  assert.equal(calcularPRs(e, 'banca').porSerie.size, 1);
  e.sesiones[1].entradas[0].series[0].reps = 5;
  assert.deepEqual([...calcularPRs(e, 'banca').porSerie.keys()], [e.sesiones[2].entradas[0].series[0].id]);
});

test('comparar semana contra semana', () => {
  const c = (a, b) => comparar(resumir(a, 'kg'), resumir(b, 'kg'), 'kg');
  assert.deepEqual([c(entrada(60, [5, 5, 5]), entrada(60, [6, 6, 6])).dir, c(entrada(60, [5, 5, 5]), entrada(60, [6, 6, 6])).texto], ['sube', '+3 reps']);
  assert.deepEqual([c(entrada(60, [8, 8, 8]), entrada(65, [5, 5, 5])).dir, c(entrada(60, [8, 8, 8]), entrada(65, [5, 5, 5])).texto], ['sube', '+5 kg, −9 reps']);
  assert.equal(c(entrada(60, [6, 6, 6]), entrada(60, [6, 6, 6])).dir, 'igual');
  assert.equal(c(entrada(60, [6, 6, 6]), entrada(60, [6, 6, 5])).dir, 'baja');
});

test('A se compara con A aunque el ejercicio también esté en C', () => {
  const e = estadoCon(entrada(60, [5, 5, 5]), entrada(40, [12, 12, 12]));
  e.sesiones[1].rutina = 'C';
  assert.equal(previas(e, 'A', 'banca')[0].sesion.id, 'ses0');
  assert.equal(previas(e, 'B', 'banca')[0].sesion.id, 'ses1');
});

test('semanas y rutina que sigue', () => {
  const e = estadoCon(entrada(60, [5]), entrada(60, [6]));
  assert.equal(numeroSemana(e, new Date(2027, 0, 10, 23, 30).toISOString()), 1);
  assert.equal(numeroSemana(e, new Date(2027, 0, 11, 0, 30).toISOString()), 2);
  assert.equal(siguienteRutina(e), 'A');
  e.rutinas.B = [{ exId: 'banca', ...PLAN }];
  assert.equal(siguienteRutina(e), 'B');
});

test('kg y lb', () => {
  assert.equal(convertir(100, 'kg', 'lb'), 220.5);
  assert.equal(convertir(45, 'lb', 'lb'), 45);
});

test('CSV y copia de respaldo van y vienen completos', () => {
  const e = estadoCon(entrada(60, [5, 5, 5]), entrada(60, [6, 6, 6]));
  e.ejercicios.banca.nombre = 'Press, "plano"';
  const lineas = aCSV(e).split('\r\n');
  assert.equal(lineas.length, 7);
  assert.match(lineas[1], /^2027-01-04,1,A,1,"Press, ""plano""",1,efectiva,60,kg,5,70,,Mi gimnasio,barra,,$/);
  assert.match(lineas[4], /Más reps con ese peso \+ Máximo estimado,Mi gimnasio,barra,,$/);
  assert.deepEqual(validar(JSON.parse(JSON.stringify(e))), e);
});

test('rechaza copias dañadas', () => {
  const e = estadoCon(entrada(60, [5]));
  for (const danar of [(x) => { x.v = 9; }, (x) => { delete x.rutinas.B; }, (x) => { x.sesiones[0].entradas[0].exId = 'otro'; }, (x) => { x.sesiones[0].entradas[0].series[0].reps = '5'; }]) {
    const copia = JSON.parse(JSON.stringify(e));
    danar(copia);
    assert.throws(() => validar(copia), /copia válida/);
  }
  assert.throws(() => validar(null), /copia válida/);
});

test('la rutina inicial solo se carga si la app está sin estrenar', () => {
  const e = conRutinaInicial(estadoVacio());
  assert.deepEqual(validar(JSON.parse(JSON.stringify(e))), e);
  assert.deepEqual(['A', 'B', 'C'].map((r) => e.rutinas[r].length), [6, 6, 6]);
  assert.equal(Object.keys(e.ejercicios).length, 17);
  for (const [r, series] of [['A', 3], ['B', 3], ['C', 4]]) {
    assert.ok(e.rutinas[r].every((it) => it.series === series));
    assert.deepEqual(e.rutinas[r].map((it) => it.descanso), ['3 a 4', '3 a 4', '2 a 3', '2 a 3', '2', '2']);
  }
  const usada = estadoCon(entrada(60, [5]));
  const antes = JSON.stringify(usada.rutinas);
  assert.equal(JSON.stringify(conRutinaInicial(usada).rutinas), antes);
});

const conDosGyms = () => {
  const e = conRutinaInicial(estadoVacio());
  e.gimnasios.push({ id: 'g2', nombre: 'Otro' });
  return completar(e);
};
const lugar = (e, r, exId) => e.rutinas[r].find((it) => it.exId === exId);

test('otro gimnasio: la barra se comparte y cada máquina lleva su historial', () => {
  const e = conDosGyms();
  assert.equal(resolver(e, lugar(e, 'A', 'press-banca'), 'g2'), 'press-banca');
  const prensa = lugar(e, 'B', 'hack-squat');
  assert.equal(resolver(e, prensa, 'g1'), 'hack-squat');
  const otra = resolver(e, prensa, 'g2');
  assert.equal(e.ejercicios[otra].gimnasio, 'g2');
  const hacer = (id, gimnasio, exId, peso) => e.sesiones.push({ id, rutina: 'B', gimnasio, inicio: `2027-01-0${id}T18:00:00.000Z`, fin: null, entradas: [{ exId, plan: PLAN, series: [serie(peso, 5)] }] });
  hacer('4', 'g1', 'hack-squat', 100);
  hacer('5', 'g2', otra, 60);
  assert.equal(previas(e, 'B', 'hack-squat')[0].sesion.id, '4');
  assert.equal(previas(e, 'B', otra).length, 1);
  assert.equal(calcularPRs(e, otra).mejorPeso.kg, 60);
  // Cambiar el equipo de uno no toca al otro, y todo sobrevive a una copia.
  e.ejercicios[otra].tipo = 'maquina';
  assert.equal(e.ejercicios['hack-squat'].tipo, 'discos');
  assert.deepEqual(validar(JSON.parse(JSON.stringify(e))), e);
});

test('cambiar u omitir un ejercicio solo en un gimnasio', () => {
  const e = conDosGyms();
  const it = lugar(e, 'C', 'sentadilla');
  ponerEnGimnasio(e, it, 'g2', 'press-banca');
  assert.equal(resolver(e, it, 'g1'), 'sentadilla');
  assert.equal(resolver(e, it, 'g2'), 'press-banca');
  ponerEnGimnasio(e, it, 'g2', null);
  assert.equal(resolver(e, it, 'g2'), null);
  it.por.g2 = 'no-existe';
  assert.throws(() => validar(JSON.parse(JSON.stringify(e))), /copia válida/);
});

test('una copia sin gimnasios se abre como un solo gimnasio', () => {
  const e = conRutinaInicial(estadoVacio());
  const vieja = JSON.parse(JSON.stringify(e));
  delete vieja.gimnasios; delete vieja.gimnasio;
  for (const x of Object.values(vieja.ejercicios)) delete x.gimnasio;
  assert.deepEqual(validar(vieja), e);
});

test('agregar una máquina desde el segundo gimnasio no duplica su historial', () => {
  const e = conDosGyms();
  const it = { exId: 'hack-squat@g2', series: 3, min: 6, max: 10 };
  e.rutinas.C.push(it);
  const antes = Object.keys(e.ejercicios).length;
  completar(e);
  assert.equal(resolver(e, it, 'g1'), 'hack-squat');
  assert.equal(resolver(e, it, 'g2'), 'hack-squat@g2');
  assert.equal(Object.keys(e.ejercicios).length, antes);
});

test('solo press banca, sentadilla, peso muerto y peso corporal comparten historial', () => {
  const e = conDosGyms();
  const compartidos = Object.values(e.ejercicios).filter((x) => !x.gimnasio).map((x) => x.id).sort();
  assert.deepEqual(compartidos, ['dominadas', 'fondos-con-lastre', 'peso-muerto', 'press-banca', 'sentadilla']);
  const barra = (id, nombre) => { e.ejercicios[id] = { id, nombre, tipo: 'barra', unidad: 'kg', paso: 2.5 }; };
  barra('pm', 'Peso muerto'); barra('cb', 'Curl con barra');
  e.ejercicios['press-banca'].nombre = 'Mi banca'; // cambiar el nombre no lo separa
  completar(e);
  assert.equal(e.ejercicios.pm.gimnasio, undefined);
  assert.equal(e.ejercicios.cb.gimnasio, 'g1');
  assert.equal(e.ejercicios['press-banca'].gimnasio, undefined);
});

test('un gimnasio en libras no cambia al otro, y cada ejercicio puede ir aparte', () => {
  const e = conDosGyms();
  ponerUnidadGimnasio(e, 'g2', 'lb');
  const unidad = (id, g) => { const x = ejercicioEn(e, id, g); return [x.unidad, x.paso]; };
  assert.deepEqual(unidad('press-banca', 'g1'), ['kg', 2.5]);
  assert.deepEqual(unidad('press-banca', 'g2'), ['lb', 5]);
  assert.deepEqual(unidad('hack-squat', 'g1'), ['kg', 2.5]);
  assert.deepEqual(unidad('hack-squat@g2', 'g2'), ['lb', 5]);
  ponerMedida(e, 'press-banca', 'g2', { unidad: 'kg', paso: 1 });
  assert.deepEqual(unidad('press-banca', 'g2'), ['kg', 1]);
  assert.deepEqual(unidad('press-banca', 'g1'), ['kg', 2.5]);
  assert.deepEqual(validar(JSON.parse(JSON.stringify(e))), e);
  e.gimnasios.push({ id: 'g3', nombre: 'Tres', unidad: 'lb' });
  completar(e);
  assert.deepEqual(unidad('hack-squat@g3', 'g3'), ['lb', 5]);
});

test('de kilos a libras propone un peso que se pueda cargar', () => {
  const lb = { ...BANCA, unidad: 'lb', paso: 5 };
  const r = reco(estadoCon(entrada(60, [5, 5, 5])), PLAN, lb);
  assert.equal(r.peso, 130);
  assert.match(r.motivo, /60 kg, que son 132.3 lb/);
  const sube = reco(estadoCon(entrada(60, [8, 8, 8])), PLAN, lb);
  assert.equal(sube.tipo, 'sube');
  assert.equal(sube.peso % 5, 0);
  assert.ok(sube.peso > 132.3 && sube.peso <= 132.3 * 1.1);
  assert.equal(convertirCargable(20, 'kg', 'lb', 5), 45);
  assert.equal(convertirCargable(0, 'kg', 'lb', 5), 0);
});

test('la rutina ya cargada cambia press militar y pullover una sola vez', () => {
  const e = conDosGyms();
  delete e.versionRutina;
  for (const [id, r, tipo] of [['press-militar-en-maquina', 'B', 'maquina'], ['pullover', 'C', 'polea']]) {
    e.ejercicios[id] = { id, nombre: id, tipo, unidad: 'kg', paso: 5 };
    e.rutinas[r][r === 'B' ? 0 : 5].exId = id;
  }
  conRutinaInicial(completar(e));
  assert.equal(e.rutinas.B[0].exId, 'fondos-con-lastre');
  assert.equal(e.rutinas.C[5].exId, 'extension-de-triceps');
  assert.ok(e.ejercicios.pullover); // su historial no se pierde
  e.rutinas.C[5].exId = 'pullover'; // si se vuelve a poner, se respeta
  assert.equal(conRutinaInicial(e).rutinas.C[5].exId, 'pullover');
});

test('lo que no hay se cambia en todas las rutinas de ese gimnasio y en ningún otro', () => {
  const e = conDosGyms();
  const plan = PLAN;
  e.ejercicios.maq = { id: 'maq', nombre: 'Remo en máquina', tipo: 'maquina', unidad: 'kg', paso: 5, gimnasio: 'g2' };
  marcarHay(e, 'g2', 'maq', true);
  assert.deepEqual(otrasMaquinas(e, 'g2'), ['maq']);
  e.activa = { id: 'a', rutina: 'A', gimnasio: 'g2', inicio: '2027-01-04T18:00:00.000Z', fin: null, entradas: [
    { exId: 'remo-en-barra-t@g2', plan, series: [] }, { exId: 'press-banca', plan, series: [serie(60, 5)] }] };
  assert.deepEqual(cambiarMaquina(e, 'g2', 'remo-en-barra-t@g2', 'maq'), []);
  for (const r of ['A', 'B']) {
    assert.equal(resolver(e, lugar(e, r, 'remo-en-barra-t'), 'g2'), 'maq');
    assert.equal(resolver(e, lugar(e, r, 'remo-en-barra-t'), 'g1'), 'remo-en-barra-t');
  }
  assert.equal(e.activa.entradas[0].exId, 'maq');
  assert.equal(hayEn(e, 'g2', 'remo-en-barra-t@g2'), false);
  assert.deepEqual(otrasMaquinas(e, 'g2'), []);
  // Lo ya registrado no se toca.
  cambiarMaquina(e, 'g2', 'press-banca', null);
  assert.deepEqual(e.activa.entradas.map((x) => x.exId), ['maq', 'press-banca']);
  // Si la nueva ya estaba en la rutina, no se repite.
  assert.deepEqual(cambiarMaquina(e, 'g2', 'remo-cerrado@g2', 'maq'), ['A']);
  assert.deepEqual(validar(JSON.parse(JSON.stringify(e))), e);
});

test('con un solo gimnasio, cambiar una máquina no cambia la rutina para los que vengan', () => {
  const e = conRutinaInicial(estadoVacio());
  cambiarMaquina(e, 'g1', 'hack-squat', 'press-banca');
  e.gimnasios.push({ id: 'g2', nombre: 'Nuevo' });
  completar(e);
  assert.equal(e.ejercicios[resolver(e, lugar(e, 'B', 'hack-squat'), 'g2')].nombre, 'Hack squat');
});

test('todas las alternativas existen en el catálogo', () => {
  const nombres = CATALOGO.map((c) => c.nombre);
  assert.ok(nombres.flatMap(alternativasDe).every((n) => nombres.includes(n)));
  assert.equal(alternativasDe('Hack squat')[0], 'Sentadilla pendular');
});

// ---------- Esfuerzo (RIR) ----------

// rirs: uno por serie; undefined = sin dato.
const conRIR = (peso, reps, rirs, plan = PLAN) => ({ exId: 'banca', plan, series: reps.map((r, i) => serie(peso, r, rirs[i] === undefined ? {} : { rir: rirs[i] })) });
const _ = undefined;
const cmp = (a, b) => comparar(resumir(a, 'kg'), resumir(b, 'kg'), 'kg');

test('RIR: sin dato sube como siempre; con dato sube más conservador', () => {
  const peso = (rir) => { const r = reco(estadoCon(conRIR(60, [8, 8, 8], [_, _, rir]))); return [r.tipo, r.peso]; };
  assert.deepEqual(peso(_), ['sube', 65]);
  assert.deepEqual(peso(null), ['sube', 65]);
  assert.deepEqual(peso(1), ['sube', 62.5]);
  assert.deepEqual(peso(2), ['sube', 62.5]);
  assert.deepEqual(peso(3), ['sube', 65]);
  assert.match(reco(estadoCon(conRIR(60, [8, 8, 8], [_, _, 2]))).motivo, /2 en reserva/);
});

test('RIR 0 al tope: repite una vez y a la segunda sube', () => {
  const una = reco(estadoCon(conRIR(60, [8, 8, 8], [2, 1, 0])));
  assert.deepEqual([una.tipo, una.peso, una.reps], ['repite', 60, [8, 8, 8]]);
  const dos = reco(estadoCon(conRIR(60, [8, 8, 8], [2, 1, 0]), conRIR(60, [8, 8, 8], [_, _, 0])));
  assert.deepEqual([dos.tipo, dos.peso], ['sube', 62.5]);
  // En 8–12 la última serie sí puede llegar a 0.
  const plan = { series: 3, min: 8, max: 12 };
  assert.equal(reco(estadoCon(conRIR(60, [12, 12, 12], [_, _, 0], plan)), plan).tipo, 'sube');
});

test('a medio rango el RIR no cambia las metas', () => {
  for (const rirs of [[], [3, 2, 0]]) {
    const r = reco(estadoCon(conRIR(60, [8, 7, 6], rirs)));
    assert.deepEqual([r.tipo, r.peso, r.reps], ['repite', 60, [8, 7, 7]]);
  }
});

test('comparar distingue más fácil y costó más, sin reaccionar a 1 RIR', () => {
  const facil = cmp(conRIR(60, [8], [1]), conRIR(60, [8], [3]));
  assert.deepEqual([facil.dir, facil.texto], ['igual', 'Mismo peso y reps, más fácil']);
  assert.equal(cmp(conRIR(60, [8], [1]), conRIR(60, [8], [2])).texto, 'Igual');
  assert.equal(cmp(conRIR(60, [8], [_]), conRIR(60, [8], [3])).texto, 'Igual');
  const duro = cmp(conRIR(60, [8], [2]), conRIR(60, [9], [0]));
  assert.deepEqual([duro.dir, duro.texto], ['sube', '+1 rep, costó más']);
  assert.equal(cmp(conRIR(60, [8], [3]), conRIR(65, [5], [0])).texto, '+5 kg, −3 reps');
});

test('el RIR no crea PRs ni mueve el máximo estimado', () => {
  const e = estadoCon(conRIR(60, [8], [1]), conRIR(60, [8], [4]));
  assert.equal(calcularPRs(e, 'banca').porSerie.size, 0);
  assert.equal(resumir(conRIR(60, [8], [4]), 'kg').rm, 76);
});

test('estancado con 3 o más en reserva: pide acercarse al límite', () => {
  const tres = (rir) => reco(estadoCon(...[1, 2, 3].map(() => conRIR(60, [6, 6, 6], [_, _, rir])))).nota;
  assert.match(tres(3), /Acércate más al límite/);
  assert.equal(tres(1), null); // ahí toca la sesión ligera
  assert.equal(tres(_), null);
});

test('RIR 0 se guarda y exporta como 0; las copias aceptan solo vacío o 0 a 5', () => {
  const e = estadoCon(conRIR(60, [8, 8, 8], [_, 5, 0]));
  assert.deepEqual(aCSV(e).split('\r\n').slice(1).map((l) => l.split(',').slice(-2)), [['', ''], ['5', '5'], ['0', '10']]);
  assert.deepEqual(validar(JSON.parse(JSON.stringify(e))), e);
  const con = (rir) => { const c = JSON.parse(JSON.stringify(e)); c.sesiones[0].entradas[0].series[0].rir = rir; return () => validar(c); };
  assert.doesNotThrow(con(null));
  for (const malo of [-1, 6, 1.5, '2', true]) assert.throws(con(malo), /serie dañada/);
});

test('todo el catálogo tiene músculo y los nombres existen en la lista', () => {
  for (const c of CATALOGO) {
    const t = trabajoDe(c);
    assert.ok(t, c.nombre);
    for (const m of [...t.directos, ...t.indirectos]) assert.ok(MUSCULOS.includes(m), m);
  }
});

test('volumen de la rutina: 1 por directa y ½ por indirecta', () => {
  const { musculos: m, sinMusculo } = volumenPlan(conRutinaInicial(estadoVacio()), 'g1', trabajoDe);
  assert.deepEqual(sinMusculo, []);
  assert.deepEqual([m.Pecho.directos, m.Espalda.directos, m['Cuádriceps'].directos, m.Femoral.directos, m['Hombro lateral'].directos], [13, 16, 13, 7, 7]);
  assert.deepEqual(m['Tríceps'], { directos: 4, indirectos: 10, total: 9 });
  assert.deepEqual(m['Bíceps'], { directos: 0, indirectos: 16, total: 8 });
  assert.equal(m.Pantorrilla, undefined);
});

test('volumen de la semana: solo series efectivas de esa semana', () => {
  const primera = entrada(60, [8, 8, 7]);
  primera.series.unshift(serie(20, 10, { cal: true }));
  const e = estadoCon(primera, entrada(60, [8, 8]));
  assert.equal(volumenSemana(e, 1, trabajoDe).musculos.Pecho.total, 3);
  assert.deepEqual(volumenSemana(e, 2, trabajoDe).musculos['Tríceps'], { directos: 0, indirectos: 2, total: 1 });
  assert.deepEqual(volumenSemana(e, 3, trabajoDe).musculos, {});
});

test('volumen: lo que no se hace en un gimnasio no suma, y un ejercicio propio pide músculo', () => {
  const e = estadoCon(entrada(60, [8]));
  e.rutinas.A[0].por = { g1: null };
  assert.deepEqual(volumenPlan(e, 'g1', trabajoDe).musculos, {});
  e.ejercicios.banca.nombre = 'Mi press raro';
  assert.deepEqual(volumenSemana(e, 1, trabajoDe).sinMusculo, ['banca']);
  e.ejercicios.banca.musculo = 'Pecho';
  assert.equal(volumenSemana(e, 1, trabajoDe).musculos.Pecho.total, 1);
  assert.equal(validar(JSON.parse(JSON.stringify(e))).ejercicios.banca.musculo, 'Pecho');
});

// ---------- Marca en kg ----------

const FECHA = '2027-01-01T18:00:00.000Z';
const conLibras = (...semanas) => {
  const e = estadoCon(...semanas);
  e.gimnasios.push({ id: 'g2', nombre: 'Dos', unidad: 'lb' });
  return completar(e);
};
const toca = (e, gym) => proponer(e, 'banca', PLAN, gym, previas(e, 'A', 'banca').map((f) => f.entrada));

test('cada marca en kg tiene su carga en libras y regresa a la misma marca', () => {
  for (let kg = 2.5; kg <= 300; kg += 2.5) {
    const lb = cargaDe(kg, 'lb', 5);
    assert.equal(lb % 5, 0);
    assert.equal(aMarca(lb, 'lb'), kg);
    assert.ok(Math.abs(lb * 0.45359237 - kg) <= 1.25, `${kg} kg → ${lb} lb`);
    assert.ok(kg === 2.5 || cargaDe(kg, 'lb', 5) > cargaDe(kg - 2.5, 'lb', 5));
  }
  assert.deepEqual([20, 60, 62.5, 100].map((k) => cargaDe(k, 'lb', 5)), [45, 135, 140, 220]);
  assert.deepEqual([cargaDe(60, 'kg', 2.5), cargaDe(0, 'lb', 5), aMarca(0, 'lb'), aMarca(61, 'kg')], [60, 0, 0, 61]);
});

test('discos por lado cuentan la barra', () => {
  assert.deepEqual(discosPorLado(60, 'kg'), { barra: 20, discos: [20], falta: 0 });
  assert.deepEqual(discosPorLado(135, 'lb'), { barra: 45, discos: [45], falta: 0 });
  assert.deepEqual(discosPorLado(62.5, 'kg').discos, [20, 1.25]);
  assert.deepEqual(discosPorLado(140, 'lb').discos, [45, 2.5]);
  assert.deepEqual(discosPorLado(20, 'kg').discos, []);
  assert.equal(discosPorLado(61, 'kg').falta, 0.5);
  assert.equal(discosPorLado(15, 'kg'), null);
});

test('la primera sesión sale de la marca, en kg o en libras según el gimnasio', () => {
  const e = conLibras();
  assert.equal(toca(e, 'g2').tipo, 'inicio');
  ponerMarca(e, 'banca', { peso: 60, reps: 5, fecha: FECHA });
  const kg = toca(e, 'g1'); const lb = toca(e, 'g2');
  assert.deepEqual([kg.peso, kg.marca, kg.reps], [60, 60, [6, 5, 5]]);
  assert.deepEqual([lb.peso, lb.marca, lb.reps], [135, 60, [6, 5, 5]]);
  ponerMarca(e, 'banca', { peso: 60, reps: 10, fecha: FECHA });
  assert.deepEqual([toca(e, 'g2').tipo, toca(e, 'g2').marca > 60], ['sube', true]);
  ponerMarca(e, 'banca', { peso: 100, reps: 2, fecha: FECHA });
  assert.deepEqual([toca(e, 'g1').tipo, toca(e, 'g1').peso < 100], ['baja', true]);
});

test('cambiar de gimnasio no mueve la marca: 60 kg y 135 lb se comparan por reps', () => {
  const enLb = { exId: 'banca', plan: PLAN, series: [6, 6, 6].map((r) => serie(135, r, { unidad: 'lb' })) };
  const e = conLibras(entrada(60, [5, 5, 5]), enLb);
  const kg = enKg(ejercicioEn(e, 'banca', 'g2'));
  const c = comparar(resumirEn(e.sesiones[0].entradas[0], kg), resumirEn(enLb, kg), 'kg');
  assert.deepEqual([c.dir, c.dPeso, c.dReps], ['sube', 0, 3]);
  const r = toca(e, 'g1');
  assert.deepEqual([r.peso, r.reps[0]], [60, 7]);
  assert.ok([...calcularPRs(e, 'banca').porSerie.values()].every((x) => !x.includes('peso')));
  enLb.series.forEach((s) => { s.reps = 8; });
  assert.deepEqual([toca(e, 'g2').marca, toca(e, 'g2').peso], [65, 145]);
  assert.equal(pesoEn(serie(130, 5, { unidad: 'lb' }), ejercicioEn(e, 'banca', 'g2')), 130); // lo cargado no se altera
});

test('superar la marca inicial es PR; igualarla no', () => {
  const e = conLibras(entrada(60, [6, 5]));
  assert.equal(calcularPRs(e, 'banca').porSerie.size, 0);
  ponerMarca(e, 'banca', { peso: 60, reps: 5, fecha: FECHA });
  const { porSerie, mejorPeso } = calcularPRs(e, 'banca');
  assert.deepEqual([...porSerie.keys()], [e.sesiones[0].entradas[0].series[0].id]);
  assert.equal(mejorPeso.serie.reps, 6);
});

test('la marca de una máquina sirve de inicio en cada gimnasio, con historial aparte', () => {
  const e = conRutinaInicial(estadoVacio());
  ponerMarca(e, 'hack-squat', { peso: 60, reps: 6, fecha: FECHA });
  e.gimnasios.push({ id: 'g2', nombre: 'Dos', unidad: 'lb' });
  completar(e);
  assert.equal(e.ejercicios['hack-squat@g2'].marca, undefined);
  assert.equal(marcaDe(e, 'hack-squat@g2').peso, 60);
  const plan = { series: 3, min: 6, max: 10 };
  assert.deepEqual([proponer(e, 'hack-squat@g2', plan, 'g2', []).peso, proponer(e, 'hack-squat@g2', plan, 'g2', []).reps[0]], [130, 7]);
});

test('la marca viaja en la copia y una dañada se rechaza', () => {
  const e = conLibras();
  ponerMarca(e, 'banca', { peso: 60, reps: 5, fecha: FECHA });
  const copia = JSON.parse(JSON.stringify(e));
  assert.deepEqual(marcaDe(validar(copia), 'banca'), { peso: 60, reps: 5, fecha: FECHA });
  copia.ejercicios.banca.marca.reps = 0;
  assert.throws(() => validar(copia), /ejercicio dañado/);
  ponerMarca(e, 'banca', null);
  assert.equal(marcaDe(e, 'banca'), null);
});

// ---------- La misma máquina en otro gimnasio ----------

const HACK = { series: 3, min: 6, max: 10 };
// Cada visita: [gimnasio, peso, reps]. g1 va en kg y g2 en lb; una por semana, todas de la rutina B.
function visitas(...vs) {
  const e = conRutinaInicial(estadoVacio());
  e.gimnasios[0].nombre = 'Smart';
  e.gimnasios.push({ id: 'g2', nombre: 'Dos', unidad: 'lb' });
  completar(e);
  vs.forEach(([gym, peso, reps, base = 'hack-squat'], i) => {
    const inicio = new Date(2027, 0, 4 + 7 * i, 18).toISOString();
    e.sesiones.push({ id: `v${i}`, rutina: 'B', gimnasio: gym, inicio, fin: inicio, entradas: [{
      exId: gym === 'g1' ? base : `${base}@g2`, plan: HACK, series: reps.map((r) => serie(peso, r, { unidad: gym === 'g1' ? 'kg' : 'lb' })),
    }] });
  });
  return e;
}
const enG1 = (e, base = 'hack-squat') => sugerir(e, 'B', base, HACK, 'g1').reco;
const enG2 = (e, base = 'hack-squat') => sugerir(e, 'B', `${base}@g2`, HACK, 'g2').reco;
const fila = (e, i) => ({ sesion: e.sesiones[i], entrada: e.sesiones[i].entradas[0] });

test('primera vez en otro gimnasio: parte de la última sesión, no de cero ni de la marca', () => {
  const e = visitas(['g1', 80, [8, 8, 8]]);
  ponerMarca(e, 'hack-squat', { peso: 60, reps: 6, fecha: FECHA });
  const r = enG2(e);
  assert.deepEqual([r.tipo, r.peso, r.reps, r.otro.sabida, r.otro.gimnasio], ['traduce', 175, [9, 8, 8], false, 'Smart']);
  assert.equal(enG1(e).otro, undefined); // en el mismo gimnasio todo sigue igual
  assert.deepEqual([enG1(e).peso, enG1(e).reps[0]], [80, 9]);
});

test('aprende la equivalencia y traduce el avance en los dos sentidos', () => {
  const e = visitas(['g1', 80, [8, 8, 8]], ['g2', 160, [8, 8, 8]]);
  const f = equivalencia(e, 'hack-squat', 'hack-squat@g2');
  assert.ok(Math.abs(f - (160 * 0.45359237) / 80) < 0.002);
  assert.ok(Math.abs(f * equivalencia(e, 'hack-squat@g2', 'hack-squat') - 1) < 1e-9);
  assert.deepEqual([enG2(e).tipo, enG2(e).peso], ['repite', 160]); // lo último fue ahí: manda su historial
  const r = enG1(e);
  assert.deepEqual([r.tipo, r.peso, r.reps, r.otro.sabida], ['traduce', 80, [9, 8, 8], true]);
  const sube = visitas(['g1', 80, [8, 8, 8]], ['g2', 160, [8, 8, 8]], ['g1', 80, [10, 10, 10]]);
  const alla = enG1(sube); const aqui = enG2(sube);
  assert.equal(alla.tipo, 'sube');
  assert.ok(aqui.peso > 160 && aqui.peso <= 180, `${aqui.peso}`);
});

test('corregir una serie corrige la equivalencia', () => {
  const e = visitas(['g1', 80, [8, 8, 8]], ['g2', 160, [8, 8, 8]]);
  const antes = equivalencia(e, 'hack-squat', 'hack-squat@g2');
  e.sesiones[1].entradas[0].series.forEach((s) => { s.peso = 200; });
  assert.ok(equivalencia(e, 'hack-squat', 'hack-squat@g2') > antes);
});

test('lo propuesto siempre se puede cargar y cae en el rango', () => {
  for (let peso = 5; peso <= 200; peso += 2.5) {
    for (const reps of [6, 8, 10]) {
      for (const base of ['hack-squat', 'sentadilla-bulgara', 'aperturas-en-maquina']) {
        const e = visitas(['g1', peso, [reps, reps, reps], base]);
        const r = enG2(e, base); const { paso } = e.ejercicios[`${base}@g2`];
        assert.ok(r.peso > 0 && Math.abs(r.peso / paso - Math.round(r.peso / paso)) < 1e-9, `${base} ${peso}`);
        assert.ok(r.reps.every((x) => Number.isInteger(x) && x >= 6 && x <= 10));
      }
    }
  }
});

test('las mancuernas pesan igual en todos lados', () => {
  const e = visitas(['g1', 20, [8, 8, 8], 'sentadilla-bulgara'], ['g2', 30, [8, 8, 8], 'sentadilla-bulgara']);
  assert.equal(equivalencia(e, 'sentadilla-bulgara', 'sentadilla-bulgara@g2'), 1);
});

test('solo es la misma máquina con el mismo nombre u origen y equipo comparable', () => {
  const e = visitas();
  assert.ok(mismaMaquina(e, 'hack-squat', 'hack-squat@g2'));
  assert.ok(!mismaMaquina(e, 'hack-squat', 'curl-femoral@g2'));
  e.ejercicios['hack-squat@g2'].tipo = 'maquina';
  assert.ok(!mismaMaquina(e, 'hack-squat', 'hack-squat@g2'));
  e.ejercicios.nueva = { ...e.ejercicios['hack-squat'], id: 'nueva', gimnasio: 'g2' };
  assert.ok(mismaMaquina(e, 'hack-squat', 'nueva'));
});

test('comparar entre gimnasios: la primera vez es punto de partida y luego va en porcentaje', () => {
  const e = visitas(['g1', 80, [8, 8, 8]], ['g2', 160, [8, 8, 8]], ['g1', 85, [8, 8, 8]], ['g2', 160, [8, 8, 8]]);
  assert.deepEqual([compararEntre(e, fila(e, 0), fila(e, 1)).texto], ['Punto de partida']);
  const c = compararEntre(e, fila(e, 1), fila(e, 2));
  assert.equal(c.dir, 'sube');
  assert.ok(Math.abs(c.pct - 6.25) < 0.3, `${c.pct}`);
  assert.equal(compararEntre(e, fila(e, 2), fila(e, 3)).dir, 'baja');
});

test('los récords siguen separados por gimnasio', () => {
  const e = visitas(['g1', 80, [8]], ['g2', 300, [8]]);
  assert.equal(calcularPRs(e, 'hack-squat').mejorPeso.serie.peso, 80);
  assert.equal(calcularPRs(e, 'hack-squat').porSerie.size, 0);
});

// ---------- Progresión simplificada (versión 13) ----------

const P46 = { series: 3, min: 4, max: 6 };
const hoy46 = (...reps) => reco(estadoCon(...reps.map(([peso, r]) => entrada(peso, r, P46))), P46);

test('sube con la primera serie al tope y las demás a una rep o menos', () => {
  const r = hoy46([60, [6, 5, 5]]);
  assert.deepEqual([r.tipo, r.peso, r.reps, r.nota], ['sube', 62.5, [4, 4, 4], null]);
  assert.equal(hoy46([60, [6, 5, 4]]).tipo, 'repite');
  assert.equal(hoy46([60, [5, 6, 6]]).tipo, 'repite');
  assert.equal(hoy46([60, [6, 5]]).tipo, 'repite'); // faltó una serie
  assert.equal(llegoAlTope([12, 11, 11], 3, 12), true);
});

test('si el salto es grande, espera a que lleguen todas', () => {
  const placas = { ...BANCA, tipo: 'maquina', paso: 5 }; const plan = { series: 3, min: 8, max: 12 };
  const casi = reco(estadoCon(entrada(20, [12, 11, 11], plan)), plan, placas);
  assert.deepEqual([casi.tipo, casi.peso, casi.reps], ['repite', 20, [12, 12, 11]]);
  assert.match(casi.motivo, /salto grande/);
  assert.equal(reco(estadoCon(entrada(20, [12, 12, 12], plan)), plan, placas).tipo, 'sube');
});

test('subir antes nunca deja a la peor serie debajo del rango', () => {
  for (const [min, max] of [[4, 6], [5, 8], [6, 10], [8, 12]]) for (const paso of [2, 2.5, 5]) for (let peso = 10; peso <= 150; peso += paso) {
    const plan = { series: 3, min, max };
    const r = reco(estadoCon(entrada(peso, [max, max - 1, max - 1], plan)), plan, { ...BANCA, paso });
    if (r.tipo === 'sube') assert.ok((unRM(peso, max - 1) / r.peso - 1) * 30 >= min - 0.5, `${peso} ${min}-${max}`);
    else assert.equal(r.peso, peso);
  }
});

test('la meta es una rep más en total, en la serie más floja', () => {
  assert.deepEqual(hoy46([60, [4, 4, 4]]).reps, [5, 4, 4]);
  assert.deepEqual(hoy46([60, [5, 4, 4]]).reps, [5, 5, 4]);
  assert.deepEqual(hoy46([60, [6, 5, 4]]).reps, [6, 5, 5]);
  assert.deepEqual(hoy46([62.5, [4, 4, 3]]).reps, [4, 4, 4]);
});

test('sesión ligera: baja una vez, vuelve al peso y no se repite', () => {
  const tres = [[60, [5, 5, 4]], [60, [5, 5, 4]], [60, [5, 5, 4]]];
  const baja = hoy46(...tres);
  assert.deepEqual([baja.tipo, baja.peso, baja.reps], ['alivio', 55, [5, 5, 4]]);
  const vuelve = hoy46(...tres, [55, [5, 5, 4]]);
  assert.deepEqual([vuelve.tipo, vuelve.peso, vuelve.reps], ['vuelve', 60, [5, 5, 5]]);
  // Aunque en la ligera se llegue al tope, se vuelve al peso de antes.
  assert.deepEqual([hoy46(...tres, [55, [6, 6, 6]]).tipo, hoy46(...tres, [55, [6, 6, 6]]).peso], ['vuelve', 60]);
  assert.deepEqual([hoy46(...tres, [55, [5, 5, 4]], [60, [5, 5, 4]]).tipo], ['repite']);
  assert.equal(hoy46(...tres, [60, [5, 5, 5]]).tipo, 'repite'); // si no le hizo caso y avanzó, sigue normal
  assert.equal(hoy46([60, [3, 3, 3]], [60, [3, 3, 3]], [60, [3, 3, 3]], [55, [4, 4, 4]]).tipo, 'repite'); // bajar por quedar corto sí es nuevo punto de partida
});

test('sesión ligera: se reconoce en el historial y no ensucia la equivalencia entre gimnasios', () => {
  const e = visitas(['g1', 80, [8, 8, 8]], ['g1', 80, [8, 8, 8]], ['g1', 80, [8, 8, 8]], ['g1', 72.5, [8, 8, 8]], ['g2', 160, [8, 8, 8]]);
  assert.deepEqual(e.sesiones.map((s) => fueLigera(e, s, s.entradas[0])), [false, false, false, true, false]);
  assert.ok(Math.abs(equivalencia(e, 'hack-squat', 'hack-squat@g2') - (160 * 0.45359237) / 80) < 0.002);
  const enOtro = visitas(['g1', 80, [8, 8, 8]], ['g1', 80, [8, 8, 8]], ['g1', 80, [8, 8, 8]]);
  assert.equal(enG2(enOtro).peso, 175); // al cambiar de gimnasio no se traduce la ligera
});

test('la rutina cargada pasa los tres pesados a 4–6 una sola vez y conserva las series', () => {
  const rangos = (e) => ['A', 'C'].flatMap((r) => e.rutinas[r].slice(0, 2)).map((x) => [x.exId, x.series, x.min, x.max]);
  const nuevos = [['press-banca', 3, 4, 6], ['remo-en-barra-t', 3, 5, 8], ['sentadilla', 4, 4, 6], ['peso-muerto', 4, 4, 6]];
  const e = conRutinaInicial(estadoVacio());
  assert.deepEqual(rangos(e), nuevos);
  for (const x of Object.values(e.rutinas).flat()) if (x.max === 6) Object.assign(x, { min: 5, max: 8 });
  e.versionRutina = 2;
  e.rutinas.C[5].exId = 'pullover'; e.ejercicios.pullover = { ...e.ejercicios['extension-de-triceps'], id: 'pullover' };
  assert.deepEqual(rangos(conRutinaInicial(e)), nuevos);
  assert.equal(e.rutinas.C[5].exId, 'pullover'); // los cambios de la versión 2 no se repiten
  Object.assign(e.rutinas.A[0], { min: 5, max: 8 }); // si Alan lo regresa, se respeta
  assert.equal(conRutinaInicial(e).rutinas.A[0].max, 8);
});

test('una copia con el ciclo de fuerza de prueba se abre con el plan de la rutina', () => {
  const e = estadoCon(entrada(70, [6, 6, 6, 6], { series: 4, min: 6, max: 6, ciclo: { id: 'c', base: { ...PLAN } } }));
  e.ejercicios.banca.ciclo = { id: 'c', rm: 100, semana: 1, n: 1 };
  const v = validar(JSON.parse(JSON.stringify(e)));
  assert.deepEqual([v.ejercicios.banca.ciclo, v.sesiones[0].entradas[0].plan], [undefined, PLAN]);
});
