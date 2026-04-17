const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

class ApiService {
  constructor() {
    this.baseURL = API_BASE_URL;
    this.token = localStorage.getItem('aegis-token') || null;
  }

  // Token management
  setToken(token) {
    this.token = token;
    if (token) {
      localStorage.setItem('aegis-token', token);
    } else {
      localStorage.removeItem('aegis-token');
    }
  }

  getAuthHeaders() {
    const headers = {
      'Content-Type': 'application/json'
    };
    
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }
    
    return headers;
  }

  // Generic request method
  async request(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;
    const config = {
      headers: this.getAuthHeaders(),
      ...options
    };

    try {
      const response = await fetch(url, config);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || `HTTP error! status: ${response.status}`);
      }

      return data;
    } catch (error) {
      console.error('API request error:', error);
      throw error;
    }
  }

  // Authentication methods
  async login(credentials) {
    const response = await this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials)
    });
    
    if (response.success && response.data.token) {
      this.setToken(response.data.token);
    }
    
    return response;
  }

  async signup(userData) {
    const response = await this.request('/auth/signup', {
      method: 'POST',
      body: JSON.stringify(userData)
    });
    
    if (response.success && response.data.token) {
      this.setToken(response.data.token);
    }
    
    return response;
  }

  async verifyToken(token) {
    return this.request('/auth/verify', {
      method: 'POST',
      body: JSON.stringify({ token })
    });
  }

  logout() {
    this.setToken(null);
  }

  // AI and scanning methods
  async auditCode(code, language = 'javascript') {
    return this.request('/ai/query', {
      method: 'POST',
      body: JSON.stringify({
        prompt: `Analyze this ${language} code for security vulnerabilities and potential threats:\n\n${code}`,
        type: 'code',
        userId: this.getUserId()
      })
    });
  }

  async auditLogs(logs) {
    return this.request('/ai/query', {
      method: 'POST',
      body: JSON.stringify({
        prompt: `Analyze these logs for security threats, suspicious activities, and potential breaches:\n\n${logs}`,
        type: 'log',
        userId: this.getUserId()
      })
    });
  }

  async chatQuery(prompt) {
    return this.request('/ai/query', {
      method: 'POST',
      body: JSON.stringify({
        prompt: prompt,
        type: 'chat',
        userId: this.getUserId()
      })
    });
  }

  // Dashboard and summary methods
  async getSummary() {
    const userId = this.getUserId();
    const queryParams = userId ? `?userId=${userId}` : '';
    return this.request(`/summary${queryParams}`);
  }

  async getScanHistory(options = {}) {
    const { limit = 10, type, userId } = options;
    const params = new URLSearchParams();
    
    if (limit) params.append('limit', limit);
    if (type) params.append('type', type);
    if (userId) params.append('userId', userId);
    else if (this.getUserId()) params.append('userId', this.getUserId());
    
    return this.request(`/scans/history?${params}`);
  }

  // Helper method to get user ID from token
  getUserId() {
    // This is a simplified approach - in production, you'd decode the JWT
    // For now, we'll use a simple approach or you can implement JWT decoding
    const token = this.token;
    if (!token) return null;
    
    // Extract user ID from token (this is a placeholder - implement proper JWT decoding)
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return payload.sub || payload.user_id || 'anonymous';
    } catch (error) {
      console.error('Error decoding token:', error);
      return 'anonymous';
    }
  }
}

export default new ApiService();
