// ── SERVICE WORKER ──
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

// ── STATE ──
let currentImage = null;
let detectedPrices = [];
let apiKey = '';

// ── INIT ──
document.addEventListener('DOMContentLoaded', () => {
  // Load saved API key
  apiKey = localStorage.getItem('precioplus_api_key') || '';
  if (apiKey) {
    document.getElementById('apiKeyInput').value = apiKey;
    showApiSaved();
  }

  // Slider
  document.getElementById('markupSlider').addEventListener('input', function () {
    document.getElementById('markupDisplay').textContent = '+' + this.value + '%';
    if (detectedPrices.length > 0 && currentImage) {
      redrawWithPrices();
      updatePriceList();
    }
  });

  // File inputs
  document.getElementById('cameraInput').addEventListener('change', e => {
    if (e.target.files[0]) processFile(e.target.files[0]);
  });
  document.getElementById('galleryInput').addEventListener('change', e => {
    if (e.target.files[0]) processFile(e.target.files[0]);
  });

  // Drag & drop (desktop)
  const dropZone = document.getElementById('dropZone');
  dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('drag-over'); });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));
  dropZone.addEventListener('drop', e => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) processFile(file);
  });

  // Show share button if Web Share API available
  if (navigator.share) {
    document.getElementById('shareBtn').style.display = '';
  }
});

// ── API KEY ──
function saveApiKey() {
  const input = document.getElementById('apiKeyInput');
  const key = input.value.trim();
  if (!key.startsWith('sk-ant-')) {
    showError('La API key debe comenzar con "sk-ant-"');
    return;
  }
  apiKey = key;
  localStorage.setItem('precioplus_api_key', key);
  showApiSaved();
}

function showApiSaved() {
  const btn = document.getElementById('saveKeyBtn');
  btn.textContent = '✓ Guardada';
  btn.style.background = '#00cc66';
  setTimeout(() => {
    btn.textContent = 'Guardar';
    btn.style.background = '';
  }, 2000);
}

// ── HELPERS ──
const getMarkupMultiplier = () => 1 + (parseInt(document.getElementById('markupSlider').value) / 100);

function showError(msg) {
  const el = document.getElementById('errorMsg');
  el.textContent = msg;
  el.classList.add('visible');
  el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function resetApp() {
  document.getElementById('resultArea').classList.remove('visible');
  document.getElementById('errorMsg').classList.remove('visible');
  document.getElementById('cameraInput').value = '';
  document.getElementById('galleryInput').value = '';
  currentImage = null;
  detectedPrices = [];
}

// ── PROCESS IMAGE ──
async function processFile(file) {
  if (!apiKey) {
    showError('⚠ Primero guarda tu API Key de Anthropic arriba.');
    document.getElementById('apiKeyInput').focus();
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    showError('La imagen es demasiado grande (máx 10MB).');
    return;
  }

  document.getElementById('errorMsg').classList.remove('visible');
  document.getElementById('resultArea').classList.add('visible');
  document.getElementById('processingOverlay').classList.remove('hidden');
  document.getElementById('downloadBtn').disabled = true;
  document.getElementById('priceList').innerHTML = '';

  // Scroll to result
  setTimeout(() => {
    document.getElementById('resultArea').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 100);

  // Load and draw image
  const img = new Image();
  const url = URL.createObjectURL(file);
  img.onload = async () => {
    currentImage = img;
    drawImageToCanvas(img);
    await analyzeWithClaude(file);
    URL.revokeObjectURL(url);
  };
  img.onerror = () => {
    showError('No se pudo cargar la imagen.');
    document.getElementById('processingOverlay').classList.add('hidden');
    URL.revokeObjectURL(url);
  };
  img.src = url;
}

function drawImageToCanvas(img) {
  const canvas = document.getElementById('outputCanvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
}

// ── CLAUDE VISION ──
async function analyzeWithClaude(file) {
  const base64 = await fileToBase64(file);
  const mediaType = file.type || 'image/jpeg';

  const prompt = `Analiza esta imagen y detecta TODOS los precios visibles (números con símbolos de moneda como $, €, MX$, USD, £, ¥, etc., o números que claramente sean precios de productos).

Para cada precio encontrado, responde ÚNICAMENTE con un objeto JSON con este formato exacto (sin markdown, sin texto adicional):
{
  "prices": [
    {
      "original": "texto exacto del precio como aparece en la imagen, ej: $25.99",
      "value": 25.99,
      "currency": "$",
      "x_percent": 0.45,
      "y_percent": 0.32,
      "approximate_font_size_percent": 0.04
    }
  ]
}

Donde:
- x_percent e y_percent son la posición SUPERIOR IZQUIERDA del precio como fracción de 0 a 1
- approximate_font_size_percent es el tamaño de fuente relativo al ALTO total de la imagen (ej: 0.05 = 5% del alto)

Si no hay precios visibles, responde exactamente: {"prices": []}

IMPORTANTE: Responde SOLO el JSON, sin markdown ni texto extra.`;

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1000,
        messages: [{
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: mediaType, data: base64 } },
            { type: 'text', text: prompt }
          ]
        }]
      })
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      if (response.status === 401) throw new Error('API Key inválida. Verifica tu clave de Anthropic.');
      if (response.status === 429) throw new Error('Límite de peticiones alcanzado. Espera un momento e intenta de nuevo.');
      throw new Error(err.error?.message || `Error ${response.status} al conectar con la IA.`);
    }

    const data = await response.json();
    const rawText = data.content.map(b => b.text || '').join('').trim();

    let parsed;
    try {
      const clean = rawText.replace(/```json|```/g, '').trim();
      parsed = JSON.parse(clean);
    } catch {
      throw new Error('La IA no pudo analizar la imagen. Intenta con una imagen más clara.');
    }

    detectedPrices = parsed.prices || [];
    redrawWithPrices();
    updatePriceList();

  } catch (err) {
    document.getElementById('processingOverlay').classList.add('hidden');
    showError('⚠ ' + (err.message || 'Error desconocido.'));
  }
}

// ── DRAW PRICES ON CANVAS ──
function redrawWithPrices() {
  const canvas = document.getElementById('outputCanvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const multiplier = getMarkupMultiplier();

  // Redraw base image
  ctx.drawImage(currentImage, 0, 0);

  detectedPrices.forEach(p => {
    const newValue = (p.value * multiplier).toFixed(2);
    const newText = p.currency + newValue;
    const origText = p.original;

    const x = p.x_percent * W;
    const y = p.y_percent * H;
    const fontSize = Math.max(18, Math.round((p.approximate_font_size_percent || 0.05) * H));
    const smallFont = Math.max(12, Math.round(fontSize * 0.55));
    const pad = fontSize * 0.35;

    // ── New price pill ──
    ctx.font = `bold ${fontSize}px 'Space Mono', monospace`;
    const textW = ctx.measureText(newText).width;
    const pillH = fontSize * 1.6;
    const pillX = x - pad;
    const pillY = y - fontSize * 0.9 - pillH;
    const pillW = textW + pad * 2;
    const r = pillH / 3;

    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;

    ctx.fillStyle = '#00ff88';
    roundRect(ctx, pillX, pillY, pillW, pillH, r);
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    ctx.fillStyle = '#0a0a0f';
    ctx.font = `bold ${fontSize}px 'Space Mono', monospace`;
    ctx.fillText(newText, x, pillY + pillH - (pillH - fontSize) / 2 - 2);

    // ── Original price (strikethrough) above pill ──
    ctx.font = `${smallFont}px 'Space Mono', monospace`;
    const origW = ctx.measureText(origText).width;
    const origX = x;
    const origY = pillY - 6;

    // Semi-transparent background for readability
    ctx.fillStyle = 'rgba(10,10,15,0.65)';
    ctx.fillRect(origX - 3, origY - smallFont, origW + 6, smallFont + 4);

    ctx.fillStyle = '#cccccc';
    ctx.fillText(origText, origX, origY);

    ctx.strokeStyle = '#ff3366';
    ctx.lineWidth = Math.max(1, smallFont * 0.1);
    ctx.beginPath();
    ctx.moveTo(origX, origY - smallFont * 0.4);
    ctx.lineTo(origX + origW, origY - smallFont * 0.4);
    ctx.stroke();
  });

  document.getElementById('processingOverlay').classList.add('hidden');
  document.getElementById('downloadBtn').disabled = false;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

// ── PRICE LIST ──
function updatePriceList() {
  const list = document.getElementById('priceList');
  const multiplier = getMarkupMultiplier();
  const markup = document.getElementById('markupSlider').value;

  if (detectedPrices.length === 0) {
    list.innerHTML = '<p class="no-prices">No se detectaron precios en esta imagen.</p>';
    return;
  }

  list.innerHTML = detectedPrices.map(p => {
    const newVal = (p.value * multiplier).toFixed(2);
    return `
      <div class="price-item">
        <span class="original">${p.original}</span>
        <span class="arrow">+${markup}% →</span>
        <span class="new-price">${p.currency}${newVal}</span>
      </div>
    `;
  }).join('');
}

// ── DOWNLOAD ──
function downloadResult() {
  const canvas = document.getElementById('outputCanvas');
  const link = document.createElement('a');
  link.download = 'precioplus-' + Date.now() + '.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
}

// ── SHARE (Web Share API — móvil) ──
async function shareResult() {
  const canvas = document.getElementById('outputCanvas');
  canvas.toBlob(async (blob) => {
    const file = new File([blob], 'precioplus.png', { type: 'image/png' });
    try {
      await navigator.share({
        title: 'PrecioPlus',
        text: 'Imagen con precios actualizados',
        files: [file]
      });
    } catch (e) {
      if (e.name !== 'AbortError') showError('No se pudo compartir la imagen.');
    }
  }, 'image/png');
}

// ── UTILS ──
function fileToBase64(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result.split(',')[1]);
    r.onerror = () => rej(new Error('Error leyendo archivo'));
    r.readAsDataURL(file);
  });
}
