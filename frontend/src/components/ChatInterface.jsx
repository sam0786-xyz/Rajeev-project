import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Sparkles, Code, Mic, MicOff } from 'lucide-react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { cn } from '../lib/utils';

const ChatInterface = () => {
    const [messages, setMessages] = useState([
        { role: 'assistant', content: "Hello! I'm CodeMate, your AI coding buddy. How can I help you today?" }
    ]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [settings, setSettings] = useState({ skill_level: 'beginner', language_pref: 'auto' });
    const [sessions, setSessions] = useState([]);
    const [sessionId, setSessionId] = useState('default');
    const [recording, setRecording] = useState(false);
    const mediaRecorderRef = useRef(null);
    const messagesEndRef = useRef(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    useEffect(() => {
        const fetchInitial = async () => {
            try {
                const [historyRes, settingsRes, sessionsRes] = await Promise.all([
                    fetch('http://localhost:8000/api/history?session_id=default'),
                    fetch('http://localhost:8000/api/settings'),
                    fetch('http://localhost:8000/api/sessions'),
                ]);
                const historyData = await historyRes.json();
                const settingsData = await settingsRes.json();
                const sessionsData = await sessionsRes.json();
                if (historyData?.history?.length) {
                    setMessages(historyData.history);
                }
                if (settingsData) {
                    setSettings(settingsData);
                }
                if (sessionsData?.sessions) {
                    setSessions(sessionsData.sessions);
                }
            } catch {
                // ignore
            }
        };
        fetchInitial();
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!input.trim()) return;

        const userMessage = { role: 'user', content: input };
        setMessages(prev => [...prev, userMessage]);
        setInput('');
        setIsLoading(true);

        try {
            const response = await fetch('http://localhost:8000/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    messages: [...messages, userMessage].map(m => ({ role: m.role, content: m.content })),
                    session_id: sessionId
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.detail || 'Failed to get response');
            }

            setMessages(prev => [...prev, { role: 'assistant', content: data.response }]);
        } catch (error) {
            console.error('Error:', error);
            let errorMessage = "Sorry, something went wrong. Please try again.";

            if (error.message.includes("Could not connect to Ollama")) {
                errorMessage = "Error: Could not connect to Ollama. Please make sure Ollama is running (run 'ollama serve').";
            } else if (error.message.includes("Ollama request timed out")) {
                errorMessage = "Error: The AI is taking too long to respond. Please try again.";
            } else if (error.message) {
                errorMessage = `Error: ${error.message}`;
            }

            setMessages(prev => [...prev, { role: 'assistant', content: errorMessage }]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleSettingChange = async (key, value) => {
        const updated = { ...settings, [key]: value };
        setSettings(updated);
        try {
            await fetch('http://localhost:8000/api/settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    skill_level: updated.skill_level,
                    language_pref: updated.language_pref,
                }),
            });
        } catch {
            // ignore
        }
    };

    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const mr = new MediaRecorder(stream);
            mediaRecorderRef.current = mr;
            const chunks = [];
            mr.ondataavailable = ev => { if (ev.data.size > 0) chunks.push(ev.data); };
            mr.onstop = async () => {
                const blob = new Blob(chunks, { type: 'audio/webm' });
                const formData = new FormData();
                formData.append('audio', blob, 'recording.webm');
                try {
                    const res = await fetch('http://localhost:8000/api/transcribe', {
                        method: 'POST',
                        body: formData,
                    });
                    const data = await res.json();
                    if (data?.text) setInput(prev => (prev ? prev + ' ' + data.text : data.text));
                } catch {
                    // ignore
                }
            };
            mr.start();
            setRecording(true);
        } catch {
            setRecording(false);
        }
    };

    const stopRecording = () => {
        const mr = mediaRecorderRef.current;
        if (mr && mr.state !== 'inactive') {
            mr.stop();
        }
        setRecording(false);
    };

    const createSession = async () => {
        const name = prompt('New session name');
        if (!name) return;
        try {
            const res = await fetch('http://localhost:8000/api/sessions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) });
            const data = await res.json();
            if (data?.id) {
                const listRes = await fetch('http://localhost:8000/api/sessions');
                const listData = await listRes.json();
                setSessions(listData.sessions || []);
                setSessionId(name);
                const hist = await fetch(`http://localhost:8000/api/history?session_id=${encodeURIComponent(name)}`);
                const histData = await hist.json();
                setMessages(histData.history || []);
            }
        } catch {
            /* ignore */
        }
    };

    return (
        <div className="flex-1 flex flex-col h-screen bg-dark relative overflow-hidden">
            {/* Background Glow */}
            <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
                <div className="absolute top-[-10%] right-[-10%] w-[500px] h-[500px] bg-primary/20 rounded-full blur-[100px]" />
                <div className="absolute bottom-[-10%] left-[-10%] w-[500px] h-[500px] bg-secondary/20 rounded-full blur-[100px]" />
            </div>

            {/* Header */}
            <header className="h-16 glass flex items-center px-6 justify-between z-10">
                <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-primary" />
                    <span className="font-semibold text-white">New Chat</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-gray-300">
                    <select
                        value={sessionId}
                        onChange={async (e) => {
                            const v = e.target.value; setSessionId(v);
                            try { const r = await fetch(`http://localhost:8000/api/history?session_id=${encodeURIComponent(v)}`); const d = await r.json(); setMessages(d.history || []);} catch { /* ignore */ }
                        }}
                        className="bg-dark-lighter border border-white/10 rounded px-2 py-1"
                    >
                        <option value="default">default</option>
                        {sessions.map(s => (<option key={s.id} value={s.name}>{s.name}</option>))}
                    </select>
                    <button onClick={createSession} className="px-2 py-1 rounded bg-primary/20 text-white">New</button>
                    <select
                        value={settings.skill_level}
                        onChange={(e) => handleSettingChange('skill_level', e.target.value)}
                        className="bg-dark-lighter border border-white/10 rounded px-2 py-1"
                    >
                        <option value="beginner">Beginner</option>
                        <option value="intermediate">Intermediate</option>
                        <option value="advanced">Advanced</option>
                    </select>
                    <select
                        value={settings.language_pref}
                        onChange={(e) => handleSettingChange('language_pref', e.target.value)}
                        className="bg-dark-lighter border border-white/10 rounded px-2 py-1"
                    >
                        <option value="auto">Auto</option>
                        <option value="en">English</option>
                        <option value="hi">Hindi</option>
                    </select>
                    <div className="flex items-center gap-2 text-sm text-gray-400">
                        <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                        Online
                    </div>
                </div>
            </header>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 z-10 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
                <AnimatePresence initial={false}>
                    {messages.map((msg, idx) => (
                        <Motion.div
                            key={idx}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.3 }}
                            className={cn(
                                "flex gap-4 max-w-3xl mx-auto",
                                msg.role === 'user' ? "flex-row-reverse" : "flex-row"
                            )}
                        >
                            <div className={cn(
                                "w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0",
                                msg.role === 'user' ? "bg-primary" : "bg-secondary"
                            )}>
                                {msg.role === 'user' ? <User className="w-5 h-5 text-white" /> : <Bot className="w-5 h-5 text-white" />}
                            </div>

                            <div className={cn(
                                "p-4 rounded-2xl max-w-[80%]",
                                msg.role === 'user'
                                    ? "bg-primary/10 border border-primary/20 text-white rounded-tr-none"
                                    : "glass text-gray-200 rounded-tl-none"
                            )}>
                                <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                            </div>
                        </Motion.div>
                    ))}
                    {isLoading && (
                        <Motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="flex gap-4 max-w-3xl mx-auto"
                        >
                            <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center flex-shrink-0">
                                <Bot className="w-5 h-5 text-white" />
                            </div>
                            <div className="glass p-4 rounded-2xl rounded-tl-none flex gap-1">
                                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                            </div>
                        </Motion.div>
                    )}
                </AnimatePresence>
                <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="p-6 z-10">
                <div className="max-w-3xl mx-auto relative">
                    <form onSubmit={handleSubmit} className="relative group">
                        <div className="absolute -inset-0.5 bg-gradient-to-r from-primary to-secondary rounded-xl opacity-30 group-hover:opacity-100 transition duration-200 blur"></div>
                        <div className="relative flex items-center bg-dark-lighter rounded-xl border border-white/10 focus-within:border-white/20 transition-colors">
                            <button type="button" className="p-4 text-gray-400 hover:text-white transition-colors" onClick={recording ? stopRecording : startRecording}>
                                {recording ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                            </button>
                            <input
                                type="text"
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                placeholder="Ask CodeMate anything..."
                                className="flex-1 bg-transparent border-none outline-none text-white placeholder-gray-500 h-14"
                            />
                            <button
                                type="submit"
                                disabled={!input.trim() || isLoading}
                                className="p-4 text-primary hover:text-primary/80 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                <Send className="w-5 h-5" />
                            </button>
                        </div>
                    </form>
                    <p className="text-center text-xs text-gray-500 mt-3">
                        CodeMate can make mistakes. Consider checking important information.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default ChatInterface;
