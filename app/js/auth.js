/* DIMMAP — Module Authentification (Phase 1) */

const AUTH_STATE_KEY = 'dimmap_auth_state';

const auth = {
  user: null,
  profile: null,
  ready: false,
  listeners: [],

  async init() {
    const sb = getSupabase();
    if (!sb) { this.ready = true; return; }

    const { data: { session } } = await sb.auth.getSession();
    if (session) {
      this.user = session.user;
      await this._loadProfile();
    }

    sb.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_IN' && session) {
        this.user = session.user;
        await this._loadProfile();
        this._notify('signed_in');
        authUI.hide();
      } else if (event === 'SIGNED_OUT') {
        this.user = null;
        this.profile = null;
        this._notify('signed_out');
      }
    });

    this.ready = true;
    this._notify('ready');
  },

  async _loadProfile() {
    if (!this.user) return;
    const sb = getSupabase();
    const { data } = await sb
      .from('profiles')
      .select('*')
      .eq('id', this.user.id)
      .single();
    if (data) this.profile = data;
  },

  onChange(fn) {
    this.listeners.push(fn);
    return () => { this.listeners = this.listeners.filter(l => l !== fn); };
  },

  _notify(event) {
    this.listeners.forEach(fn => fn(event, this));
  },

  isLoggedIn()  { return !!this.user; },
  getRole()     { return this.profile?.role || 'technicien'; },
  getUserName() { return this.profile?.full_name || this.user?.email || ''; },

  async signUp(email, password, fullName, role) {
    const sb = getSupabase();
    if (!sb) return { error: { message: 'Supabase non configure' } };

    const { data, error } = await sb.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName, role: role || 'technicien' } }
    });
    return { data, error };
  },

  async signIn(email, password) {
    const sb = getSupabase();
    if (!sb) return { error: { message: 'Supabase non configure' } };

    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    return { data, error };
  },

  async signOut() {
    const sb = getSupabase();
    if (!sb) return;
    await sb.auth.signOut();
  },

  async resetPassword(email) {
    const sb = getSupabase();
    if (!sb) return { error: { message: 'Supabase non configure' } };

    const { data, error } = await sb.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + '/'
    });
    return { data, error };
  },

  async updateProfile(updates) {
    if (!this.user) return { error: { message: 'Non connecte' } };
    const sb = getSupabase();
    const { data, error } = await sb
      .from('profiles')
      .update(updates)
      .eq('id', this.user.id)
      .select()
      .single();
    if (data) this.profile = data;
    return { data, error };
  }
};

/* ── UI Authentification ──────────────────────────────────── */

const authUI = {
  _modal: null,
  _mode: 'login',

  _getModal() {
    if (!this._modal) {
      this._modal = document.getElementById('authModal');
    }
    return this._modal;
  },

  show(mode) {
    this._mode = mode || 'login';
    this._render();
    const m = this._getModal();
    if (m) m.classList.add('show');
  },

  hide() {
    const m = this._getModal();
    if (m) m.classList.remove('show');
    this._clearErrors();
  },

  _render() {
    const m = this._getModal();
    if (!m) return;
    const content = m.querySelector('#authContent');
    if (!content) return;

    if (this._mode === 'login') {
      content.innerHTML = `
        <div class="auth-title">Connexion</div>
        <div class="form-group">
          <label class="form-label">Email</label>
          <input type="email" id="authEmail" placeholder="votre@email.com" autocomplete="email">
        </div>
        <div class="form-group">
          <label class="form-label">Mot de passe</label>
          <input type="password" id="authPassword" placeholder="••••••••" autocomplete="current-password">
        </div>
        <div id="authError" class="auth-error" hidden></div>
        <button class="btn btn-primary" style="width:100%;margin-top:12px" onclick="authUI.submitLogin()">Se connecter</button>
        <div class="auth-links">
          <a href="#" onclick="authUI.show('reset');return false">Mot de passe oublie ?</a>
          <a href="#" onclick="authUI.show('signup');return false">Creer un compte</a>
        </div>`;
    } else if (this._mode === 'signup') {
      content.innerHTML = `
        <div class="auth-title">Creer un compte</div>
        <div class="form-group">
          <label class="form-label">Nom complet</label>
          <input type="text" id="authName" placeholder="Prenom Nom" autocomplete="name">
        </div>
        <div class="form-group">
          <label class="form-label">Email</label>
          <input type="email" id="authEmail" placeholder="votre@email.com" autocomplete="email">
        </div>
        <div class="form-group">
          <label class="form-label">Mot de passe</label>
          <input type="password" id="authPassword" placeholder="Min. 6 caracteres" autocomplete="new-password">
        </div>
        <div class="form-group">
          <label class="form-label">Vous etes</label>
          <select id="authRole">
            <option value="technicien">Technicien solaire</option>
            <option value="fournisseur">Fournisseur / Distributeur</option>
          </select>
        </div>
        <div id="authError" class="auth-error" hidden></div>
        <button class="btn btn-primary" style="width:100%;margin-top:12px" onclick="authUI.submitSignup()">Creer le compte</button>
        <div class="auth-links">
          <a href="#" onclick="authUI.show('login');return false">Deja un compte ? Se connecter</a>
        </div>`;
    } else if (this._mode === 'reset') {
      content.innerHTML = `
        <div class="auth-title">Reinitialiser le mot de passe</div>
        <div class="form-group">
          <label class="form-label">Email du compte</label>
          <input type="email" id="authEmail" placeholder="votre@email.com" autocomplete="email">
        </div>
        <div id="authError" class="auth-error" hidden></div>
        <div id="authSuccess" class="auth-success" hidden></div>
        <button class="btn btn-primary" style="width:100%;margin-top:12px" onclick="authUI.submitReset()">Envoyer le lien</button>
        <div class="auth-links">
          <a href="#" onclick="authUI.show('login');return false">Retour a la connexion</a>
        </div>`;
    }
  },

  _showError(msg) {
    const el = document.getElementById('authError');
    if (el) { el.textContent = msg; el.hidden = false; }
  },

  _clearErrors() {
    const el = document.getElementById('authError');
    if (el) { el.textContent = ''; el.hidden = true; }
    const s = document.getElementById('authSuccess');
    if (s) { s.textContent = ''; s.hidden = true; }
  },

  async submitLogin() {
    this._clearErrors();
    const email = document.getElementById('authEmail')?.value?.trim();
    const password = document.getElementById('authPassword')?.value;
    if (!email || !password) return this._showError('Remplissez tous les champs');

    const { error } = await auth.signIn(email, password);
    if (error) {
      const msg = error.message === 'Invalid login credentials'
        ? 'Email ou mot de passe incorrect'
        : error.message;
      this._showError(msg);
    }
  },

  async submitSignup() {
    this._clearErrors();
    const name = document.getElementById('authName')?.value?.trim();
    const email = document.getElementById('authEmail')?.value?.trim();
    const password = document.getElementById('authPassword')?.value;
    const role = document.getElementById('authRole')?.value;

    if (!name || !email || !password) return this._showError('Remplissez tous les champs');
    if (password.length < 6) return this._showError('Le mot de passe doit faire au moins 6 caracteres');

    const { error } = await auth.signUp(email, password, name, role);
    if (error) return this._showError(error.message);

    this._showError('');
    const el = document.getElementById('authError');
    if (el) el.hidden = true;
    const s = document.getElementById('authSuccess');
    if (!s) {
      const content = document.getElementById('authContent');
      if (content) {
        content.innerHTML = `
          <div class="auth-title">Verifiez votre email</div>
          <p style="text-align:center;color:var(--text-sec);margin:24px 0;">
            Un email de confirmation a ete envoye a <strong>${email}</strong>.<br>
            Cliquez sur le lien pour activer votre compte.
          </p>
          <div class="auth-links">
            <a href="#" onclick="authUI.show('login');return false">Retour a la connexion</a>
          </div>`;
      }
    }
  },

  async submitReset() {
    this._clearErrors();
    const email = document.getElementById('authEmail')?.value?.trim();
    if (!email) return this._showError('Entrez votre adresse email');

    const { error } = await auth.resetPassword(email);
    if (error) return this._showError(error.message);

    const s = document.getElementById('authSuccess');
    if (s) {
      s.textContent = 'Un email de reinitialisation a ete envoye.';
      s.hidden = false;
    }
  }
};

/* ── Header Auth Controls ─────────────────────────────────── */

function renderAuthHeader() {
  const container = document.getElementById('authHeaderControls');
  if (!container) return;

  if (auth.isLoggedIn()) {
    const name = auth.getUserName();
    const initial = (name || '?')[0].toUpperCase();
    container.innerHTML = `
      <div class="auth-avatar" onclick="toggleAuthMenu()" title="${name}">
        ${initial}
      </div>
      <div class="auth-menu" id="authMenu">
        <div class="auth-menu-name">${name}</div>
        <div class="auth-menu-role">${auth.getRole()}</div>
        <div class="auth-menu-sep"></div>
        <button onclick="auth.signOut();closeAuthMenu()">Deconnexion</button>
      </div>`;
  } else {
    container.innerHTML = `
      <button class="btn-auth-login" onclick="authUI.show('login')">Connexion</button>`;
  }
}

function toggleAuthMenu() {
  const menu = document.getElementById('authMenu');
  if (menu) menu.classList.toggle('active');
}

function closeAuthMenu() {
  const menu = document.getElementById('authMenu');
  if (menu) menu.classList.remove('active');
}
