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


// Tipos de actividad y niveles de precio (referenciales)
const TIPOS = {
  hotel: 'Hotel', ryokan: 'Ryokan', restaurante: 'Restaurante',
  tour: 'Tour', transporte: 'Transporte', otro: 'Visita',
};
const NIVELES = { '$': 'Económico', '$$': 'Medio', '$$$': 'Alto' };
const hoyISO = () => new Date().toISOString().slice(0, 10);

const ICONOS = {
  pin: '<svg viewBox="0 0 24 24"><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
  reloj: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>',
  precio: '<svg viewBox="0 0 24 24"><path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1"/></svg>',
};
const dato = (icono, texto) => texto ? `<p class="dato">${ICONOS[icono]}<span>${esc(texto)}</span></p>` : '';

// Miniatura con foto (si existe) y degradado de respaldo
function miniatura(foto, id, letra) {
  const c = colorDe(id);
  return `<div class="miniatura" style="background:linear-gradient(135deg, ${c}, ${c}99)">
    ${esc(letra)}${foto ? `<img src="${esc(foto)}" alt="" loading="lazy">` : ''}</div>`;
}
// Si una foto no carga, se muestra el degradado
document.addEventListener('error', e => {
  if (e.target.tagName === 'IMG') e.target.remove();
}, true);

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
  document.getElementById('nav-viajes').classList.toggle('activo', !volver);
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
        ${miniatura(v.foto, v.id, (v.destino || v.nombre || '?').charAt(0).toUpperCase())}
        <div class="card-body">
          <h2>${esc(v.nombre)}</h2>
          ${dato('pin', v.destino)}
          ${dato('cal', `${fmtFecha(v.fecha_inicio)} – ${fmtFecha(v.fecha_fin)}`)}
        </div>
        <div class="lado"><span class="etiqueta">${n} ${n === 1 ? 'día' : 'días'}</span></div>
      </a>`;
  };

  pagina({
    titulo: 'Viajes',
    nuevo: '#/viaje/nuevo',
    html: `
      <div class="resumen">
        <div class="sello">V</div>
        <div>
          <h2>Tus ${viajes.length} <em>${viajes.length === 1 ? 'viaje' : 'viajes'}</em></h2>
          <p>Ordenados por fecha de inicio</p>
        </div>
      </div>
      <div class="buscador">
        <input id="buscar" type="search" placeholder="Buscar por nombre o destino" aria-label="Buscar viajes">
      </div>
      <div class="filtros" id="filtros">
        <button type="button" class="pildora activa" data-f="todos">Todos</button>
        <button type="button" class="pildora" data-f="proximos">Próximos</button>
        <button type="button" class="pildora" data-f="pasados">Pasados</button>
      </div>
      <section id="lista" class="lista"></section>`,
    enCargar: root => {
      const lista = root.querySelector('#lista');
      let filtro = 'todos';
      let texto = '';
      const pintar = () => {
        const f = sinTildes(texto);
        const hoy = hoyISO();
        const visibles = viajes.filter(v =>
          sinTildes(`${v.nombre} ${v.destino}`).includes(f)
          && (filtro === 'todos'
            || (filtro === 'proximos' && v.fecha_fin >= hoy)
            || (filtro === 'pasados' && v.fecha_fin < hoy)));
        if (viajes.length === 0) {
          lista.innerHTML = '<p class="vacio">Todavía no tienes viajes. Toca + para crear el primero, o carga el viaje demo desde Respaldo.</p>';
        } else if (visibles.length === 0) {
          lista.innerHTML = '<p class="vacio">Ningún viaje coincide con la búsqueda.</p>';
        } else {
          lista.innerHTML = visibles.map(tarjeta).join('');
        }
      };
      pintar();
      root.querySelector('#buscar').addEventListener('input', e => { texto = e.target.value; pintar(); });
      root.querySelector('#filtros').addEventListener('click', e => {
        const b = e.target.closest('[data-f]');
        if (!b) return;
        filtro = b.dataset.f;
        root.querySelectorAll('.pildora').forEach(x => x.classList.toggle('activa', x === b));
        pintar();
      });
    },
  });
}

const msDia = 86400000;
const numeroDeDia = (inicio, fecha) =>
  Math.round((Date.parse(fecha) - Date.parse(inicio)) / msDia) + 1;

async function vistaViaje(id) {
  const v = await obtener('viajes', id);
  if (!v) return noEncontrado();

  const dias = (await listarPorIndice('dias', 'viaje_id', id))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));

  let totalActs = 0;
  const bloques = await Promise.all(dias.map(async d => {
    const acts = (await listarPorIndice('actividades', 'dia_id', d.id))
      .sort((a, b) => (a.hora || '').localeCompare(b.hora || '') || a.titulo.localeCompare(b.titulo));
    totalActs += acts.length;
    const items = acts.length
      ? acts.map(a => `
        <div class="act">
          <a class="act-principal" href="#/actividad/${esc(a.id)}/editar">
            ${miniatura(a.foto, a.id, (TIPOS[a.tipo] || 'Visita').charAt(0))}
            <div class="act-cuerpo">
              <h4>${esc(a.titulo)}</h4>
              ${dato('reloj', a.hora)}
              ${dato('pin', a.lugar)}
              ${dato('precio', a.nivel ? `${a.nivel} · ${NIVELES[a.nivel] || ''}` : '')}
              ${a.nota ? `<p class="dato"><span>${esc(a.nota)}</span></p>` : ''}
            </div>
            <div class="lado"><span class="etiqueta ${a.tipo ? '' : 'suave'}">${esc(TIPOS[a.tipo] || 'Visita')}</span></div>
          </a>
          ${enlaceSeguro(a.enlace) ? `<p class="act-reserva"><a href="${esc(a.enlace)}" target="_blank" rel="noopener">Ver opciones y reservar</a></p>` : ''}
        </div>`).join('')
      : '<p class="vacio">Sin actividades</p>';

    return `
      <section class="dia">
        <header>
          <h3>Día ${numeroDeDia(v.fecha_inicio, d.fecha)}${d.titulo ? ' · ' + esc(d.titulo) : ''}
            <small>${fmtFecha(d.fecha)}</small></h3>
          <a class="link" href="#/dia/${esc(d.id)}/editar">Editar día</a>
        </header>
        ${items}
        <a class="btn chico" href="#/dia/${esc(d.id)}/actividad/nuevo">+ Actividad</a>
      </section>`;
  }));

  pagina({
    titulo: v.nombre,
    volver: '#/',
    html: `
      <article>
        <div class="hero" style="background:linear-gradient(160deg, ${colorDe(v.id)}, #25324a)">
          ${v.foto ? `<img src="${esc(v.foto)}" alt="">` : ''}
          <p>${esc(v.destino)}</p>
          <h2>${esc(v.nombre)}</h2>
          <p>${fmtFecha(v.fecha_inicio)} – ${fmtFecha(v.fecha_fin)}</p>
          <div class="etiquetas">
            <span class="etiqueta">${dias.length} ${dias.length === 1 ? 'día' : 'días'}</span>
            <span class="etiqueta">${totalActs} ${totalActs === 1 ? 'actividad' : 'actividades'}</span>
          </div>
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
          ...(d || {}),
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
        <div class="fila">
          <label>Tipo
            <select name="tipo">${Object.entries(TIPOS).map(([k, n]) =>
              `<option value="${k}" ${(a?.tipo || 'otro') === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
          </label>
          <label>Nivel de precio
            <select name="nivel">
              <option value="">Sin indicar</option>
              ${Object.entries(NIVELES).map(([k, n]) =>
                `<option value="${k}" ${a?.nivel === k ? 'selected' : ''}>${k} · ${n}</option>`).join('')}
            </select>
          </label>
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
          ...(a || {}),
          tipo: datos.tipo,
          nivel: datos.nivel,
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

async function cargarDemo() {
  try {
    const r = await fetch('demo/japon-demo.json');
    const datos = await r.json();
    await importarTodo(datos);
    hoja.close();
    avisar('Viaje demo cargado');
    location.hash = `#/viaje/${datos.viajes[0].id}`;
  } catch (err) {
    console.error(err);
    avisar('No se pudo cargar el viaje demo');
  }
}

btnMenu.addEventListener('click', () => hoja.showModal());
btnCerrarHoja.addEventListener('click', () => hoja.close());
btnExportar.addEventListener('click', exportar);
document.getElementById('cargar-demo').addEventListener('click', cargarDemo);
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
