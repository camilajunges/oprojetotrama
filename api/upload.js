const { setCors, readJsonBody, uploadImageToSupabase } = require('./_supabase');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido. Use POST.' });
  }

  try {
    const body = await readJsonBody(req);
    if (!body || !body.dataUrl) {
      return res.status(400).json({ error: 'Campo dataUrl é obrigatório.' });
    }

    const result = await uploadImageToSupabase(
      body.dataUrl,
      body.folder || 'uploads',
      body.filename || ''
    );

    return res.status(200).json({
      success: true,
      url: result.url,
      path: result.path
    });
  } catch (err) {
    console.error('[API /api/upload] Erro:', err);
    return res.status(err.statusCode || 500).json({
      error: err.message || 'Erro ao fazer upload da imagem.'
    });
  }
};
