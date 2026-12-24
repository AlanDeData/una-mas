import { TIPOS, completar } from './logica.js';

export { TIPOS };

// [nombre, tipo, mínimo de reps, máximo de reps]
const LISTA = [
  ['Press banca', 'barra', 5, 8],
  ['Press inclinado', 'barra', 5, 8],
  ['Press inclinado en máquina', 'maquina', 6, 10],
  ['Press banca con mancuernas', 'mancuernas', 6, 10],
  ['Press inclinado con mancuernas', 'mancuernas', 6, 10],
  ['Press de pecho en máquina', 'maquina', 8, 12],
  ['Aperturas en máquina', 'maquina', 8, 12],
  ['Aperturas en polea', 'polea', 10, 15],
  ['Fondos con lastre', 'corporal', 5, 8],
  ['Press militar', 'barra', 5, 8],
  ['Press militar en máquina', 'maquina', 5, 8],
  ['Press de hombro con mancuernas', 'mancuernas', 6, 10],
  ['Elevaciones laterales', 'mancuernas', 10, 15],
  ['Elevaciones laterales en máquina', 'maquina', 8, 12],
  ['Elevaciones con mancuerna', 'mancuernas', 6, 10],
  ['Pájaros', 'mancuernas', 10, 15],
  ['Face pull', 'polea', 10, 15],
  ['Dominadas', 'corporal', 5, 8],
  ['Jalón al pecho', 'polea', 8, 12],
  ['Remo con barra', 'barra', 5, 8],
  ['Remo con mancuerna', 'mancuernas', 8, 12],
  ['Remo en polea', 'polea', 8, 12],
  ['Remo en máquina', 'maquina', 8, 12],
  ['Remo cerrado', 'polea', 6, 10],
  ['Remo Gironda', 'polea', 6, 10],
  ['Remo en barra T', 'discos', 8, 12],
  ['Pullover', 'polea', 8, 12],
  ['Sentadilla', 'barra', 5, 8],
  ['Sentadilla frontal', 'barra', 5, 8],
  ['Sentadilla búlgara', 'mancuernas', 8, 12],
  ['Prensa de pierna', 'maquina', 8, 12],
  ['Hack squat', 'discos', 6, 10],
  ['Sentadilla pendular', 'discos', 6, 10],
  ['Extensión de pierna', 'maquina', 10, 15],
  ['Curl femoral', 'maquina', 8, 12],
  ['Peso muerto', 'barra', 5, 8],
  ['Peso muerto rumano', 'barra', 6, 10],
  ['Hip thrust', 'barra', 6, 10],
  ['Hip thrust en máquina', 'maquina', 5, 8],
  ['Desplantes', 'mancuernas', 8, 12],
  ['Pantorrilla de pie', 'maquina', 10, 15],
  ['Curl con barra', 'barra', 8, 12],
  ['Curl con mancuernas', 'mancuernas', 8, 12],
  ['Curl martillo', 'mancuernas', 8, 12],
  ['Extensión de tríceps', 'polea', 8, 12],
  ['Press francés', 'barra', 8, 12],
  ['Encogimientos', 'mancuernas', 8, 12],
  ['Crunch en polea', 'polea', 10, 15],
];

export const CATALOGO = LISTA.map(([nombre, tipo, min, max]) => ({ nombre, tipo, min, max }));

// Qué músculo trabaja cada ejercicio: [directos, indirectos, ejercicios]. Una serie
// cuenta 1 para los directos y ½ para los indirectos. El reparto es criterio práctico.
export const MUSCULOS = ['Pecho', 'Espalda', 'Cuádriceps', 'Femoral', 'Glúteo', 'Hombro lateral', 'Hombro frontal', 'Hombro posterior', 'Bíceps', 'Tríceps', 'Pantorrilla', 'Abdomen'];
const TRABAJO = [
  [['Pecho'], ['Tríceps', 'Hombro frontal'], ['Press banca', 'Press inclinado', 'Press inclinado en máquina', 'Press banca con mancuernas', 'Press inclinado con mancuernas', 'Press de pecho en máquina', 'Fondos con lastre']],
  [['Pecho'], [], ['Aperturas en máquina', 'Aperturas en polea']],
  [['Hombro frontal'], ['Tríceps', 'Hombro lateral'], ['Press militar', 'Press militar en máquina', 'Press de hombro con mancuernas']],
  [['Hombro lateral'], [], ['Elevaciones laterales', 'Elevaciones laterales en máquina', 'Elevaciones con mancuerna']],
  [['Hombro posterior'], [], ['Pájaros', 'Face pull']],
  [['Espalda'], ['Bíceps'], ['Dominadas', 'Jalón al pecho']],
  [['Espalda'], ['Bíceps', 'Hombro posterior'], ['Remo con barra', 'Remo con mancuerna', 'Remo en polea', 'Remo en máquina', 'Remo cerrado', 'Remo Gironda', 'Remo en barra T']],
  [['Espalda'], [], ['Pullover', 'Encogimientos']],
  [['Cuádriceps'], ['Glúteo'], ['Sentadilla', 'Sentadilla frontal', 'Sentadilla búlgara', 'Prensa de pierna', 'Hack squat', 'Sentadilla pendular', 'Desplantes']],
  [['Cuádriceps'], [], ['Extensión de pierna']],
  [['Femoral'], [], ['Curl femoral']],
  [['Femoral', 'Glúteo'], ['Espalda'], ['Peso muerto', 'Peso muerto rumano']],
  [['Glúteo'], ['Femoral'], ['Hip thrust', 'Hip thrust en máquina']],
  [['Pantorrilla'], [], ['Pantorrilla de pie']],
  [['Bíceps'], [], ['Curl con barra', 'Curl con mancuernas', 'Curl martillo']],
  [['Tríceps'], [], ['Extensión de tríceps', 'Press francés']],
  [['Abdomen'], [], ['Crunch en polea']],
];
const clave = (t) => t.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const POR_NOMBRE = new Map(TRABAJO.flatMap(([directos, indirectos, nombres]) => nombres.map((n) => [clave(n), { directos, indirectos }])));
// null = no se sabe: es un ejercicio propio y falta elegir su músculo.
export const trabajoDe = (ej) => (MUSCULOS.includes(ej.musculo) ? { directos: [ej.musculo], indirectos: [] } : POR_NOMBRE.get(clave(ej.nombre)) ?? null);

// Qué ofrecer cuando un gimnasio no tiene una máquina: las del mismo grupo, en este orden.
const ALTERNATIVAS = [
  ['Hack squat', 'Sentadilla pendular', 'Prensa de pierna', 'Sentadilla búlgara', 'Sentadilla'],
  ['Press banca', 'Press de pecho en máquina', 'Press banca con mancuernas', 'Fondos con lastre'],
  ['Press inclinado en máquina', 'Press inclinado con mancuernas', 'Press de pecho en máquina'],
  ['Press militar en máquina', 'Press de hombro con mancuernas'],
  ['Aperturas en máquina', 'Aperturas en polea'],
  ['Remo en barra T', 'Remo en máquina', 'Remo Gironda', 'Remo cerrado', 'Remo en polea', 'Remo con mancuerna'],
  ['Dominadas', 'Jalón al pecho', 'Pullover'],
  ['Elevaciones laterales en máquina', 'Elevaciones laterales', 'Elevaciones con mancuerna'],
  ['Extensión de pierna', 'Sentadilla búlgara', 'Desplantes'],
  ['Curl femoral', 'Peso muerto rumano'],
  ['Peso muerto', 'Peso muerto rumano', 'Hip thrust en máquina', 'Hip thrust'],
  ['Extensión de tríceps', 'Press francés', 'Fondos con lastre'],
  ['Curl con barra', 'Curl con mancuernas', 'Curl martillo'],
];
export const alternativasDe = (nombre) => [...new Set(ALTERNATIVAS.filter((a) => a.includes(nombre)).flat())].filter((n) => n !== nombre);

// Rutina inicial (lunes A, miércoles B, viernes C): [nombre, series, mínimo, máximo, minutos de descanso].
export const RUTINA_INICIAL = {
  A: [['Press banca', 3, 4, 6, '3 a 4'], ['Remo en barra T', 3, 5, 8, '3 a 4'], ['Elevaciones con mancuerna', 3, 6, 10, '2 a 3'], ['Remo cerrado', 3, 6, 10, '2 a 3'], ['Extensión de pierna', 3, 8, 12, '2'], ['Curl femoral', 3, 8, 12, '2']],
  B: [['Fondos con lastre', 3, 5, 8, '3 a 4'], ['Dominadas', 3, 5, 8, '3 a 4'], ['Hack squat', 3, 6, 10, '2 a 3'], ['Sentadilla búlgara', 3, 6, 10, '2 a 3'], ['Aperturas en máquina', 3, 8, 12, '2'], ['Remo en barra T', 3, 8, 12, '2']],
  C: [['Sentadilla', 4, 4, 6, '3 a 4'], ['Peso muerto', 4, 4, 6, '3 a 4'], ['Press inclinado en máquina', 4, 6, 10, '2 a 3'], ['Remo Gironda', 4, 6, 10, '2 a 3'], ['Elevaciones laterales en máquina', 4, 8, 12, '2'], ['Extensión de tríceps', 4, 8, 12, '2']],
};

const crear = (nombre) => {
  const { tipo } = CATALOGO.find((c) => c.nombre === nombre);
  const id = nombre.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll(' ', '-');
  return { id, nombre, tipo, unidad: 'kg', paso: TIPOS[tipo].paso.kg };
};

// Cambios a la rutina ya cargada. Se aplican una sola vez; el historial del anterior se conserva.
const VERSION_RUTINA = 3;
const CAMBIOS = { 'press-militar-en-maquina': 'Fondos con lastre', pullover: 'Extensión de tríceps' };
const PESADOS = ['press-banca', 'sentadilla', 'peso-muerto']; // versión 3: de 5–8 a 4–6 reps
function actualizarRutina(estado) {
  const version = estado.versionRutina ?? 1;
  if (version >= VERSION_RUTINA) return estado;
  for (const item of Object.values(estado.rutinas).flat()) {
    if (PESADOS.includes(item.exId) && item.min === 5 && item.max === 8) Object.assign(item, { min: 4, max: 6 });
    const nombre = version < 2 && CAMBIOS[item.exId];
    if (!nombre) continue;
    const ej = crear(nombre);
    estado.ejercicios[ej.id] ??= ej;
    item.exId = ej.id;
    delete item.por;
  }
  estado.versionRutina = VERSION_RUTINA;
  return completar(estado);
}

// Llena las rutinas solo si la app está sin estrenar.
export function conRutinaInicial(estado) {
  if (Object.keys(estado.ejercicios).length || estado.sesiones.length || estado.activa) return actualizarRutina(estado);
  const ejercicios = {};
  const rutinas = {};
  for (const [letra, items] of Object.entries(RUTINA_INICIAL)) {
    rutinas[letra] = items.map(([nombre, series, min, max, descanso]) => {
      const ej = crear(nombre);
      ejercicios[ej.id] = ej;
      return { exId: ej.id, series, min, max, descanso };
    });
  }
  return completar({ ...estado, ejercicios, rutinas, versionRutina: VERSION_RUTINA });
}
