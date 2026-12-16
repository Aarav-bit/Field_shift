import React, { useEffect, useRef, useState } from 'react';
import { Loader2, MessageCircle, Send, Sprout, Trash2, X } from 'lucide-react';
import { BackendPriority, ChatTurn, fieldshiftApi } from '../api/fieldshiftApi';
import { FarmerLang } from '../i18n/farmerTranslations';

interface FarmerChatbotProps {
  zoneId: string;
  areaName: string;
  currentCrop: string;
  priority: BackendPriority | null;
  lang: FarmerLang;
  backendOnline: boolean;
}

interface UiMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  inScope?: boolean;
  isError?: boolean;
}

const CHAT_COPY: Record<
  FarmerLang,
  {
    buttonLabel: string;
    title: string;
    scopeBadge: string;
    placeholder: string;
    thinking: string;
    offline: string;
    clearTitle: string;
    closeTitle: string;
    sendTitle: string;
    welcome: (area: string, crop: string) => string;
    quickPrompts: string[];
    errorFallback: string;
  }
> = {
  en: {
    buttonLabel: 'Ask Bhoomi',
    title: 'Bhoomi',
    scopeBadge: 'Farming only',
    placeholder: 'Ask Bhoomi about your crop, soil, water...',
    thinking: 'Bhoomi is checking your field...',
    offline: 'Server is offline. Start backend to chat.',
    clearTitle: 'Clear chat',
    closeTitle: 'Close chat',
    sendTitle: 'Send question',
    welcome: (area, crop) =>
      `Namaste! I'm Bhoomi. Ask me about your ${crop} field in ${area} — watering, soil health, weather, pests, or next crop shift.`,
    quickPrompts: [
      'Should I water my field today?',
      'Which crop should I shift to?',
      'How is my soil health?',
      'Which corner needs attention?',
    ],
    errorFallback: 'Could not reach Bhoomi. Please try again.',
  },
  hi: {
    buttonLabel: 'भूमि से पूछें',
    title: 'भूमि',
    scopeBadge: 'सिर्फ खेती के सवाल',
    placeholder: 'भूमि से फसल, मिट्टी, पानी के बारे में पूछें...',
    thinking: 'भूमि खेत की जानकारी देख रही है...',
    offline: 'सर्वर बंद है। चैट के लिए सर्वर चालू करें।',
    clearTitle: 'चैट साफ करें',
    closeTitle: 'चैट बंद करें',
    sendTitle: 'सवाल भेजें',
    welcome: (area, crop) =>
      `नमस्ते! मैं भूमि हूँ। ${area} में आपकी ${crop} फसल के बारे में सिंचाई, मिट्टी, मौसम, कीट या अगली फसल से जुड़ा कोई भी सवाल पूछें।`,
    quickPrompts: [
      'क्या आज खेत में पानी देना चाहिए?',
      'अगली फसल कौन सी बदलनी चाहिए?',
      'मेरी मिट्टी की सेहत कैसी है?',
      'किस कोने पर ध्यान देना चाहिए?',
    ],
    errorFallback: 'भूमि से संपर्क नहीं हो सका। कृपया फिर से प्रयास करें।',
  },
  pa: {
    buttonLabel: 'ਭੂਮੀ ਨੂੰ ਪੁੱਛੋ',
    title: 'ਭੂਮੀ',
    scopeBadge: 'ਸਿਰਫ਼ ਖੇਤੀ ਸਵਾਲ',
    placeholder: 'ਭੂਮੀ ਨੂੰ ਫ਼ਸਲ, ਮਿੱਟੀ, ਪਾਣੀ ਬਾਰੇ ਪੁੱਛੋ...',
    thinking: 'ਭੂਮੀ ਖੇਤ ਦੀ ਜਾਣਕਾਰੀ ਵੇਖ ਰਹੀ ਹੈ...',
    offline: 'ਸਰਵਰ ਬੰਦ ਹੈ। ਚੈਟ ਲਈ ਸਰਵਰ ਚਾਲੂ ਕਰੋ।',
    clearTitle: 'ਚੈਟ ਸਾਫ਼ ਕਰੋ',
    closeTitle: 'ਚੈਟ ਬੰਦ ਕਰੋ',
    sendTitle: 'ਸਵਾਲ ਭੇਜੋ',
    welcome: (area, crop) =>
      `ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ ਭੂਮੀ ਹਾਂ। ${area} ਵਿੱਚ ਆਪਣੀ ${crop} ਫ਼ਸਲ ਬਾਰੇ ਸਿੰਚਾਈ, ਮਿੱਟੀ, ਮੌਸਮ, ਕੀੜੇ ਜਾਂ ਅਗਲੀ ਫ਼ਸਲ ਬਾਰੇ ਪੁੱਛੋ।`,
    quickPrompts: [
      'ਕੀ ਅੱਜ ਖੇਤ ਨੂੰ ਪਾਣੀ ਦੇਣਾ ਚਾਹੀਦਾ ਹੈ?',
      'ਅਗਲੀ ਫ਼ਸਲ ਕਿਹੜੀ ਬਦਲਣੀ ਚਾਹੀਦੀ ਹੈ?',
      'ਮੇਰੀ ਮਿੱਟੀ ਦੀ ਸਿਹਤ ਕਿਵੇਂ ਹੈ?',
      'ਕਿਹੜੇ ਕੋਨੇ ਵੱਲ ਧਿਆਨ ਦੇਣਾ ਚਾਹੀਦਾ ਹੈ?',
    ],
    errorFallback: 'ਭੂਮੀ ਨਾਲ ਸੰਪਰਕ ਨਹੀਂ ਹੋ ਸਕਿਆ। ਕਿਰਪਾ ਕਰਕੇ ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ।',
  },
  mr: {
    buttonLabel: 'भूमीला विचारा',
    title: 'भूमी',
    scopeBadge: 'फक्त शेती प्रश्न',
    placeholder: 'भूमीला पीक, माती, पाण्याबद्दल विचारा...',
    thinking: 'भूमी शेताची माहिती तपासत आहे...',
    offline: 'सर्व्हर बंद आहे. चॅटसाठी सर्व्हर सुरू करा.',
    clearTitle: 'चॅट साफ करा',
    closeTitle: 'चॅट बंद करा',
    sendTitle: 'प्रश्न पाठवा',
    welcome: (area, crop) =>
      `नमस्कार! मी भूमी आहे. ${area} मधील तुमच्या ${crop} पिकाबद्दल सिंचन, माती, हवामान, कीड किंवा पुढील पीक बदलाविषयी विचारा.`,
    quickPrompts: [
      'आज शेताला पाणी द्यावे का?',
      'पुढील पीक कोणते बदलावे?',
      'माझ्या मातीचे आरोग्य कसे आहे?',
      'कोणत्या कोपऱ्याकडे लक्ष द्यावे?',
    ],
    errorFallback: 'भूमीशी संपर्क होऊ शकला नाही. कृपया पुन्हा प्रयत्न करा.',
  },
};

export const FarmerChatbot: React.FC<FarmerChatbotProps> = ({
  zoneId,
  areaName,
  currentCrop,
  priority,
  lang,
  backendOnline,
}) => {
  const c = CHAT_COPY[lang] ?? CHAT_COPY.en;
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Reset conversation when switching village/zone so answers never mix field data
  useEffect(() => {
    setMessages([]);
  }, [zoneId]);

  useEffect(() => {
    if (open) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      inputRef.current?.focus();
    }
  }, [open, messages.length, sending]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || sending || !backendOnline) return;

    // Exclude off-topic or error pairs from LLM context history
    const history: ChatTurn[] = [];
    for (let i = 0; i < messages.length; i += 1) {
      const m = messages[i];
      if (m.isError) continue;
      if (m.role === 'user') {
        const next = messages[i + 1];
        if (next && next.role === 'assistant' && next.inScope === false) {
          i += 1;
          continue;
        }
        history.push({ role: 'user', content: m.content });
      } else if (m.inScope !== false) {
        history.push({ role: 'assistant', content: m.content });
      }
    }

    const userMsg: UiMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const res = await fieldshiftApi.sendChatMessage({
        zoneId,
        message: text,
        lang,
        priority,
        history: history.slice(-6),
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          inScope: res.in_scope,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content: err instanceof Error ? err.message : c.errorFallback,
          isError: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 flex flex-col items-end gap-2.5">
      {open && (
        <section
          role="dialog"
          aria-label={c.title}
          className="w-[calc(100vw-2rem)] sm:w-[390px] h-[510px] max-h-[78vh] rounded-2xl bg-[#1D2818]/92 backdrop-blur-2xl border border-white/20 shadow-[0_32px_90px_rgba(0,0,0,0.58),inset_0_1px_0_rgba(255,255,255,0.2)] flex flex-col overflow-hidden text-white"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-white/15 bg-white/[0.04] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 flex items-center justify-center shrink-0">
                <Sprout className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm font-semibold text-white truncate">{c.title}</h2>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[11px] font-medium text-emerald-200 shrink-0">
                    {c.scopeBadge}
                  </span>
                </div>
                <p className="text-xs text-white/65 truncate">{areaName}</p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  title={c.clearTitle}
                  aria-label={c.clearTitle}
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/15 text-white/75 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                title={c.closeTitle}
                aria-label={c.closeTitle}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/15 text-white/85 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-2.5">
            <div className="rounded-xl bg-white/[0.07] border border-white/15 px-3 py-2.5 text-[13px] text-white/90 leading-relaxed">
              {c.welcome(areaName, currentCrop)}
            </div>

            {messages.length === 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {c.quickPrompts.map((promptText) => (
                  <button
                    key={promptText}
                    type="button"
                    disabled={!backendOnline || sending}
                    onClick={() => void sendMessage(promptText)}
                    className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] border border-white/15 text-xs font-medium text-white/90 text-left cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    {promptText}
                  </button>
                ))}
              </div>
            )}

            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#356B2B] border border-white/20 text-white rounded-br-sm'
                      : msg.isError
                        ? 'bg-red-500/15 border border-red-400/35 text-red-100 rounded-bl-sm'
                        : msg.inScope === false
                          ? 'bg-amber-500/15 border border-amber-400/35 text-amber-100 rounded-bl-sm'
                          : 'bg-white/[0.08] border border-white/15 text-white/95 rounded-bl-sm'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-bl-sm bg-white/[0.08] border border-white/15 px-3.5 py-2 text-[13px] text-white/75 inline-flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-300" />
                  <span>{c.thinking}</span>
                </div>
              </div>
            )}
            <div ref={listEndRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={handleSubmit}
            className="p-3 border-t border-white/15 bg-white/[0.03] shrink-0 space-y-1.5"
          >
            {!backendOnline && (
              <div className="text-xs text-amber-200 px-1">{c.offline}</div>
            )}
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={c.placeholder}
                maxLength={600}
                disabled={!backendOnline || sending}
                className="flex-1 h-10 px-3.5 rounded-xl bg-white/10 border border-white/20 text-[13px] text-white placeholder:text-white/45 focus:outline-none focus:border-emerald-400/60 disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!backendOnline || sending || !input.trim()}
                title={c.sendTitle}
                aria-label={c.sendTitle}
                className="h-10 w-10 rounded-xl bg-[#356B2B] hover:bg-[#3F7D33] disabled:bg-white/10 disabled:text-white/40 border border-white/20 text-white inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={c.buttonLabel}
        className="h-11 px-4 rounded-full bg-gradient-to-br from-[#356B2B] to-[#274B1F] hover:brightness-110 border border-white/25 text-white text-[13px] font-semibold shadow-[0_12px_32px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.25)] inline-flex items-center gap-2 cursor-pointer transition-all"
      >
        {open ? <X className="w-4 h-4" /> : <MessageCircle className="w-4 h-4" />}
        <span>{c.buttonLabel}</span>
      </button>
    </div>
  );
};
