# PrecioPlus 📸 +%

> Toma una foto de cualquier producto con precio, y la IA detecta y recalcula los precios con tu margen automáticamente.

![PrecioPlus](icons/icon-192.png)

## ¿Qué hace?

1. Subes (o tomas) una foto de un producto
2. Claude Vision analiza la imagen y detecta todos los precios visibles
3. Los nuevos precios se dibujan encima de la imagen con el margen aplicado
4. Descargas o compartes la imagen editada

## 🚀 Usar en GitHub Pages

### Paso 1 — Sube el proyecto a GitHub

```bash
git init
git add .
git commit -m "PrecioPlus inicial"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/precioplus.git
git push -u origin main
```

### Paso 2 — Activa GitHub Pages

1. Ve a tu repo en GitHub
2. **Settings → Pages**
3. En "Source" selecciona **Deploy from a branch**
4. Branch: `main`, carpeta: `/ (root)`
5. Guarda — en 1-2 minutos tu app estará en:
   `https://TU_USUARIO.github.io/precioplus`

### Paso 3 — Instala en tu celular (PWA)

**iPhone (Safari):**
1. Abre la URL en Safari
2. Toca el botón Compartir (⬆)
3. "Agregar a pantalla de inicio"

**Android (Chrome):**
1. Abre la URL en Chrome
2. Toca los tres puntos (⋮)
3. "Instalar aplicación" o "Agregar a pantalla de inicio"

## 🔑 API Key

Necesitas una API Key de Anthropic para que funcione la detección de precios:

1. Ve a [console.anthropic.com](https://console.anthropic.com)
2. Crea una cuenta y genera una API Key
3. Pégala en el campo de la app al abrirla — se guarda localmente en tu dispositivo

> **Nota de privacidad:** La API key se almacena solo en tu dispositivo (`localStorage`). Las imágenes se envían directamente a la API de Anthropic y no se guardan en ningún servidor.

## ⚙️ Ajustes

- **Margen:** Usa el slider para ajustar de 1% a 200%
- **Cámara / Galería:** Botones separados para mejor UX en móvil
- **Compartir:** Si tu dispositivo lo soporta, puedes compartir directamente desde la app

## 🛠 Tecnologías

- HTML / CSS / JavaScript vanilla — sin dependencias ni bundler
- [Claude claude-sonnet-4-20250514](https://anthropic.com) — Vision API para detección de precios
- PWA (Progressive Web App) — instalable en cualquier dispositivo
- Service Worker — funciona offline (excepto análisis de IA)

## 📁 Estructura

```
precioplus/
├── index.html      # Estructura principal
├── style.css       # Estilos
├── app.js          # Lógica y llamadas a la API
├── manifest.json   # Configuración PWA
├── sw.js           # Service Worker (offline)
└── icons/
    ├── icon-192.png
    └── icon-512.png
```

## Licencia

MIT — Úsalo libremente.
