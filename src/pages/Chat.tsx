import { useState, useEffect, useRef } from 'react';
import { Send, Bot, User, Sparkles, Shield, AlertTriangle, Database, Square } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { glassPanel } from '@/lib/aegis-styles';
import { useData } from '@/context/DataContext';
import { useStreamChat } from '@/hooks/useStreamChat';
import MessageContent from '@/components/MessageContent';

interface SuggestedQuestion {
  id: string;
  text: string;
  icon: React.ReactNode;
  prompt: string;
}

export default function SecurityChat() {
  const { token } = useData();
  const { messages, isStreaming, sendMessage: streamSend, abort } = useStreamChat({ token });
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const suggestedQuestions: SuggestedQuestion[] = [
    {
      id: '1',
      text: 'Explain NoSQL Injection',
      icon: <Database className="w-4 h-4" />,
      prompt: 'Explain NoSQL injection attacks, how they work, and how to prevent them in modern applications.'
    },
    {
      id: '2', 
      text: 'Check my last scan',
      icon: <Shield className="w-4 h-4" />,
      prompt: 'Based on my recent security scans, what are the most critical vulnerabilities I should address first?'
    },
    {
      id: '3',
      text: 'Security Best Practices',
      icon: <AlertTriangle className="w-4 h-4" />,
      prompt: 'What are the top 10 security best practices every developer should follow?'
    }
  ];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = (messageContent: string) => {
    if (!messageContent.trim() || isStreaming) return;
    setInput('');
    streamSend(messageContent);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage(input);
    }
  };

  const handleSuggestedQuestion = (question: SuggestedQuestion) => {
    handleSendMessage(question.prompt);
  };

  return (
    <div className="mx-auto flex max-w-4xl flex-col" style={{ minHeight: 'calc(100vh - 7rem)' }}>
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="mb-6 min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
          {messages.length === 0 && (
            <div className="py-8 text-center">
              <Bot className="mx-auto mb-4 h-16 w-16 text-zinc-600" />
              <h3 className="mb-2 text-xl font-semibold text-zinc-100">Welcome to Aegis AI</h3>
              <p className="mb-8 text-sm text-zinc-500">
                Ask about cybersecurity, vulnerabilities, or best practices.
              </p>

              <div className="mx-auto grid max-w-2xl grid-cols-1 gap-3 md:grid-cols-3">
                {suggestedQuestions.map((question) => (
                  <motion.button
                    key={question.id}
                    type="button"
                    data-aegis-stagger
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleSuggestedQuestion(question)}
                    className={`${glassPanel} group p-4 text-left transition-all hover:scale-[1.02] hover:border-[#00d4c3]/30 hover:shadow-[0_8px_32px_rgba(0,212,195,0.08)]`}
                  >
                    <div className="mb-2 flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#00d4c3]/20 bg-[#00d4c3]/10 transition-colors group-hover:bg-[#00d4c3]/20">
                        {question.icon}
                      </div>
                    </div>
                    <p className="text-sm text-zinc-200 transition-colors group-hover:text-[#00d4c3]">{question.text}</p>
                  </motion.button>
                ))}
              </div>
            </div>
          )}

          <AnimatePresence>
            {messages.map((message) => (
              <motion.div
                key={message.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`flex items-start gap-3 max-w-2xl ${
                  message.role === 'user' ? 'flex-row-reverse' : 'flex-row'
                }`}>
                  <div
                    className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border border-white/[0.08] backdrop-blur-md ${
                      message.role === 'user'
                        ? 'border-[#00d4c3]/30 bg-[#00d4c3]/15 text-[#00d4c3]'
                        : 'bg-[#111318]/80 text-zinc-300'
                    }`}
                  >
                    {message.role === 'user' ? (
                      <User className="w-4 h-4" />
                    ) : (
                      <Bot className="w-4 h-4" />
                    )}
                  </div>
                  
                  <div
                    className={`rounded-2xl border p-4 backdrop-blur-xl ${
                      message.role === 'user'
                        ? 'border-[#00d4c3]/35 bg-[#00d4c3]/[0.12] shadow-[0_0_28px_rgba(0,212,195,0.12)]'
                        : 'border-white/[0.08] bg-[#111318]/80 shadow-[0_8px_32px_rgba(0,0,0,0.2)]'
                    }`}
                  >
                    <MessageContent content={message.content} />

                    {message.metadata && (
                      <div className="mt-3 flex items-center gap-4 text-xs text-zinc-500">
                        <span>{message.metadata.model}</span>
                        {message.metadata.processingTime && (
                          <span>{message.metadata.processingTime}ms</span>
                        )}
                        {message.metadata.tokens && (
                          <span>{message.metadata.tokens} tokens</span>
                        )}
                      </div>
                    )}
                    
                    <div className="mt-2 text-xs text-zinc-500">{new Date(message.timestamp).toLocaleTimeString()}</div>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {isStreaming && messages.length > 0 && messages[messages.length - 1]?.content === '' && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex justify-start"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] bg-[#111318]/80 backdrop-blur-md">
                  <Bot className="h-4 w-4 text-zinc-400" />
                </div>
                <div className={`${glassPanel} p-4`}>
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 animate-pulse text-[#00d4c3]" />
                    <span className="text-sm text-zinc-500">Aegis AI is thinking…</span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          <div ref={messagesEndRef} />
        </div>

        <div data-aegis-stagger className={`${glassPanel} mt-auto p-4`}>
          <div className="flex items-end gap-3">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyPress}
              placeholder="Ask about vulnerabilities, logs, or hardening…"
              className="min-h-[44px] flex-1 resize-none border-0 bg-transparent text-sm text-zinc-100 outline-none placeholder:text-zinc-600"
              rows={1}
              disabled={isStreaming}
            />

            {isStreaming ? (
              <button
                type="button"
                onClick={abort}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-500/80 text-white shadow-md transition-all hover:scale-[1.05]"
                title="Stop generating"
              >
                <Square className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSendMessage(input)}
                disabled={!input.trim()}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#00d4c3] to-[#00a896] text-[#050505] shadow-md shadow-[#00d4c3]/20 transition-all hover:scale-[1.05] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100"
              >
                <Send className="h-4 w-4" />
              </button>
            )}
          </div>

          <p className="mt-2 text-xs text-zinc-600">Enter to send · Shift+Enter for new line</p>
        </div>
      </div>
    </div>
  );
}
