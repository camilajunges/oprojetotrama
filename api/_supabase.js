// =============================================================================
// PROJETO TRAMA — HELPER SUPABASE (REST API + STORAGE, ZERO DEPENDÊNCIAS)
// Utilizado pelas Serverless Functions na Vercel (/api/*)
// =============================================================================

const crypto = require('crypto');

function getConfig() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '';
  const bucket = process.env.SUPABASE_BUCKET || 'trama-images';
  return { url, key, bucket, isConfigured: Boolean(url && key) };
}

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', chunk => { raw += chunk; });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch { resolve({}); }
    });
    req.on('error', () => resolve({}));
  });
}

async function supabaseRest(path, options = {}) {
  const { url, key, isConfigured } = getConfig();
  if (!isConfigured) {
    const err = new Error('Supabase não configurado. Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY nas variáveis de ambiente da Vercel.');
    err.statusCode = 503;
    throw err;
  }

  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  const response = await fetch(`${url}/rest/v1/${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined
  });

  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!response.ok) {
    const msg = (data && (data.message || data.error || data.hint)) || `Erro Supabase (${response.status})`;
    const err = new Error(msg);
    err.statusCode = response.status;
    err.details = data;
    throw err;
  }

  return data;
}

async function uploadImageToSupabase(dataUrl, folder = 'uploads', filename = '') {
  const { url, key, bucket, isConfigured } = getConfig();
  if (!isConfigured) {
    const err = new Error('Supabase não configurado. Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY na Vercel.');
    err.statusCode = 503;
    throw err;
  }

  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl || '');
  if (!match) {
    const err = new Error('Formato de imagem inválido. Envie um Data URL base64 válido.');
    err.statusCode = 400;
    throw err;
  }

  const mimeType = match[1];
  const base64Data = match[2];
  const buffer = Buffer.from(base64Data, 'base64');

  const extMap = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/svg+xml': 'svg'
  };
  const ext = extMap[mimeType] || 'jpg';

  const safeFolder = String(folder || 'uploads').replace(/[^a-zA-Z0-9_-]/g, '') || 'uploads';
  const baseName = String(filename || '')
    .replace(/\.[^/.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);

  const uniqueId = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  const objectPath = `${safeFolder}/${baseName ? `${baseName}-` : ''}${uniqueId}.${ext}`;

  const uploadRes = await fetch(`${url}/storage/v1/object/${bucket}/${objectPath}`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': mimeType,
      'x-upsert': 'true'
    },
    body: buffer
  });

  if (!uploadRes.ok) {
    const errText = await uploadRes.text();
    const err = new Error(`Falha ao enviar imagem ao Supabase Storage (${uploadRes.status}): ${errText}`);
    err.statusCode = uploadRes.status;
    throw err;
  }

  const publicUrl = `${url}/storage/v1/object/public/${bucket}/${objectPath}`;
  return { url: publicUrl, path: objectPath };
}

module.exports = {
  getConfig,
  setCors,
  readJsonBody,
  supabaseRest,
  uploadImageToSupabase
};
