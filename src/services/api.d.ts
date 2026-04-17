export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
  token?: string;
  user?: any;
  [key: string]: any;
}

interface ApiServiceInstance {
  baseURL: string;
  token: string | null;
  setToken(token: string | null): void;
  getAuthHeaders(): Record<string, string>;
  request(endpoint: string, options?: RequestInit): Promise<ApiResponse>;
  login(credentials: { email: string; password: string }): Promise<ApiResponse>;
  signup(userData: { username: string; email: string; password: string }): Promise<ApiResponse>;
  verifyToken(token: string): Promise<ApiResponse>;
  logout(): void;
  auditCode(code: string, language?: string): Promise<ApiResponse>;
  auditLogs(logs: string): Promise<ApiResponse>;
  chatQuery(prompt: string): Promise<ApiResponse>;
  getSummary(): Promise<ApiResponse>;
  getScanHistory(): Promise<ApiResponse>;
  getAuditHistory(options?: any): Promise<ApiResponse>;
  getOllamaStatus(): Promise<ApiResponse>;
  forgotPassword(email: string): Promise<ApiResponse>;
  verifyOtp(email: string, otp: string): Promise<ApiResponse>;
  resetPassword(email: string, otp: string, newPassword: string): Promise<ApiResponse>;
  getUserId(): string | null;
}

declare const apiService: ApiServiceInstance;
export default apiService;
