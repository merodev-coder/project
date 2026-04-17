import { Loader2 } from 'lucide-react';

interface LoadingOverlayProps {
  isLoading: boolean;
  message?: string;
  subMessage?: string;
}

export default function LoadingOverlay({ 
  isLoading, 
  message = 'Processing...', 
  subMessage = 'Please wait while we analyze your request' 
}: LoadingOverlayProps) {
  if (!isLoading) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop with glassmorphism effect */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-md"></div>
      
      {/* Loading content */}
      <div className="relative bg-white/10 backdrop-blur-xl border border-white/20 rounded-2xl p-8 max-w-md mx-4 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          {/* Animated spinner */}
          <div className="w-16 h-16 mb-6 relative">
            <div className="absolute inset-0 border-4 border-[#00d4c3]/20 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-[#00d4c3] border-t-transparent rounded-full animate-spin"></div>
            <div className="absolute inset-2 flex items-center justify-center">
              <Loader2 className="w-8 h-8 text-[#00d4c3] animate-spin" />
            </div>
          </div>
          
          {/* Loading messages */}
          <h3 className="text-xl font-semibold text-[#f4f6fb] mb-2">
            {message}
          </h3>
          
          <p className="text-sm text-[#6b7280] mb-6">
            {subMessage}
          </p>
          
          {/* Progress dots animation */}
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-[#00d4c3] rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
            <div className="w-2 h-2 bg-[#00d4c3] rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
            <div className="w-2 h-2 bg-[#00d4c3] rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Specific loading overlays for different contexts
export function CodeAnalysisLoading() {
  return (
    <LoadingOverlay
      isLoading={true}
      message="Analyzing Code with Aegis AI"
      subMessage="Scanning for vulnerabilities and security issues..."
    />
  );
}

export function LogAnalysisLoading() {
  return (
    <LoadingOverlay
      isLoading={true}
      message="Analyzing Logs with Aegis AI"
      subMessage="Detecting threats and suspicious activities..."
    />
  );
}

export function AuthenticationLoading() {
  return (
    <LoadingOverlay
      isLoading={true}
      message="Authenticating"
      subMessage="Verifying your credentials..."
    />
  );
}

export function DataLoading() {
  return (
    <LoadingOverlay
      isLoading={true}
      message="Loading Data"
      subMessage="Fetching latest security metrics..."
    />
  );
}
