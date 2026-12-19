// Almacenamiento local con IndexedDB para viajes, días y actividades.
const NOMBRE_DB = 'viajes-db';
const VERSION_DB = 1;
let dbPromesa = null;

function abrir() {
  if (!dbPromesa) {
    dbPromesa = new Promise((resolve, reject) => {
      const req = indexedDB.open(NOMBRE_DB, VERSION_DB);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('viajes')) {
          db.createObjectStore('viajes', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('dias')) {
          const dias = db.createObjectStore('dias', { keyPath: 'id' });
          dias.createIndex('viaje_id', 'viaje_id');
        }
        if (!db.objectStoreNames.contains('actividades')) {
          const acts = db.createObjectStore('actividades', { keyPath: 'id' });
          acts.createIndex('dia_id', 'dia_id');
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromesa;
}

function peticion(almacen, modo, operacion) {
  return abrir().then(db => new Promise((resolve, reject) => {
    const t = db.transaction(almacen, modo);
    const req = operacion(t.objectStore(almacen));
    t.oncomplete = () => resolve(req ? req.result : undefined);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

export function listar(almacen) {
  return peticion(almacen, 'readonly', os => os.getAll());
}

export function obtener(almacen, id) {
  return peticion(almacen, 'readonly', os => os.get(id));
}

export function listarPorIndice(almacen, indice, valor) {
  return peticion(almacen, 'readonly', os => os.index(indice).getAll(valor));
}

export function guardar(almacen, registro) {
  return peticion(almacen, 'readwrite', os => os.put(registro));
}

// Borra un viaje junto con sus días y actividades, en una sola transacción.
export function borrarViaje(viajeId) {
  return abrir().then(db => new Promise((resolve, reject) => {
    const t = db.transaction(['viajes', 'dias', 'actividades'], 'readwrite');
    const dias = t.objectStore('dias');
    const acts = t.objectStore('actividades');
    t.objectStore('viajes').delete(viajeId);
    dias.index('viaje_id').getAll(viajeId).onsuccess = e => {
      for (const dia of e.target.result) {
        dias.delete(dia.id);
        acts.index('dia_id').getAll(dia.id).onsuccess = ev => {
          for (const act of ev.target.result) acts.delete(act.id);
        };
      }
    };
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

// Borra un día y sus actividades.
export function borrarDia(diaId) {
  return abrir().then(db => new Promise((resolve, reject) => {
    const t = db.transaction(['dias', 'actividades'], 'readwrite');
    const acts = t.objectStore('actividades');
    t.objectStore('dias').delete(diaId);
    acts.index('dia_id').getAll(diaId).onsuccess = e => {
      for (const act of e.target.result) acts.delete(act.id);
    };
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

export function borrarActividad(actId) {
  return peticion('actividades', 'readwrite', os => os.delete(actId));
}

export async function exportarTodo() {
  const [viajes, dias, actividades] = await Promise.all([
    listar('viajes'),
    listar('dias'),
    listar('actividades'),
  ]);
  return { version: 1, viajes, dias, actividades };
}

// Importa registros; los que ya existen (mismo id) se actualizan.
export function importarTodo({ viajes, dias, actividades }) {
  return abrir().then(db => new Promise((resolve, reject) => {
    const t = db.transaction(['viajes', 'dias', 'actividades'], 'readwrite');
    for (const v of viajes) t.objectStore('viajes').put(v);
    for (const d of dias) t.objectStore('dias').put(d);
    for (const a of actividades) t.objectStore('actividades').put(a);
    t.oncomplete = () => resolve(viajes.length);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}
