import {
  listar, obtener, guardar, listarPorIndice,
  borrarViaje, borrarDia, borrarActividad,
  exportarTodo, importarTodo,
} from './db.js';

// Elementos fijos de la página
const app = document.getElementById('app');
const titulo = document.getElementById('title');
const btnVolver = document.getElementById('back');
const btnFab = document.getElementById('fab');
const btnMenu = document.getElementById('menu');
const hoja = document.getElementById('sheet');
const btnExportar = document.getElementById('exportar');
const btnImportar = document.getElementById('importar');
const btnCerrarHoja = document.getElementById('cerrar-sheet');
const archivoImportar = document.getElementById('archivo-importar');
const aviso = document.getElementById('toast');

const PALETA = ['#e76f51', '#2a9d8f', '#e9a23b', '#264653', '#c1666b', '#6a994e'];

// Utilidades
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));
const uuid = () => crypto.randomUUID();
const sinTildes = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const enlaceSeguro = url => /^https?:\/\//i.test(url || '');

function fmtFecha(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function colorDe(id) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETA[h % PALETA.length];
}

function avisar(mensaje) {
  aviso.textContent = mensaje;
  aviso.hidden = false;
  clearTimeout(avisar.t);
  avisar.t = setTimeout(() => { aviso.hidden = true; }, 2500);
}

function campo(nombre, etiqueta, valor, opciones = {}) {
  const { tipo = 'text', requerido = false, placeholder = '', extra = '' } = opciones;
  return `
    <label>${etiqueta}
      <input name="${nombre}" type="${tipo}" value="${esc(valor)}"
        placeholder="${esc(placeholder)}" ${requerido ? 'required' : ''} ${extra}>
    </label>`;
}

// Estructura común de cada pantalla
function pagina({ titulo: t, volver = null, nuevo = null, html, enCargar = null }) {
  titulo.textContent = t;
  btnVolver.hidden = !volver;
  btnVolver.onclick = () => { if (volver) location.hash = volver; };
  btnFab.hidden = !nuevo;
  btnFab.onclick = () => { if (nuevo) location.hash = nuevo; };
  app.innerHTML = html;
  if (enCargar) enCargar(app);
  window.scrollTo(0, 0);
}

function noEncontrado() {
  pagina({
    titulo: 'No encontrado',
    volver: '#/',
    html: '<p class="vacio">Este elemento ya no existe.</p>',
  });
}

// Pantallas

async function vistaLista() {
  const viajes = (await listar('viajes'))
    .sort((a, b) => a.fecha_inicio.localeCompare(b.fecha_inicio));
  const dias = await listar('dias');
  const conteoDias = {};
  for (const d of dias) conteoDias[d.viaje_id] = (conteoDias[d.viaje_id] || 0) + 1;

  const tarjeta = v => {
    const n = conteoDias[v.id] || 0;
    return `
      <a class="card" href="#/viaje/${esc(v.id)}">
        <div class="thumb" style="background:${colorDe(v.id)}">${esc((v.destino || v.nombre || '?').charAt(0).toUpperCase())}</div>
        <div class="card-body">
          <h2>${esc(v.nombre)}</h2>
          <p class="meta">${esc(v.destino)}</p>
          <p class="meta">${fmtFecha(v.fecha_inicio)} – ${fmtFecha(v.fecha_fin)}</p>
          <span class="chip">${n} ${n === 1 ? 'día' : 'días'}</span>
        </div>
      </a>`;
  };

  pagina({
    titulo: 'Mis viajes',
    nuevo: '#/viaje/nuevo',
    html: `
      <div class="buscador">
        <input id="buscar" type="search" placeholder="Buscar por nombre o destino" aria-label="Buscar viajes">
      </div>
      <section id="lista" class="lista"></section>`,
    enCargar: root => {
      const lista = root.querySelector('#lista');
      const pintar = (filtro = '') => {
        const f = sinTildes(filtro);
        const visibles = viajes.filter(v => sinTildes(`${v.nombre} ${v.destino}`).includes(f));
        if (viajes.length === 0) {
          lista.innerHTML = '<p class="vacio">Todavía no tienes viajes. Toca + para crear el primero.</p>';
        } else if (visibles.length === 0) {
          lista.innerHTML = '<p class="vacio">Ningún viaje coincide con la búsqueda.</p>';
        } else {
          lista.innerHTML = visibles.map(tarjeta).join('');
        }
      };
      pintar();
      root.querySelector('#buscar').addEventListener('input', e => pintar(e.target.value));
    },
  });
}

async function vistaViaje(id) {
  const v = await obtener('viajes', id);
  if (!v) return noEncontrado();

  const dias = (await listarPorIndice('dias', 'viaje_id', id))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));

  const bloques = await Promise.all(dias.map(async d => {
    const acts = (await listarPorIndice('actividades', 'dia_id', d.id))
      .sort((a, b) => (a.hora || '').localeCompare(b.hora || '') || a.titulo.localeCompare(b.titulo));
    const items = acts.length
      ? acts.map(a => `
        <li>
          <a href="#/actividad/${esc(a.id)}/editar">
            <span class="hora">${esc(a.hora || '--:--')}</span>
            <div>
              <strong>${esc(a.titulo)}</strong>
              ${a.lugar ? `<small>${esc(a.lugar)}</small>` : ''}
              ${a.nota ? `<small>${esc(a.nota)}</small>` : ''}
              ${enlaceSeguro(a.enlace) ? `<small><a href="${esc(a.enlace)}" target="_blank" rel="noopener">Ver reserva</a></small>` : ''}
            </div>
          </a>
        </li>`).join('')
      : '<li class="vacio">Sin actividades</li>';

    return `
      <section class="dia">
        <header>
          <h3>${fmtFecha(d.fecha)}${d.titulo ? ' · ' + esc(d.titulo) : ''}</h3>
          <a class="link" href="#/dia/${esc(d.id)}/editar">Editar día</a>
        </header>
        <ul class="actividades">${items}</ul>
        <a class="btn chico" href="#/dia/${esc(d.id)}/actividad/nuevo">+ Actividad</a>
      </section>`;
  }));

  pagina({
    titulo: v.nombre,
    volver: '#/',
    html: `
      <article>
        <div class="cabecera-viaje" style="background:${colorDe(v.id)}">
          <p>${esc(v.destino)}</p>
          <h2>${esc(v.nombre)}</h2>
          <p>${fmtFecha(v.fecha_inicio)} – ${fmtFecha(v.fecha_fin)} · ${dias.length} ${dias.length === 1 ? 'día' : 'días'}</p>
        </div>
        ${v.notas ? `<p class="notas">${esc(v.notas)}</p>` : ''}
        <div class="acciones">
          <a class="btn" href="#/viaje/${esc(v.id)}/editar">Editar viaje</a>
          <a class="btn primario" href="#/viaje/${esc(v.id)}/dia/nuevo">+ Día</a>
          <button class="btn peligro" id="borrar-viaje" type="button">Borrar viaje</button>
        </div>
        ${bloques.length ? bloques.join('') : '<p class="vacio">Agrega el primer día del viaje.</p>'}
      </article>`,
    enCargar: root => {
      root.querySelector('#borrar-viaje').addEventListener('click', async () => {
        if (!confirm('¿Borrar este viaje con todos sus días y actividades?')) return;
        await borrarViaje(id);
        avisar('Viaje borrado');
        location.hash = '#/';
      });
    },
  });
}

async function formViaje(id) {
  const v = id
    ? await obtener('viajes', id)
    : { nombre: '', destino: '', fecha_inicio: '', fecha_fin: '', notas: '' };
  if (id && !v) return noEncontrado();

  pagina({
    titulo: id ? 'Editar viaje' : 'Nuevo viaje',
    volver: id ? `#/viaje/${id}` : '#/',
    html: `
      <form id="form" class="formulario">
        ${campo('nombre', 'Nombre del viaje', v.nombre, { requerido: true, placeholder: 'Japón 2027' })}
        ${campo('destino', 'Destino', v.destino, { requerido: true, placeholder: 'Tokio, Kioto, Osaka' })}
        <div class="fila">
          ${campo('fecha_inicio', 'Inicio', v.fecha_inicio, { tipo: 'date', requerido: true })}
          ${campo('fecha_fin', 'Término', v.fecha_fin, { tipo: 'date', requerido: true })}
        </div>
        <label>Notas
          <textarea name="notas" rows="3">${esc(v.notas)}</textarea>
        </label>
        <button class="btn primario ancho" type="submit">Guardar viaje</button>
      </form>`,
    enCargar: root => {
      root.querySelector('#form').addEventListener('submit', async e => {
        e.preventDefault();
        const datos = Object.fromEntries(new FormData(e.target));
        if (datos.fecha_fin < datos.fecha_inicio) {
          avisar('La fecha de término es anterior a la de inicio');
          return;
        }
        const registro = {
          ...(id ? v : {}),
          nombre: datos.nombre.trim(),
          destino: datos.destino.trim(),
          fecha_inicio: datos.fecha_inicio,
          fecha_fin: datos.fecha_fin,
          notas: datos.notas.trim(),
          id: id || uuid(),
          creado_en: v.creado_en || new Date().toISOString(),
        };
        await guardar('viajes', registro);
        avisar('Viaje guardado');
        location.hash = `#/viaje/${registro.id}`;
      });
    },
  });
}

async function formDia(viajeId, diaId) {
  let d = null;
  if (diaId) {
    d = await obtener('dias', diaId);
    if (!d) return noEncontrado();
    viajeId = d.viaje_id;
  }
  const v = await obtener('viajes', viajeId);
  if (!v) return noEncontrado();

  const extra = `min="${v.fecha_inicio}" max="${v.fecha_fin}"`;
  pagina({
    titulo: d ? 'Editar día' : 'Nuevo día',
    volver: `#/viaje/${viajeId}`,
    html: `
      <form id="form" class="formulario">
        ${campo('fecha', 'Fecha', d?.fecha || v.fecha_inicio, { tipo: 'date', requerido: true, extra })}
        ${campo('titulo', 'Título (opcional)', d?.titulo || '', { placeholder: 'Llegada a Tokio' })}
        <button class="btn primario ancho" type="submit">Guardar día</button>
        ${d ? '<button class="btn peligro ancho" id="borrar" type="button">Borrar día</button>' : ''}
      </form>`,
    enCargar: root => {
      root.querySelector('#form').addEventListener('submit', async e => {
        e.preventDefault();
        const datos = Object.fromEntries(new FormData(e.target));
        if (datos.fecha < v.fecha_inicio || datos.fecha > v.fecha_fin) {
          avisar('La fecha debe estar dentro del viaje');
          return;
        }
        await guardar('dias', {
          id: d?.id || uuid(),
          viaje_id: viajeId,
          fecha: datos.fecha,
          titulo: datos.titulo.trim(),
        });
        avisar('Día guardado');
        location.hash = `#/viaje/${viajeId}`;
      });
      const borrar = root.querySelector('#borrar');
      if (borrar) {
        borrar.addEventListener('click', async () => {
          if (!confirm('¿Borrar este día y sus actividades?')) return;
          await borrarDia(d.id);
          avisar('Día borrado');
          location.hash = `#/viaje/${viajeId}`;
        });
      }
    },
  });
}

async function formActividad(diaId, actId) {
  let a = null;
  if (actId) {
    a = await obtener('actividades', actId);
    if (!a) return noEncontrado();
    diaId = a.dia_id;
  }
  const dia = await obtener('dias', diaId);
  if (!dia) return noEncontrado();

  pagina({
    titulo: a ? 'Editar actividad' : 'Nueva actividad',
    volver: `#/viaje/${dia.viaje_id}`,
    html: `
      <form id="form" class="formulario">
        <div class="fila">
          ${campo('hora', 'Hora', a?.hora || '', { tipo: 'time' })}
          ${campo('titulo', 'Actividad', a?.titulo || '', { requerido: true, placeholder: 'Visita al templo' })}
        </div>
        ${campo('lugar', 'Lugar', a?.lugar || '', { placeholder: 'Asakusa, Tokio' })}
        <label>Nota
          <textarea name="nota" rows="3">${esc(a?.nota || '')}</textarea>
        </label>
        ${campo('enlace', 'Enlace de reserva (opcional)', a?.enlace || '', { tipo: 'url', placeholder: 'https://' })}
        <button class="btn primario ancho" type="submit">Guardar actividad</button>
        ${a ? '<button class="btn peligro ancho" id="borrar" type="button">Borrar actividad</button>' : ''}
      </form>`,
    enCargar: root => {
      root.querySelector('#form').addEventListener('submit', async e => {
        e.preventDefault();
        const datos = Object.fromEntries(new FormData(e.target));
        const enlace = datos.enlace.trim();
        if (enlace && !enlaceSeguro(enlace)) {
          avisar('El enlace debe empezar con https://');
          return;
        }
        await guardar('actividades', {
          id: a?.id || uuid(),
          dia_id: diaId,
          hora: datos.hora,
          titulo: datos.titulo.trim(),
          lugar: datos.lugar.trim(),
          nota: datos.nota.trim(),
          enlace,
        });
        avisar('Actividad guardada');
        location.hash = `#/viaje/${dia.viaje_id}`;
      });
      const borrar = root.querySelector('#borrar');
      if (borrar) {
        borrar.addEventListener('click', async () => {
          if (!confirm('¿Borrar esta actividad?')) return;
          await borrarActividad(a.id);
          avisar('Actividad borrada');
          location.hash = `#/viaje/${dia.viaje_id}`;
        });
      }
    },
  });
}

// Respaldo

async function exportar() {
  const datos = await exportarTodo();
  const blob = new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const hoy = new Date().toISOString().slice(0, 10);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = `viajes-respaldo-${hoy}.json`;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  avisar('Respaldo exportado');
}

async function importar(archivo) {
  let datos;
  try {
    datos = JSON.parse(await archivo.text());
  } catch {
    avisar('El archivo no es un respaldo válido');
    return;
  }
  const valido = datos && datos.version === 1
    && Array.isArray(datos.viajes) && Array.isArray(datos.dias) && Array.isArray(datos.actividades);
  if (!valido) {
    avisar('El archivo no tiene el formato de respaldo');
    return;
  }
  const cantidad = await importarTodo(datos);
  avisar(`Respaldo importado: ${cantidad} viajes`);
  render();
}

btnMenu.addEventListener('click', () => hoja.showModal());
btnCerrarHoja.addEventListener('click', () => hoja.close());
btnExportar.addEventListener('click', exportar);
btnImportar.addEventListener('click', () => archivoImportar.click());
archivoImportar.addEventListener('change', e => {
  const archivo = e.target.files[0];
  if (archivo) importar(archivo);
  e.target.value = '';
  hoja.close();
});

// Rutas

const rutas = [
  [/^#?\/?$/, () => vistaLista()],
  [/^#\/viaje\/nuevo$/, () => formViaje(null)],
  [/^#\/viaje\/([^/]+)$/, m => vistaViaje(m[1])],
  [/^#\/viaje\/([^/]+)\/editar$/, m => formViaje(m[1])],
  [/^#\/viaje\/([^/]+)\/dia\/nuevo$/, m => formDia(m[1], null)],
  [/^#\/dia\/([^/]+)\/editar$/, m => formDia(null, m[1])],
  [/^#\/dia\/([^/]+)\/actividad\/nuevo$/, m => formActividad(m[1], null)],
  [/^#\/actividad\/([^/]+)\/editar$/, m => formActividad(null, m[1])],
];

async function render() {
  const hash = location.hash || '#/';
  for (const [patron, accion] of rutas) {
    const m = hash.match(patron);
    if (m) {
      try {
        await accion(m);
      } catch (err) {
        console.error(err);
        avisar('Ocurrió un error al cargar la página');
      }
      return;
    }
  }
  location.hash = '#/';
}

window.addEventListener('hashchange', render);

// Arranque
if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persist();
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(err => console.error('Service worker', err));
}

render();
