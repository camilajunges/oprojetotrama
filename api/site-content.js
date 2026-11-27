const { getConfig, setCors, readJsonBody, supabaseRest } = require('./_supabase');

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
      const rows = await supabaseRest('site_content?id=eq.main&select=content');
      const content = Array.isArray(rows) && rows[0] ? rows[0].content : null;
      return res.status(200).json({ content });
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      if (!body || typeof body !== 'object') {
        return res.status(400).json({ error: 'Conteúdo inválido.' });
      }
      await supabaseRest('site_content?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: [{ id: 'main', content: body, updated_at: new Date().toISOString() }]
      });
      return res.status(200).json({ success: true, content: body });
    }

    return res.status(405).json({ error: 'Método não permitido.' });
  } catch (err) {
    console.error('[API /api/site-content] Erro:', err);
    return res.status(err.statusCode || 500).json({ error: err.message || 'Erro interno.' });
  }
};
