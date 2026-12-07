/* DIMMAP — Synchronisation offline-first (Phase 1) */

const SYNC_QUEUE_KEY = 'dimmap_sync_queue';
const PROJECTS_KEY   = 'dimmap_projects';

const sync = {
  queue: [],
  syncing: false,

  init() {
    try {
      this.queue = JSON.parse(localStorage.getItem(SYNC_QUEUE_KEY) || '[]');
    } catch { this.queue = []; }

    window.addEventListener('online', () => this.processQueue());

    auth.onChange((event) => {
      if (event === 'signed_in') this.processQueue();
    });
  },

  /* ── Projets localStorage ─────────────────────────────── */

  getProjects() {
    try {
      return JSON.parse(localStorage.getItem(PROJECTS_KEY) || '[]');
    } catch { return []; }
  },

  saveProjects(projects) {
    localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
  },

  getProject(clientId) {
    return this.getProjects().find(p => p.clientId === clientId);
  },

  upsertProject(project) {
    if (!project.clientId) {
      project.clientId = crypto.randomUUID
        ? crypto.randomUUID()
        : 'p_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9);
    }
    project.updatedAt = new Date().toISOString();

    const projects = this.getProjects();
    const idx = projects.findIndex(p => p.clientId === project.clientId);
    if (idx >= 0) {
      projects[idx] = { ...projects[idx], ...project };
    } else {
      project.createdAt = project.createdAt || project.updatedAt;
      projects.push(project);
    }
    this.saveProjects(projects);

    this._enqueue({ action: 'upsert_project', clientId: project.clientId, ts: Date.now() });
    this.processQueue();

    return project;
  },

  deleteProject(clientId) {
    const projects = this.getProjects().filter(p => p.clientId !== clientId);
    this.saveProjects(projects);

    this._enqueue({ action: 'delete_project', clientId, ts: Date.now() });
    this.processQueue();
  },

  /* ── Queue de sync ────────────────────────────────────── */

  _enqueue(op) {
    const dup = this.queue.findIndex(
      q => q.action === op.action && q.clientId === op.clientId
    );
    if (dup >= 0) this.queue.splice(dup, 1);
    this.queue.push(op);
    this._persistQueue();
  },

  _persistQueue() {
    localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(this.queue));
  },

  async processQueue() {
    if (this.syncing || !isOnline() || !auth.isLoggedIn() || this.queue.length === 0) return;

    this.syncing = true;
    _setSyncIndicator(true);

    const sb = getSupabase();
    const remaining = [];

    for (const op of this.queue) {
      try {
        if (op.action === 'upsert_project') {
          await this._syncProject(sb, op.clientId);
        } else if (op.action === 'delete_project') {
          await this._deleteRemoteProject(sb, op.clientId);
        }
      } catch (err) {
        console.warn('[Sync] Echec:', op.action, op.clientId, err);
        remaining.push(op);
      }
    }

    this.queue = remaining;
    this._persistQueue();
    this.syncing = false;
    _setSyncIndicator(false);
  },

  async _syncProject(sb, clientId) {
    const local = this.getProject(clientId);
    if (!local) return;

    const row = {
      user_id:            auth.user.id,
      client_id:          clientId,
      name:               local.name || 'Sans nom',
      status:             local.status || 'draft',
      sync_status:        'synced',
      install_type:       local.installType || 'offgrid',
      input_data:         local.input   || {},
      results_data:       local.results || null,
      cost_data:          local.costs   || null,
      client_updated_at:  local.updatedAt || new Date().toISOString()
    };

    const { error } = await sb
      .from('projects')
      .upsert(row, { onConflict: 'user_id,client_id' });

    if (error) throw error;

    const projects = this.getProjects();
    const idx = projects.findIndex(p => p.clientId === clientId);
    if (idx >= 0) {
      projects[idx].syncStatus = 'synced';
      this.saveProjects(projects);
    }
  },

  async _deleteRemoteProject(sb, clientId) {
    const { error } = await sb
      .from('projects')
      .delete()
      .eq('user_id', auth.user.id)
      .eq('client_id', clientId);

    if (error && error.code !== 'PGRST116') throw error;
  },

  /* ── Pull depuis le serveur ───────────────────────────── */

  async pullProjects() {
    if (!isOnline() || !auth.isLoggedIn()) return;

    const sb = getSupabase();
    const { data, error } = await sb
      .from('projects')
      .select('*')
      .eq('user_id', auth.user.id)
      .order('updated_at', { ascending: false });

    if (error || !data) return;

    const local = this.getProjects();

    for (const remote of data) {
      const existing = local.find(p => p.clientId === remote.client_id);

      if (!existing) {
        local.push({
          clientId:     remote.client_id,
          name:         remote.name,
          status:       remote.status,
          syncStatus:   'synced',
          installType:  remote.install_type,
          input:        remote.input_data,
          results:      remote.results_data,
          costs:        remote.cost_data,
          createdAt:    remote.created_at,
          updatedAt:    remote.client_updated_at
        });
      } else {
        const remoteTime = new Date(remote.client_updated_at).getTime();
        const localTime  = new Date(existing.updatedAt).getTime();
        if (remoteTime > localTime) {
          Object.assign(existing, {
            name:        remote.name,
            status:      remote.status,
            syncStatus:  'synced',
            installType: remote.install_type,
            input:       remote.input_data,
            results:     remote.results_data,
            costs:       remote.cost_data,
            updatedAt:   remote.client_updated_at
          });
        }
      }
    }

    this.saveProjects(local);
  }
};

/* ── Indicateur de sync dans le header ───────────────────── */

function _setSyncIndicator(active) {
  const dot = document.getElementById('saveDot');
  if (!dot) return;
  if (active) {
    dot.classList.add('syncing');
    dot.title = 'Synchronisation en cours...';
  } else {
    dot.classList.remove('syncing');
    dot.title = '';
  }
}
