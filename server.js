const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const session = require('express-session');
const Database = require('better-sqlite3');

const app = express();
const PORT = process.env.PORT || 3000;

// ---------- Base de datos SQLite ----------
const db = new Database(path.join(__dirname, 'database.sqlite'));

db.exec(`
  CREATE TABLE IF NOT EXISTS noticias (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    titulo TEXT NOT NULL,
    resumen TEXT,
    contenido TEXT,
    enlace_url TEXT,
    archivo_pdf TEXT,
    imagen_url TEXT,
    activo INTEGER DEFAULT 1,
    destacado INTEGER DEFAULT 0,
    creado_en DATETIME DEFAULT CURRENT_TIMESTAMP,
    actualizado_en DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS galeria (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    titulo TEXT,
    descripcion TEXT,
    imagen_url TEXT NOT NULL,
    categoria TEXT DEFAULT 'entrenos', -- entrenos, competiciones, eventos, escuela
    orden INTEGER DEFAULT 0,
    activo INTEGER DEFAULT 1,
    creado_en DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS colaboradores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    url TEXT,
    imagen_url TEXT,
    orden INTEGER DEFAULT 0,
    activo INTEGER DEFAULT 1,
    creado_en DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS entrenadores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    rol TEXT, -- director, natacion, ciclismo, carrera, fisio, etc.
    bio TEXT,
    imagen_url TEXT,
    orden INTEGER DEFAULT 0,
    activo INTEGER DEFAULT 1,
    creado_en DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS inscripciones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    grupo TEXT NOT NULL,
    nombre TEXT NOT NULL,
    email TEXT NOT NULL,
    telefono TEXT NOT NULL,
    fecha_nacimiento TEXT,
    mensaje TEXT,
    comunicaciones INTEGER DEFAULT 0,
    estado TEXT DEFAULT 'nueva', -- nueva, contactada, inscrita, cancelada
    creado_en DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// Datos de acceso al panel (usuario / contraseña)
// En producción cámbialos y/o conéctalo a una tabla de usuarios.
const ADMIN_USER = 'admin';
const ADMIN_PASS = 'triatlon2026';

// ---------- Middleware ----------
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: 'club-triatlon-marbella-secreto-2026',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 8 * 60 * 60 * 1000 } // 8 horas
}));

function requireAuth(req, res, next) {
  if (req.session.usuario) return next();
  res.status(401).json({ error: 'No autenticado' });
}

// ---------- Subida de archivos (PDFs e imágenes) ----------
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const nombreLimpio = file.originalname
      .toLowerCase()
      .replace(/[^a-z0-9.\-]/g, '_')
      .replace(/_+/g, '_');
    cb(null, Date.now() + '-' + nombreLimpio);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 }, // 15 MB
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const permitidas = ['.pdf', '.jpg', '.jpeg', '.png', '.webp'];
    if (!permitidas.includes(ext)) {
      return cb(new Error('Tipo de archivo no permitido. Usa PDF o imagen.'));
    }
    cb(null, true);
  }
});

// Sirve archivos subidos públicamente
app.use('/uploads', express.static(uploadsDir));

// ---------- Rutas públicas (frontend) ----------
// Listar noticias activas
app.get('/api/noticias', (req, res) => {
  const noticias = db.prepare(
    `SELECT id, titulo, resumen, contenido, enlace_url, archivo_pdf, imagen_url, destacado, creado_en, actualizado_en
     FROM noticias
     WHERE activo = 1
     ORDER BY destacado DESC, creado_en DESC`
  ).all();
  res.json(noticias);
});

// Una noticia por id
app.get('/api/noticias/:id', (req, res) => {
  const n = db.prepare(
    `SELECT * FROM noticias WHERE id = ? AND activo = 1`
  ).get(req.params.id);
  if (!n) return res.status(404).json({ error: 'Noticia no encontrada' });
  res.json(n);
});

// ---------- Rutas de administración ----------
// Login
app.post('/api/admin/login', (req, res) => {
  const { usuario, password } = req.body;
  if (usuario === ADMIN_USER && password === ADMIN_PASS) {
    req.session.usuario = usuario;
    return res.json({ ok: true });
  }
  res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
});

// Verificar sesión
app.get('/api/admin/sesion', (req, res) => {
  res.json({ autenticado: !!req.session.usuario });
});

// Logout
app.post('/api/admin/logout', (req, res) => {
  req.session.destroy();
  res.json({ ok: true });
});

// Listar todas las noticias (para el panel)
app.get('/api/admin/noticias', requireAuth, (req, res) => {
  const noticias = db.prepare(
    `SELECT id, titulo, resumen, enlace_url, archivo_pdf, activo, destacado, creado_en, actualizado_en
     FROM noticias
     ORDER BY creado_en DESC`
  ).all();
  res.json(noticias);
});

// Crear noticia
app.post('/api/admin/noticias', requireAuth, upload.fields([
  { name: 'archivo_pdf', maxCount: 1 },
  { name: 'imagen', maxCount: 1 }
]), (req, res) => {
  const { titulo, resumen, contenido, enlace_url, activo, destacado } = req.body;
  if (!titulo) return res.status(400).json({ error: 'El título es obligatorio' });

  const archivoPdf = req.files && req.files['archivo_pdf']
    ? req.files['archivo_pdf'][0].filename
    : null;
  const imagenUrl = req.files && req.files['imagen']
    ? '/uploads/' + req.files['imagen'][0].filename
    : null;

  const info = db.prepare(
    `INSERT INTO noticias (titulo, resumen, contenido, enlace_url, archivo_pdf, imagen_url, activo, destacado)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    titulo,
    resumen || '',
    contenido || '',
    enlace_url || null,
    archivoPdf,
    imagenUrl,
    activo === 'on' || activo === 'true' ? 1 : 0,
    destacado === 'on' || destacado === 'true' ? 1 : 0
  );

  res.json({ ok: true, id: info.lastInsertRowid });
});

// Editar noticia
app.put('/api/admin/noticias/:id', requireAuth, upload.fields([
  { name: 'archivo_pdf', maxCount: 1 },
  { name: 'imagen', maxCount: 1 }
]), (req, res) => {
  const { id } = req.params;
  const { titulo, resumen, contenido, enlace_url, activo, destacado } = req.body;
  if (!titulo) return res.status(400).json({ error: 'El título es obligatorio' });

  const existente = db.prepare('SELECT archivo_pdf, imagen_url FROM noticias WHERE id = ?').get(id);
  if (!existente) return res.status(404).json({ error: 'Noticia no encontrada' });

  let archivoPdf = existente.archivo_pdf;
  let imagenUrl = existente.imagen_url;

  if (req.files && req.files['archivo_pdf']) {
    // borrar el PDF anterior si existe
    if (archivoPdf) {
      const rutaVieja = path.join(uploadsDir, archivoPdf);
      if (fs.existsSync(rutaVieja)) fs.unlinkSync(rutaVieja);
    }
    archivoPdf = req.files['archivo_pdf'][0].filename;
  }

  if (req.files && req.files['imagen']) {
    if (imagenUrl) {
      const rutaVieja = path.join(__dirname, imagenUrl);
      if (fs.existsSync(rutaVieja)) fs.unlinkSync(rutaVieja);
    }
    imagenUrl = '/uploads/' + req.files['imagen'][0].filename;
  }

  db.prepare(
    `UPDATE noticias SET
       titulo = ?, resumen = ?, contenido = ?, enlace_url = ?,
       archivo_pdf = ?, imagen_url = ?, activo = ?, destacado = ?,
       actualizado_en = CURRENT_TIMESTAMP
     WHERE id = ?`
  ).run(
    titulo,
    resumen || '',
    contenido || '',
    enlace_url || null,
    archivoPdf,
    imagenUrl,
    activo === 'on' || activo === 'true' ? 1 : 0,
    destacado === 'on' || destacado === 'true' ? 1 : 0,
    id
  );

  res.json({ ok: true });
});

// Eliminar noticia
app.delete('/api/admin/noticias/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  const n = db.prepare('SELECT archivo_pdf, imagen_url FROM noticias WHERE id = ?').get(id);
  if (!n) return res.status(404).json({ error: 'Noticia no encontrada' });

  // borrar archivos asociados
  if (n.archivo_pdf) {
    const ruta = path.join(uploadsDir, n.archivo_pdf);
    if (fs.existsSync(ruta)) fs.unlinkSync(ruta);
  }
  if (n.imagen_url) {
    const ruta = path.join(__dirname, n.imagen_url);
    if (fs.existsSync(ruta)) fs.unlinkSync(ruta);
  }

  db.prepare('DELETE FROM noticias WHERE id = ?').run(id);
  res.json({ ok: true });
});

// ============ API PÚBLICA: GALERÍA ============
app.get('/api/galeria', (req, res) => {
  const fotos = db.prepare(
    `SELECT id, titulo, descripcion, imagen_url, categoria, orden, creado_en
     FROM galeria
     WHERE activo = 1
     ORDER BY orden ASC, creado_en DESC`
  ).all();
  res.json(fotos);
});

// ============ API PÚBLICA: COLABORADORES ============
app.get('/api/colaboradores', (req, res) => {
  const cols = db.prepare(
    `SELECT id, nombre, url, imagen_url, orden
     FROM colaboradores
     WHERE activo = 1
     ORDER BY orden ASC, creado_en ASC`
  ).all();
  res.json(cols);
});

// ============ API PÚBLICA: ENTRENADORES ============
app.get('/api/entrenadores', (req, res) => {
  const ents = db.prepare(
    `SELECT id, nombre, rol, bio, imagen_url, orden
     FROM entrenadores
     WHERE activo = 1
     ORDER BY orden ASC, creado_en ASC`
  ).all();
  res.json(ents);
});

// ============ API PÚBLICA: INSCRIPCIONES (recibir formulario) ============
app.post('/api/inscripciones', (req, res) => {
  const { grupo, nombre, email, telefono, fecha_nacimiento, mensaje, comunicaciones } = req.body;
  if (!grupo || !nombre || !email || !telefono || !fecha_nacimiento) {
    return res.status(400).json({ error: 'Faltan campos obligatorios' });
  }
  // Validación simple email
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Email inválido' });
  }
  const info = db.prepare(
    `INSERT INTO inscripciones (grupo, nombre, email, telefono, fecha_nacimiento, mensaje, comunicaciones)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    grupo,
    nombre,
    email,
    telefono,
    fecha_nacimiento,
    mensaje || '',
    comunicaciones ? 1 : 0
  );
  res.json({ ok: true, id: info.lastInsertRowid });
});

// ============ ADMIN: GALERÍA ============
app.get('/api/admin/galeria', requireAuth, (req, res) => {
  const fotos = db.prepare(
    `SELECT id, titulo, descripcion, imagen_url, categoria, orden, activo, creado_en
     FROM galeria
     ORDER BY orden ASC, creado_en DESC`
  ).all();
  res.json(fotos);
});

app.post('/api/admin/galeria', requireAuth, upload.single('imagen'), (req, res) => {
  const { titulo, descripcion, categoria, orden, activo } = req.body;
  if (!req.file) return res.status(400).json({ error: 'La imagen es obligatoria' });
  const imagenUrl = '/uploads/' + req.file.filename;
  const info = db.prepare(
    `INSERT INTO galeria (titulo, descripcion, imagen_url, categoria, orden, activo)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    titulo || '',
    descripcion || '',
    imagenUrl,
    categoria || 'entrenos',
    parseInt(orden) || 0,
    activo === 'on' || activo === 'true' ? 1 : 0
  );
  res.json({ ok: true, id: info.lastInsertRowid });
});

app.put('/api/admin/galeria/:id', requireAuth, upload.single('imagen'), (req, res) => {
  const { id } = req.params;
  const { titulo, descripcion, categoria, orden, activo } = req.body;
  const existente = db.prepare('SELECT imagen_url FROM galeria WHERE id = ?').get(id);
  if (!existente) return res.status(404).json({ error: 'No encontrada' });

  let imagenUrl = existente.imagen_url;
  if (req.file) {
    if (imagenUrl) {
      const rutaVieja = path.join(__dirname, imagenUrl);
      if (fs.existsSync(rutaVieja)) fs.unlinkSync(rutaVieja);
    }
    imagenUrl = '/uploads/' + req.file.filename;
  }

  db.prepare(
    `UPDATE galeria SET titulo = ?, descripcion = ?, imagen_url = ?, categoria = ?, orden = ?, activo = ? WHERE id = ?`
  ).run(titulo || '', descripcion || '', imagenUrl, categoria || 'entrenos', parseInt(orden) || 0, activo === 'on' || activo === 'true' ? 1 : 0, id);

  res.json({ ok: true });
});

app.delete('/api/admin/galeria/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  const f = db.prepare('SELECT imagen_url FROM galeria WHERE id = ?').get(id);
  if (!f) return res.status(404).json({ error: 'No encontrada' });
  if (f.imagen_url) {
    const ruta = path.join(__dirname, f.imagen_url);
    if (fs.existsSync(ruta)) fs.unlinkSync(ruta);
  }
  db.prepare('DELETE FROM galeria WHERE id = ?').run(id);
  res.json({ ok: true });
});

// ============ ADMIN: COLABORADORES ============
app.get('/api/admin/colaboradores', requireAuth, (req, res) => {
  const cols = db.prepare(
    `SELECT id, nombre, url, imagen_url, orden, activo, creado_en
     FROM colaboradores
     ORDER BY orden ASC, creado_en ASC`
  ).all();
  res.json(cols);
});

app.post('/api/admin/colaboradores', requireAuth, upload.single('imagen'), (req, res) => {
  const { nombre, url, orden, activo } = req.body;
  if (!nombre) return res.status(400).json({ error: 'El nombre es obligatorio' });
  let imagenUrl = null;
  if (req.file) imagenUrl = '/uploads/' + req.file.filename;
  const info = db.prepare(
    `INSERT INTO colaboradores (nombre, url, imagen_url, orden, activo)
     VALUES (?, ?, ?, ?, ?)`
  ).run(nombre, url || '', imagenUrl, parseInt(orden) || 0, activo === 'on' || activo === 'true' ? 1 : 0);
  res.json({ ok: true, id: info.lastInsertRowid });
});

app.put('/api/admin/colaboradores/:id', requireAuth, upload.single('imagen'), (req, res) => {
  const { id } = req.params;
  const { nombre, url, orden, activo } = req.body;
  if (!nombre) return res.status(400).json({ error: 'El nombre es obligatorio' });
  const existente = db.prepare('SELECT imagen_url FROM colaboradores WHERE id = ?').get(id);
  if (!existente) return res.status(404).json({ error: 'No encontrado' });

  let imagenUrl = existente.imagen_url;
  if (req.file) {
    if (imagenUrl) {
      const rutaVieja = path.join(__dirname, imagenUrl);
      if (fs.existsSync(rutaVieja)) fs.unlinkSync(rutaVieja);
    }
    imagenUrl = '/uploads/' + req.file.filename;
  }

  db.prepare(
    `UPDATE colaboradores SET nombre = ?, url = ?, imagen_url = ?, orden = ?, activo = ? WHERE id = ?`
  ).run(nombre, url || '', imagenUrl, parseInt(orden) || 0, activo === 'on' || activo === 'true' ? 1 : 0, id);
  res.json({ ok: true });
});

app.delete('/api/admin/colaboradores/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  const c = db.prepare('SELECT imagen_url FROM colaboradores WHERE id = ?').get(id);
  if (!c) return res.status(404).json({ error: 'No encontrado' });
  if (c.imagen_url) {
    const ruta = path.join(__dirname, c.imagen_url);
    if (fs.existsSync(ruta)) fs.unlinkSync(ruta);
  }
  db.prepare('DELETE FROM colaboradores WHERE id = ?').run(id);
  res.json({ ok: true });
});

// ============ ADMIN: ENTRENADORES ============
app.get('/api/admin/entrenadores', requireAuth, (req, res) => {
  const ents = db.prepare(
    `SELECT id, nombre, rol, bio, imagen_url, orden, activo, creado_en
     FROM entrenadores
     ORDER BY orden ASC, creado_en ASC`
  ).all();
  res.json(ents);
});

app.post('/api/admin/entrenadores', requireAuth, upload.single('imagen'), (req, res) => {
  const { nombre, rol, bio, orden, activo } = req.body;
  if (!nombre) return res.status(400).json({ error: 'El nombre es obligatorio' });
  let imagenUrl = null;
  if (req.file) imagenUrl = '/uploads/' + req.file.filename;
  const info = db.prepare(
    `INSERT INTO entrenadores (nombre, rol, bio, imagen_url, orden, activo)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(nombre, rol || '', bio || '', imagenUrl, parseInt(orden) || 0, activo === 'on' || activo === 'true' ? 1 : 0);
  res.json({ ok: true, id: info.lastInsertRowid });
});

app.put('/api/admin/entrenadores/:id', requireAuth, upload.single('imagen'), (req, res) => {
  const { id } = req.params;
  const { nombre, rol, bio, orden, activo } = req.body;
  if (!nombre) return res.status(400).json({ error: 'El nombre es obligatorio' });
  const existente = db.prepare('SELECT imagen_url FROM entrenadores WHERE id = ?').get(id);
  if (!existente) return res.status(404).json({ error: 'No encontrado' });

  let imagenUrl = existente.imagen_url;
  if (req.file) {
    if (imagenUrl) {
      const rutaVieja = path.join(__dirname, imagenUrl);
      if (fs.existsSync(rutaVieja)) fs.unlinkSync(rutaVieja);
    }
    imagenUrl = '/uploads/' + req.file.filename;
  }

  db.prepare(
    `UPDATE entrenadores SET nombre = ?, rol = ?, bio = ?, imagen_url = ?, orden = ?, activo = ? WHERE id = ?`
  ).run(nombre, rol || '', bio || '', imagenUrl, parseInt(orden) || 0, activo === 'on' || activo === 'true' ? 1 : 0, id);
  res.json({ ok: true });
});

app.delete('/api/admin/entrenadores/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  const e = db.prepare('SELECT imagen_url FROM entrenadores WHERE id = ?').get(id);
  if (!e) return res.status(404).json({ error: 'No encontrado' });
  if (e.imagen_url) {
    const ruta = path.join(__dirname, e.imagen_url);
    if (fs.existsSync(ruta)) fs.unlinkSync(ruta);
  }
  db.prepare('DELETE FROM entrenadores WHERE id = ?').run(id);
  res.json({ ok: true });
});

// ============ ADMIN: INSCRIPCIONES ============
app.get('/api/admin/inscripciones', requireAuth, (req, res) => {
  const ins = db.prepare(
    `SELECT id, grupo, nombre, email, telefono, fecha_nacimiento, mensaje, comunicaciones, estado, creado_en
     FROM inscripciones
     ORDER BY creado_en DESC`
  ).all();
  res.json(ins);
});

app.put('/api/admin/inscripciones/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  const { estado } = req.body;
  const estadosValidos = ['nueva', 'contactada', 'inscrita', 'cancelada'];
  if (!estadosValidos.includes(estado)) return res.status(400).json({ error: 'Estado inválido' });
  db.prepare('UPDATE inscripciones SET estado = ? WHERE id = ?').run(estado, id);
  res.json({ ok: true });
});

app.delete('/api/admin/inscripciones/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  db.prepare('DELETE FROM inscripciones WHERE id = ?').run(id);
  res.json({ ok: true });
});

// ---------- Servir frontend estático ----------
app.use(express.static(path.join(__dirname, 'public')));
app.use('/admin', express.static(path.join(__dirname, 'admin')));

// Ruta por defecto del admin (devuelve el panel)
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'admin', 'panel.html'));
});

// 404 para API
app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));

app.listen(PORT, () => {
  console.log(`Club Serman Triatlón Marbella escuchando en http://localhost:${PORT}`);
  console.log(`Panel de administración: http://localhost:${PORT}/admin`);
  console.log(`Usuario: ${ADMIN_USER} | Contraseña: ${ADMIN_PASS}`);
});
