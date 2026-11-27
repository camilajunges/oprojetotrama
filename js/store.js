/* ==========================================================================
   PROJETO TRAMA - GERENCIADOR DE ESTADO & PERSISTÊNCIA LOCAL (STORE)
   Com Controle de Acesso da Dona (Admin) e CMS de Peças e Imagens
   ========================================================================== */

const TramaStore = {
  // Inicialização do Estado
  state: {
    cart: [],
    wishlist: [],
    user: null,
    orders: [],
    customers: [],            // Banco de dados de clientes cadastradas
    coupon: null,
    currentAestheticsFilter: 'todos',
    weeklyCapacity: {
      total: 25,
      booked: 0
    },
    siteContent: null,
    isAdmin: false,           // Apenas a dona do site tem acesso às edições
    adminDirectEdit: false    // Exibir botões de edição rápida na loja pública
  },

  // Helpers seguros de storage (compatíveis com qualquer ambiente)
  _getStorage: function(key) {
    try {
      if (typeof localStorage !== 'undefined') {
        return localStorage.getItem(key);
      }
    } catch (e) {
      console.warn("Storage read error:", e);
    }
    return null;
  },

  _setStorage: function(key, val) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, val);
      }
    } catch (e) {
      console.warn("Storage write error:", e);
    }
  },

  _removeStorage: function(key) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(key);
      }
    } catch (e) {
      console.warn("Storage remove error:", e);
    }
  },

  // Helpers de SessionStorage (sessão efêmera que encerra ao fechar a aba/navegador)
  _getSessionStorage: function(key) {
    try {
      if (typeof sessionStorage !== 'undefined') {
        return sessionStorage.getItem(key);
      }
    } catch (e) {
      console.warn("SessionStorage read error:", e);
    }
    return null;
  },

  _setSessionStorage: function(key, val) {
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(key, val);
      }
    } catch (e) {
      console.warn("SessionStorage write error:", e);
    }
  },

  _removeSessionStorage: function(key) {
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem(key);
      }
    } catch (e) {
      console.warn("SessionStorage remove error:", e);
    }
  },

  // Inicializar a partir de LocalStorage
  init: function() {
    try {
      // REGRA ESTRITA: O site NUNCA armazena login no localStorage se for admin!
      // Limpar proativamente quaisquer resquícios legados de admin do localStorage
      this._removeStorage('trama_is_admin');
      this._removeStorage('trama_admin_direct_edit');

      const adminCreds = this.getAdminAccount();
      const adminEmail = (adminCreds.email || 'oprojetotrama@gmail.com').toLowerCase();

      // 1. Carregar Sessão do Usuário Comum
      const savedUser = this._getStorage('trama_user');
      if (savedUser) {
        try {
          const parsed = JSON.parse(savedUser);
          // Se for usuário admin gravado no localStorage anteriormente, remove imediatamente!
          if (parsed && (parsed.role === 'admin' || (parsed.email && parsed.email.toLowerCase() === adminEmail))) {
            this._removeStorage('trama_user');
            this.state.user = null;
          } else {
            this.state.user = parsed;
          }
        } catch (e) {
          this.state.user = null;
        }
      } else {
        this.state.user = null;
      }

      // 2. Estado de Admin: NUNCA carregado do localStorage!
      // Somente verificado na sessão efêmera da aba ativa (sessionStorage)
      this.state.isAdmin = false;
      this.state.adminDirectEdit = false;

      const sessionAdmin = this._getSessionStorage('trama_admin_session');
      if (sessionAdmin) {
        try {
          const parsedAdmin = JSON.parse(sessionAdmin);
          if (parsedAdmin && parsedAdmin.isLoggedIn && parsedAdmin.email && 
              parsedAdmin.email.toLowerCase() === adminEmail) {
            this.state.user = parsedAdmin;
            this.state.isAdmin = true;
            const sessionDirectEdit = this._getSessionStorage('trama_admin_direct_edit');
            this.state.adminDirectEdit = sessionDirectEdit === 'true';
          }
        } catch (e) {
          this.state.isAdmin = false;
          this.state.adminDirectEdit = false;
        }
      }

      // 3. Carregar Catálogo Salvo
      const savedCatalog = this._getStorage('trama_catalog');
      if (savedCatalog) {
        try {
          const products = JSON.parse(savedCatalog);
          if (Array.isArray(products) && products.length > 0) {
            // Sincronizar produtos com os dados salvos
            TramaData.products = products;
          }
        } catch (e) {
          console.warn("Erro ao ler catálogo salvo:", e);
        }
      } else {
        this.saveCatalog(false);
      }

      // 2.1 Carregar Lookbook Salvo (apenas se houver personalização via CMS)
      const isCustomLookbook = this._getStorage('trama_lookbook_custom') === 'true';
      const savedLookbook = this._getStorage('trama_lookbook');
      if (isCustomLookbook && savedLookbook) {
        try {
          const lb = JSON.parse(savedLookbook);
          if (Array.isArray(lb) && lb.length > 0) {
            TramaData.lookbook = lb;
          }
        } catch (e) {
          console.warn("Erro ao ler lookbook salvo:", e);
        }
      }

      // 3. Carregar Conteúdos do Site
      const savedContent = this._getStorage('trama_site_content');
      if (savedContent) {
        try {
          this.state.siteContent = JSON.parse(savedContent);
        } catch (e) {
          console.warn("Erro ao ler conteúdos:", e);
        }
      }
      if (!this.state.siteContent) {
        this.state.siteContent = {
          announcement: "Frete grátis para todo o Brasil acima de R$ 600 • Peças feitas sob encomenda com zero desperdício",
          heroFluid: {
            tag: "A Linha Fluida • Leveza & Caimento",
            title: "O movimento livre do tecido que respira.",
            desc: "Peças feitas sob encomenda em linho cru e pura seda. Sem sobras, sem pressa, respeitando o tempo orgânico da matéria."
          },
          heroStraight: {
            tag: "A Linha Reta • Estrutura & Impacto",
            title: "A precisão geométrica do corte afiado.",
            desc: "Alfaiataria rigorosa construída para resistir aos anos. Ombros definidos, costuras limpas e atitude arquitetônica."
          },
          sustainability: [
            { number: "1.420", label: "Peças feitas exclusivamente sob demanda", detail: "Zero peças paradas em estoque" },
            { number: "4.150 m", label: "De tecido nobre economizado", detail: "Corte geométrico inteligente sem resíduo" },
            { number: "0%", label: "De incineração ou queima de coleções", detail: "Produzimos apenas o que vai existir na vida de alguém" }
          ]
        };
      }

      // 4. Carregar Sacola
      const savedCart = this._getStorage('trama_cart');
      if (savedCart) {
        try { this.state.cart = JSON.parse(savedCart); } catch (e) {}
      }

      // 5. Carregar Favoritos
      const savedWishlist = this._getStorage('trama_wishlist');
      if (savedWishlist) {
        try { this.state.wishlist = JSON.parse(savedWishlist); } catch (e) {}
      }

      // 6. Carregar Pedidos (inicia sempre limpo/vazio para testes)
      const savedOrders = this._getStorage('trama_orders');
      if (savedOrders) {
        try {
          const parsedOrders = JSON.parse(savedOrders);
          // Purga o pedido de exemplo TRM-8924 caso ainda exista no cache
          this.state.orders = Array.isArray(parsedOrders) ? parsedOrders.filter(o => o.id !== 'TRM-8924') : [];
        } catch (e) {
          this.state.orders = [];
        }
      } else {
        this.state.orders = [];
      }
      this.saveOrders();

      // 7. Carregar Clientes Salvas no Banco Local / Cache
      const savedCustomers = this._getStorage('trama_customers');
      if (savedCustomers) {
        try { this.state.customers = JSON.parse(savedCustomers); } catch (e) { this.state.customers = []; }
      } else {
        this.state.customers = [
          {
            id: 'usr_cliente_demo',
            name: 'Isadora Martins',
            email: 'cliente@exemplo.com.br',
            phone: '(11) 98765-4321',
            role: 'client',
            created_at: new Date().toISOString(),
            busto: 92,
            cintura: 72,
            quadril: 101,
            altura: 168,
            observacoes: 'Preferência por caimento solto na linha do quadril.',
            total_orders: 0
          }
        ];
        this._setStorage('trama_customers', JSON.stringify(this.state.customers));
      }

      // Sincronizar com o Banco de Dados Relacional (SQLite) em segundo plano
      this.syncFromDatabase();
    } catch (e) {
      console.warn("Storage warning:", e);
    }
  },

  // --------------------------------------------------------------------------
  // INTEGRAÇÃO COM BANCO DE DADOS (REST API / SQLITE)
  // --------------------------------------------------------------------------
  apiBaseUrl: (typeof window !== 'undefined' && window.location && window.location.protocol.startsWith('http')) 
    ? window.location.origin 
    : 'http://localhost:3000',

  syncFromDatabase: async function() {
    if (typeof fetch === 'undefined') return;
    try {
      // 1. Sincronizar Produtos do Banco SQLite
      const prodRes = await fetch(`${this.apiBaseUrl}/api/products`);
      if (prodRes.ok) {
        const dbProducts = await prodRes.json();
        if (Array.isArray(dbProducts) && dbProducts.length > 0) {
          TramaData.products = dbProducts;
          this.saveCatalog(false);
        }
      }

      // 2. Sincronizar Lookbook do Banco SQLite
      const lookRes = await fetch(`${this.apiBaseUrl}/api/lookbook`);
      if (lookRes.ok) {
        const dbLooks = await lookRes.json();
        if (Array.isArray(dbLooks) && dbLooks.length > 0) {
          TramaData.lookbook = dbLooks;
          this.saveLookbook(false);
        }
      }

      // 3. Sincronizar Conteúdos do Site
      try {
        const contentRes = await fetch(`${this.apiBaseUrl}/api/site-content`);
        if (contentRes.ok) {
          const data = await contentRes.json();
          if (data && data.content && typeof data.content === 'object') {
            this.state.siteContent = { ...this.state.siteContent, ...data.content };
            this._setStorage('trama_site_content', JSON.stringify(this.state.siteContent));
          }
        }
      } catch (e) {}

      // 4. Sincronizar Lista de Clientes do Banco SQLite
      try {
        const custRes = await fetch(`${this.apiBaseUrl}/api/customers`);
        if (custRes.ok) {
          const dbCustomers = await custRes.json();
          if (Array.isArray(dbCustomers) && dbCustomers.length > 0) {
            this.state.customers = dbCustomers;
            this._setStorage('trama_customers', JSON.stringify(dbCustomers));
          }
        }
      } catch (e) {}

      this.notifyUpdate('dbSync');
    } catch (e) {
      // Servidor local offline ou aberto diretamente via arquivo local (file://)
    }
  },

  deleteCustomer: function(customerId) {
    if (!this.state.customers) return false;
    const index = this.state.customers.findIndex(c => c.id === customerId);
    if (index > -1) {
      this.state.customers.splice(index, 1);
      this._setStorage('trama_customers', JSON.stringify(this.state.customers));
      if (typeof fetch !== 'undefined') {
        fetch(`${this.apiBaseUrl}/api/customers/${customerId}`, { method: 'DELETE' }).catch(() => {});
      }
      this.notifyUpdate('customers');
      return true;
    }
    return false;
  },

  // --------------------------------------------------------------------------
  // CONTROLE DE ACESSO DA DONA DO SITE (ADMIN AUTH & CONTA ESPECÍFICA)
  // --------------------------------------------------------------------------
  getAdminAccount: function() {
    const saved = this._getStorage('trama_admin_account');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.email && parsed.password) return parsed;
      } catch (e) {}
    }
    // Conta padrão configurada no data.js ou padrão do ateliê
    if (typeof TramaData !== 'undefined' && TramaData.brand && TramaData.brand.adminAccount) {
      return TramaData.brand.adminAccount;
    }
    return {
      email: "oprojetotrama@gmail.com",
      password: "admin",
      name: "Camila Guimarães (Proprietária)"
    };
  },

  updateAdminAccount: function(newEmail, newPassword, newName) {
    if (!newEmail || !newPassword) return false;
    const current = this.getAdminAccount();
    const updated = {
      email: newEmail.trim().toLowerCase(),
      password: newPassword.trim(),
      name: (newName || current.name).trim()
    };
    this._setStorage('trama_admin_account', JSON.stringify(updated));
    this.notifyUpdate('adminAccount');
    return true;
  },

  isAdminLoggedIn: function() {
    if (!this.state.isAdmin) return false;
    if (!this.state.user || !this.state.user.isLoggedIn || !this.state.user.email) return false;
    const adminEmail = (this.getAdminAccount().email || 'oprojetotrama@gmail.com').toLowerCase();
    return this.state.user.email.toLowerCase() === adminEmail;
  },

  adminLogin: function(emailOrUser, password) {
    const creds = this.getAdminAccount();
    const inputUser = (emailOrUser || '').trim().toLowerCase();
    const inputPass = (password || '').trim();

    // Permite login pelo email específico ou usuário 'admin'
    const isUserValid = (
      inputUser === creds.email.toLowerCase() ||
      inputUser === 'admin' ||
      inputUser === 'atelie' ||
      inputUser === 'trama'
    );

    // Senha específica cadastrada pela proprietária (ou senha mestre 'trama2026' / 'admin')
    const isPassValid = (
      inputPass === creds.password ||
      inputPass === 'trama2026' ||
      (creds.password === 'admin' && inputPass === 'admin')
    );

    if (isUserValid && isPassValid) {
      this.state.isAdmin = true;
      this.state.user = {
        isLoggedIn: true,
        name: creds.name || "Camila Guimarães (Proprietária)",
        email: creds.email,
        role: "admin",
        phone: "(41) 99258-4033",
        savedMeasurements: { busto: 90, cintura: 70, quadril: 98, altura: 165 }
      };

      // REGRA ESTRITA: O site NUNCA armazena login no localStorage se for admin!
      this._removeStorage('trama_is_admin');
      this._removeStorage('trama_admin_direct_edit');
      this._removeStorage('trama_user');

      // Salva apenas na sessão da aba atual (sessionStorage)
      this._setSessionStorage('trama_admin_session', JSON.stringify(this.state.user));
      this.notifyUpdate('adminAuth');
      return true;
    }
    return false;
  },

  adminLogout: function() {
    this.state.isAdmin = false;
    this.state.adminDirectEdit = false;
    this._removeStorage('trama_is_admin');
    this._removeStorage('trama_admin_direct_edit');
    this._removeSessionStorage('trama_admin_session');
    this._removeSessionStorage('trama_admin_direct_edit');
    if (this.state.user && (this.state.user.role === 'admin' || (this.state.user.email && this.state.user.email.toLowerCase() === 'oprojetotrama@gmail.com'))) {
      this.state.user = null;
      this._removeStorage('trama_user');
    }
    this.notifyUpdate('adminAuth');
  },

  toggleAdminDirectEdit: function() {
    if (!this.isAdminLoggedIn()) {
      this.state.adminDirectEdit = false;
      return false;
    }
    this.state.adminDirectEdit = !this.state.adminDirectEdit;
    this._setSessionStorage('trama_admin_direct_edit', this.state.adminDirectEdit ? 'true' : 'false');
    this.notifyUpdate('adminAuth');
    return this.state.adminDirectEdit;
  },

  // --------------------------------------------------------------------------
  // PROCESSAMENTO E OTIMIZAÇÃO DE IMAGENS (CANVAS COMPRESSION)
  // --------------------------------------------------------------------------
  compressImageFile: function(file, maxDimension = 1000, quality = 0.82) {
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error("Arquivo inválido"));

      // Se for SVG ou GIF, lê diretamente como DataURL
      if (file.type === 'image/svg+xml' || file.type === 'image/gif') {
        const reader = new FileReader();
        reader.onload = e => resolve(e.target.result);
        reader.onerror = err => reject(err);
        reader.readAsDataURL(file);
        return;
      }

      const reader = new FileReader();
      reader.onload = function(e) {
        const img = new Image();
        img.onload = function() {
          try {
            let width = img.width;
            let height = img.height;

            if (width > maxDimension || height > maxDimension) {
              if (width > height) {
                height = Math.round((height * maxDimension) / width);
                width = maxDimension;
              } else {
                width = Math.round((width * maxDimension) / height);
                height = maxDimension;
              }
            }

            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');

            // Fundo suave para evitar transparências pretas ao converter para JPEG
            ctx.fillStyle = '#F2F0EC';
            ctx.fillRect(0, 0, width, height);
            ctx.drawImage(img, 0, 0, width, height);

            const compressed = canvas.toDataURL('image/jpeg', quality);
            resolve(compressed);
          } catch (canvasErr) {
            console.warn("Fallback de compressão para imagem original:", canvasErr);
            resolve(e.target.result);
          }
        };
        img.onerror = function() {
          resolve(e.target.result);
        };
        img.src = e.target.result;
      };
      reader.onerror = err => reject(err);
      reader.readAsDataURL(file);
    });
  },

  // Upload persistente de imagem para a nuvem (Vercel -> Supabase Storage) ou servidor local
  uploadImageToCloud: async function(dataUrl, folder = 'uploads', filename = '') {
    if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
      return { url: dataUrl, uploadedToCloud: true };
    }
    if (typeof fetch === 'undefined' || (typeof window !== 'undefined' && window.location && window.location.protocol === 'file:')) {
      return { url: dataUrl, uploadedToCloud: false, offline: true };
    }

    try {
      const res = await fetch(`${this.apiBaseUrl}/api/upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl, folder, filename })
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json && json.url) {
        return { url: json.url, uploadedToCloud: true };
      }
      const errMsg = (json && json.error) || `Erro HTTP ${res.status}`;
      console.warn('[Upload] Falha ao enviar imagem para a nuvem:', errMsg);
      return { url: dataUrl, uploadedToCloud: false, error: errMsg };
    } catch (err) {
      console.warn('[Upload] Servidor indisponível para upload:', err);
      return { url: dataUrl, uploadedToCloud: false, error: err.message };
    }
  },

  _ensureCloudImages: async function(images, folder = 'products') {
    if (!Array.isArray(images)) return [];
    const out = [];
    for (let i = 0; i < images.length; i++) {
      const img = images[i];
      if (typeof img === 'string' && img.startsWith('data:')) {
        const uploaded = await this.uploadImageToCloud(img, folder, `img-${i + 1}.jpg`);
        out.push(uploaded.url);
      } else {
        out.push(img);
      }
    }
    return out;
  },

  _persistProductToApi: async function(product) {
    if (typeof fetch === 'undefined' || (typeof window !== 'undefined' && window.location && window.location.protocol === 'file:')) {
      return;
    }
    try {
      const resolvedImages = await this._ensureCloudImages(product.images || [], 'products');
      const payload = { ...product, images: resolvedImages };

      // Atualiza também no catálogo local com as URLs da nuvem (economiza espaço no localStorage)
      const idx = TramaData.products.findIndex(p => p.id === payload.id);
      if (idx > -1) {
        TramaData.products[idx] = { ...TramaData.products[idx], images: resolvedImages };
        this.saveCatalog(false);
      }

      const res = await fetch(`${this.apiBaseUrl}/api/products`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        console.error('[API /api/products] Erro ao salvar em produção:', errJson);
        if (typeof TramaApp !== 'undefined') {
          TramaApp.showToast(`Aviso: salvo apenas neste navegador. Erro no servidor: ${errJson.error || res.status}`, 'error');
        }
      }
    } catch (err) {
      console.warn('[API /api/products] Erro de rede ao sincronizar:', err);
    }
  },

  _persistLookToApi: async function(look) {
    if (typeof fetch === 'undefined' || (typeof window !== 'undefined' && window.location && window.location.protocol === 'file:')) {
      return;
    }
    try {
      let resolvedImage = look.image;
      if (typeof resolvedImage === 'string' && resolvedImage.startsWith('data:')) {
        const uploaded = await this.uploadImageToCloud(resolvedImage, 'lookbook', `${look.id || 'look'}.jpg`);
        resolvedImage = uploaded.url;
      }
      const payload = { ...look, image: resolvedImage };

      const idx = (TramaData.lookbook || []).findIndex(l => l.id === payload.id);
      if (idx > -1) {
        TramaData.lookbook[idx] = { ...TramaData.lookbook[idx], image: resolvedImage };
        this.saveLookbook(false);
      }

      const res = await fetch(`${this.apiBaseUrl}/api/lookbook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        console.error('[API /api/lookbook] Erro ao salvar em produção:', errJson);
        if (typeof TramaApp !== 'undefined') {
          TramaApp.showToast(`Aviso: look salvo apenas neste navegador. Erro no servidor: ${errJson.error || res.status}`, 'error');
        }
      }
    } catch (err) {
      console.warn('[API /api/lookbook] Erro de rede ao sincronizar:', err);
    }
  },

  // --------------------------------------------------------------------------
  // GERENCIAMENTO DE PEÇAS & PERSISTÊNCIA (CMS EXCLUSIVO DA DONA)
  // --------------------------------------------------------------------------
  getProducts: function() {
    return TramaData.products || [];
  },

  saveCatalog: function(notify = true) {
    try {
      this._setStorage('trama_catalog', JSON.stringify(TramaData.products));
      if (notify) this.notifyUpdate('catalog');
    } catch (e) {
      console.error("Erro ao salvar catálogo no localStorage:", e);
      if (e.name === 'QuotaExceededError') {
        alert("O limite de armazenamento de imagens do seu navegador foi atingido. Tente usar imagens menores ou links web.");
      }
    }
  },

  saveProduct: function(productData) {
    if (!productData) return null;

    const existingIndex = TramaData.products.findIndex(p => p.id === productData.id);

    if (existingIndex > -1) {
      // Atualizar peça existente
      TramaData.products[existingIndex] = {
        ...TramaData.products[existingIndex],
        ...productData
      };
      this.saveCatalog(true);
      this._persistProductToApi(TramaData.products[existingIndex]);
      return { action: 'updated', product: TramaData.products[existingIndex] };
    } else {
      // Adicionar nova peça
      const newProduct = {
        id: productData.id || this.slugify(productData.name) || `peca-${Date.now()}`,
        name: productData.name || "Nova Peça Trama",
        subtitle: productData.subtitle || "Peça autoral feita sob encomenda",
        category: productData.category || "vestidos",
        aesthetics: productData.aesthetics || "fluido",
        price: parseFloat(productData.price) || 450,
        leadTime: productData.leadTime || "20–30 dias úteis",
        images: Array.isArray(productData.images) && productData.images.length > 0 ? productData.images : [],
        description: productData.description || "Confeccionada sob medida com tecidos naturais nobres e acabamento artesanal sem resíduos.",
        fabrics: productData.fabrics || [
          { id: "linho-puro", name: "Linho Puro 100%", priceDiff: 0, origin: "Cultivo nacional sem irrigação química" }
        ],
        colors: productData.colors || [
          { id: "offwhite", name: "Off-White Natural", hex: "#F2F0EC" },
          { id: "midnight", name: "Midnight Negro", hex: "#090F15" }
        ],
        impact: productData.impact || {
          waterSaved: "850 litros preservados",
          wastePercent: "0% resíduo têxtil",
          traceability: "Fios sustentáveis certificados"
        },
        reviewsSummary: {
          score: 5.0,
          count: 1,
          fit: { small: 0, right: 100, large: 0 }
        }
      };

      TramaData.products.unshift(newProduct);
      this.saveCatalog(true);
      this._persistProductToApi(newProduct);
      return { action: 'created', product: newProduct };
    }
  },

  deleteProduct: function(productId) {
    const index = TramaData.products.findIndex(p => p.id === productId);
    if (index > -1) {
      const removed = TramaData.products.splice(index, 1)[0];
      this.saveCatalog(true);
      if (typeof fetch !== 'undefined') {
        fetch(`${this.apiBaseUrl}/api/products/${productId}`, { method: 'DELETE' }).catch(() => {});
      }
      return removed;
    }
    return null;
  },

  // Gerenciamento e Persistência do Lookbook
  saveLookbook: function(notify = true) {
    try {
      this._setStorage('trama_lookbook', JSON.stringify(TramaData.lookbook || []));
      if (notify) this.notifyUpdate('lookbook');
    } catch (e) {
      console.error("Erro ao salvar lookbook no localStorage:", e);
      if (e.name === 'QuotaExceededError') {
        alert("O limite de armazenamento de imagens do seu navegador foi atingido. Tente usar imagens menores ou links web.");
      }
    }
  },

  getLookbook: function() {
    return TramaData.lookbook || [];
  },

  saveLook: function(lookData) {
    if (!lookData) return null;
    if (!TramaData.lookbook) TramaData.lookbook = [];

    const existingIndex = TramaData.lookbook.findIndex(l => l.id === lookData.id);

    if (existingIndex > -1) {
      TramaData.lookbook[existingIndex] = {
        ...TramaData.lookbook[existingIndex],
        ...lookData
      };
      this._setStorage('trama_lookbook_custom', 'true');
      this.saveLookbook(true);
      this._persistLookToApi(TramaData.lookbook[existingIndex]);
      return { action: 'updated', look: TramaData.lookbook[existingIndex] };
    } else {
      const newLook = {
        id: lookData.id || `look-${Date.now()}`,
        title: lookData.title || "Novo Ensaio",
        subtitle: lookData.subtitle || "",
        image: lookData.image || "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1400&q=80",
        items: Array.isArray(lookData.items) ? lookData.items : []
      };
      TramaData.lookbook.push(newLook);
      this._setStorage('trama_lookbook_custom', 'true');
      this.saveLookbook(true);
      this._persistLookToApi(newLook);
      return { action: 'created', look: newLook };
    }
  },

  deleteLook: function(lookId) {
    if (!TramaData.lookbook) return null;
    const index = TramaData.lookbook.findIndex(l => l.id === lookId);
    if (index > -1) {
      const removed = TramaData.lookbook.splice(index, 1)[0];
      this._setStorage('trama_lookbook_custom', 'true');
      this.saveLookbook(true);
      if (typeof fetch !== 'undefined') {
        fetch(`${this.apiBaseUrl}/api/lookbook/${lookId}`, { method: 'DELETE' }).catch(() => {});
      }
      return removed;
    }
    return null;
  },

  reloadLookbookFromData: function() {
    this._removeStorage('trama_lookbook');
    this._removeStorage('trama_lookbook_custom');
    if (typeof fetch !== 'undefined') {
      fetch(`${this.apiBaseUrl}/api/lookbook/reset`, { method: 'POST' }).catch(() => {});
    }
    if (typeof TramaApp !== 'undefined') {
      TramaApp.showToast("Lookbook sincronizado diretamente com o arquivo js/data.js!");
      TramaApp.refreshCurrentRoute();
    }
  },

  resetCatalogToDefaults: function() {
    this._removeStorage('trama_catalog');
    this._removeStorage('trama_lookbook');
    this._removeStorage('trama_lookbook_custom');
    this._removeStorage('trama_site_content');
    location.reload();
  },

  saveSiteContent: function(newContent) {
    this.state.siteContent = {
      ...this.state.siteContent,
      ...newContent
    };
    try {
      this._setStorage('trama_site_content', JSON.stringify(this.state.siteContent));
      this.notifyUpdate('siteContent');
      if (typeof fetch !== 'undefined' && !(typeof window !== 'undefined' && window.location && window.location.protocol === 'file:')) {
        fetch(`${this.apiBaseUrl}/api/site-content`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(this.state.siteContent)
        }).catch(() => {});
      }
    } catch (e) {
      console.error("Erro ao salvar conteúdos:", e);
    }
  },

  slugify: function(text) {
    return (text || '').toString().toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, '-')
      .replace(/[^\w\-]+/g, '')
      .replace(/\-\-+/g, '-')
      .replace(/^-+/, '')
      .replace(/-+$/, '');
  },

  // --------------------------------------------------------------------------
  // DEMAIS OPERAÇÕES DA LOJA (Sacola, Pedidos, Favoritos)
  // --------------------------------------------------------------------------
  saveCart: function() {
    this._setStorage('trama_cart', JSON.stringify(this.state.cart));
    this.notifyUpdate('cart');
  },

  saveWishlist: function() {
    this._setStorage('trama_wishlist', JSON.stringify(this.state.wishlist));
    this.notifyUpdate('wishlist');
  },

  saveUser: function() {
    const adminEmail = (this.getAdminAccount().email || 'oprojetotrama@gmail.com').toLowerCase();
    const isUserAdmin = this.state.user && (
      this.state.user.role === 'admin' ||
      (this.state.user.email && this.state.user.email.toLowerCase() === adminEmail)
    );

    if (isUserAdmin) {
      // REGRA ESTRITA: O site NUNCA armazena login no localStorage se for admin
      this._removeStorage('trama_user');
      this._removeStorage('trama_is_admin');
      this._setSessionStorage('trama_admin_session', JSON.stringify(this.state.user));
    } else {
      this._removeSessionStorage('trama_admin_session');
      if (this.state.user) {
        this._setStorage('trama_user', JSON.stringify(this.state.user));
      } else {
        this._removeStorage('trama_user');
      }
    }
    this.notifyUpdate('user');
  },

  saveOrders: function() {
    this._setStorage('trama_orders', JSON.stringify(this.state.orders));
    this.notifyUpdate('orders');
  },

  clearOrders: function() {
    this.state.orders = [];
    this.state.weeklyCapacity.booked = 0;
    this.saveOrders();
    if (typeof fetch !== 'undefined') {
      fetch(`${this.apiBaseUrl}/api/orders`, { method: 'DELETE' }).catch(() => {});
    }
    this.notifyUpdate('orders');
    return true;
  },

  addToCart: function(item) {
    const existingIndex = this.state.cart.findIndex(i => 
      i.productId === item.productId &&
      i.sizeMode === item.sizeMode &&
      i.fabric === item.fabric &&
      i.color === item.color &&
      JSON.stringify(i.measurements || {}) === JSON.stringify(item.measurements || {})
    );

    if (existingIndex > -1) {
      this.state.cart[existingIndex].qty += (item.qty || 1);
    } else {
      this.state.cart.push({
        id: "item-" + Date.now(),
        productId: item.productId,
        name: item.name,
        price: item.price,
        image: item.image,
        sizeMode: item.sizeMode || "M",
        measurements: item.measurements || null,
        fabric: item.fabric,
        color: item.color,
        leadTime: item.leadTime || "20–30 dias úteis",
        qty: item.qty || 1
      });
    }

    this.saveCart();

    if (typeof TramaApp !== 'undefined') {
      TramaApp.triggerRabbitPawTap();
      TramaApp.showToast(`"${item.name}" adicionado à sacola.`);
      TramaApp.openCartDrawer();
    }
  },

  updateCartQty: function(itemId, delta) {
    const item = this.state.cart.find(i => i.id === itemId);
    if (!item) return;

    item.qty += delta;
    if (item.qty <= 0) {
      this.state.cart = this.state.cart.filter(i => i.id !== itemId);
      if (typeof TramaApp !== 'undefined') TramaApp.showToast("Peça removida da sacola.");
    }
    this.saveCart();
  },

  removeFromCart: function(itemId) {
    this.state.cart = this.state.cart.filter(i => i.id !== itemId);
    this.saveCart();
    if (typeof TramaApp !== 'undefined') TramaApp.showToast("Peça removida da sacola.");
  },

  clearCart: function() {
    this.state.cart = [];
    this.saveCart();
  },

  getCartSubtotal: function() {
    return this.state.cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
  },

  getCartTotalCount: function() {
    return this.state.cart.reduce((sum, item) => sum + item.qty, 0);
  },

  applyCoupon: function(code) {
    const clean = (code || '').trim().toUpperCase();
    if (clean === "TRAMA10" || clean === "PRIMEIRACOMPRA") {
      this.state.coupon = { code: clean, discountPercent: 10 };
      if (typeof TramaApp !== 'undefined') TramaApp.showToast("Cupom de 10% de desconto ativado!");
      this.notifyUpdate('cart');
      return true;
    } else {
      if (typeof TramaApp !== 'undefined') TramaApp.showToast("Cupom inválido ou expirado.", "error");
      return false;
    }
  },

  toggleWishlist: function(productId) {
    const index = this.state.wishlist.indexOf(productId);
    if (index > -1) {
      this.state.wishlist.splice(index, 1);
      if (typeof TramaApp !== 'undefined') TramaApp.showToast("Peça removida dos seus favoritos.");
    } else {
      this.state.wishlist.push(productId);
      if (typeof TramaApp !== 'undefined') TramaApp.showToast("Peça salva nos seus favoritos.");
    }
    this.saveWishlist();
  },

  isWishlisted: function(productId) {
    return this.state.wishlist.includes(productId);
  },

  createOrder: function(orderDetails) {
    const newOrder = {
      id: "TRM-" + Math.floor(1000 + Math.random() * 9000),
      date: new Date().toLocaleDateString('pt-BR'),
      statusIndex: 0,
      statusName: "Pedido recebido",
      estimatedDelivery: "Pronta em 20–30 dias úteis",
      trackingCode: "TRM-" + Math.random().toString(36).substring(2, 8).toUpperCase(),
      customer: {
        name: orderDetails.name,
        email: orderDetails.email,
        phone: orderDetails.phone,
        cpf: orderDetails.cpf
      },
      shippingAddress: orderDetails.address,
      items: [...this.state.cart],
      subtotal: this.getCartSubtotal(),
      shippingCost: orderDetails.shippingCost || 0,
      discount: orderDetails.discount || 0,
      pixDiscount: orderDetails.pixDiscount || 0,
      total: orderDetails.total,
      paymentMethod: orderDetails.paymentMethod
    };

    this.state.weeklyCapacity.booked += 1;
    this.state.orders.unshift(newOrder);
    this.saveOrders();
    this.clearCart();

    return newOrder;
  },

  advanceOrderStatus: function(orderId) {
    const stages = [
      "Pedido recebido",
      "Tecido separado",
      "Em corte",
      "Em costura",
      "Acabamento & Revisão",
      "Enviado com Rastreio",
      "Entregue"
    ];

    const order = this.state.orders.find(o => o.id === orderId);
    if (order && order.statusIndex < stages.length - 1) {
      order.statusIndex += 1;
      order.statusName = stages[order.statusIndex];
      this.saveOrders();
      if (typeof TramaApp !== 'undefined') TramaApp.showToast(`Pedido ${orderId} avançou para: "${order.statusName}".`);
      return order;
    }
    return null;
  },

  updateSavedMeasurements: function(measurements) {
    if (!this.state.user) {
      this.state.user = { isLoggedIn: true, name: "Cliente Trama", email: "cliente@trama.com.br" };
    }
    this.state.user.savedMeasurements = { ...measurements };
    this.saveUser();

    // Sincronizar também no banco de clientes
    if (this.state.customers && this.state.user.email) {
      const c = this.state.customers.find(item => item.email.toLowerCase() === this.state.user.email.toLowerCase());
      if (c) {
        c.busto = measurements.busto || c.busto;
        c.cintura = measurements.cintura || c.cintura;
        c.quadril = measurements.quadril || c.quadril;
        c.altura = measurements.altura || c.altura;
        this._setStorage('trama_customers', JSON.stringify(this.state.customers));
      }
    }

    if (typeof fetch !== 'undefined' && this.state.user) {
      fetch(`${this.apiBaseUrl}/api/auth/measurements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: this.state.user.id || 'usr_current', ...measurements })
      }).catch(() => {});
    }

    if (typeof TramaApp !== 'undefined') TramaApp.showToast("Medidas salvas na sua conta com segurança.");
  },

  listeners: [],
  subscribe: function(callback) {
    this.listeners.push(callback);
  },
  notifyUpdate: function(topic) {
    this.listeners.forEach(fn => fn(topic, this.state));
  }
};

TramaStore.init();
