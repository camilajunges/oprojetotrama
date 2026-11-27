const { setCors, supabaseRest } = require('../_supabase');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();

  const id = req.query && req.query.id;
  if (!id) {
    return res.status(400).json({ error: 'ID do ensaio é obrigatório.' });
  }

  try {
    if (req.method === 'DELETE') {
      await supabaseRest(`lookbook?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
      return res.status(200).json({ success: true });
    }
    return res.status(405).json({ error: 'Método não permitido.' });
  } catch (err) {
    console.error('[API /api/lookbook/[id]] Erro:', err);
    return res.status(err.statusCode || 500).json({ error: err.message || 'Erro interno.' });
  }
};
