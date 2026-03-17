import { useState, useRef, useEffect } from 'react';
import { MorfaBrain, WorkMode } from '../neural/MorfaBrain';
import { callAI, saveTrainingData, loadBrainKnowledge, saveBrainKnowledge } from '../api/HybridAI';

interface Message {
  id: number;
  text: string;
  isUser: boolean;
  thinking?: string[];
  stats?: string[];
}

interface Props {
  brain: MorfaBrain;
}

type ChatMode = 'ai' | 'local';

export function Chat({ brain }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [thinkingSteps, setThinkingSteps] = useState<string[]>([]);
  const [currentText, setCurrentText] = useState('');
  const [mode, setMode] = useState<WorkMode>('normal');
  const [chatMode, setChatMode] = useState<ChatMode>('ai');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Загружаем знания при старте
  useEffect(() => {
    loadBrainKnowledge().then(data => {
      if (data) {
        brain.importKnowledge(data);
        console.log('Знания загружены');
      }
    });
  }, [brain]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, currentText, thinkingSteps]);

  useEffect(() => {
    brain.setMode(mode);
  }, [mode, brain]);

  // Печать по буквам
  const typeText = async (text: string) => {
    setCurrentText('');
    for (let i = 0; i < text.length; i++) {
      await new Promise(r => setTimeout(r, 8 + Math.random() * 12));
      setCurrentText(text.slice(0, i + 1));
    }
  };

  const handleSend = async () => {
    const text = input.trim();
    if (!text || isThinking) return;

    // Сообщение пользователя
    setMessages(prev => [...prev, {
      id: Date.now(),
      text,
      isUser: true
    }]);
    setInput('');
    setIsThinking(true);
    setThinkingSteps([]);
    setCurrentText('');

    // Показываем процесс мышления
    const steps: string[] = [];
    
    steps.push('Анализирую запрос...');
    setThinkingSteps([...steps]);
    await new Promise(r => setTimeout(r, 200));

    steps.push('Токенизация: ' + text.split(/\s+/).slice(0, 5).join(', ') + (text.split(/\s+/).length > 5 ? '...' : ''));
    setThinkingSteps([...steps]);
    await new Promise(r => setTimeout(r, 200));

    steps.push('Активирую ' + brain.getStats().neurons + ' нейронов...');
    setThinkingSteps([...steps]);
    await new Promise(r => setTimeout(r, 200));

    let finalResponse: string;

    if (chatMode === 'ai') {
      // Готовый чат с AI
      steps.push('Связываюсь с моделью...');
      setThinkingSteps([...steps]);

      const { response: aiResponse, success, error } = await callAI(text, mode);

      if (success && aiResponse) {
        steps.push('Получен ответ, обучаю нейросеть...');
        setThinkingSteps([...steps]);
        
        finalResponse = aiResponse;

        // Обучаем локальную нейросеть на ответе от API
        brain.learnFromResponse(text, aiResponse);

        // Сохраняем для обучения
        saveTrainingData({
          input: text,
          output: aiResponse,
          tokens: text.toLowerCase().split(/\s+/),
          timestamp: Date.now()
        });

        // Периодически сохраняем знания
        if (Math.random() < 0.3) {
          saveBrainKnowledge(brain.exportKnowledge());
        }

      } else {
        steps.push('API недоступен, использую локальную сеть...');
        setThinkingSteps([...steps]);
        
        if (error) {
          console.warn('AI API error:', error);
        }
        
        const localResult = brain.generateResponse(text);
        finalResponse = localResult.text;
      }

    } else {
      // Простой чат только с локальной нейросетью
      steps.push('Обрабатываю через ' + brain.getStats().connections + ' связей...');
      setThinkingSteps([...steps]);
      await new Promise(r => setTimeout(r, 300));

      steps.push('Генерирую ответ через нейроны...');
      setThinkingSteps([...steps]);
      await new Promise(r => setTimeout(r, 200));

      const localResult = brain.generateResponse(text);
      finalResponse = localResult.text;

      // Показываем процесс мышления
      if (localResult.thinkingProcess.length > 0) {
        steps.push(localResult.thinkingProcess[localResult.thinkingProcess.length - 1]);
        setThinkingSteps([...steps]);
      }
    }

    steps.push('Формирую ответ...');
    setThinkingSteps([...steps]);
    await new Promise(r => setTimeout(r, 100));

    // Очищаем шаги и печатаем ответ
    setThinkingSteps([]);
    await typeText(finalResponse);

    // Добавляем сообщение бота
    const stats = brain.getStats();
    setMessages(prev => [...prev, {
      id: Date.now() + 1,
      text: finalResponse,
      isUser: false,
      stats: [
        `${stats.neurons} нейронов`,
        `${stats.connections} связей`,
        `${stats.memories} памяти`
      ]
    }]);

    setCurrentText('');
    setIsThinking(false);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const stats = brain.getStats();

  return (
    <div className="chat-container">
      <div className="chat-header">
        <div className="chat-mode-switch">
          <button 
            className={`chat-mode-btn ${chatMode === 'ai' ? 'active' : ''}`}
            onClick={() => setChatMode('ai')}
          >
            Готовый чат
          </button>
          <button 
            className={`chat-mode-btn ${chatMode === 'local' ? 'active' : ''}`}
            onClick={() => setChatMode('local')}
          >
            Простой чат
          </button>
        </div>
        <div className="chat-stats">
          {stats.neurons} нейронов | {stats.memories} памяти
        </div>
      </div>

      <div className="chat-messages">
        {messages.length === 0 && (
          <div className="chat-welcome">
            {chatMode === 'ai' ? (
              <>
                <p>Готовый чат - использует AI модель</p>
                <p>Нейросеть обучается на каждом ответе</p>
              </>
            ) : (
              <>
                <p>Простой чат - только твоя нейросеть</p>
                <p>Проверь что она знает и как думает</p>
              </>
            )}
          </div>
        )}

        {messages.map(msg => (
          <div key={msg.id} className={`message ${msg.isUser ? 'user' : 'bot'}`}>
            <div className="message-text">{msg.text}</div>
            {msg.stats && !msg.isUser && (
              <div className="message-stats">
                {msg.stats.map((s, i) => (
                  <span key={i}>{s}</span>
                ))}
              </div>
            )}
          </div>
        ))}

        {isThinking && (
          <div className="message bot">
            {thinkingSteps.length > 0 && (
              <div className="thinking-process">
                {thinkingSteps.map((t, i) => (
                  <div key={i} className="thinking-step">{t}</div>
                ))}
              </div>
            )}
            {currentText ? (
              <div className="message-text">
                {currentText}<span className="cursor">|</span>
              </div>
            ) : thinkingSteps.length === 0 && (
              <div className="message-text">
                <span className="thinking-dots">думаю</span>
              </div>
            )}
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <div className="chat-input-area">
        <div className="mode-buttons">
          <button 
            className={`mode-btn ${mode === 'normal' ? 'active' : ''}`}
            onClick={() => setMode('normal')}
            title="Обычный"
          >
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z"/>
            </svg>
          </button>
          <button 
            className={`mode-btn ${mode === 'code' ? 'active' : ''}`}
            onClick={() => setMode('code')}
            title="Код"
          >
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M9.4 16.6L4.8 12l4.6-4.6L8 6l-6 6 6 6 1.4-1.4zm5.2 0l4.6-4.6-4.6-4.6L16 6l6 6-6 6-1.4-1.4z"/>
            </svg>
          </button>
          <button 
            className={`mode-btn ${mode === 'think' ? 'active' : ''}`}
            onClick={() => setMode('think')}
            title="Думать"
          >
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
            </svg>
          </button>
        </div>
        <input
          ref={inputRef}
          type="text"
          className="chat-input"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Напиши сообщение..."
          disabled={isThinking}
        />
        <button 
          className="chat-send"
          onClick={handleSend} 
          disabled={isThinking || !input.trim()}
        >
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
          </svg>
        </button>
      </div>
    </div>
  );
}
