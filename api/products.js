const { getConfig, setCors, readJsonBody, supabaseRest } = require('./_supabase');

function rowToProduct(r) {
  return {
    id: r.id,
    name: r.name,
    subtitle: r.subtitle || '',
    category: r.category || 'vestidos',
    aesthetics: r.aesthetics || 'fluido',
    price: Number(r.price) || 0,
    leadTime: r.lead_time || '20–30 dias úteis',
    description: r.description || '',
    images: Array.isArray(r.images) ? r.images : [],
    fabrics: Array.isArray(r.fabrics) ? r.fabrics : [],
    colors: Array.isArray(r.colors) ? r.colors : [],
    impact: r.impact && typeof r.impact === 'object' ? r.impact : {},
    reviewsSummary: r.reviews_summary || { score: 5.0, count: 1, fit: { small: 0, right: 100, large: 0 } },
    isActive: r.is_active !== false
  };
}

function productToRow(p) {
  return {
    id: p.id || `peca-${Date.now()}`,
    name: (p.name || '').trim(),
    subtitle: p.subtitle || '',
    category: p.category || 'vestidos',
    aesthetics: p.aesthetics || 'fluido',
    price: parseFloat(p.price) || 450,
    lead_time: p.leadTime || '20–30 dias úteis',
    description: p.description || '',
    images: Array.isArray(p.images) ? p.images : [],
    fabrics: Array.isArray(p.fabrics) ? p.fabrics : [],
    colors: Array.isArray(p.colors) ? p.colors : [],
    impact: p.impact && typeof p.impact === 'object' ? p.impact : {},
    reviews_summary: p.reviewsSummary || { score: 5.0, count: 1, fit: { small: 0, right: 100, large: 0 } },
    is_active: p.isActive !== false,
    updated_at: new Date().toISOString()
  };
}

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();

  const { isConfigured } = getConfig();
  if (!isConfigured) {
    return res.status(503).json({
      error: 'Banco na nuvem (Supabase) não configurado na Vercel.',
      code: 'SUPABASE_NOT_CONFIGURED'
    });
  }

  try {
    if (req.method === 'GET') {
      const rows = await supabaseRest('products?select=*&order=created_at.desc');
      return res.status(200).json(Array.isArray(rows) ? rows.map(rowToProduct) : []);
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      if (!body || !body.name) {
        return res.status(400).json({ error: 'Nome da peça é obrigatório.' });
      }
      const row = productToRow(body);
      const saved = await supabaseRest('products?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: [row]
      });
      const item = Array.isArray(saved) && saved[0] ? rowToProduct(saved[0]) : rowToProduct(row);
      return res.status(200).json({ success: true, product: item });
    }

    if (req.method === 'DELETE') {
      const id = req.query && req.query.id;
      if (!id) return res.status(400).json({ error: 'ID da peça é obrigatório.' });
      await supabaseRest(`products?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: 'Método não permitido.' });
  } catch (err) {
    console.error('[API /api/products] Erro:', err);
    return res.status(err.statusCode || 500).json({ error: err.message || 'Erro interno.' });
  }
};
