/* ---------- Club Serman Triatlón Marbella - Panel de administración (JS) ---------- */

const API = ''; // misma origen
const BASE = location.pathname.includes('/admin/') ? '' : '';

const usuarioSpan = document.getElementById('usuario-logueado');
const btnSalir = document.getElementById('btn-salir');
const msgEl = document.getElementById('msg');

function mostrarMsg(texto, tipo = 'error') {
  if (!msgEl) return;
  msgEl.textContent = texto;
  msgEl.className = `msg msg--${tipo}`;
  msgEl.style.display = 'block';
}
function ocultarMsg() {
  if (msgEl) msgEl.style.display = 'none';
}

// ---------- Autenticación ----------
async function comprobarSesion() {
  try {
    const res = await fetch(`${API}/api/admin/sesion`);
    const data = await res.json();
    if (!data.autenticado) {
      if (!location.pathname.endsWith('login.html')) {
        location.href = 'login.html';
      }
      return false;
    }
    if (usuarioSpan) usuarioSpan.textContent = 'Conectado como admin';
    return true;
  } catch (e) {
    return false;
  }
}

async function login(e) {
  if (e) e.preventDefault();
  ocultarMsg();
  const usuario = document.getElementById('usuario').value;
  const password = document.getElementById('password').value;
  const btn = document.getElementById('btn-login');
  const textoOriginal = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Entrando...';

  try {
    const res = await fetch(`${API}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usuario, password })
    });
    const data = await res.json();
    if (res.ok) {
      location.href = 'panel.html';
    } else {
      mostrarMsg(data.error || 'Usuario o contraseña incorrectos');
    }
  } catch (err) {
    mostrarMsg('Error de conexión con el servidor.');
  } finally {
    btn.disabled = false;
    btn.textContent = textoOriginal;
  }
}

async function logout() {
  await fetch(`${API}/api/admin/logout`, { method: 'POST' });
  location.href = 'login.html';
}

// ---------- TABS ----------
function initTabs() {
  const tabs = document.querySelectorAll('.admin-tab');
  const panels = document.querySelectorAll('.tab-panel');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.tab;
      tabs.forEach(t => {
        t.classList.remove('activo');
        t.setAttribute('aria-selected', 'false');
      });
      panels.forEach(p => {
        p.classList.remove('activo');
        p.hidden = true;
      });
      tab.classList.add('activo');
      tab.setAttribute('aria-selected', 'true');
      const panel = document.getElementById(`panel-${target}`);
      if (panel) {
        panel.classList.add('activo');
        panel.hidden = false;
      }
      // Cargar datos del panel si no se han cargado
      cargarPanel(target);
    });
  });
}

// Control de qué paneles ya se cargaron
const panelesCargados = new Set();

async function cargarPanel(tabName) {
  if (panelesCargados.has(tabName)) return;
  panelesCargados.add(tabName);

  switch (tabName) {
    case 'noticias':
      await cargarListadoNoticias();
      break;
    case 'galeria':
      await cargarListadoGaleria();
      break;
    case 'colaboradores':
      await cargarListadoColaboradores();
      break;
    case 'entrenadores':
      await cargarListadoEntrenadores();
      break;
    case 'inscripciones':
      await cargarListadoInscripciones();
      break;
  }
}

// ---------- NOTICIAS ----------
async function cargarListadoNoticias() {
  const tbody = document.getElementById('tbody-noticias');
  const vacio = document.getElementById('vacio-noticias');
  if (!tbody) return;

  try {
    const res = await fetch(`${API}/api/admin/noticias`);
    if (res.status === 401) { location.href = 'login.html'; return; }
    const noticias = await res.json();

    if (!noticias || noticias.length === 0) {
      tbody.innerHTML = '';
      if (vacio) vacio.style.display = 'block';
      return;
    }
    if (vacio) vacio.style.display = 'none';

    tbody.innerHTML = noticias.map(n => {
      const estadoActivo = n.activo ? 'estado--activo' : 'estado--inactivo';
      const textoEstado = n.activo ? 'Publicada' : 'Oculta';
      const fecha = n.creado_en ? new Date(n.creado_en).toLocaleDateString('es-ES') : '';
      const enlaceHtml = n.enlace_url
        ? `<a href="${escapeHtml(n.enlace_url)}" target="_blank" rel="noopener" style="font-size:0.85rem; color:var(--azul-mar);">Ver enlace</a>`
        : '—';
      const pdfHtml = n.archivo_pdf
        ? `<a href="/uploads/${escapeHtml(n.archivo_pdf)}" target="_blank" style="font-size:0.85rem; color:var(--azul-mar);">Abrir PDF</a>`
        : '—';

      return `
        <tr>
          <td>${n.id}</td>
          <td><strong>${escapeHtml(n.titulo)}</strong></td>
          <td>${enlaceHtml}</td>
          <td>${pdfHtml}</td>
          <td><span class="estado ${estadoActivo}">${textoEstado}</span></td>
          <td>${fecha}</td>
          <td class="acciones-tabla">
            <a href="editar.html?id=${n.id}" class="btn-editar">Editar</a>
            <button class="btn-borrar" data-id="${n.id}" data-tipo="noticia">Eliminar</button>
          </td>
        </tr>
      `;
    }).join('');

    tbody.addEventListener('click', async (e) => {
      if (e.target && e.target.classList.contains('btn-borrar')) {
        const id = e.target.getAttribute('data-id');
        if (!confirm('¿Seguro que quieres eliminar esta noticia?')) return;
        await eliminarItem('noticias', id, cargarListadoNoticias);
      }
    });
  } catch (err) {
    console.error(err);
    tbody.innerHTML = '';
    if (vacio) {
      vacio.style.display = 'block';
      vacio.innerHTML = 'Error al cargar. <a href="panel.html">Reintentar</a>.';
    }
  }
}

// ---------- GALERÍA ----------
async function cargarListadoGaleria() {
  const tbody = document.getElementById('tbody-galeria');
  const vacio = document.getElementById('vacio-galeria');
  if (!tbody) return;

  try {
    const res = await fetch(`${API}/api/admin/galeria`);
    if (res.status === 401) { location.href = 'login.html'; return; }
    const fotos = await res.json();

    if (!fotos || fotos.length === 0) {
      tbody.innerHTML = '';
      if (vacio) vacio.style.display = 'block';
      return;
    }
    if (vacio) vacio.style.display = 'none';

    const catLabels = { entrenos: 'Entrenos', competiciones: 'Competiciones', eventos: 'Eventos', escuela: 'Escuela' };

    tbody.innerHTML = fotos.map(f => `
      <tr>
        <td>${f.id}</td>
        <td class="thumb-cell"><img src="${escapeHtml(f.imagen_url)}" alt="${escapeHtml(f.titulo || '')}"></td>
        <td><strong>${escapeHtml(f.titulo || 'Sin título')}</strong></td>
        <td><span class="estado" style="background:var(--azul-claro); color:var(--azul-mar);">${escapeHtml(catLabels[f.categoria] || f.categoria)}</span></td>
        <td>${f.orden}</td>
        <td><span class="estado ${f.activo ? 'estado--activo' : 'estado--inactivo'}">${f.activo ? 'Visible' : 'Oculta'}</span></td>
        <td>${f.creado_en ? new Date(f.creado_en).toLocaleDateString('es-ES') : ''}</td>
        <td class="acciones-tabla">
          <a href="editar-galeria.html?id=${f.id}" class="btn-editar">Editar</a>
          <button class="btn-borrar" data-id="${f.id}" data-tipo="galeria">Eliminar</button>
        </td>
      </tr>
    `).join('');

    tbody.addEventListener('click', async (e) => {
      if (e.target && e.target.classList.contains('btn-borrar')) {
        const id = e.target.getAttribute('data-id');
        if (!confirm('¿Eliminar esta foto de la galería?')) return;
        await eliminarItem('galeria', id, cargarListadoGaleria);
      }
    });
  } catch (err) {
    console.error(err);
    if (vacio) { vacio.style.display = 'block'; vacio.innerHTML = 'Error al cargar.'; }
  }
}

// ---------- COLABORADORES ----------
async function cargarListadoColaboradores() {
  const tbody = document.getElementById('tbody-colaboradores');
  const vacio = document.getElementById('vacio-colaboradores');
  if (!tbody) return;

  try {
    const res = await fetch(`${API}/api/admin/colaboradores`);
    if (res.status === 401) { location.href = 'login.html'; return; }
    const cols = await res.json();

    if (!cols || cols.length === 0) {
      tbody.innerHTML = '';
      if (vacio) vacio.style.display = 'block';
      return;
    }
    if (vacio) vacio.style.display = 'none';

    tbody.innerHTML = cols.map(c => `
      <tr>
        <td>${c.id}</td>
        <td class="thumb-cell">${c.imagen_url ? `<img src="${escapeHtml(c.imagen_url)}" alt="${escapeHtml(c.nombre)}">` : '<span style="color:#94a3b8;">Sin logo</span>'}</td>
        <td><strong>${escapeHtml(c.nombre)}</strong></td>
        <td>${c.url ? `<a href="${escapeHtml(c.url)}" target="_blank" rel="noopener" style="font-size:0.85rem; color:var(--azul-mar);">${escapeHtml(c.url)}</a>` : '—'}</td>
        <td>${c.orden}</td>
        <td><span class="estado ${c.activo ? 'estado--activo' : 'estado--inactivo'}">${c.activo ? 'Activo' : 'Inactivo'}</span></td>
        <td class="acciones-tabla">
          <a href="editar-colaborador.html?id=${c.id}" class="btn-editar">Editar</a>
          <button class="btn-borrar" data-id="${c.id}" data-tipo="colaborador">Eliminar</button>
        </td>
      </tr>
    `).join('');

    tbody.addEventListener('click', async (e) => {
      if (e.target && e.target.classList.contains('btn-borrar')) {
        const id = e.target.getAttribute('data-id');
        if (!confirm('¿Eliminar este colaborador?')) return;
        await eliminarItem('colaboradores', id, cargarListadoColaboradores);
      }
    });
  } catch (err) {
    console.error(err);
    if (vacio) { vacio.style.display = 'block'; vacio.innerHTML = 'Error al cargar.'; }
  }
}

// ---------- ENTRENADORES ----------
async function cargarListadoEntrenadores() {
  const tbody = document.getElementById('tbody-entrenadores');
  const vacio = document.getElementById('vacio-entrenadores');
  if (!tbody) return;

  try {
    const res = await fetch(`${API}/api/admin/entrenadores`);
    if (res.status === 401) { location.href = 'login.html'; return; }
    const ents = await res.json();

    if (!ents || ents.length === 0) {
      tbody.innerHTML = '';
      if (vacio) vacio.style.display = 'block';
      return;
    }
    if (vacio) vacio.style.display = 'none';

    tbody.innerHTML = ents.map(e => `
      <tr>
        <td>${e.id}</td>
        <td class="thumb-cell">${e.imagen_url ? `<img src="${escapeHtml(e.imagen_url)}" alt="${escapeHtml(e.nombre)}">` : '<span style="color:#94a3b8;">Sin foto</span>'}</td>
        <td><strong>${escapeHtml(e.nombre)}</strong></td>
        <td>${escapeHtml(e.rol || '—')}</td>
        <td>${e.orden}</td>
        <td><span class="estado ${e.activo ? 'estado--activo' : 'estado--inactivo'}">${e.activo ? 'Activo' : 'Inactivo'}</span></td>
        <td class="acciones-tabla">
          <a href="editar-entrenador.html?id=${e.id}" class="btn-editar">Editar</a>
          <button class="btn-borrar" data-id="${e.id}" data-tipo="entrenador">Eliminar</button>
        </td>
      </tr>
    `).join('');

    tbody.addEventListener('click', async (e) => {
      if (e.target && e.target.classList.contains('btn-borrar')) {
        const id = e.target.getAttribute('data-id');
        if (!confirm('¿Eliminar este entrenador?')) return;
        await eliminarItem('entrenadores', id, cargarListadoEntrenadores);
      }
    });
  } catch (err) {
    console.error(err);
    if (vacio) { vacio.style.display = 'block'; vacio.innerHTML = 'Error al cargar.'; }
  }
}

// ---------- INSCRIPCIONES ----------
async function cargarListadoInscripciones() {
  const tbody = document.getElementById('tbody-inscripciones');
  const vacio = document.getElementById('vacio-inscripciones');
  if (!tbody) return;

  try {
    const res = await fetch(`${API}/api/admin/inscripciones`);
    if (res.status === 401) { location.href = 'login.html'; return; }
    const ins = await res.json();

    if (!ins || ins.length === 0) {
      tbody.innerHTML = '';
      if (vacio) vacio.style.display = 'block';
      return;
    }
    if (vacio) vacio.style.display = 'none';

    const grupoLabels = {
      'escuela-peques': 'Escuela Peques (5-8)',
      'escuela-escuela': 'Escuela (9-12)',
      'escuela-rendimiento': 'Escuela Rendimiento (13-17)',
      'adultos-iniciacion': 'Adultos Iniciación',
      'adultos-intermedio': 'Adultos Intermedio',
      'adultos-rendimiento': 'Adultos Rendimiento',
      'adultos-mujeres': 'Grupo Mujeres',
      'no-seguro': 'Sin decidir / Asesorar'
    };
    const estadoLabels = { nueva: 'Nueva', contactada: 'Contactada', inscrita: 'Inscrita', cancelada: 'Cancelada' };
    const estadoClass = { nueva: 'estado--activo', contactada: 'estado--activo', inscrita: 'estado--activo', cancelada: 'estado--inactivo' };

    tbody.innerHTML = ins.map(i => `
      <tr>
        <td>${i.id}</td>
        <td><span class="estado" style="background:var(--azul-claro); color:var(--azul-mar);">${escapeHtml(grupoLabels[i.grupo] || i.grupo)}</span></td>
        <td><strong>${escapeHtml(i.nombre)}</strong></td>
        <td><a href="mailto:${escapeHtml(i.email)}" style="color:var(--azul-mar);">${escapeHtml(i.email)}</a></td>
        <td><a href="tel:${escapeHtml(i.telefono)}" style="color:var(--azul-mar);">${escapeHtml(i.telefono)}</a></td>
        <td>${i.fecha_nacimiento ? new Date(i.fecha_nacimiento).toLocaleDateString('es-ES') : '—'}</td>
        <td>
          <select class="estado-select" data-id="${i.id}" onchange="cambiarEstadoInscripcion(this)">
            ${Object.entries(estadoLabels).map(([k, v]) => `<option value="${k}" ${i.estado === k ? 'selected' : ''}>${v}</option>`).join('')}
          </select>
        </td>
        <td>${i.creado_en ? new Date(i.creado_en).toLocaleDateString('es-ES') : ''}</td>
        <td class="acciones-tabla">
          <button class="btn-borrar" data-id="${i.id}" data-tipo="inscripcion" style="padding:0.4rem 0.7rem; font-size:0.8rem;">Eliminar</button>
        </td>
      </tr>
    `).join('');

    tbody.addEventListener('click', async (e) => {
      if (e.target && e.target.classList.contains('btn-borrar')) {
        const id = e.target.getAttribute('data-id');
        if (!confirm('¿Eliminar esta inscripción?')) return;
        await eliminarItem('inscripciones', id, cargarListadoInscripciones);
      }
    });
  } catch (err) {
    console.error(err);
    if (vacio) { vacio.style.display = 'block'; vacio.innerHTML = 'Error al cargar.'; }
  }
}

// Cambiar estado de inscripción
window.cambiarEstadoInscripcion = async function(select) {
  const id = select.getAttribute('data-id');
  const estado = select.value;
  try {
    const res = await fetch(`${API}/api/admin/inscripciones/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ estado })
    });
    if (!res.ok) throw new Error('Error al actualizar');
    mostrarMsg('Estado actualizado.', 'ok');
  } catch (err) {
    mostrarMsg('Error al cambiar estado.');
    cargarListadoInscripciones(); // recargar para revertir
  }
};

// ---------- ELIMINAR GENÉRICO ----------
async function eliminarItem(tipo, id, callbackRecarga) {
  try {
    const res = await fetch(`${API}/api/admin/${tipo}/${id}`, { method: 'DELETE' });
    if (res.status === 401) { location.href = 'login.html'; return; }
    if (!res.ok) throw new Error('No se pudo eliminar');
    mostrarMsg('Eliminado correctamente.', 'ok');
    setTimeout(callbackRecarga, 600);
  } catch (err) {
    mostrarMsg('Error al eliminar.');
  }
}

// ---------- Formulario crear / editar NOTICIAS ----------
async function initFormNoticia() {
  const form = document.getElementById('form-noticia');
  const btnGuardar = document.getElementById('btn-guardar');
  const btnBorrar = document.getElementById('btn-borrar');
  const inputId = document.getElementById('noticia-id');
  const vistaPrevia = document.getElementById('vista-previa');
  const pdfActual = document.getElementById('pdf-actual');
  const tituloForm = document.getElementById('titulo-form');

  const params = new URLSearchParams(location.search);
  const id = params.get('id');
  let editando = false;

  if (id) {
    editando = true;
    inputId.value = id;
    if (tituloForm) tituloForm.textContent = 'Editar noticia';
    if (btnBorrar) btnBorrar.style.display = 'inline-flex';
    await cargarNoticia(id);
  }

  const inputImagen = document.getElementById('imagen');
  if (inputImagen) {
    inputImagen.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const url = URL.createObjectURL(file);
      vistaPrevia.style.display = 'block';
      vistaPrevia.innerHTML = `<img src="${url}" style="max-width:180px; max-height:180px; border:1px solid var(--borde); border-radius:6px; margin-top:0.5rem;">`;
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    ocultarMsg();
    btnGuardar.disabled = true;
    btnGuardar.textContent = 'Guardando...';

    const formData = new FormData(form);

    try {
      const metodo = editando ? 'PUT' : 'POST';
      const url = editando ? `${API}/api/admin/noticias/${id}` : `${API}/api/admin/noticias`;
      const res = await fetch(url, { method: metodo, body: formData });
      const data = await res.json();
      if (res.ok) {
        mostrarMsg(editando ? 'Noticia actualizada correctamente.' : 'Noticia creada correctamente.', 'ok');
        setTimeout(() => { location.href = 'panel.html'; }, 700);
      } else {
        mostrarMsg(data.error || 'Error al guardar la noticia.');
      }
    } catch (err) {
      mostrarMsg('Error de conexión con el servidor.');
    } finally {
      btnGuardar.disabled = false;
      btnGuardar.textContent = 'Guardar noticia';
    }
  });

  if (btnBorrar) {
    btnBorrar.addEventListener('click', async () => {
      if (!confirm('¿Seguro que quieres eliminar esta noticia?')) return;
      await eliminarItem('noticias', id, () => location.href = 'panel.html');
    });
  }
}

async function cargarNoticia(id) {
  try {
    const res = await fetch(`${API}/api/admin/noticias/${id}`);
    if (res.status === 401) { location.href = 'login.html'; return; }
    if (!res.ok) throw new Error('Noticia no encontrada');
    const n = await res.json();

    document.getElementById('titulo').value = n.titulo || '';
    document.getElementById('resumen').value = n.resumen || '';
    document.getElementById('contenido').value = n.contenido || '';
    document.getElementById('enlace_url').value = n.enlace_url || '';
    document.getElementById('estado').value = n.activo ? '1' : '0';
    document.getElementById('destacado').checked = n.destacado ? true : false;

    if (n.imagen_url) {
      const vp = document.getElementById('vista-previa');
      vp.style.display = 'block';
      vp.innerHTML = `Imagen actual: <a href="${escapeHtml(n.imagen_url)}" target="_blank">${escapeHtml(n.imagen_url)}</a>
        <img src="${escapeHtml(n.imagen_url)}" style="max-width:160px; max-height:160px; border:1px solid var(--borde); border-radius:6px; margin-top:0.5rem; display:block;">`;
    }
    if (n.archivo_pdf) {
      const pa = document.getElementById('pdf-actual');
      pa.style.display = 'block';
      pa.innerHTML = `PDF actual: <a href="/uploads/${escapeHtml(n.archivo_pdf)}" target="_blank">${escapeHtml(n.archivo_pdf)}</a>`;
    }
  } catch (err) {
    mostrarMsg(err.message || 'Error al cargar la noticia.');
  }
}

// ---------- Formulario GALERÍA ----------
async function initFormGaleria() {
  const form = document.getElementById('form-galeria');
  const btnGuardar = document.getElementById('btn-guardar');
  const btnBorrar = document.getElementById('btn-borrar');
  const inputId = document.getElementById('galeria-id');
  const vistaPrevia = document.getElementById('vista-previa');
  const tituloForm = document.getElementById('titulo-form');

  const params = new URLSearchParams(location.search);
  const id = params.get('id');
  let editando = false;

  if (id) {
    editando = true;
    inputId.value = id;
    if (tituloForm) tituloForm.textContent = 'Editar foto';
    if (btnBorrar) btnBorrar.style.display = 'inline-flex';
    await cargarGaleriaItem(id);
  }

  const inputImagen = document.getElementById('imagen');
  if (inputImagen) {
    inputImagen.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const url = URL.createObjectURL(file);
      vistaPrevia.style.display = 'block';
      vistaPrevia.innerHTML = `<img src="${url}" style="max-width:180px; max-height:180px; border:1px solid var(--borde); border-radius:6px; margin-top:0.5rem;">`;
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    ocultarMsg();
    btnGuardar.disabled = true;
    btnGuardar.textContent = 'Guardando...';

    const formData = new FormData(form);

    try {
      const metodo = editando ? 'PUT' : 'POST';
      const url = editando ? `${API}/api/admin/galeria/${id}` : `${API}/api/admin/galeria`;
      const res = await fetch(url, { method: metodo, body: formData });
      const data = await res.json();
      if (res.ok) {
        mostrarMsg(editando ? 'Foto actualizada.' : 'Foto subida.', 'ok');
        setTimeout(() => { location.href = 'panel.html'; }, 700);
      } else {
        mostrarMsg(data.error || 'Error al guardar.');
      }
    } catch (err) {
      mostrarMsg('Error de conexión.');
    } finally {
      btnGuardar.disabled = false;
      btnGuardar.textContent = 'Guardar';
    }
  });

  if (btnBorrar) {
    btnBorrar.addEventListener('click', async () => {
      if (!confirm('¿Eliminar esta foto?')) return;
      await eliminarItem('galeria', id, () => location.href = 'panel.html');
    });
  }
}

async function cargarGaleriaItem(id) {
  try {
    const res = await fetch(`${API}/api/admin/galeria`);
    if (res.status === 401) { location.href = 'login.html'; return; }
    const fotos = await res.json();
    const f = fotos.find(x => x.id == id);
    if (!f) throw new Error('No encontrada');

    document.getElementById('titulo').value = f.titulo || '';
    document.getElementById('descripcion').value = f.descripcion || '';
    document.getElementById('categoria').value = f.categoria || 'entrenos';
    document.getElementById('orden').value = f.orden || 0;
    document.getElementById('estado').value = f.activo ? '1' : '0';

    if (f.imagen_url) {
      const vp = document.getElementById('vista-previa');
      vp.style.display = 'block';
      vp.innerHTML = `Imagen actual: <a href="${escapeHtml(f.imagen_url)}" target="_blank">${escapeHtml(f.imagen_url)}</a>
        <img src="${escapeHtml(f.imagen_url)}" style="max-width:160px; max-height:160px; border:1px solid var(--borde); border-radius:6px; margin-top:0.5rem; display:block;">`;
    }
  } catch (err) {
    mostrarMsg(err.message || 'Error al cargar.');
  }
}

// ---------- Formulario COLABORADOR ----------
async function initFormColaborador() {
  const form = document.getElementById('form-colaborador');
  const btnGuardar = document.getElementById('btn-guardar');
  const btnBorrar = document.getElementById('btn-borrar');
  const inputId = document.getElementById('colaborador-id');
  const vistaPrevia = document.getElementById('vista-previa');
  const tituloForm = document.getElementById('titulo-form');

  const params = new URLSearchParams(location.search);
  const id = params.get('id');
  let editando = false;

  if (id) {
    editando = true;
    inputId.value = id;
    if (tituloForm) tituloForm.textContent = 'Editar colaborador';
    if (btnBorrar) btnBorrar.style.display = 'inline-flex';
    await cargarColaboradorItem(id);
  }

  const inputImagen = document.getElementById('imagen');
  if (inputImagen) {
    inputImagen.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const url = URL.createObjectURL(file);
      vistaPrevia.style.display = 'block';
      vistaPrevia.innerHTML = `<img src="${url}" style="max-width:180px; max-height:180px; border:1px solid var(--borde); border-radius:6px; margin-top:0.5rem;">`;
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    ocultarMsg();
    btnGuardar.disabled = true;
    btnGuardar.textContent = 'Guardando...';

    const formData = new FormData(form);

    try {
      const metodo = editando ? 'PUT' : 'POST';
      const url = editando ? `${API}/api/admin/colaboradores/${id}` : `${API}/api/admin/colaboradores`;
      const res = await fetch(url, { method: metodo, body: formData });
      const data = await res.json();
      if (res.ok) {
        mostrarMsg(editando ? 'Colaborador actualizado.' : 'Colaborador añadido.', 'ok');
        setTimeout(() => { location.href = 'panel.html'; }, 700);
      } else {
        mostrarMsg(data.error || 'Error al guardar.');
      }
    } catch (err) {
      mostrarMsg('Error de conexión.');
    } finally {
      btnGuardar.disabled = false;
      btnGuardar.textContent = 'Guardar';
    }
  });

  if (btnBorrar) {
    btnBorrar.addEventListener('click', async () => {
      if (!confirm('¿Eliminar este colaborador?')) return;
      await eliminarItem('colaboradores', id, () => location.href = 'panel.html');
    });
  }
}

async function cargarColaboradorItem(id) {
  try {
    const res = await fetch(`${API}/api/admin/colaboradores`);
    if (res.status === 401) { location.href = 'login.html'; return; }
    const cols = await res.json();
    const c = cols.find(x => x.id == id);
    if (!c) throw new Error('No encontrado');

    document.getElementById('nombre').value = c.nombre || '';
    document.getElementById('url').value = c.url || '';
    document.getElementById('orden').value = c.orden || 0;
    document.getElementById('estado').value = c.activo ? '1' : '0';

    if (c.imagen_url) {
      const vp = document.getElementById('vista-previa');
      vp.style.display = 'block';
      vp.innerHTML = `Logo actual: <a href="${escapeHtml(c.imagen_url)}" target="_blank">${escapeHtml(c.imagen_url)}</a>
        <img src="${escapeHtml(c.imagen_url)}" style="max-width:160px; max-height:160px; border:1px solid var(--borde); border-radius:6px; margin-top:0.5rem; display:block;">`;
    }
  } catch (err) {
    mostrarMsg(err.message || 'Error al cargar.');
  }
}

// ---------- Formulario ENTRENADOR ----------
async function initFormEntrenador() {
  const form = document.getElementById('form-entrenador');
  const btnGuardar = document.getElementById('btn-guardar');
  const btnBorrar = document.getElementById('btn-borrar');
  const inputId = document.getElementById('entrenador-id');
  const vistaPrevia = document.getElementById('vista-previa');
  const tituloForm = document.getElementById('titulo-form');

  const params = new URLSearchParams(location.search);
  const id = params.get('id');
  let editando = false;

  if (id) {
    editando = true;
    inputId.value = id;
    if (tituloForm) tituloForm.textContent = 'Editar entrenador';
    if (btnBorrar) btnBorrar.style.display = 'inline-flex';
    await cargarEntrenadorItem(id);
  }

  const inputImagen = document.getElementById('imagen');
  if (inputImagen) {
    inputImagen.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const url = URL.createObjectURL(file);
      vistaPrevia.style.display = 'block';
      vistaPrevia.innerHTML = `<img src="${url}" style="max-width:180px; max-height:180px; border:1px solid var(--borde); border-radius:6px; margin-top:0.5rem;">`;
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    ocultarMsg();
    btnGuardar.disabled = true;
    btnGuardar.textContent = 'Guardando...';

    const formData = new FormData(form);

    try {
      const metodo = editando ? 'PUT' : 'POST';
      const url = editando ? `${API}/api/admin/entrenadores/${id}` : `${API}/api/admin/entrenadores`;
      const res = await fetch(url, { method: metodo, body: formData });
      const data = await res.json();
      if (res.ok) {
        mostrarMsg(editando ? 'Entrenador actualizado.' : 'Entrenador añadido.', 'ok');
        setTimeout(() => { location.href = 'panel.html'; }, 700);
      } else {
        mostrarMsg(data.error || 'Error al guardar.');
      }
    } catch (err) {
      mostrarMsg('Error de conexión.');
    } finally {
      btnGuardar.disabled = false;
      btnGuardar.textContent = 'Guardar';
    }
  });

  if (btnBorrar) {
    btnBorrar.addEventListener('click', async () => {
      if (!confirm('¿Eliminar este entrenador?')) return;
      await eliminarItem('entrenadores', id, () => location.href = 'panel.html');
    });
  }
}

async function cargarEntrenadorItem(id) {
  try {
    const res = await fetch(`${API}/api/admin/entrenadores`);
    if (res.status === 401) { location.href = 'login.html'; return; }
    const ents = await res.json();
    const e = ents.find(x => x.id == id);
    if (!e) throw new Error('No encontrado');

    document.getElementById('nombre').value = e.nombre || '';
    document.getElementById('rol').value = e.rol || '';
    document.getElementById('bio').value = e.bio || '';
    document.getElementById('orden').value = e.orden || 0;
    document.getElementById('estado').value = e.activo ? '1' : '0';

    if (e.imagen_url) {
      const vp = document.getElementById('vista-previa');
      vp.style.display = 'block';
      vp.innerHTML = `Foto actual: <a href="${escapeHtml(e.imagen_url)}" target="_blank">${escapeHtml(e.imagen_url)}</a>
        <img src="${escapeHtml(e.imagen_url)}" style="max-width:160px; max-height:160px; border:1px solid var(--borde); border-radius:6px; margin-top:0.5rem; display:block;">`;
    }
  } catch (err) {
    mostrarMsg(err.message || 'Error al cargar.');
  }
}

// ---------- Utilidades ----------
function escapeHtml(texto) {
  if (!texto) return '';
  const div = document.createElement('div');
  div.textContent = texto;
  return div.innerHTML;
}

// ---------- Inicialización según página ----------
if (document.getElementById('form-login')) {
  document.getElementById('form-login').addEventListener('submit', login);
}

if (btnSalir) {
  btnSalir.addEventListener('click', (e) => { e.preventDefault(); logout(); });
}

// Panel principal con tabs
if (document.getElementById('tbody-noticias')) {
  comprobarSesion().then(ok => {
    if (ok) {
      initTabs();
      cargarPanel('noticias'); // carga el primero por defecto
    }
  });
}

// Formularios
if (document.getElementById('form-noticia')) {
  comprobarSesion().then(ok => { if (ok) initFormNoticia(); });
}
if (document.getElementById('form-galeria')) {
  comprobarSesion().then(ok => { if (ok) initFormGaleria(); });
}
if (document.getElementById('form-colaborador')) {
  comprobarSesion().then(ok => { if (ok) initFormColaborador(); });
}
if (document.getElementById('form-entrenador')) {
  comprobarSesion().then(ok => { if (ok) initFormEntrenador(); });
}
