
import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { MedicalForm } from './components/MedicalForm';
import { MissingInfoNote } from './components/MissingInfoNote';
import { MedicalRecord, getInitialRecord, INITIAL_RECORD, AnalysisResult, ChatMessage, MissingItem, SavedRecord } from './types';
import { analyzeConsultation } from './services/geminiService';
import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";

const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
const STORAGE_KEY = 'scribe_medical_history';

function base64EncodeAudio(float32Array: Float32Array): string {
    const int16Array = new Int16Array(float32Array.length);
    for (let i = 0; i < float32Array.length; i++) {
        let s = Math.max(-1, Math.min(1, float32Array[i]));
        int16Array[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
    }
    let binary = '';
    const bytes = new Uint8Array(int16Array.buffer);
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

const getCurrentSystemDate = () => {
    return new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\//g, '-');
};

function App() {
  const [status, setStatus] = useState<'idle' | 'recording' | 'paused'>('idle');
  const [activeTab, setActiveTab] = useState<'chat' | 'history'>('chat');
  const [history, setHistory] = useState<SavedRecord[]>([]);
  
  const statusRef = useRef<'idle' | 'recording' | 'paused'>('idle');
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  // Load history from localStorage
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        setHistory(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse history", e);
      }
    }
  }, []);

  // Save history to localStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
  }, [history]);

  const [isConnecting, setIsConnecting] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const [liveTranscript, setLiveTranscript] = useState<string>('');
  const [lastAnalyzedIndex, setLastAnalyzedIndex] = useState<number>(0);
  const [structuredDialogue, setStructuredDialogue] = useState<ChatMessage[]>([]);
  const [medicalData, setMedicalData] = useState<MedicalRecord>(getInitialRecord());
  const [missingQuestions, setMissingQuestions] = useState<MissingItem[]>([]);
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const reconnectTimeoutRef = useRef<number | null>(null);

  const cleanupAudio = useCallback((fullReset = true) => {
    if (processorRef.current) {
      try { processorRef.current.disconnect(); } catch (e) {}
      processorRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (audioContextRef.current) {
      if (audioContextRef.current.state !== 'closed') {
        try { audioContextRef.current.close(); } catch (e) {}
      }
      audioContextRef.current = null;
    }
    if (sessionPromiseRef.current) {
        sessionPromiseRef.current.then(session => {
            try { session.close(); } catch(e) {}
        });
        sessionPromiseRef.current = null;
    }
    if (fullReset && reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
    }
  }, []);

  const startSession = async () => {
    if (statusRef.current === 'recording') return;
    setActiveTab('chat');
    
    if (statusRef.current === 'idle') {
        setLiveTranscript('');
        setStructuredDialogue([]);
        setMedicalData(getInitialRecord());
        setLastAnalyzedIndex(0);
    }

    try {
      setIsConnecting(true);
      const audioContext = new AudioContextClass({ sampleRate: 16000 }); 
      await audioContext.resume();
      audioContextRef.current = audioContext;
      
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: { channelCount: 1, sampleRate: 16000, echoCancellation: true, noiseSuppression: true, autoGainControl: true } 
      });
      streamRef.current = stream;

      const source = audioContext.createMediaStreamSource(stream);
      const gainNode = audioContext.createGain();
      gainNode.gain.value = 1.5; 
      source.connect(gainNode);

      const processor = audioContext.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;
      gainNode.connect(processor);

      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const systemInstruction = `
        你是一个专业的医疗听译专家。
        核心指令：
        1. 你的唯一任务是准确转录医患对话。
        2. 必须严格使用【简体中文】输出，忽略任何其他语言的杂音。
        3. 即使听到方言，也请转换为标准的简体中文书面语。
        4. 保持医学术语的准确性。
        5. 不要进行任何对话，不要输出除了转录文本以外的内容。
      `;

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
            responseModalities: [Modality.AUDIO], 
            inputAudioTranscription: {}, 
            systemInstruction: { parts: [{ text: systemInstruction }] },
        },
        callbacks: {
            onopen: () => {
                setIsConnecting(false);
                setStatus('recording');
            },
            onmessage: (message: LiveServerMessage) => {
                if (message.serverContent?.inputTranscription) {
                    const text = message.serverContent.inputTranscription.text;
                    if (text) {
                      setLiveTranscript(prev => prev + text);
                    }
                }
            },
            onclose: () => {
                if (statusRef.current === 'recording') {
                    reconnectTimeoutRef.current = window.setTimeout(startSession, 500);
                }
            },
            onerror: (err) => {
                if (statusRef.current === 'recording') {
                    reconnectTimeoutRef.current = window.setTimeout(startSession, 1000);
                }
            }
        }
      });
      
      sessionPromiseRef.current = sessionPromise;

      processor.onaudioprocess = (e) => {
        if (statusRef.current !== 'recording') return;
        const inputData = e.inputBuffer.getChannelData(0);
        const base64Data = base64EncodeAudio(inputData);
        sessionPromise.then(session => {
            try {
                session.sendRealtimeInput({
                    media: { mimeType: "audio/pcm;rate=16000", data: base64Data }
                });
            } catch (err) {}
        });
      };

      const muteNode = audioContext.createGain();
      muteNode.gain.value = 0;
      processor.connect(muteNode);
      muteNode.connect(audioContext.destination);

    } catch (err) {
      setIsConnecting(false);
      reconnectTimeoutRef.current = window.setTimeout(startSession, 2000);
    }
  };

  const pauseSession = async () => {
    cleanupAudio(false); 
    setStatus('paused');
    if (!liveTranscript.trim()) return;

    setIsProcessing(true);
    try {
      const result: AnalysisResult = await analyzeConsultation(liveTranscript);
      const newRecord = {
          ...result.filledRecord,
          basicInfo: { 
            ...result.filledRecord.basicInfo, 
            // 确保看诊日期强制使用系统日期，除非AI明确识别到了不同的日期且该日期看起来是合理的
            date: result.filledRecord.basicInfo.date || getCurrentSystemDate() 
          }
      };
      setMedicalData(newRecord);
      setMissingQuestions(result.missingInfo);
      setStructuredDialogue(result.structuredDialogue);
      setLastAnalyzedIndex(liveTranscript.length);

      // Save to history automatically
      const savedItem: SavedRecord = {
        id: Math.random().toString(36).substr(2, 9),
        timestamp: Date.now(),
        data: newRecord
      };
      setHistory(prev => [savedItem, ...prev]);

    } catch (err) {
        console.error("最终分析失败", err);
    } finally {
      setIsProcessing(false);
    }
  };

  const endSession = () => {
    cleanupAudio();
    setStatus('idle');
    setLiveTranscript('');
    setMedicalData(getInitialRecord());
    setStructuredDialogue([]);
    setMissingQuestions([]);
    setLastAnalyzedIndex(0);
  };

  const deleteHistoryItem = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('确定要删除这条病历记录吗？')) {
      setHistory(prev => prev.filter(item => item.id !== id));
    }
  };

  const loadHistoryItem = (item: SavedRecord) => {
    setMedicalData(item.data);
    setStructuredDialogue([]);
    setLiveTranscript('');
    setLastAnalyzedIndex(0);
    setActiveTab('chat');
  };

  const displayChat = useMemo(() => {
    const bubbles = [...structuredDialogue];
    const pendingText = liveTranscript.slice(lastAnalyzedIndex).trim();
    if (pendingText) {
        bubbles.push({ role: 'patient', text: pendingText }); 
    }
    return bubbles;
  }, [structuredDialogue, liveTranscript, lastAnalyzedIndex]);

  const ChatBubble: React.FC<{ message: ChatMessage; isStreaming?: boolean }> = ({ message, isStreaming }) => {
    const isDoctor = message.role === 'doctor';
    return (
      <div className={`flex w-full mb-4 ${isDoctor ? 'justify-end' : 'justify-start'} animate-in fade-in slide-in-from-bottom-2 duration-300`}>
        <div className={`flex max-w-[90%] ${isDoctor ? 'flex-row-reverse' : 'flex-row'} items-start gap-2`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-white text-xs font-bold shadow-sm ${isDoctor ? 'bg-indigo-600' : 'bg-emerald-500'}`}>
                {isDoctor ? '医' : '患'}
            </div>
            <div className={`p-3 rounded-2xl shadow-sm text-sm leading-relaxed ${isDoctor ? 'bg-indigo-50 text-indigo-900 rounded-tr-none' : 'bg-white text-slate-800 border border-slate-200 rounded-tl-none'}`}>
                {message.text}
                {isStreaming && (
                    <span className="inline-block ml-2 w-2 h-2 bg-emerald-500 rounded-full animate-pulse align-middle"></span>
                )}
            </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-screen bg-slate-100 overflow-hidden font-sans text-slate-900">
        <div className="w-5/12 flex flex-col border-r border-slate-200 bg-slate-50 relative">
            <div className="bg-white border-b border-slate-200 shadow-sm z-10">
              <div className="p-4 flex justify-between items-center">
                  <h1 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                      <span className="text-xl">🩺</span> AI 实时问诊助手
                  </h1>
                  {status === 'recording' && (
                      <span className="flex h-3 w-3 relative">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                      </span>
                  )}
              </div>
              
              <div className="flex px-4 gap-4">
                  <button 
                    onClick={() => setActiveTab('chat')}
                    className={`pb-2 text-sm font-semibold transition-colors border-b-2 ${activeTab === 'chat' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
                  >
                    当前问诊
                  </button>
                  <button 
                    onClick={() => setActiveTab('history')}
                    className={`pb-2 text-sm font-semibold transition-colors border-b-2 ${activeTab === 'history' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
                  >
                    历史病历 ({history.length})
                  </button>
              </div>
            </div>

            {activeTab === 'chat' && (
              <div className="p-4 border-b border-slate-200 bg-white/50 flex flex-col gap-3">
                  <div className="flex gap-2">
                      {status === 'idle' || status === 'paused' ? (
                          <button 
                              onClick={startSession}
                              disabled={isConnecting}
                              className={`flex-1 py-2.5 px-4 rounded-lg font-semibold shadow-sm transition-all flex items-center justify-center gap-2 text-sm
                                  ${isConnecting ? 'bg-slate-100 text-slate-400 cursor-wait' : 'bg-emerald-600 hover:bg-emerald-700 text-white'}`}
                          >
                              {isConnecting ? (
                                  <>
                                  <svg className="animate-spin h-4 w-4 text-slate-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                  </svg>
                                  正在启动...
                                  </>
                              ) : (
                                  <>{status === 'paused' ? '继续录音' : '开始接诊'}</>
                              )}
                          </button>
                      ) : (
                          <button 
                              onClick={pauseSession}
                              className="flex-1 py-2.5 px-4 rounded-lg font-semibold shadow-sm transition-all bg-indigo-500 hover:bg-indigo-600 text-white flex items-center justify-center gap-2 text-sm"
                          >
                             <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 9v6m4-6v6" /></svg>
                             停止并生成病历
                          </button>
                      )}
                      
                      {status !== 'idle' && (
                          <button 
                              onClick={endSession}
                              className="px-4 rounded-lg font-semibold shadow-sm transition-all bg-white hover:bg-red-50 text-red-600 border border-red-200 text-sm"
                          >
                              重置
                          </button>
                      )}
                  </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto relative bg-slate-50/50">
                {activeTab === 'chat' ? (
                  <div className="p-4 space-y-2">
                      {displayChat.length === 0 ? (
                          <div className="h-full mt-20 flex flex-col items-center justify-center text-slate-400 text-sm opacity-60">
                              <svg className="w-16 h-16 mb-4 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                              </svg>
                              <p>录音开启后，转录文本将在此滚动显示</p>
                          </div>
                      ) : (
                          displayChat.map((msg, idx) => (
                              <ChatBubble 
                                  key={idx} 
                                  message={msg} 
                                  isStreaming={idx === displayChat.length - 1 && status === 'recording'} 
                              />
                          ))
                      )}
                  </div>
                ) : (
                  <div className="p-4 space-y-3">
                    {history.length === 0 ? (
                      <div className="mt-20 text-center text-slate-400 text-sm">
                        <p>暂无历史病历记录</p>
                      </div>
                    ) : (
                      history.map((item) => (
                        <div 
                          key={item.id} 
                          onClick={() => loadHistoryItem(item)}
                          className="bg-white p-3 rounded-xl shadow-sm border border-slate-200 hover:border-blue-400 cursor-pointer transition-all group"
                        >
                          <div className="flex justify-between items-start mb-1">
                            <span className="font-bold text-slate-800">{item.data.basicInfo.name || '未知患者'}</span>
                            <button 
                              onClick={(e) => deleteHistoryItem(item.id, e)}
                              className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-red-500 transition-opacity"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                            </button>
                          </div>
                          <div className="text-xs text-slate-500 flex justify-between">
                            <span>{item.data.basicInfo.date}</span>
                            <span>{new Date(item.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                          </div>
                          <div className="mt-2 text-xs text-slate-600 line-clamp-2">
                            {item.data.history.chiefComplaint || '无主诉记录'}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
                <div className="h-4" />
            </div>

            {activeTab === 'chat' && (
              <>
                <div className="bg-white border-t border-slate-200 p-2 text-xs flex justify-between items-center text-slate-500">
                    <div className="flex items-center gap-2">
                        <span className="flex items-center gap-1">
                            <span className={`w-2 h-2 rounded-full ${status === 'recording' ? 'bg-emerald-400 animate-pulse' : 'bg-slate-300'}`}></span>
                            {status === 'recording' ? 'AI 正在监听...' : '等待开始'}
                        </span>
                    </div>
                    <div>{liveTranscript.length} 字累计</div>
                </div>
                
                <div className="p-4 bg-amber-50 border-t border-amber-100 max-h-48 overflow-y-auto">
                    <MissingInfoNote questions={missingQuestions} />
                </div>
              </>
            )}
        </div>

        <div className="flex-1 bg-white relative shadow-xl z-20">
            {isProcessing && (
                <div className="absolute inset-0 bg-white/60 backdrop-blur-sm z-50 flex items-center justify-center">
                    <div className="bg-white p-6 rounded-2xl shadow-2xl border border-blue-100 flex flex-col items-center">
                        <div className="w-10 h-10 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mb-3"></div>
                        <p className="text-blue-800 font-semibold text-sm">正在整理并存档病历...</p>
                    </div>
                </div>
            )}
            <MedicalForm 
                data={medicalData} 
                onChange={setMedicalData}
            />
        </div>
    </div>
  );
}

export default App;
