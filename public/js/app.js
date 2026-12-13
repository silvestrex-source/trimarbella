/* ---------- Club Triatlón Marbella - Frontend público (JS) ---------- */

const API = ''; // misma origen (servidor Express)

function formatearFecha(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString('es-ES', {
    year: 'numeric', month: 'long', day: 'numeric'
  });
}

function renderTarjeta(n, detalle = true) {
  const tieneImagen = n.imagen_url;
  const tienePdf = !!n.archivo_pdf;
  const destacadoTag = n.destacado ? '<span class="tag">Destacado</span>' : '';
  const pdfTag = tienePdf ? '<span class="tag tag--pdf">PDF adjunto</span>' : '';

  const imagenHtml = tieneImagen
    ? `<img src="${n.imagen_url}" alt="${n.titulo}" class="tarjeta__imagen">`
    : `<div class="tarjeta__imagen" style="background:var(--azul-claro); display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:0.9rem;">Sin imagen</div>`;

  const link = detalle
    ? `noticia.html?id=${n.id}`
    : `#detalle-${n.id}`;

  return `
    <article class="tarjeta">
      ${imagenHtml}
      <div class="tarjeta__cuerpo">
        <div class="tags">${destacadoTag}${pdfTag}</div>
        <div class="tarjeta__fecha">${formatearFecha(n.creado_en)}</div>
        <h3 class="tarjeta__titulo">${escapeHtml(n.titulo)}</h3>
        <p class="tarjeta__resumen">${escapeHtml(n.resumen || '')}</p>
        <div class="tarjeta__pie">
          <a href="${link}" class="btn-ver">Leer más →</a>
        </div>
      </div>
    </article>
  `;
}

function escapeHtml(texto) {
  if (!texto) return '';
  const div = document.createElement('div');
  div.textContent = texto;
  return div.innerHTML;
}

async function cargarNoticias() {
  const grid = document.getElementById('grid-noticias') || document.getElementById('grid-publico');
  if (!grid) return;

  try {
    const res = await fetch(`${API}/api/noticias`);
    if (!res.ok) throw new Error('No se pudieron cargar las noticias');
    const noticias = await res.json();

    // En el index solo mostramos las 3 primeras (destacadas)
    const aMostrar = grid.id === 'grid-publico' ? noticias.slice(0, 3) : noticias;

    if (!aMostrar || aMostrar.length === 0) {
      grid.innerHTML = `<p class="vacio">Aún no hay noticias publicadas. ¡Pronto publicaremos novedades del club!</p>`;
      return;
    }

    grid.innerHTML = aMostrar.map(n => renderTarjeta(n, grid.id !== 'grid-publico')).join('');
  } catch (err) {
    console.error(err);
    grid.innerHTML = `<p class="vacio">Error al cargar las noticias. Inténtalo de nuevo más tarde.</p>`;
  }
}

// ---------- Cargar galería preview en index ----------
async function cargarGaleriaPreview() {
  const grid = document.getElementById('galeria-preview-grid');
  if (!grid) return;

  try {
    const res = await fetch(`${API}/api/galeria`);
    if (!res.ok) throw new Error('No se pudo cargar la galería');
    const fotos = await res.json();

    // Mostrar solo las 6 primeras
    const aMostrar = fotos.slice(0, 6);

    if (!aMostrar || aMostrar.length === 0) {
      grid.innerHTML = `<p class="vacio" style="grid-column:1/-1;">Aún no hay fotos en la galería. <a href="admin/" style="color:var(--azul-mar);">Sube alguna desde el panel</a>.</p>`;
      return;
    }

    grid.innerHTML = aMostrar.map(foto => `
      <a href="galeria.html" class="galeria-preview-item" style="text-decoration:none;">
        <img src="${escapeHtml(foto.imagen_url)}" alt="${escapeHtml(foto.titulo || 'Foto galería')}" loading="lazy">
        ${foto.titulo ? `<div style="position:absolute; bottom:0; left:0; right:0; background:linear-gradient(transparent, rgba(11,37,69,0.8)); color:white; padding:0.75rem; font-size:0.8rem; font-weight:600;">${escapeHtml(foto.titulo)}</div>` : ''}
      </a>
    `).join('');
  } catch (err) {
    console.error(err);
    grid.innerHTML = `<p class="vacio" style="grid-column:1/-1;">Error al cargar la galería.</p>`;
  }
}

// ---------- Página de detalle de noticia ----------
async function cargarNoticiaDetalle() {
  const params = new URLSearchParams(location.search);
  const id = params.get('id');
  if (!id) return;

  const tituloEl = document.getElementById('titulo');
  const metaEl = document.getElementById('meta');
  const imagenEl = document.getElementById('imagen');
  const contenidoEl = document.getElementById('contenido');
  const accionesEl = document.getElementById('acciones');

  try {
    const res = await fetch(`${API}/api/noticias/${id}`);
    if (res.status === 404) {
      document.body.innerHTML = '<div style="text-align:center; padding:3rem; font-family:sans-serif;"><h2>Noticia no encontrada</h2><p><a href="noticias.html">Volver a las noticias</a></p></div>';
      return;
    }
    if (!res.ok) throw new Error('Error al cargar la noticia');
    const n = await res.json();

    document.title = `${n.titulo} | Club Serman Triatlón Marbella`;
    if (tituloEl) tituloEl.textContent = n.titulo;

    const fecha = formatearFecha(n.creado_en);
    const actualizado = n.actualizado_en ? formatearFecha(n.actualizado_en) : null;
    let metaHtml = `<span>${fecha}</span>`;
    if (actualizado) metaHtml += `<span>Actualizado: ${actualizado}</span>`;
    if (metaEl) metaEl.innerHTML = metaHtml;

    if (n.imagen_url) {
      imagenEl.src = n.imagen_url;
      imagenEl.alt = n.titulo;
      imagenEl.style.display = 'block';
    }

    if (contenidoEl) {
      contenidoEl.innerHTML = n.contenido
        ? n.contenido.split('\n').map(p => `<p>${escapeHtml(p)}</p>`).join('')
        : '<p>Sin contenido disponible.</p>';
    }

    // Botones de acción (enlace y PDF)
    let botones = '';
    if (n.enlace_url) {
      botones += `<a href="${escapeHtml(n.enlace_url)}" target="_blank" rel="noopener" class="btn-enlace">▶ Ver enlace externo</a>`;
    }
    if (n.archivo_pdf) {
      botones += `<a href="/uploads/${escapeHtml(n.archivo_pdf)}" download class="btn-pdf">⬇ Descargar PDF</a>`;
    }
    if (accionesEl) accionesEl.innerHTML = botones;
  } catch (err) {
    console.error(err);
    if (tituloEl) {
      document.body.innerHTML = '<div style="text-align:center; padding:3rem; font-family:sans-serif;"><h2>Error al cargar la noticia</h2><p><a href="noticias.html">Volver a las noticias</a></p></div>';
    }
  }
}

// ---------- Inicialización ----------
if (document.getElementById('grid-noticias') || document.getElementById('grid-publico')) {
  cargarNoticias();
}

if (document.getElementById('galeria-preview-grid')) {
  cargarGaleriaPreview();
}

if (document.getElementById('titulo')) {
  cargarNoticiaDetalle();
}
