import { useState, useRef, useEffect } from 'react';
import { MessageCircle, Send, Loader2, User, Bot } from 'lucide-react';

interface Message {
  id: string;
  text: string;
  sender: 'user' | 'ai';
  timestamp: Date;
}

export default function SecurityChat() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      text: 'Hello! I\'m your Aegis AI Security Assistant. I can help you with cybersecurity questions, vulnerability analysis, threat detection, and security best practices. How can I assist you today?',
      sender: 'ai',
      timestamp: new Date(),
    },
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const suggestedQuestions = [
    'How to prevent NoSQL injection?',
    'Explain Prototype Pollution',
    'Audit my last uploaded file',
    'What are common XSS vulnerabilities?',
    'How to implement secure authentication?',
    'Best practices for API security',
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const sendMessage = async (messageText: string) => {
    if (!messageText.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      text: messageText,
      sender: 'user',
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');
    setIsTyping(true);

    try {
      const response = await fetch('http://localhost:5000/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message: messageText }),
      });

      if (response.ok) {
        const data = await response.json();
        const aiMessage: Message = {
          id: (Date.now() + 1).toString(),
          text: data.response,
          sender: 'ai',
          timestamp: new Date(),
        };
        setMessages(prev => [...prev, aiMessage]);
      } else {
        throw new Error('Failed to get AI response');
      }
    } catch (error) {
      // Fallback response if backend is not available
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      let fallbackResponse = '';
      const lowerMessage = messageText.toLowerCase();
      
      if (lowerMessage.includes('nosql') || lowerMessage.includes('injection')) {
        fallbackResponse = 'NoSQL injection prevention involves: 1) Input validation and sanitization, 2) Using parameterized queries or ORM libraries, 3) Implementing proper access controls, 4) Regular security testing, and 5) Keeping your database drivers updated. Always validate and sanitize user input before processing database queries.';
      } else if (lowerMessage.includes('prototype') || lowerMessage.includes('pollution')) {
        fallbackResponse = 'Prototype Pollution is a JavaScript vulnerability where malicious code modifies Object.prototype. To prevent it: 1) Freeze Object.prototype using Object.freeze(), 2) Use Object.create(null) for clean objects, 3) Validate input recursively, 4) Avoid merging untrusted objects, and 5) Use libraries with built-in protection like Lodash with safe defaults.';
      } else if (lowerMessage.includes('audit') || lowerMessage.includes('file')) {
        fallbackResponse = 'To audit your uploaded files, use the Log Scanning feature in the dashboard. Upload your .log or .txt files, and I\'ll analyze them for security threats, suspicious activities, and potential vulnerabilities. The AI will provide a comprehensive security report with actionable insights.';
      } else if (lowerMessage.includes('xss')) {
        fallbackResponse = 'Common XSS vulnerabilities include: 1) Reflected XSS (malicious scripts in URLs), 2) Stored XSS (malicious content stored in database), 3) DOM-based XSS (client-side script injection). Prevention: 1) Input validation and output encoding, 2) Content Security Policy (CSP), 3) HTTPOnly cookies, 4) Modern frameworks with auto-escaping, 5) Regular security testing.';
      } else if (lowerMessage.includes('authentication') || lowerMessage.includes('auth')) {
        fallbackResponse = 'Secure authentication best practices: 1) Use strong password policies with bcrypt/scrypt/Argon2 hashing, 2) Implement multi-factor authentication (MFA), 3) Use secure session management with HTTPOnly cookies, 4) Rate limiting to prevent brute force attacks, 5) Regular security audits and penetration testing.';
      } else if (lowerMessage.includes('api') || lowerMessage.includes('security')) {
        fallbackResponse = 'API security best practices: 1) Implement OAuth 2.0 or JWT for authentication, 2) Use HTTPS/TLS encryption, 3) Rate limiting and throttling, 4) Input validation and sanitization, 5) API gateway with security controls, 6) Regular security testing and monitoring, 7) Principle of least privilege.';
      } else {
        fallbackResponse = 'I can help you with various cybersecurity topics including vulnerability assessment, threat detection, secure coding practices, and security architecture. Could you please provide more specific details about your security concern or question?';
      }

      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: fallbackResponse,
        sender: 'ai',
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, aiMessage]);
    }

    setIsTyping(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(inputMessage);
  };

  const handleSuggestedQuestion = (question: string) => {
    sendMessage(question);
  };

  return (
    <div className="flex flex-col h-full p-6">
      <div className="flex items-center gap-3 mb-6">
        <MessageCircle className="w-8 h-8 text-[#00d4c3]" />
        <div>
          <h1 className="text-3xl font-bold text-[#f4f6fb]">Security Chat</h1>
          <p className="text-[#6b7280]">AI-powered cybersecurity assistant</p>
        </div>
      </div>

      <div className="flex-1 bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-6 flex flex-col max-h-[calc(100vh-200px)]">
        {/* Messages Container */}
        <div className="flex-1 overflow-y-auto space-y-4 mb-4">
          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex items-start gap-3 ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {message.sender === 'ai' && (
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#00d4c3] to-[#00a896] flex items-center justify-center flex-shrink-0">
                  <Bot className="w-4 h-4 text-[#050505]" />
                </div>
              )}
              
              <div
                className={`max-w-[70%] p-3 rounded-2xl ${
                  message.sender === 'user'
                    ? 'bg-gradient-to-r from-[#00d4c3] to-[#00a896] text-[#050505]'
                    : 'bg-white/10 border border-white/20 text-[#f4f6fb]'
                }`}
              >
                <p className="text-sm leading-relaxed">{message.text}</p>
                <p className={`text-xs mt-1 ${message.sender === 'user' ? 'text-[#050505]/70' : 'text-[#6b7280]'}`}>
                  {message.timestamp.toLocaleTimeString()}
                </p>
              </div>

              {message.sender === 'user' && (
                <div className="w-8 h-8 rounded-full bg-white/20 border border-white/30 flex items-center justify-center flex-shrink-0">
                  <User className="w-4 h-4 text-[#f4f6fb]" />
                </div>
              )}
            </div>
          ))}

          {isTyping && (
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#00d4c3] to-[#00a896] flex items-center justify-center">
                <Bot className="w-4 h-4 text-[#050505]" />
              </div>
              <div className="bg-white/10 border border-white/20 rounded-2xl px-4 py-3">
                <div className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 text-[#00d4c3] animate-spin" />
                  <span className="text-sm text-[#6b7280]">AI is thinking...</span>
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Suggested Questions */}
        <div className="border-t border-white/10 pt-4 mb-4">
          <p className="text-xs text-[#6b7280] mb-2">Suggested questions:</p>
          <div className="flex flex-wrap gap-2">
            {suggestedQuestions.slice(0, 3).map((question, index) => (
              <button
                key={index}
                onClick={() => handleSuggestedQuestion(question)}
                className="px-3 py-1 bg-white/10 border border-white/20 rounded-full text-xs text-[#f4f6fb] hover:bg-white/20 transition-all"
              >
                {question}
              </button>
            ))}
          </div>
        </div>

        {/* Input Form */}
        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            placeholder="Ask me about cybersecurity..."
            className="flex-1 px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-[#f4f6fb] placeholder-[#6b7280] focus:border-[#00d4c3]/50 outline-none transition-all"
            disabled={isTyping}
          />
          <button
            type="submit"
            disabled={!inputMessage.trim() || isTyping}
            className="px-4 py-3 bg-gradient-to-r from-[#00d4c3] to-[#00a896] text-[#050505] rounded-xl shadow-lg shadow-[#00d4c3]/20 hover:scale-[0.98] transition-all disabled:opacity-50 flex items-center gap-2"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
