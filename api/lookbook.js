const { getConfig, setCors, readJsonBody, supabaseRest } = require('./_supabase');

function rowToLook(r) {
  return {
    id: r.id,
    title: r.title,
    subtitle: r.subtitle || '',
    image: r.image || '',
    items: Array.isArray(r.items) ? r.items : []
  };
}

function lookToRow(l) {
  return {
    id: l.id || `look-${Date.now()}`,
    title: (l.title || '').trim(),
    subtitle: l.subtitle || '',
    image: l.image || '',
    items: Array.isArray(l.items) ? l.items : [],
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
      const rows = await supabaseRest('lookbook?select=*&order=display_order.asc,created_at.desc');
      return res.status(200).json(Array.isArray(rows) ? rows.map(rowToLook) : []);
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      if (!body || !body.title) {
        return res.status(400).json({ error: 'Título do ensaio é obrigatório.' });
      }
      const row = lookToRow(body);
      const saved = await supabaseRest('lookbook?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: [row]
      });
      const item = Array.isArray(saved) && saved[0] ? rowToLook(saved[0]) : rowToLook(row);
      return res.status(200).json({ success: true, look: item });
    }

    if (req.method === 'DELETE') {
      const id = req.query && req.query.id;
      if (!id) return res.status(400).json({ error: 'ID do ensaio é obrigatório.' });
      await supabaseRest(`lookbook?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: 'Método não permitido.' });
  } catch (err) {
    console.error('[API /api/lookbook] Erro:', err);
    return res.status(err.statusCode || 500).json({ error: err.message || 'Erro interno.' });
  }
};
