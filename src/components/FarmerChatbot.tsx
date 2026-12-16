import React, { FormEvent, useEffect, useRef, useState } from 'react';
import {
  MessageCircle,
  Send,
  Sparkles,
  Sprout,
  Volume2,
  X,
  Loader2,
} from 'lucide-react';
import { BackendPriority, fieldshiftApi } from '../api/fieldshiftApi';
import { getCropLabel } from '../data/cropOptions';
import { FarmerLang } from '../i18n/farmerTranslations';
import { localizeAreaName, localizeCity } from '../i18n/localizeDomainData';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface FarmerChatbotProps {
  zoneId: string;
  areaName: string;
  city: string;
  cropId: string;
  month: number;
  priority: BackendPriority | 'auto';
  lang: FarmerLang;
  backendOnline: boolean;
}

export const FarmerChatbot: React.FC<FarmerChatbotProps> = ({
  zoneId,
  areaName,
  city,
  cropId,
  month,
  priority,
  lang,
  backendOnline,
}) => {
  const hi = lang === 'hi';
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [quickChips, setQuickChips] = useState<string[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const listRef = useRef<HTMLDivElement | null>(null);

  const localArea = localizeAreaName(areaName, lang);
  const localCity = localizeCity(city, lang);
  const localCrop = getCropLabel(cropId, lang);

  useEffect(() => {
    const welcomeText = hi
      ? `नमस्ते! मैं किसान सहायक हूँ। अभी आपका खेत ${localArea} (${localCity}) और फसल ${localCrop} चुनी हुई है। आप मौसम, सिंचाई, अगली फसल या मिट्टी के बारे में कुछ भी पूछ सकते हैं।`
      : `Namaste! I am Kisan Sahayak. Your active field is ${localArea} (${localCity}) and crop is ${localCrop}. Ask me anything about crop condition, irrigation, weather, soil, or what to plant next.`;

    setMessages((prev) => {
      if (prev.length === 0) {
        return [{ id: 'welcome', role: 'assistant', text: welcomeText }];
      }
      if (prev.length === 1 && prev[0].id === 'welcome') {
        return [{ id: 'welcome', role: 'assistant', text: welcomeText }];
      }
      return prev;
    });

    setQuickChips(
      hi
        ? [
            'मेरी फसल की स्थिति कैसी है?',
            'इसके बाद अगली फसल क्या लगाएं?',
            'क्या अभी सिंचाई करनी चाहिए?',
            'मिट्टी और खाद के लिए सलाह दें',
          ]
        : [
            'How is my current crop doing?',
            'What should I plant next season?',
            'Do I need to irrigate right now?',
            'Compare best crop rotations',
          ]
    );
  }, [lang, localArea, localCity, localCrop, hi]);

  useEffect(() => {
    if (open && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, open, sending]);

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setSending(true);

    try {
      if (!backendOnline) {
        throw new Error('offline');
      }
      const res = await fieldshiftApi.sendFarmerChat({
        message: trimmed,
        zone_id: zoneId,
        crop: cropId,
        month,
        priority: priority === 'auto' ? null : priority,
        lang: hi ? 'hi' : 'en',
        history: nextHistory.slice(-6).map((m) => ({ role: m.role, text: m.text })),
      });
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: res.reply },
      ]);
      if (res.suggested_followups?.length) {
        setQuickChips(res.suggested_followups);
      }
    } catch {
      const fallback = hi
        ? `अभी सर्वर से जुड़ाव नहीं हो पा रहा है। कृपया ऊपर डैशबोर्ड में ${localArea} की ताज़ा फसल व मौसम सलाह देखें या थोड़ी देर बाद पूछें।`
        : `Could not reach the farm server right now. Check the live cards on your dashboard for ${localArea} or try again in a moment.`;
      setMessages((prev) => [
        ...prev,
        { id: `err-${Date.now()}`, role: 'assistant', text: fallback },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const toggleSpeak = (msg: ChatMessage) => {
    if (!('speechSynthesis' in window)) return;
    if (speakingId === msg.id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(msg.text.replace(/\*\*/g, ''));
    utter.lang = hi ? 'hi-IN' : 'en-IN';
    utter.onend = () => setSpeakingId(null);
    utter.onerror = () => setSpeakingId(null);
    setSpeakingId(msg.id);
    window.speechSynthesis.speak(utter);
  };

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 flex flex-col items-end">
      {open && (
        <section
          aria-label={hi ? 'किसान सहायक चैटबॉट' : 'Kisan Sahayak Assistant'}
          className="mb-3 w-[calc(100vw-2rem)] sm:w-[400px] max-h-[76vh] rounded-3xl border border-[#C8D4BC] bg-[#FCFBF7] shadow-[0_24px_60px_rgba(20,40,22,0.24)] flex flex-col overflow-hidden"
        >
          <div className="bg-[#1B3B1E] text-white px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-2xl bg-[#386B34] border border-white/20 flex items-center justify-center shrink-0">
                <Sprout className="w-5 h-5 text-[#CBE3B4]" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-sm font-bold leading-tight">
                  <span>{hi ? 'किसान सहायक' : 'Kisan Sahayak'}</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-[#D6ECC0]">
                    <Sparkles className="w-2.5 h-2.5" />
                    AI
                  </span>
                </div>
                <p className="text-[11px] text-[#CDE0C2] truncate mt-0.5">
                  {localArea}, {localCity} · {localCrop}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={hi ? 'चैट बंद करें' : 'Close chat'}
              className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/90 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            ref={listRef}
            className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3 bg-[#F6F4EC]"
          >
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed whitespace-pre-line shadow-xs ${
                      isUser
                        ? 'bg-[#2B6229] text-white rounded-br-sm'
                        : 'bg-white border border-[#DCE3D3] text-[#1D2F1F] rounded-bl-sm'
                    }`}
                  >
                    {msg.text.replace(/\*\*/g, '')}
                  </div>
                  {!isUser && 'speechSynthesis' in window && (
                    <button
                      type="button"
                      onClick={() => toggleSpeak(msg)}
                      className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#3B6638] hover:text-[#1B3B1E] px-1 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      {speakingId === msg.id ? (hi ? 'रोकें' : 'Stop') : hi ? 'सुनें' : 'Listen'}
                    </button>
                  )}
                </div>
              );
            })}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-[#4C624D] px-1">
                <Loader2 className="w-4 h-4 animate-spin text-[#2B6229]" />
                <span>{hi ? 'आपके खेत का डेटा देख रहे हैं…' : 'Checking your field data…'}</span>
              </div>
            )}
          </div>

          {quickChips.length > 0 && (
            <div className="px-3 py-2 bg-[#FCFBF7] border-t border-[#E4E9DD] flex gap-1.5 overflow-x-auto">
              {quickChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => void sendMessage(chip)}
                  disabled={sending}
                  className="shrink-0 rounded-full border border-[#BBD0AA] bg-[#EEF5E7] hover:bg-[#DFECD3] px-3 py-1 text-[11.5px] font-semibold text-[#234C22] transition-colors cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="p-2.5 bg-white border-t border-[#DCE3D3] flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                hi ? 'फसल, सिंचाई या मौसम पूछें…' : 'Ask about crops, water, or weather…'
              }
              className="flex-1 min-w-0 h-10 rounded-xl border border-[#C6D2BC] bg-[#FBFBF8] px-3 text-sm text-[#182B1A] placeholder:text-[#768575] focus:outline-none focus:border-[#2B6229]"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              aria-label={hi ? 'भेजें' : 'Send'}
              className="h-10 w-10 rounded-xl bg-[#2B6229] hover:bg-[#214D1F] disabled:opacity-45 text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={hi ? 'किसान सहायक खोलें' : 'Open Kisan Sahayak Assistant'}
        className="group inline-flex items-center gap-2.5 rounded-full bg-[#1B3B1E] hover:bg-[#254F29] text-white pl-4 pr-5 py-3 shadow-[0_14px_34px_rgba(20,42,22,0.34)] border border-[#6E9D67]/50 transition-all cursor-pointer"
      >
        <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-[#3A7536]">
          <MessageCircle className="w-4 h-4 text-white" />
          <span
            className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#1B3B1E] ${
              backendOnline ? 'bg-[#7CE06E]' : 'bg-amber-400'
            }`}
          />
        </span>
        <span className="text-left">
          <span className="block text-xs font-extrabold tracking-tight leading-none">
            {hi ? 'किसान सहायक' : 'Ask Farm Helper'}
          </span>
          <span className="block text-[10.5px] text-[#CDE0C2] mt-0.5 leading-none">
            {open ? (hi ? 'बंद करें' : 'Minimize') : hi ? 'कोई भी सवाल पूछें' : 'Crop & weather Q&A'}
          </span>
        </span>
      </button>
    </div>
  );
};
