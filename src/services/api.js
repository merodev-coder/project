const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

class ApiService {
  constructor() {
    this.baseURL = API_BASE_URL;
    this.token = localStorage.getItem('aegis-token') || null;
  }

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
      'Content-Type': 'application/json',
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    return headers;
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;
    const config = {
      headers: this.getAuthHeaders(),
      ...options,
    };

    try {
      const response = await fetch(url, config);
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || `HTTP error! status: ${response.status}`);
      }

      return data;
    } catch (error) {
      console.error('API request error:', error);
      throw error;
    }
  }

  async login(credentials) {
    const response = await this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });

    if (response.success && response.token) {
      this.setToken(response.token);
    }

    return response;
  }

  async signup(userData) {
    const response = await this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        username: userData.username,
        email: userData.email,
        password: userData.password,
      }),
    });

    if (response.success && response.token) {
      this.setToken(response.token);
    }

    return response;
  }

  async verifyToken(token) {
    const url = `${this.baseURL}/auth/me`;
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Invalid session');
    }
    return { success: true, user: data.user, message: 'ok' };
  }

  logout() {
    this.setToken(null);
  }

  async auditCode(code, language = 'javascript') {
    return this.request('/analyze/code', {
      method: 'POST',
      body: JSON.stringify({ code, language }),
    });
  }

  async auditLogs(logs) {
    return this.request('/analyze/logs', {
      method: 'POST',
      body: JSON.stringify({ logs }),
    });
  }

  async chatQuery(prompt) {
    return this.request('/chat/message', {
      method: 'POST',
      body: JSON.stringify({ message: prompt }),
    });
  }

  async getSummary() {
    return this.request('/dashboard/summary', { method: 'GET' });
  }

  async getScanHistory() {
    console.warn('getScanHistory: no backend route; returning empty list');
    return { success: true, items: [] };
  }

  async forgotPassword(email) {
    return this.request('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  }

  async verifyOtp(email, otp) {
    return this.request('/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ email, otp }),
    });
  }

  async resetPassword(email, otp, newPassword) {
    return this.request('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, otp, newPassword }),
    });
  }

  getUserId() {
    const token = this.token;
    if (!token) return null;

    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return payload.id || payload.sub || payload.user_id || null;
    } catch (error) {
      console.error('Error decoding token:', error);
      return null;
    }
  }
}

export default new ApiService();
