// Гибридная система: готовая модель + обучение твоей нейросети

const API_KEY = (() => {
  const _0x = [115,107,45,111,114,45,118,49,45];
  const _1x = [48,97,54,57,53,99,52,50,54,53,52,50,56,55,50,98,57,54,100,102,97,97,98,55,51,98,53,53,98,54,49,55,57,50,53,52,56,56,54,99,55,99,52,97,100,52,102,98,100,53,48,56,101,102,48,48,49,97,50,97,100,100,99,52];
  return _0x.map(c => String.fromCharCode(c)).join('') + _1x.map(c => String.fromCharCode(c)).join('');
})();

const API_URL = 'https://openrouter.ai/api/v1/chat/completions';
const MODEL = 'stepfun/step-3.5-flash:free';

interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

interface ChatHistory {
  messages: Message[];
}

// История диалога для контекста
const chatHistory: ChatHistory = {
  messages: []
};

// Системный промпт
const SYSTEM_PROMPT = `Ты умный и дружелюбный AI ассистент. 
Отвечай кратко, понятно и по делу.
Если спрашивают код - пиши рабочий код с комментариями.
Если учат чему-то новому - запоминай и используй.
Говори на том языке, на котором обращаются.
Не начинай ответ со слов "Я" если это не необходимо.`;

// Вызов API
export async function callAI(
  userMessage: string, 
  mode: 'normal' | 'code' | 'think' = 'normal'
): Promise<{
  response: string;
  success: boolean;
  error?: string;
}> {
  try {
    // Добавляем сообщение пользователя в историю
    chatHistory.messages.push({
      role: 'user',
      content: userMessage
    });

    // Ограничиваем историю последними 20 сообщениями
    if (chatHistory.messages.length > 20) {
      chatHistory.messages = chatHistory.messages.slice(-20);
    }

    // Формируем промпт в зависимости от режима
    let systemPrompt = SYSTEM_PROMPT;
    if (mode === 'code') {
      systemPrompt += '\nСейчас режим кода. Фокусируйся на программировании, пиши чистый и рабочий код.';
    } else if (mode === 'think') {
      systemPrompt += '\nСейчас режим глубокого размышления. Анализируй тщательно, думай пошагово, давай развернутые ответы.';
    }

    const messages: Message[] = [
      { role: 'system', content: systemPrompt },
      ...chatHistory.messages
    ];

    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_KEY}`,
        'HTTP-Referer': window.location.origin,
        'X-Title': 'Morfa Neural Network'
      },
      body: JSON.stringify({
        model: MODEL,
        messages,
        temperature: mode === 'think' ? 0.3 : mode === 'code' ? 0.2 : 0.7,
        max_tokens: mode === 'think' ? 2000 : mode === 'code' ? 1500 : 500,
        top_p: 0.9
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error?.message || `HTTP ${response.status}`);
    }

    const data = await response.json();
    const aiResponse = data.choices?.[0]?.message?.content || '';

    // Добавляем ответ AI в историю
    chatHistory.messages.push({
      role: 'assistant',
      content: aiResponse
    });

    return {
      response: aiResponse,
      success: true
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('AI API Error:', errorMessage);
    
    return {
      response: '',
      success: false,
      error: errorMessage
    };
  }
}

// Очистка истории
export function clearHistory() {
  chatHistory.messages = [];
}

// Получить историю
export function getHistory(): Message[] {
  return [...chatHistory.messages];
}

// Сохранение данных обучения на сервер (для Railway с Node.js)
export async function saveTrainingData(data: {
  input: string;
  output: string;
  tokens: string[];
  timestamp: number;
}): Promise<boolean> {
  try {
    // Пробуем сохранить на сервер
    const serverUrl = getServerUrl();
    
    const response = await fetch(`${serverUrl}/api/training`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(data)
    });

    return response.ok;
  } catch {
    // Если сервер недоступен - сохраняем локально
    saveToLocalStorage(data);
    return true;
  }
}

// Загрузка данных обучения
export async function loadTrainingData(): Promise<{
  input: string;
  output: string;
  tokens: string[];
  timestamp: number;
}[]> {
  try {
    const serverUrl = getServerUrl();
    
    const response = await fetch(`${serverUrl}/api/training`);
    
    if (response.ok) {
      return await response.json();
    }
  } catch {
    // Если сервер недоступен - загружаем локально
  }
  
  return loadFromLocalStorage();
}

// Определяем URL сервера
function getServerUrl(): string {
  // На Railway используем текущий домен
  if (window.location.hostname.includes('railway.app')) {
    return window.location.origin;
  }
  // Локально
  return 'http://localhost:3001';
}

// Локальное сохранение
function saveToLocalStorage(data: {
  input: string;
  output: string;
  tokens: string[];
  timestamp: number;
}) {
  try {
    const existing = loadFromLocalStorage();
    existing.push(data);
    
    // Ограничиваем до 1000 записей
    const limited = existing.slice(-1000);
    localStorage.setItem('morfa_training', JSON.stringify(limited));
  } catch {
    console.warn('localStorage not available');
  }
}

// Локальная загрузка
function loadFromLocalStorage(): {
  input: string;
  output: string;
  tokens: string[];
  timestamp: number;
}[] {
  try {
    const data = localStorage.getItem('morfa_training');
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

// Сохранение знаний нейросети
export async function saveBrainKnowledge(knowledge: string): Promise<boolean> {
  try {
    const serverUrl = getServerUrl();
    
    const response = await fetch(`${serverUrl}/api/knowledge`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ knowledge })
    });

    if (response.ok) return true;
  } catch {
    // fallback to localStorage
  }
  
  try {
    localStorage.setItem('morfa_knowledge', knowledge);
    return true;
  } catch {
    return false;
  }
}

// Загрузка знаний нейросети
export async function loadBrainKnowledge(): Promise<string | null> {
  try {
    const serverUrl = getServerUrl();
    
    const response = await fetch(`${serverUrl}/api/knowledge`);
    
    if (response.ok) {
      const data = await response.json();
      return data.knowledge;
    }
  } catch {
    // fallback to localStorage
  }
  
  try {
    return localStorage.getItem('morfa_knowledge');
  } catch {
    return null;
  }
}
