import type { LoginFormData, SignInFormData, AuthResponse, User } from '@/types';
import apiService from './api';

function mapUser(u: Record<string, unknown>): User {
  return {
    id: String(u.id ?? u._id ?? ''),
    username: String(u.username ?? ''),
    role: (u.role as User['role']) ?? 'user',
    name: String(u.username ?? u.name ?? ''),
    email: u.email != null ? String(u.email) : undefined,
    lastLogin: u.lastLogin ? String(u.lastLogin) : undefined,
  };
}

export class AuthService {
  static async login(credentials: LoginFormData): Promise<AuthResponse> {
    try {
      const response = await apiService.login({
        email: credentials.username,
        password: credentials.password,
      });

      if (response.success && response.token && response.user) {
        return {
          success: true,
          user: mapUser(response.user as Record<string, unknown>),
          token: String(response.token),
          message: typeof response.message === 'string' ? response.message : undefined,
        };
      }

      const msg =
        typeof response.message === 'string' ? response.message : 'Login failed';
      return {
        success: false,
        error: msg,
        message: msg,
      };
    } catch (error) {
      console.error('Login error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Network error occurred',
        message: 'Failed to connect to server',
      };
    }
  }

  static async signin(userData: SignInFormData): Promise<AuthResponse> {
    try {
      const response = await apiService.signup({
        username: userData.username,
        email: userData.email,
        password: userData.password,
      });

      if (response.success && response.token && response.user) {
        return {
          success: true,
          user: mapUser(response.user as Record<string, unknown>),
          token: String(response.token),
          message: typeof response.message === 'string' ? response.message : undefined,
        };
      }

      const msg =
        typeof response.message === 'string' ? response.message : 'Registration failed';
      return {
        success: false,
        error: msg,
        message: msg,
      };
    } catch (error) {
      console.error('Sign-in error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Network error occurred',
        message: 'Failed to connect to server',
      };
    }
  }

  static async verifyToken(token: string): Promise<AuthResponse> {
    try {
      const response = await apiService.verifyToken(token);

      if (response.success && response.user) {
        return {
          success: true,
          user: mapUser(response.user as Record<string, unknown>),
          token,
          message: response.message,
        };
      }

      return {
        success: false,
        error: response.message ?? 'Invalid token',
        message: 'Session invalid',
      };
    } catch (error) {
      console.error('Token verification error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Token verification failed',
        message: 'Failed to verify authentication token',
      };
    }
  }

  static logout(): void {
    apiService.logout();
  }

  static getCurrentToken(): string | null {
    return localStorage.getItem('aegis-token');
  }

  static isAuthenticated(): boolean {
    return !!this.getCurrentToken();
  }
}
