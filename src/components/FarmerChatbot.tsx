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
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideLauncher?: boolean;
  sunlight?: boolean;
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
  open: controlledOpen,
  onOpenChange,
  hideLauncher = false,
  sunlight = false,
}) => {
  const c = CHAT_COPY[lang] ?? CHAT_COPY.en;
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = controlledOpen ?? uncontrolledOpen;
  const setOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    const resolved = typeof next === 'function' ? next(open) : next;
    if (onOpenChange) onOpenChange(resolved);
    else setUncontrolledOpen(resolved);
  };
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

  if (!open && hideLauncher) return null;

  const panelClass = sunlight
    ? 'bg-white border border-[#C6D1BF] text-[#111827] shadow-2xl'
    : 'bg-[#172114]/96 backdrop-blur-2xl border border-white/25 text-white shadow-[0_32px_90px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.2)]';
  const hdrClass = sunlight
    ? 'border-b border-[#D4DEC9] bg-[#F3F6F0]'
    : 'border-b border-white/15 bg-white/[0.05]';
  const mutedText = sunlight ? 'text-[#4B5563]' : 'text-white/80';
  const iconBtn = sunlight
    ? 'bg-[#E7EDE2] hover:bg-[#D8E2D0] text-[#1F2937]'
    : 'bg-white/10 hover:bg-white/20 text-white';
  const assistantBubble = sunlight
    ? 'bg-[#F3F6F0] border border-[#D4DEC9] text-[#111827]'
    : 'bg-white/10 border border-white/20 text-white';
  const refusalBubble = sunlight
    ? 'bg-amber-50 border border-amber-400 text-amber-950'
    : 'bg-amber-500/20 border border-amber-400/50 text-amber-50';
  const errBubble = sunlight
    ? 'bg-red-50 border border-red-400 text-red-900'
    : 'bg-red-500/20 border border-red-400/50 text-red-100';
  const inputClass = sunlight
    ? 'bg-[#F7F9F5] border-[#B8C6AE] text-[#111827] placeholder:text-[#6B7280] focus:border-[#1E561C]'
    : 'bg-white/12 border-white/25 text-white placeholder:text-white/60 focus:border-emerald-300';

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-50 flex flex-col items-end gap-2.5">
      {open && (
        <section
          role="dialog"
          aria-label={c.title}
          className={`w-[calc(100vw-2rem)] sm:w-[400px] h-[520px] max-h-[80vh] rounded-2xl flex flex-col overflow-hidden ${panelClass}`}
        >
          {/* Header */}
          <div className={`px-4 py-3 flex items-center justify-between gap-2 shrink-0 ${hdrClass}`}>
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${
                  sunlight
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                    : 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                }`}
              >
                <Sprout className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm font-bold truncate">{c.title}</h2>
                  <span
                    className={`px-2 py-0.5 rounded-full border text-xs font-medium shrink-0 ${
                      sunlight
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                        : 'bg-emerald-500/20 border-emerald-400/40 text-emerald-100'
                    }`}
                  >
                    {c.scopeBadge}
                  </span>
                </div>
                <p className={`text-xs truncate ${mutedText}`}>{areaName}</p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  title={c.clearTitle}
                  aria-label={c.clearTitle}
                  className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer ${iconBtn}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                title={c.closeTitle}
                aria-label={c.closeTitle}
                className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer ${iconBtn}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-2.5">
            <div className={`rounded-xl px-3.5 py-2.5 text-[13px] leading-relaxed ${assistantBubble}`}>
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
                    className={`px-3 py-1.5 rounded-xl border text-xs font-semibold text-left cursor-pointer disabled:opacity-50 transition-colors ${
                      sunlight
                        ? 'bg-white border-[#B8C6AE] text-[#1F2937] hover:bg-[#EEF2EB]'
                        : 'bg-white/[0.08] hover:bg-white/[0.16] border-white/20 text-white'
                    }`}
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
                      ? sunlight
                        ? 'bg-[#1E561C] text-white rounded-br-sm'
                        : 'bg-[#356B2B] border border-white/25 text-white rounded-br-sm'
                      : msg.isError
                        ? `${errBubble} rounded-bl-sm`
                        : msg.inScope === false
                          ? `${refusalBubble} rounded-bl-sm`
                          : `${assistantBubble} rounded-bl-sm`
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex justify-start">
                <div className={`rounded-2xl rounded-bl-sm px-3.5 py-2 text-[13px] inline-flex items-center gap-2 ${assistantBubble} ${mutedText}`}>
                  <Loader2 className={`w-3.5 h-3.5 animate-spin ${sunlight ? 'text-[#1E561C]' : 'text-emerald-300'}`} />
                  <span>{c.thinking}</span>
                </div>
              </div>
            )}
            <div ref={listEndRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={handleSubmit}
            className={`p-3 shrink-0 space-y-1.5 ${sunlight ? 'border-t border-[#D4DEC9] bg-[#F3F6F0]' : 'border-t border-white/15 bg-white/[0.04]'}`}
          >
            {!backendOnline && (
              <div className={`text-xs font-medium px-1 ${sunlight ? 'text-amber-900' : 'text-amber-200'}`}>{c.offline}</div>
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
                className={`flex-1 h-10 px-3.5 rounded-xl border text-[13px] focus:outline-none disabled:opacity-50 ${inputClass}`}
              />
              <button
                type="submit"
                disabled={!backendOnline || sending || !input.trim()}
                title={c.sendTitle}
                aria-label={c.sendTitle}
                className={`h-10 w-10 rounded-xl disabled:opacity-40 text-white inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                  sunlight ? 'bg-[#1E561C] hover:bg-[#164215]' : 'bg-[#356B2B] hover:bg-[#3F7D33] border border-white/25'
                }`}
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </section>
      )}

      {!hideLauncher && (
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-label={c.buttonLabel}
          className="h-11 px-4 rounded-full bg-gradient-to-br from-[#356B2B] to-[#274B1F] hover:brightness-110 border border-white/25 text-white text-[13px] font-semibold shadow-[0_12px_32px_rgba(0,0,0,0.45)] inline-flex items-center gap-2 cursor-pointer transition-all"
        >
          {open ? <X className="w-4 h-4" /> : <MessageCircle className="w-4 h-4" />}
          <span>{c.buttonLabel}</span>
        </button>
      )}
    </div>
  );
};
