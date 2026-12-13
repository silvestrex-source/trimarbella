# Club Serman Triatlón Marbella — Web completa + Panel admin

Sitio web profesional para el **Club Serman Triatlón Marbella** (fundado 2004) con:

## ✨ Funcionalidades

### Frontend público (responsive, estilo triinfinity.es, colores azul/blanco/amarillo)
- **Inicio**: Hero, valores (Pasión/Disciplina/Compañerismo), Quiénes somos, grupos, colaboradores, últimas noticias, galería preview
- **La Escuela** (`/escuela.html`): Grupos por edad (5-17 años), horarios, filosofía
- **Adultos** (`/adultos.html`): 4 grupos (Iniciación, Intermedio, Rendimiento, Mujeres), horarios semanales, testimonios
- **Galería** (`/galeria.html`): Lightbox, filtros por categoría (entrenos, competiciones, eventos, escuela)
- **Noticias** (`/noticias.html` + `/noticia.html`): Listado, detalle con imagen, contenido, enlace externo, PDF descargable
- **Inscríbete** (`/inscribete.html`): Formulario completo con validación, envío a Formspree/API, FAQ desplegables

### Panel de administración (`/admin`) — **Tabs organizados**
- 🔐 **Login** seguro con sesiones (8h)
- 📰 **Noticias**: CRUD completo + PDF + imagen + enlace + destacado/oculto
- 🖼️ **Galería**: Subida imágenes, categorías, orden, activo/inactivo
- 🤝 **Colaboradores**: Logos + URL + orden
- 👨‍🏫 **Entrenadores**: Foto, nombre, rol, bio, orden
- 📝 **Inscripciones**: Listado, cambio de estado (Nueva→Contactada→Inscrita→Cancelada), eliminación

### Backend (Node.js + Express + SQLite)
- Base de datos **SQLite** local (`database.sqlite`) — cero configuración
- **API REST** para todo: `/api/noticias`, `/api/galeria`, `/api/colaboradores`, `/api/entrenadores`, `/api/inscripciones`
- Subida archivos con **Multer** (PDF, JPG, PNG, WEBP, max 15MB) → carpeta `/uploads`
- Sesiones con `express-session`

---

## Estructura del proyecto

```
club-serman-triatlon-marbella/
├── package.json
├── server.js                 # Servidor + API + BD
├── database.sqlite           # Se crea sola al iniciar
├── uploads/                  # PDFs e imágenes (se crea sola)
├── public/                   # Sitio público
│   ├── index.html            # Inicio
│   ├── escuela.html          # La Escuela
│   ├── adultos.html          # Adultos
│   ├── galeria.html          # Galería con lightbox
│   ├── noticias.html         # Listado noticias
│   ├── noticia.html          # Detalle noticia
│   ├── inscribete.html       # Formulario inscripción
│   ├── css/style.css         # Estilos (azul/blanco/amarillo)
│   └── js/app.js             # Lógica pública
└── admin/                    # Panel admin
    ├── login.html
    ├── panel.html            # Tabs: noticias, galería, colaboradores, entrenadores, inscripciones
    ├── editar.html           # Noticias
    ├── editar-galeria.html
    ├── editar-colaborador.html
    ├── editar-entrenador.html
    ├── css/style.css
    └── js/app.js             # Auth + CRUD + tabs
```

---

## 🚀 Puesta en marcha local

### 1. Instalar Node.js (si no lo tienes)
👉 https://nodejs.org/ → versión **LTS**
```powershell
node --version
npm --version
```

### 2. Instalar dependencias
```powershell
cd "C:\Users\Carla\Documents\Proyecto predeterminado"
npm install
```

### 3. Iniciar servidor
```powershell
npm start
```
Verás:
```
Club Serman Triatlón Marbella escuchando en http://localhost:3000
Panel de administración: http://localhost:3000/admin
Usuario: admin | Contraseña: triatlon2026
```

### 4. Abrir en navegador
- **Público**: http://localhost:3000
- **Admin**: http://localhost:3000/admin (user: `admin` / pass: `triatlon2026`)

> ⚠️ **Producción**: Cambia `ADMIN_USER` y `ADMIN_PASS` en `server.js` antes de deployar.

---

## 📝 Uso del panel admin

1. Entra a `/admin` → login
2. Usa los **tabs** arriba: Noticias / Galería / Colaboradores / Entrenadores / Inscripciones
3. Botón **"Añadir..."** → formulario con subida de imagen/PDF
4. **Editar** / **Eliminar** desde el listado
5. **Inscripciones**: cambia el estado con el desplegable (Nueva → Contactada → Inscrita → Cancelada)

---

## 🌐 Despliegue en producción (Hosting)

### Opción A: **Railway** (recomendado, gratis con límites)
1. Sube el código a GitHub
2. En Railway.app → "New Project" → "Deploy from GitHub repo"
3. Selecciona tu repo → Railway detecta Node.js automáticamente
4. Añade variable de entorno `PORT=3000` (opcional)
5. ¡Listo! Te da URL `https://tu-app.up.railway.app`
6. En **Settings → Domains** añades tu dominio `triatlonmarbella.com`

### Opción B: **Render** (gratis tier web service)
1. GitHub repo → Render.com → "New Web Service"
2. Build: `npm install` | Start: `npm start`
3. Añade `PORT=10000` (Render usa 10000)
4. URL: `https://tu-app.onrender.com`
5. Custom domain en Settings

### Opción C: **VPS propio** (DigitalOcean, Hetzner, Contabo... desde 4€/mes)
```bash
# En el servidor (Ubuntu 22.04)
sudo apt update && sudo apt install -y nodejs npm nginx pm2
git clone TU_REPO
cd TU_REPO
npm install --production
pm2 start server.js --name triatlon
pm2 startup && pm2 save

# Nginx reverse proxy
sudo nano /etc/nginx/sites-available/triatlon
# config: proxy_pass http://localhost:3000;
sudo ln -s /etc/nginx/sites-available/triatlon /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx

# SSL con Let's Encrypt
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d triatlonmarbella.com -d www.triatlonmarbella.com
```

### Opción D: **Docker** (cualquier VPS/Kubernetes)
```dockerfile
# Dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --production
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
```
```bash
docker build -t triatlon-marbella .
docker run -d -p 3000:3000 -v $(pwd)/uploads:/app/uploads -v $(pwd)/database.sqlite:/app/database.sqlite --name triatlon triatlon-marbella
```

---

## 🔧 Personalización

### Colores (azul profesional + amarillo acento)
Edita `:root` en:
- `public/css/style.css` (frontend)
- `admin/css/style.css` (panel)

```css
:root {
  --azul-profundo: #0b2545;
  --azul-mar: #1d5fae;
  --azul-fuerte: #083d6b;
  --azul-claro: #e3f2fd;
  --azul-suave: #f5f9fd;
  --amarillo: #facc15;        /* Acento */
  --amarillo-oscuro: #d97706;
  --blanco: #ffffff;
  /* ... */
}
```

### Textos e imágenes
- Edita directamente los `.html` en `public/`
- Sube fotos reales del club desde el panel → Galería / Entrenadores / Noticias
- Los colaboradores se gestionan en el panel → Colaboradores

### Formulario inscripción (producción)
En `public/inscribete.html` → busca `Formspree` y configura tu endpoint:
```js
const FORMSPREE_URL = "https://formspree.io/f/TU_ID";
```
O usa la API interna: el formulario ya envía a `/api/inscripciones` y aparece en el panel.

---

## 📦 Tecnologías

| Capa | Tech |
|------|------|
| Servidor | Node.js 18+ + Express 4 |
| Base de datos | SQLite (`better-sqlite3`) |
| Auth | `express-session` (cookies seguras) |
| Upload | `multer` (disk storage) |
| Frontend | HTML5, CSS3 (custom properties), JS vanilla (ES6+) |
| Iconos | SVG inline + emojis |
| Fuentes | Montserrat (Google Fonts) |

---

## 📞 Datos reales del club (ya integrados)
- **Nombre**: Club Serman Triatlón Marbella
- **Fundación**: 2004
- **Tel**: 655 853 395
- **Email**: info@triatlonmarbella.com
- **Web**: triatlonmarbella.com
- **Redes**: Facebook + Instagram
- **Escuela**: Desde 5 años
- **Colaboradores**: Entreolivos, Eacis, NarpTraining, DaeAsesores, Ayto. Marbella, Fermento, Grupo BV, Salduba

---

## 🎯 Próximos pasos sugeridos
1. **Sube fotos reales** del club (entrenos, competiciones, escuela) desde el panel
2. **Añade entrenadores** con sus fotos y bios
3. **Configura Formspree** o SMTP para emails automáticos de inscripción
4. **Despliega en Railway/Render/VPS** y apunta tu dominio `triatlonmarbella.com`
5. **Analytics**: añade Google Analytics / Matomo en `public/index.html` (`<head>`)

---

¡Éxitos con el Club Serman Triatlón Marbella! 🏊‍♂️🚴‍♂️🏃‍♂️
