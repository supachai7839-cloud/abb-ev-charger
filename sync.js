/**
 * Supabase Multi-Device Cloud Sync Module
 * รองรับการซิงค์ข้อมูลใบประเมินราคา/ข้อมูลลูกค้าแบบเรียลไทม์ข้ามทุกอุปกรณ์
 */

const SYNC_CONFIG_KEY = 'abb_ev_supabase_config';
const LOCAL_STORAGE_KEY = 'abb_ev_local_estimates';

class CloudSyncManager {
  constructor() {
    this.client = null;
    this.isConnected = false;
    this.subscribers = [];
    this.realtimeChannel = null;
    this.init();
  }

  init() {
    const config = this.getConfig();
    if (config.url && config.key && window.supabase) {
      try {
        this.client = window.supabase.createClient(config.url, config.key);
        this.isConnected = true;
        this.initRealtime();
      } catch (err) {
        console.warn('Supabase init error:', err);
        this.isConnected = false;
      }
    }
  }

  getConfig() {
    try {
      const data = localStorage.getItem(SYNC_CONFIG_KEY);
      return data ? JSON.parse(data) : { url: '', key: '' };
    } catch (e) {
      return { url: '', key: '' };
    }
  }

  saveConfig(url, key) {
    const cleanUrl = (url || '').trim();
    const cleanKey = (key || '').trim();
    localStorage.setItem(SYNC_CONFIG_KEY, JSON.stringify({ url: cleanUrl, key: cleanKey }));
    
    if (cleanUrl && cleanKey && window.supabase) {
      try {
        this.client = window.supabase.createClient(cleanUrl, cleanKey);
        this.isConnected = true;
        this.initRealtime();
        return true;
      } catch (err) {
        console.error('Failed to configure Supabase:', err);
        this.isConnected = false;
        return false;
      }
    } else {
      this.client = null;
      this.isConnected = false;
      return false;
    }
  }

  async testConnection(url, key) {
    if (!window.supabase) return { success: false, message: 'ไม่พบไลบรารี Supabase' };
    try {
      const testClient = window.supabase.createClient((url || '').trim(), (key || '').trim());
      const { data, error } = await testClient.from('ev_estimates').select('id').limit(1);
      if (error) {
        return { success: false, message: error.message };
      }
      return { success: true, message: 'เชื่อมต่อ Supabase สำเร็จพร้อมใช้งาน!' };
    } catch (err) {
      return { success: false, message: err.message || 'เชื่อมต่อไม่สำเร็จ' };
    }
  }

  initRealtime() {
    if (!this.client) return;

    if (this.realtimeChannel) {
      this.client.removeChannel(this.realtimeChannel);
    }

    try {
      this.realtimeChannel = this.client
        .channel('ev_estimates_realtime')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'ev_estimates' },
          (payload) => {
            console.log('⚡ Realtime update received:', payload);
            this.notifySubscribers(payload);
          }
        )
        .subscribe();
    } catch (e) {
      console.warn('Realtime subscription warning:', e);
    }
  }

  onUpdate(callback) {
    if (typeof callback === 'function') {
      this.subscribers.push(callback);
    }
  }

  notifySubscribers(payload) {
    this.subscribers.forEach(cb => {
      try { cb(payload); } catch (e) { console.error(e); }
    });
  }

  async saveEstimate(data) {
    const record = {
      ...data,
      updated_at: new Date().toISOString()
    };

    // If online with Supabase
    if (this.isConnected && this.client) {
      try {
        if (record.id) {
          // Update existing
          const { data: result, error } = await this.client
            .from('ev_estimates')
            .update(record)
            .eq('id', record.id)
            .select();
          if (error) throw error;
          return { success: true, mode: 'cloud', data: result[0] };
        } else {
          // Insert new
          const { data: result, error } = await this.client
            .from('ev_estimates')
            .insert([record])
            .select();
          if (error) throw error;
          return { success: true, mode: 'cloud', data: result[0] };
        }
      } catch (err) {
        console.warn('Cloud save failed, saving locally:', err);
        // Fallback to local
        return this.saveLocalEstimate(record, err.message);
      }
    } else {
      // Local storage fallback
      return this.saveLocalEstimate(record);
    }
  }

  saveLocalEstimate(record, errorMsg = '') {
    try {
      const items = this.getLocalEstimates();
      if (!record.id) {
        record.id = 'local_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
        record.created_at = new Date().toISOString();
        items.unshift(record);
      } else {
        const index = items.findIndex(x => x.id === record.id);
        if (index !== -1) {
          items[index] = record;
        } else {
          items.unshift(record);
        }
      }
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(items));
      this.notifySubscribers({ eventType: 'LOCAL_SAVE', new: record });
      return { success: true, mode: 'local', data: record, warning: errorMsg };
    } catch (e) {
      return { success: false, message: e.message };
    }
  }

  async fetchEstimates() {
    if (this.isConnected && this.client) {
      try {
        const { data, error } = await this.client
          .from('ev_estimates')
          .select('*')
          .order('created_at', { ascending: false });
        if (error) throw error;
        return { success: true, mode: 'cloud', data: data || [] };
      } catch (err) {
        console.warn('Cloud fetch failed, loading local:', err);
        return { success: true, mode: 'local', data: this.getLocalEstimates(), error: err.message };
      }
    } else {
      return { success: true, mode: 'local', data: this.getLocalEstimates() };
    }
  }

  getLocalEstimates() {
    try {
      const data = localStorage.getItem(LOCAL_STORAGE_KEY);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      return [];
    }
  }

  async deleteEstimate(id) {
    if (this.isConnected && this.client && !id.startsWith('local_')) {
      try {
        const { error } = await this.client
          .from('ev_estimates')
          .delete()
          .eq('id', id);
        if (error) throw error;
      } catch (err) {
        console.warn('Cloud delete failed:', err);
      }
    }

    // Also remove from local
    const items = this.getLocalEstimates().filter(x => x.id !== id);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(items));
    this.notifySubscribers({ eventType: 'DELETE', old: { id } });
    return { success: true };
  }

  async updateStatus(id, newStatus) {
    if (this.isConnected && this.client && !id.startsWith('local_')) {
      try {
        const { error } = await this.client
          .from('ev_estimates')
          .update({ status: newStatus, updated_at: new Date().toISOString() })
          .eq('id', id);
        if (error) throw error;
      } catch (err) {
        console.warn('Cloud update status failed:', err);
      }
    }

    // Update local
    const items = this.getLocalEstimates();
    const target = items.find(x => x.id === id);
    if (target) {
      target.status = newStatus;
      target.updated_at = new Date().toISOString();
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(items));
      this.notifySubscribers({ eventType: 'UPDATE_STATUS', new: target });
    }
    return { success: true };
  }
}

// Global Instance
window.cloudSync = new CloudSyncManager();
