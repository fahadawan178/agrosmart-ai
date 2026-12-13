import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bot, MessageSquarePlus, Send, User } from 'lucide-react';
import api from '../services/api';
import { asArray, errMsg, fmtDateTime } from '../utils/helpers';
import { useLanguage } from '../context/LanguageContext';
import { EmptyState, LoadingSpinner, PageHeader } from '../components/ui';
import { useToast } from '../components/Toast';

export default function Assistant() {
  const { language, setLanguage } = useLanguage();
  const toast = useToast(); const qc = useQueryClient();
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const bottomRef = useRef(null);

  const conversations = useQuery({ queryKey: ['assistant-conversations'], queryFn: async () => asArray((await api.get('/assistant/conversations')).data) });

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const openConversation = useMutation({
    mutationFn: async (id) => (await api.get(`/assistant/conversations/${id}`)).data,
    onSuccess: (data) => { setConversationId(data.id); setMessages(asArray(data.messages)); },
    onError: (e) => toast.error(errMsg(e)),
  });

  const send = useMutation({
    mutationFn: async (message) => (await api.post('/assistant/chat', {
      message, language, ...(conversationId ? { conversation_id: conversationId } : {}),
    })).data,
    onSuccess: (data) => {
      setConversationId(data.conversation_id);
      setMessages((m) => [...m, { role: 'assistant', content: data.reply, created_at: new Date().toISOString(), source: data.source }]);
      qc.invalidateQueries({ queryKey: ['assistant-conversations'] });
    },
    onError: (e) => {
      toast.error(errMsg(e, 'The assistant could not reply. Please try again.'));
      setMessages((m) => [...m, { role: 'assistant', content: language === 'ur' ? 'معذرت، جواب نہیں مل سکا۔ دوبارہ کوشش کریں۔' : 'Sorry, I could not reply just now. Please try again.', created_at: new Date().toISOString() }]);
    },
  });

  const submit = (e) => {
    e.preventDefault();
    const message = input.trim();
    if (!message || send.isPending) return;
    setMessages((m) => [...m, { role: 'user', content: message, created_at: new Date().toISOString() }]);
    setInput('');
    send.mutate(message);
  };
  const newChat = () => { setConversationId(null); setMessages([]); setInput(''); };

  return (
    <div>
      <PageHeader title="AI Assistant" description="Ask about crops, weather, irrigation, pests and farm planning — in English or Urdu."
        action={(
          <div className="flex overflow-hidden rounded-xl border border-slate-200 text-xs font-bold dark:border-slate-700" role="group" aria-label="Assistant language">
            <button className={`px-3 py-2.5 ${language === 'en' ? 'bg-brand-600 text-white' : 'bg-white dark:bg-slate-900'}`} onClick={() => setLanguage('en')}>English</button>
            <button className={`px-3 py-2.5 ${language === 'ur' ? 'bg-brand-600 text-white' : 'bg-white dark:bg-slate-900'}`} onClick={() => setLanguage('ur')}>اردو</button>
          </div>
        )} />
      <div className="grid gap-4 lg:grid-cols-4">
        <aside className="card h-fit lg:col-span-1">
          <button className="btn-primary w-full" onClick={newChat}><MessageSquarePlus className="h-4 w-4" />New conversation</button>
          <h2 className="mb-2 mt-5 text-sm font-bold">Past conversations</h2>
          {conversations.isLoading ? <LoadingSpinner />
            : conversations.data?.length ? (
              <ul className="space-y-1.5">
                {conversations.data.map((c) => (
                  <li key={c.id}>
                    <button onClick={() => openConversation.mutate(c.id)}
                      className={`w-full rounded-xl px-3 py-2.5 text-start text-sm transition ${conversationId === c.id ? 'bg-brand-100 font-semibold text-brand-800 dark:bg-brand-900 dark:text-brand-100' : 'hover:bg-brand-50 dark:hover:bg-slate-800'}`}>
                      <span className="block truncate">{c.title || c.last_message || `Conversation #${c.id}`}</span>
                      <span className="block text-xs text-slate-400">{fmtDateTime(c.updated_at || c.created_at)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-slate-500 dark:text-slate-400">No conversations yet. Ask your first question!</p>}
        </aside>

        <section className="card flex h-[70vh] flex-col p-0 lg:col-span-3" aria-label="Chat">
          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
            {messages.length === 0 ? (
              <EmptyState title={language === 'ur' ? 'کوئی سوال پوچھیں' : 'Ask me anything about your farm'}
                description={language === 'ur' ? 'مثلاً: گندم کو کتنا پانی دینا چاہیے؟' : 'For example: “How often should I irrigate wheat?” or “Which fertilizer suits sandy soil?”'} />
            ) : messages.map((m, i) => (
              <div key={i} className={`flex gap-2.5 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${m.role === 'user' ? 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-200' : 'bg-brand-600 text-white'}`}>
                  {m.role === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                </span>
                <div className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${m.role === 'user' ? 'bg-brand-600 text-white' : 'bg-brand-50 text-slate-800 dark:bg-slate-800 dark:text-slate-100'}`}>
                  <p className="whitespace-pre-wrap">{m.content}</p>
                  {m.source && <p className="mt-1 text-[11px] opacity-60">Source: {m.source}</p>}
                </div>
              </div>
            ))}
            {send.isPending && <p className="ps-11 text-sm text-slate-400" role="status">Assistant is typing…</p>}
            <div ref={bottomRef} />
          </div>
          <form onSubmit={submit} className="flex gap-2 border-t border-slate-100 p-3 dark:border-slate-800">
            <label className="sr-only" htmlFor="assistant-input">Your message</label>
            <input id="assistant-input" className="input flex-1" value={input} onChange={(e) => setInput(e.target.value)}
              placeholder={language === 'ur' ? 'اپنا سوال لکھیں…' : 'Type your question…'} autoComplete="off" />
            <button className="btn-primary" disabled={!input.trim() || send.isPending} aria-label="Send message">
              <Send className="h-4 w-4 rtl:-scale-x-100" /><span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
