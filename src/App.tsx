import { useState, useEffect, useRef } from 'react';

// ============================================================================
// TIPOS DE DATOS
// ============================================================================
interface Token {
  id: string;
  team: 'home' | 'away';
  number: number;
  label: string;
  x: number;
  y: number;
}

interface DrawLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  dashed: boolean;
}

interface SavedBoard {
  id: number;
  title: string;
  phase: string;
  notes: string;
  tokens: Token[];
  lines: DrawLine[];
  date: string;
}

interface ScoutFolderNode {
  name: string;
  teams: string[];
}

interface ScoutPlayer {
  id: number;
  folder: string;
  teamFolder: string;
  name: string;
  club: string;
  age: string;
  foot: 'Diestro' | 'Zurdo' | 'Ambidiestro';
  role: string;
  priority: 'Fichar / Prioritario' | 'Seguimiento' | 'Descartado';
  stats: {
    tecnica: number;
    tactica: number;
    fisico: number;
    defensa: number;
    mental: number;
  };
  report: string;
  date: string;
}

interface AiScoutCandidate {
  name: string;
  club: string;
  age: string;
  foot: 'Diestro' | 'Zurdo' | 'Ambidiestro';
  role: string;
  tecnica: number;
  tactica: number;
  fisico: number;
  defensa: number;
  mental: number;
  report: string;
  sourceBadge?: string;
}

interface NotebookEntry {
  id: number;
  title: string;
  phase: string;
  content: string;
  date: string;
}

interface FreeNote {
  id: number;
  notebook: string;
  title: string;
  content: string;
  date: string;
}

interface ChatMsg {
  role: 'user' | 'model';
  text: string;
  engine?: string;
}

// ============================================================================
// SISTEMAS TÁCTICOS (ORIENTACIÓN REAL RESPECTO AL PORTERO DE CADA EQUIPO)
// ============================================================================
const FORMATIONS: Record<string, { home: [number, number, string][]; away: [number, number, string][] }> = {
  '1-4-3-3': {
    home: [
      [50, 8, 'POR'],
      [16, 20, 'LD'], [38, 18, 'DFC'], [62, 18, 'DFC'], [84, 20, 'LI'],
      [50, 29, 'MCD'], [30, 35, 'INT D'], [70, 35, 'INT I'],
      [18, 44, 'ED'], [50, 46, 'DC'], [82, 44, 'EI']
    ],
    away: [
      [50, 92, 'POR'],
      [84, 80, 'LD'], [62, 82, 'DFC'], [38, 82, 'DFC'], [16, 80, 'LI'],
      [50, 71, 'MCD'], [70, 65, 'INT D'], [30, 65, 'INT I'],
      [82, 56, 'ED'], [50, 54, 'DC'], [18, 56, 'EI']
    ]
  },
  '1-4-2-3-1': {
    home: [
      [50, 8, 'POR'],
      [16, 20, 'LD'], [38, 18, 'DFC'], [62, 18, 'DFC'], [84, 20, 'LI'],
      [36, 29, 'MCD'], [64, 29, 'MCI'],
      [18, 38, 'ED'], [50, 38, 'MP'], [82, 38, 'EI'],
      [50, 46, 'DC']
    ],
    away: [
      [50, 92, 'POR'],
      [84, 80, 'LD'], [62, 82, 'DFC'], [38, 82, 'DFC'], [16, 80, 'LI'],
      [64, 71, 'MCD'], [36, 71, 'MCI'],
      [82, 62, 'ED'], [50, 62, 'MP'], [18, 62, 'EI'],
      [50, 54, 'DC']
    ]
  },
  '1-4-4-2': {
    home: [
      [50, 8, 'POR'],
      [16, 20, 'LD'], [38, 18, 'DFC'], [62, 18, 'DFC'], [84, 20, 'LI'],
      [16, 33, 'MD'], [38, 31, 'MC'], [62, 31, 'MC'], [84, 33, 'MI'],
      [36, 44, 'DC'], [64, 44, 'DC']
    ],
    away: [
      [50, 92, 'POR'],
      [84, 80, 'LD'], [62, 82, 'DFC'], [38, 82, 'DFC'], [16, 80, 'LI'],
      [84, 67, 'MD'], [62, 69, 'MC'], [38, 69, 'MC'], [16, 67, 'MI'],
      [64, 56, 'DC'], [36, 56, 'DC']
    ]
  },
  '1-3-5-2': {
    home: [
      [50, 8, 'POR'],
      [26, 19, 'DFC'], [50, 17, 'DFC'], [74, 19, 'DFC'],
      [12, 31, 'CARD'], [36, 29, 'MC'], [50, 35, 'MP'], [64, 29, 'MC'], [88, 31, 'CARI'],
      [36, 45, 'DC'], [64, 45, 'DC']
    ],
    away: [
      [50, 92, 'POR'],
      [74, 81, 'DFC'], [50, 83, 'DFC'], [26, 81, 'DFC'],
      [88, 69, 'CARD'], [64, 71, 'MC'], [50, 65, 'MP'], [36, 71, 'MC'], [12, 69, 'CARI'],
      [64, 55, 'DC'], [36, 55, 'DC']
    ]
  }
};

function createInitialTokens(homeForm = '1-4-3-3', awayForm = '1-4-2-3-1'): Token[] {
  const hCoords = FORMATIONS[homeForm].home;
  const aCoords = FORMATIONS[awayForm].away;
  const tokens: Token[] = [];

  hCoords.forEach(([x, y, label], idx) => {
    tokens.push({ id: `h-${idx}`, team: 'home', number: idx + 1, label, x, y });
  });
  aCoords.forEach(([x, y, label], idx) => {
    tokens.push({ id: `a-${idx}`, team: 'away', number: idx + 1, label, x, y });
  });
  return tokens;
}

const DEFAULT_AI_DNA = `Eres la mente futbolística más brillante de la historia: combinas el rigor posicional de Guardiola, la intensidad de Klopp, la lectura adaptativa de Ancelotti y el detalle analítico de Bielsa.
Hablas con un analista que lleva 20 años viendo fútbol con ojo crítico y busca dar el salto definitivo como entrenador.
- Nunca expliques obviedades ni des respuestas genéricas.
- Estructura tus análisis en: 1) Lectura estructural (alturas, intervalos, fijaciones), 2) Ajuste táctico concreto, y 3) Riesgo asumido y vigilancia defensiva.
- Cuestiona mis planteamientos cuando detectes un punto débil en mi estructura.`;

const DEFAULT_SCOUT_TREE: ScoutFolderNode[] = [
  { name: 'Primera División', teams: ['Real Madrid', 'FC Barcelona', 'Atlético de Madrid', 'Athletic Club', 'Real Sociedad'] },
  { name: 'Segunda División', teams: ['Real Racing Club', 'Sporting de Gijón', 'Real Oviedo'] },
  { name: 'Fútbol Base / Sub-21', teams: [] },
  { name: 'General / Mercado', teams: [] }
];

const DEFAULT_NOTEBOOKS = ['Análisis de Partidos', 'Apuntes Tácticos', 'Ideas y Reflexiones', 'Balón Parado'];

// ============================================================================
// MOTOR IA HÍBRIDO EN CASCADA: GEMINI -> GROQ
// ============================================================================
interface HybridAiRequest {
  geminiKey: string;
  groqKey: string;
  preferredGeminiModel: string;
  systemInstruction?: string;
  messages: { role: 'user' | 'model'; text: string }[];
  jsonMode?: boolean;
  temperature?: number;
}

async function callHybridAiEngine(req: HybridAiRequest): Promise<{ text: string; engineUsed: string }> {
  const { geminiKey, groqKey, preferredGeminiModel, systemInstruction, messages, jsonMode = false, temperature = 0.6 } = req;

  const hasGemini = Boolean(geminiKey && geminiKey.trim());
  const hasGroq = Boolean(groqKey && groqKey.trim());

  if (!hasGemini && !hasGroq) {
    throw new Error('Configura al menos una clave API (Gemini o Groq) en el icono ⚙️ superior.');
  }

  let lastError = 'No se pudo obtener respuesta de los motores IA.';

  if (hasGemini) {
    const geminiModels = Array.from(
      new Set([preferredGeminiModel.trim(), 'gemini-3.5-flash-lite', 'gemini-3-flash-preview', 'gemini-3.1-pro-preview'].filter(Boolean))
    );

    for (const modelName of geminiModels) {
      try {
        const body: any = {
          contents: messages.map((m) => ({
            role: m.role,
            parts: [{ text: m.text }]
          })),
          generationConfig: {
            temperature,
            maxOutputTokens: 2048,
            ...(jsonMode ? { responseMimeType: 'application/json' } : {})
          }
        };

        if (systemInstruction) {
          body.system_instruction = { parts: [{ text: systemInstruction }] };
        }

        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(geminiKey.trim())}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
          }
        );

        const data = await res.json();
        if (res.ok) {
          const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (reply) {
            return { text: reply, engineUsed: `Gemini (${modelName})` };
          }
        } else {
          lastError = data?.error?.message || `Gemini HTTP ${res.status}`;
          if (res.status === 400 || res.status === 403) break;
        }
      } catch (e: any) {
        lastError = e.message || 'Error de red en Gemini';
      }
    }
  }

  if (hasGroq) {
    const groqModels = ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b', 'openai/gpt-oss-20b'];
    const openAiMessages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [];

    if (systemInstruction) {
      openAiMessages.push({ role: 'system', content: systemInstruction });
    }
    messages.forEach((m) => {
      openAiMessages.push({
        role: m.role === 'model' ? 'assistant' : 'user',
        content: m.text
      });
    });

    for (const gModel of groqModels) {
      try {
        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${groqKey.trim()}`
          },
          body: JSON.stringify({
            model: gModel,
            messages: openAiMessages,
            temperature,
            max_tokens: 2048
          })
        });

        const data = await res.json();
        if (res.ok) {
          const reply = data?.choices?.[0]?.message?.content;
          if (reply) {
            return { text: reply, engineUsed: `Groq (${gModel})` };
          }
        } else {
          lastError = data?.error?.message || `Groq HTTP ${res.status}`;
        }
      } catch (e: any) {
        lastError = e.message || 'Error de red en Groq';
      }
    }
  }

  throw new Error(lastError);
}

// ============================================================================
// BÚSQUEDA EXTERNA GRATUITA EN THESPORTSDB (SIN GASTAR TOKEN DE IA)
// ============================================================================
async function searchTheSportsDbPlayers(query: string): Promise<AiScoutCandidate[]> {
  const clean = query.trim().replace(/\s+/g, '_');
  if (!clean) return [];

  try {
    const res = await fetch(`https://www.thesportsdb.com/api/v1/json/3/searchplayers.php?p=${encodeURIComponent(clean)}`);
    if (!res.ok) return [];
    const data = await res.json();
    const players = Array.isArray(data?.player) ? data.player : [];

    return players
      .filter((p: any) => (p.strSport || '').toLowerCase() === 'soccer')
      .slice(0, 4)
      .map((p: any) => {
        const birthYear = p.dateBorn ? Number(String(p.dateBorn).slice(0, 4)) : null;
        const ageStr = birthYear && !Number.isNaN(birthYear) ? `${2026 - birthYear} años` : 'N/D';
        const rawFoot = (p.strSide || '').toLowerCase();
        const foot: 'Diestro' | 'Zurdo' | 'Ambidiestro' = rawFoot.includes('left')
          ? 'Zurdo'
          : rawFoot.includes('both')
          ? 'Ambidiestro'
          : 'Diestro';

        const descEs = p.strDescriptionES || p.strDescriptionEN || '';
        const shortReport = descEs
          ? descEs.slice(0, 260).trim() + (descEs.length > 260 ? '...' : '')
          : `Jugador profesional de ${p.strNationality || 'fútbol'} registrado en ${p.strTeam || 'su club'}. Posición: ${p.strPosition || 'Sin especificar'}.`;

        return {
          name: p.strPlayer || query,
          club: p.strTeam || 'Sin club',
          age: ageStr,
          foot,
          role: p.strPosition || 'Jugador de campo',
          tecnica: 8,
          tactica: 8,
          fisico: 8,
          defensa: 6,
          mental: 8,
          report: shortReport,
          sourceBadge: 'Base Deportiva'
        };
      });
  } catch {
    return [];
  }
}

// ============================================================================
// COMPONENTE PRINCIPAL
// ============================================================================
export default function App() {
  // Configuración Motor IA Dual
  const [geminiKey, setGeminiKey] = useState<string>(() => localStorage.getItem('tp_gemini_key') || '');
  const [groqKey, setGroqKey] = useState<string>(() => localStorage.getItem('tp_groq_key') || '');
  const [aiModel, setAiModel] = useState<string>(() => {
    const saved = localStorage.getItem('tp_ai_model') || '';
    if (!saved || saved.includes('2.5') || saved === 'gemini-3-pro-preview') {
      localStorage.setItem('tp_ai_model', 'gemini-3.5-flash-lite');
      return 'gemini-3.5-flash-lite';
    }
    return saved;
  });
  const [aiCustomDna, setAiCustomDna] = useState<string>(() => localStorage.getItem('tp_ai_dna') || DEFAULT_AI_DNA);
  const [showSettings, setShowSettings] = useState<boolean>(!localStorage.getItem('tp_gemini_key') && !localStorage.getItem('tp_groq_key'));
  const [showDnaEditor, setShowDnaEditor] = useState<boolean>(false);

  // Navegación superior condensada (estilo A2)
  const [activeTab, setActiveTab] = useState<'pizarra' | 'mister' | 'scouting' | 'modelo' | 'apuntes'>('pizarra');

  // --------------------------------------------------------------------------
  // 1. PIZARRA TÁCTICA
  // --------------------------------------------------------------------------
  const [tokens, setTokens] = useState<Token[]>(() => createInitialTokens());
  const [ballPos, setBallPos] = useState<{ x: number; y: number }>({ x: 50, y: 50 });
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [homeFormation, setHomeFormation] = useState<string>('1-4-3-3');
  const [awayFormation, setAwayFormation] = useState<string>('1-4-2-3-1');

  const [boardTool, setBoardTool] = useState<'move' | 'arrow' | 'pass'>('move');
  const [lines, setLines] = useState<DrawLine[]>([]);
  const [draftLine, setDraftLine] = useState<DrawLine | null>(null);
  const pitchRef = useRef<HTMLDivElement | null>(null);

  const [savedBoards, setSavedBoards] = useState<SavedBoard[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('tp_boards') || '[]');
    } catch {
      return [];
    }
  });
  const [showSaveBoardModal, setShowSaveBoardModal] = useState<boolean>(false);
  const [boardTitle, setBoardTitle] = useState<string>('');
  const [boardPhase, setBoardPhase] = useState<string>('Organización Ofensiva');
  const [boardNotes, setBoardNotes] = useState<string>('');

  // --------------------------------------------------------------------------
  // 2. EL MÍSTER
  // --------------------------------------------------------------------------
  const [chatHistory, setChatHistory] = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput] = useState<string>('');
  const [isAiLoading, setIsAiLoading] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string>('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // --------------------------------------------------------------------------
  // 3. SCOUTING COMPACTO (ESTILO B2)
  // --------------------------------------------------------------------------
  const [scoutTree, setScoutTree] = useState<ScoutFolderNode[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('tp_scout_tree') || 'null');
      return Array.isArray(saved) && saved.length > 0 ? saved : DEFAULT_SCOUT_TREE;
    } catch {
      return DEFAULT_SCOUT_TREE;
    }
  });

  const [selectedLeague, setSelectedLeague] = useState<string>('TODAS');
  const [selectedTeamFolder, setSelectedTeamFolder] = useState<string>('TODOS');
  const [scoutSortAlpha, setScoutSortAlpha] = useState<boolean>(true);
  const [scoutSearch, setScoutSearch] = useState<string>('');

  const [folderCreatorMode, setFolderCreatorMode] = useState<'NONE' | 'LEAGUE' | 'TEAM'>('NONE');
  const [newFolderInput, setNewFolderInput] = useState<string>('');

  const [scouts, setScouts] = useState<ScoutPlayer[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('tp_scouts') || '[]');
    } catch {
      return [];
    }
  });

  const [scoutPanel, setScoutPanel] = useState<'NONE' | 'AI_RADAR' | 'NEW_FORM'>('NONE');
  const [editingScoutId, setEditingScoutId] = useState<number | null>(null);

  // Radar Híbrido
  const [aiScoutQuery, setAiScoutQuery] = useState<string>('');
  const [aiScoutTargetLeague, setAiScoutTargetLeague] = useState<string>('Primera División');
  const [aiScoutTargetTeam, setAiScoutTargetTeam] = useState<string>('');
  const [aiScoutLoading, setAiScoutLoading] = useState<boolean>(false);
  const [radarStatusMsg, setRadarStatusMsg] = useState<string>('');
  const [aiCandidates, setAiCandidates] = useState<AiScoutCandidate[]>([]);

  // Formulario manual / edición
  const [rawScoutPaste, setRawScoutPaste] = useState<string>('');
  const [parsingScout, setParsingScout] = useState<boolean>(false);
  const [scLeague, setScLeague] = useState<string>('Primera División');
  const [scTeamFolder, setScTeamFolder] = useState<string>('');
  const [scName, setScName] = useState('');
  const [scClub, setScClub] = useState('');
  const [scAge, setScAge] = useState('');
  const [scFoot, setScFoot] = useState<'Diestro' | 'Zurdo' | 'Ambidiestro'>('Diestro');
  const [scRole, setScRole] = useState('');
  const [scPriority, setScPriority] = useState<'Fichar / Prioritario' | 'Seguimiento' | 'Descartado'>('Seguimiento');
  const [scStats, setScStats] = useState({ tecnica: 7, tactica: 7, fisico: 7, defensa: 6, mental: 7 });
  const [scReport, setScReport] = useState('');

  // --------------------------------------------------------------------------
  // 4. MODELO DE JUEGO
  // --------------------------------------------------------------------------
  const [modelNotes, setModelNotes] = useState<NotebookEntry[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('tp_notebook') || '[]');
    } catch {
      return [];
    }
  });
  const [notePhaseFilter, setNotePhaseFilter] = useState<string>('TODAS');
  const [newModelTitle, setNewModelTitle] = useState('');
  const [newModelPhase, setNewModelPhase] = useState('Organización Ofensiva');
  const [newModelContent, setNewModelContent] = useState('');

  // --------------------------------------------------------------------------
  // 5. CUADERNOS Y APUNTES LIBRES
  // --------------------------------------------------------------------------
  const [notebooksList, setNotebooksList] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('tp_notebooks_list') || 'null');
      return Array.isArray(saved) && saved.length > 0 ? saved : DEFAULT_NOTEBOOKS;
    } catch {
      return DEFAULT_NOTEBOOKS;
    }
  });
  const [freeNotes, setFreeNotes] = useState<FreeNote[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('tp_free_notes') || '[]');
    } catch {
      return [];
    }
  });
  const [selectedNotebook, setSelectedNotebook] = useState<string>('TODOS');
  const [newNotebookName, setNewNotebookName] = useState<string>('');
  const [showNewNotebookInput, setShowNewNotebookInput] = useState<boolean>(false);
  const [noteSearch, setNoteSearch] = useState<string>('');

  const [fnNotebook, setFnNotebook] = useState<string>(DEFAULT_NOTEBOOKS[0]);
  const [fnTitle, setFnTitle] = useState<string>('');
  const [fnContent, setFnContent] = useState<string>('');
  const [editingNoteId, setEditingNoteId] = useState<number | null>(null);

  // ============================================================================
  // LÓGICA DE PIZARRA
  // ============================================================================
  const applyFormation = (team: 'home' | 'away', formName: string) => {
    const coords = FORMATIONS[formName][team];
    if (team === 'home') setHomeFormation(formName);
    else setAwayFormation(formName);

    setTokens((prev) =>
      prev.map((t) => {
        if (t.team !== team) return t;
        const idx = Number(t.id.split('-')[1]);
        const [x, y, label] = coords[idx] || [t.x, t.y, t.label];
        return { ...t, x, y, label };
      })
    );
  };

  const getRelativeCoords = (clientX: number, clientY: number) => {
    if (!pitchRef.current) return { x: 50, y: 50 };
    const rect = pitchRef.current.getBoundingClientRect();
    const x = Math.min(96, Math.max(4, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.min(96, Math.max(4, ((clientY - rect.top) / rect.height) * 100));
    return { x, y };
  };

  const handlePointerDownPitch = (e: React.PointerEvent) => {
    if (boardTool === 'move') return;
    const { x, y } = getRelativeCoords(e.clientX, e.clientY);
    setDraftLine({
      x1: x,
      y1: y,
      x2: x,
      y2: y,
      color: boardTool === 'arrow' ? '#d97706' : '#94a3b8',
      dashed: boardTool === 'pass'
    });
  };

  const handlePointerMovePitch = (e: React.PointerEvent) => {
    if (draggingId && boardTool === 'move') {
      const { x, y } = getRelativeCoords(e.clientX, e.clientY);
      if (draggingId === 'ball') setBallPos({ x, y });
      else setTokens((prev) => prev.map((t) => (t.id === draggingId ? { ...t, x, y } : t)));
      return;
    }

    if (draftLine && boardTool !== 'move') {
      const { x, y } = getRelativeCoords(e.clientX, e.clientY);
      setDraftLine({ ...draftLine, x2: x, y2: y });
    }
  };

  const handlePointerUpPitch = () => {
    if (draggingId) setDraggingId(null);
    if (draftLine) {
      if (Math.hypot(draftLine.x2 - draftLine.x1, draftLine.y2 - draftLine.y1) > 3) {
        setLines((prev) => [...prev, draftLine]);
      }
      setDraftLine(null);
    }
  };

  const saveCurrentBoard = () => {
    if (!boardTitle.trim()) return;
    const updated: SavedBoard[] = [
      { id: Date.now(), title: boardTitle.trim(), phase: boardPhase, notes: boardNotes.trim(), tokens, lines, date: new Date().toLocaleDateString('es-ES') },
      ...savedBoards
    ];
    setSavedBoards(updated);
    localStorage.setItem('tp_boards', JSON.stringify(updated));
    setBoardTitle('');
    setBoardNotes('');
    setShowSaveBoardModal(false);
  };

  const loadSavedBoard = (b: SavedBoard) => {
    setTokens(b.tokens);
    setLines(b.lines);
    alert(`Pizarra "${b.title}" cargada.`);
  };

  const deleteSavedBoard = (id: number) => {
    const updated = savedBoards.filter((b) => b.id !== id);
    setSavedBoards(updated);
    localStorage.setItem('tp_boards', JSON.stringify(updated));
  };

  const sendBoardToMister = () => {
    const homeSummary = tokens
      .filter((t) => t.team === 'home')
      .map((t) => `${t.label}(x:${Math.round(t.x)},y:${Math.round(t.y)})`)
      .join(', ');
    const awaySummary = tokens
      .filter((t) => t.team === 'away')
      .map((t) => `${t.label}(x:${Math.round(t.x)},y:${Math.round(t.y)})`)
      .join(', ');

    const prompt = `Analiza esta disposición táctica exacta de mi pizarra (y=0 es portería local, y=100 es portería visitante):
- Local (${homeFormation}): ${homeSummary}
- Visitante (${awayFormation}): ${awaySummary}
- Balón en: x:${Math.round(ballPos.x)}, y:${Math.round(ballPos.y)}.
¿Dónde están las superioridades, qué espacios quedan libres y cuál es el mejor movimiento siguiente para el equipo local?`;

    setActiveTab('mister');
    callCoachAi(prompt);
  };

  // ============================================================================
  // CONSTRUCCIÓN DE CONTEXTO VIVO
  // ============================================================================
  const buildFullCoachSystemInstruction = (): string => {
    const modelSummary =
      modelNotes.length > 0
        ? modelNotes
            .slice(0, 15)
            .map((n) => `- [${n.phase}] ${n.title}: ${n.content}`)
            .join('\n')
        : 'Sin principios guardados todavía.';

    const scoutSummary =
      scouts.length > 0
        ? scouts
            .slice(0, 25)
            .map(
              (s) =>
                `- [${s.folder}${s.teamFolder ? ' > ' + s.teamFolder : ''}] ${s.name} (${s.club}, ${s.age}, ${s.foot}) | Rol: ${s.role} | Estado: ${s.priority} | Notas: ${s.report}`
            )
            .join('\n')
        : 'Sin jugadores ojeados todavía.';

    const recentFreeNotes =
      freeNotes.length > 0
        ? freeNotes
            .slice(0, 10)
            .map((fn) => `- [Cuaderno: ${fn.notebook}] ${fn.title}: ${fn.content}`)
            .join('\n')
        : 'Sin notas adicionales.';

    return `${aiCustomDna}

MEMORIA ACTUAL DEL ENTRENADOR:
[MODELO DE JUEGO]:
${modelSummary}

[SCOUTING]:
${scoutSummary}

[APUNTES]:
${recentFreeNotes}`;
  };

  const callCoachAi = async (overridePrompt?: string) => {
    const text = (overridePrompt ?? chatInput).trim();
    if (!text || isAiLoading) return;

    if (!geminiKey.trim() && !groqKey.trim()) {
      setShowSettings(true);
      return;
    }

    if (!overridePrompt) setChatInput('');
    setAiError('');

    const updatedHistory: ChatMsg[] = [...chatHistory, { role: 'user', text }];
    setChatHistory(updatedHistory);
    setIsAiLoading(true);

    try {
      const { text: replyText, engineUsed } = await callHybridAiEngine({
        geminiKey,
        groqKey,
        preferredGeminiModel: aiModel,
        systemInstruction: buildFullCoachSystemInstruction(),
        messages: updatedHistory.map((m) => ({ role: m.role, text: m.text })),
        temperature: 0.7
      });

      setChatHistory([...updatedHistory, { role: 'model', text: replyText, engine: engineUsed }]);
    } catch (err: any) {
      setAiError(`Cuota agotada en todos los motores: ${err.message}`);
    } finally {
      setIsAiLoading(false);
    }
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, isAiLoading]);

  // ============================================================================
  // SCOUTING JERÁRQUICO + RADAR + EDICIÓN
  // ============================================================================
  const saveScoutTree = (updated: ScoutFolderNode[]) => {
    setScoutTree(updated);
    localStorage.setItem('tp_scout_tree', JSON.stringify(updated));
  };

  const handleCreateLeagueOrTeam = () => {
    const clean = newFolderInput.trim();
    if (!clean) return;

    if (folderCreatorMode === 'LEAGUE') {
      if (!scoutTree.some((node) => node.name.toLowerCase() === clean.toLowerCase())) {
        const updated = [...scoutTree, { name: clean, teams: [] }];
        saveScoutTree(updated);
      }
      setSelectedLeague(clean);
      setSelectedTeamFolder('TODOS');
      setScLeague(clean);
      setAiScoutTargetLeague(clean);
    } else if (folderCreatorMode === 'TEAM' && selectedLeague !== 'TODAS') {
      const updated = scoutTree.map((node) => {
        if (node.name !== selectedLeague) return node;
        if (node.teams.some((t) => t.toLowerCase() === clean.toLowerCase())) return node;
        return { ...node, teams: [...node.teams, clean] };
      });
      saveScoutTree(updated);
      setSelectedTeamFolder(clean);
      setScTeamFolder(clean);
      setAiScoutTargetTeam(clean);
    }

    setNewFolderInput('');
    setFolderCreatorMode('NONE');
  };

  const resetScoutForm = () => {
    setEditingScoutId(null);
    setScName('');
    setScClub('');
    setScAge('');
    setScFoot('Diestro');
    setScRole('');
    setScPriority('Seguimiento');
    setScStats({ tecnica: 7, tactica: 7, fisico: 7, defensa: 6, mental: 7 });
    setScReport('');
    setRawScoutPaste('');
  };

  const startEditScoutPlayer = (player: ScoutPlayer) => {
    setEditingScoutId(player.id);
    setScLeague(player.folder || 'Primera División');
    setScTeamFolder(player.teamFolder || '');
    setScName(player.name);
    setScClub(player.club);
    setScAge(player.age === '-' ? '' : player.age);
    setScFoot(player.foot);
    setScRole(player.role);
    setScPriority(player.priority);
    setScStats({ ...player.stats });
    setScReport(player.report);
    setScoutPanel('NEW_FORM');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const searchRealPlayersHybrid = async () => {
    const query = aiScoutQuery.trim();
    if (!query) return;

    setAiScoutLoading(true);
    setAiCandidates([]);
    setRadarStatusMsg('');

    const hasAnyAi = Boolean(geminiKey.trim() || groqKey.trim());

    if (hasAnyAi) {
      try {
        const prompt = `Eres un director de scouting internacional de élite con conocimiento enciclopédico de fútbol profesional, Primera y Segunda División, ligas emergentes y fútbol base/sub-21.
El entrenador ha buscado: "${query}".

REGLAS OBLIGATORIAS:
1. Si la búsqueda menciona un apellido, apodo, nombre corto o futbolista concreto (ej. "mbappe" -> Kylian Mbappé, "pedri" -> Pedri González, "yamal" -> Lamine Yamal, "bellingham" -> Jude Bellingham), el PRIMER objeto del array DEBE SER OBLIGATORIAMENTE ese futbolista exacto, y los otros 3 deben ser futbolistas reales de perfil táctico similar o compañeros.
2. Si la búsqueda es por perfil o plantilla, devuelve 4 futbolistas reales que encajen directamente.
3. Usa el nombre futbolístico habitual (ej. "Kylian Mbappé").
4. Devuelve ÚNICAMENTE un array JSON válido (sin markdown, sin texto antes ni después) con entre 1 y 4 objetos con esta estructura:
[
  {
    "name": "Nombre futbolístico real",
    "club": "Club",
    "age": "Edad (ej. 27 años)",
    "foot": "Diestro",
    "role": "Rol táctico específico",
    "tecnica": 9,
    "tactica": 8,
    "fisico": 10,
    "defensa": 4,
    "mental": 9,
    "report": "Análisis táctico conciso de su juego: perfilado, ventajas con balón y comportamiento sin balón."
  }
]`;

        const { text, engineUsed } = await callHybridAiEngine({
          geminiKey,
          groqKey,
          preferredGeminiModel: aiModel,
          messages: [{ role: 'user', text: prompt }],
          jsonMode: true,
          temperature: 0.4
        });

        const cleanedJson = text
          .replace(/^```json\s*/i, '')
          .replace(/^```\s*/i, '')
          .replace(/\s*```$/i, '')
          .trim();

        const jsonMatch = cleanedJson.match(/\[[\s\S]*\]/);
        const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : cleanedJson);

        if (Array.isArray(parsed) && parsed.length > 0) {
          setAiCandidates(parsed.map((item) => ({ ...item, sourceBadge: engineUsed })));
          setRadarStatusMsg(`Vía ${engineUsed}`);
          setAiScoutLoading(false);
          return;
        }
      } catch (err: any) {
        setRadarStatusMsg(`Cuota IA agotada. Usando base deportiva abierta...`);
      }
    }

    const dbResults = await searchTheSportsDbPlayers(query);
    if (dbResults.length > 0) {
      setAiCandidates(dbResults);
      if (!radarStatusMsg) {
        setRadarStatusMsg('Base Deportiva Abierta (sin consumo de cuota IA).');
      }
    } else {
      setRadarStatusMsg('Sin resultados directos. Prueba con el nombre completo o añade clave Groq en ⚙️.');
    }

    setAiScoutLoading(false);
  };

  const addAiCandidateToFolder = (c: AiScoutCandidate) => {
    const newPlayer: ScoutPlayer = {
      id: Date.now() + Math.random(),
      folder: aiScoutTargetLeague,
      teamFolder: aiScoutTargetTeam,
      name: c.name,
      club: c.club,
      age: String(c.age),
      foot: ['Diestro', 'Zurdo', 'Ambidiestro'].includes(c.foot) ? c.foot : 'Diestro',
      role: c.role,
      priority: 'Seguimiento',
      stats: {
        tecnica: Number(c.tecnica) || 7,
        tactica: Number(c.tactica) || 7,
        fisico: Number(c.fisico) || 7,
        defensa: Number(c.defensa) || 6,
        mental: Number(c.mental) || 7
      },
      report: c.report,
      date: new Date().toLocaleDateString('es-ES')
    };

    const updated = [newPlayer, ...scouts];
    setScouts(updated);
    localStorage.setItem('tp_scouts', JSON.stringify(updated));
    setAiCandidates((prev) => prev.filter((item) => item.name !== c.name));
  };

  const autoFillScoutWithAi = async () => {
    if (!rawScoutPaste.trim()) return;
    if (!geminiKey.trim() && !groqKey.trim()) {
      setShowSettings(true);
      return;
    }

    setParsingScout(true);
    try {
      const prompt = `Extrae y estructura un informe de scouting profesional a partir de estas notas brutas. Devuelve ÚNICAMENTE un JSON válido sin markdown ni texto extra:
{
  "name": "Nombre del jugador",
  "club": "Club actual o N/D",
  "age": "Edad o N/D",
  "foot": "Diestro" | "Zurdo" | "Ambidiestro",
  "role": "Rol táctico específico",
  "tecnica": 1-10,
  "tactica": 1-10,
  "fisico": 1-10,
  "defensa": 1-10,
  "mental": 1-10,
  "report": "Informe táctico conciso."
}

TEXTO BRUTO:
${rawScoutPaste}`;

      const { text } = await callHybridAiEngine({
        geminiKey,
        groqKey,
        preferredGeminiModel: aiModel,
        messages: [{ role: 'user', text: prompt }],
        jsonMode: true
      });

      const cleanedJson = text.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '').trim();
      const parsed = JSON.parse(cleanedJson);
      setScName(parsed.name || '');
      setScClub(parsed.club || '');
      setScAge(String(parsed.age || ''));
      if (['Diestro', 'Zurdo', 'Ambidiestro'].includes(parsed.foot)) setScFoot(parsed.foot);
      setScRole(parsed.role || '');
      setScStats({
        tecnica: Number(parsed.tecnica) || 7,
        tactica: Number(parsed.tactica) || 7,
        fisico: Number(parsed.fisico) || 7,
        defensa: Number(parsed.defensa) || 6,
        mental: Number(parsed.mental) || 7
      });
      setScReport(parsed.report || '');
      setRawScoutPaste('');
    } catch (err: any) {
      alert(`No se pudo estructurar: ${err.message}`);
    } finally {
      setParsingScout(false);
    }
  };

  const saveScoutPlayer = () => {
    if (!scName.trim() || !scRole.trim()) return;

    if (editingScoutId !== null) {
      const updated = scouts.map((s) =>
        s.id === editingScoutId
          ? {
              ...s,
              folder: scLeague,
              teamFolder: scTeamFolder,
              name: scName.trim(),
              club: scClub.trim() || scTeamFolder || 'Sin club',
              age: scAge.trim() || '-',
              foot: scFoot,
              role: scRole.trim(),
              priority: scPriority,
              stats: { ...scStats },
              report: scReport.trim(),
              date: new Date().toLocaleDateString('es-ES')
            }
          : s
      );
      setScouts(updated);
      localStorage.setItem('tp_scouts', JSON.stringify(updated));
    } else {
      const updated: ScoutPlayer[] = [
        {
          id: Date.now(),
          folder: scLeague,
          teamFolder: scTeamFolder,
          name: scName.trim(),
          club: scClub.trim() || scTeamFolder || 'Sin club',
          age: scAge.trim() || '-',
          foot: scFoot,
          role: scRole.trim(),
          priority: scPriority,
          stats: { ...scStats },
          report: scReport.trim(),
          date: new Date().toLocaleDateString('es-ES')
        },
        ...scouts
      ];
      setScouts(updated);
      localStorage.setItem('tp_scouts', JSON.stringify(updated));
    }

    resetScoutForm();
    setScoutPanel('NONE');
  };

  const deleteScout = (id: number) => {
    const updated = scouts.filter((s) => s.id !== id);
    setScouts(updated);
    localStorage.setItem('tp_scouts', JSON.stringify(updated));
    if (editingScoutId === id) {
      resetScoutForm();
      setScoutPanel('NONE');
    }
  };

  // ============================================================================
  // MODELO DE JUEGO
  // ============================================================================
  const saveModelEntry = (title: string, phase: string, content: string) => {
    if (!title.trim() || !content.trim()) return;
    const updated: NotebookEntry[] = [
      { id: Date.now(), title: title.trim(), phase, content: content.trim(), date: new Date().toLocaleDateString('es-ES') },
      ...modelNotes
    ];
    setModelNotes(updated);
    localStorage.setItem('tp_notebook', JSON.stringify(updated));
  };

  const deleteModelEntry = (id: number) => {
    const updated = modelNotes.filter((n) => n.id !== id);
    setModelNotes(updated);
    localStorage.setItem('tp_notebook', JSON.stringify(updated));
  };

  // ============================================================================
  // CUADERNOS Y APUNTES LIBRES
  // ============================================================================
  const createNewNotebook = () => {
    const clean = newNotebookName.trim();
    if (!clean) return;
    if (!notebooksList.includes(clean)) {
      const updated = [...notebooksList, clean];
      setNotebooksList(updated);
      localStorage.setItem('tp_notebooks_list', JSON.stringify(updated));
    }
    setFnNotebook(clean);
    setSelectedNotebook(clean);
    setNewNotebookName('');
    setShowNewNotebookInput(false);
  };

  const saveFreeNote = (notebook: string, title: string, content: string) => {
    if (!title.trim() || !content.trim()) return;
    if (editingNoteId !== null) {
      const updated = freeNotes.map((n) =>
        n.id === editingNoteId
          ? { ...n, notebook, title: title.trim(), content: content.trim(), date: new Date().toLocaleDateString('es-ES') }
          : n
      );
      setFreeNotes(updated);
      localStorage.setItem('tp_free_notes', JSON.stringify(updated));
      setEditingNoteId(null);
    } else {
      const updated: FreeNote[] = [
        {
          id: Date.now(),
          notebook,
          title: title.trim(),
          content: content.trim(),
          date: new Date().toLocaleDateString('es-ES')
        },
        ...freeNotes
      ];
      setFreeNotes(updated);
      localStorage.setItem('tp_free_notes', JSON.stringify(updated));
    }
    setFnTitle('');
    setFnContent('');
  };

  const startEditFreeNote = (n: FreeNote) => {
    setEditingNoteId(n.id);
    setFnNotebook(n.notebook);
    setFnTitle(n.title);
    setFnContent(n.content);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const deleteFreeNote = (id: number) => {
    const updated = freeNotes.filter((n) => n.id !== id);
    setFreeNotes(updated);
    localStorage.setItem('tp_free_notes', JSON.stringify(updated));
    if (editingNoteId === id) {
      setEditingNoteId(null);
      setFnTitle('');
      setFnContent('');
    }
  };

  // ============================================================================
  // FILTROS Y ORDENACIÓN ALFABÉTICA DE SCOUTING
  // ============================================================================
  const displayedLeagues = scoutSortAlpha
    ? [...scoutTree].sort((a, b) => a.name.localeCompare(b.name, 'es'))
    : scoutTree;

  const activeLeagueNode = scoutTree.find((n) => n.name === selectedLeague);
  const displayedTeams = activeLeagueNode
    ? scoutSortAlpha
      ? [...activeLeagueNode.teams].sort((a, b) => a.localeCompare(b, 'es'))
      : activeLeagueNode.teams
    : [];

  const qScout = scoutSearch.toLowerCase().trim();

  const matchingFoldersAndTeams = qScout
    ? scoutTree.flatMap((node) => {
        const matches: { league: string; team?: string }[] = [];
        if (node.name.toLowerCase().includes(qScout)) {
          matches.push({ league: node.name });
        }
        node.teams.forEach((t) => {
          if (t.toLowerCase().includes(qScout)) {
            matches.push({ league: node.name, team: t });
          }
        });
        return matches;
      })
    : [];

  const filteredScouts = scouts
    .filter((s) => {
      if (qScout) {
        return (
          s.name.toLowerCase().includes(qScout) ||
          s.club.toLowerCase().includes(qScout) ||
          s.role.toLowerCase().includes(qScout) ||
          (s.folder || '').toLowerCase().includes(qScout) ||
          (s.teamFolder || '').toLowerCase().includes(qScout)
        );
      }
      const matchesLeague = selectedLeague === 'TODAS' || (s.folder || 'General / Mercado') === selectedLeague;
      const matchesTeam = selectedTeamFolder === 'TODOS' || (s.teamFolder || '') === selectedTeamFolder;
      return matchesLeague && matchesTeam;
    })
    .sort((a, b) => (scoutSortAlpha ? a.name.localeCompare(b.name, 'es') : b.id - a.id));

  const filteredFreeNotes = freeNotes.filter((n) => {
    const matchesNb = selectedNotebook === 'TODOS' || n.notebook === selectedNotebook;
    const q = noteSearch.toLowerCase().trim();
    const matchesQ = !q || n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q);
    return matchesNb && matchesQ;
  });

  const activeEnginesCount = (geminiKey.trim() ? 1 : 0) + (groqKey.trim() ? 1 : 0);

  return (
    <div className="min-h-[100dvh] bg-[#121417] text-stone-100 pb-6 select-none font-sans">
      {/* CABECERA COMPACTA CON PESTAÑAS FINAS CONDENSADAS ARRIBA (ESTILO A2) */}
      <header className="sticky top-0 z-30 bg-[#121417]/95 backdrop-blur border-b border-stone-800/90 pt-[max(0.5rem,env(safe-area-inset-top))]">
        {/* Fila superior: marca + badge + ajuste compacto */}
        <div className="px-3.5 py-1.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-black text-xs tracking-wider text-stone-100 uppercase">
              TACTICA <span className="text-amber-400">LAB</span>
            </span>
            <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-stone-900 text-stone-400 border border-stone-800 tracking-wider">
              PRO
            </span>
          </div>

          <button
            onClick={() => setShowSettings(true)}
            className="px-2 py-1 rounded bg-[#181b20] border border-stone-800 text-[10px] font-medium text-stone-300 flex items-center gap-1.5 hover:border-amber-500/40"
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                activeEnginesCount > 0 ? 'bg-emerald-400' : 'bg-rose-400'
              }`}
            />
            <span>{activeEnginesCount === 2 ? 'Dual IA' : geminiKey ? 'Gemini' : groqKey ? 'Groq' : 'API'}</span>
            <span className="text-stone-500">⚙️</span>
          </button>
        </div>

        {/* Pestañas finas condensadas */}
        <nav className="grid grid-cols-5 px-2 text-[11px] font-semibold border-t border-stone-800/60">
          {[
            { id: 'pizarra', label: 'Pizarra' },
            { id: 'mister', label: 'Míster IA' },
            { id: 'scouting', label: 'Scouting' },
            { id: 'modelo', label: 'Modelo' },
            { id: 'apuntes', label: 'Apuntes' }
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`py-2 text-center relative transition-colors ${
                  isActive ? 'text-amber-400 font-bold' : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                {tab.label}
                {isActive && <span className="absolute bottom-0 inset-x-3 h-[2px] bg-amber-400 rounded-t" />}
              </button>
            );
          })}
        </nav>
      </header>

      {/* MODAL CONFIGURACIÓN MOTOR IA DUAL */}
      {showSettings && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="bg-[#181b20] border border-stone-700 w-full max-w-md rounded-xl p-4 space-y-3 max-h-[90dvh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-stone-800 pb-2">
              <h2 className="font-bold text-stone-100 text-xs uppercase tracking-wider">Motores IA (Cascada)</h2>
              <button onClick={() => setShowSettings(false)} className="text-stone-400 text-xs px-1.5 py-0.5">
                ✕
              </button>
            </div>

            <p className="text-[11px] text-stone-400 leading-relaxed">
              Agota primero <strong className="text-stone-200">todos los modelos gratuitos de Gemini</strong> y, si se llena el cupo diario, salta automáticamente a <strong className="text-stone-200">Groq</strong>.
            </p>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-amber-400 block">1. Google AI Studio (Gemini)</label>
              <input
                type="password"
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
                placeholder="AIzaSy..."
                className="w-full bg-[#121417] border border-stone-700 rounded px-2.5 py-1.5 text-xs text-stone-100 focus:border-amber-500 focus:outline-none"
              />
              <select
                value={aiModel}
                onChange={(e) => setAiModel(e.target.value)}
                className="w-full bg-[#121417] border border-stone-800 rounded px-2 py-1.5 text-[11px] text-stone-300 font-semibold"
              >
                <option value="gemini-3.5-flash-lite">Prioridad: Gemini 3.5 Flash-Lite (Más cuota)</option>
                <option value="gemini-3-flash-preview">Prioridad: Gemini 3 Flash</option>
                <option value="gemini-3.1-pro-preview">Prioridad: Gemini 3.1 Pro</option>
              </select>
            </div>

            <div className="space-y-1 pt-1 border-t border-stone-800">
              <div className="flex justify-between items-center">
                <label className="text-[11px] font-semibold text-emerald-400">2. Groq Respaldo (Opcional, Gratis)</label>
                <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer" className="text-[10px] text-amber-400 underline">
                  Clave gsk_ →
                </a>
              </div>
              <input
                type="password"
                value={groqKey}
                onChange={(e) => setGroqKey(e.target.value)}
                placeholder="gsk_..."
                className="w-full bg-[#121417] border border-stone-700 rounded px-2.5 py-1.5 text-xs text-stone-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <button
              onClick={() => {
                localStorage.setItem('tp_gemini_key', geminiKey.trim());
                localStorage.setItem('tp_groq_key', groqKey.trim());
                localStorage.setItem('tp_ai_model', aiModel.trim());
                setShowSettings(false);
              }}
              className="w-full py-2 rounded bg-amber-500 text-stone-950 font-bold text-xs uppercase tracking-wider"
            >
              Guardar
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
          PESTAÑA 1: PIZARRA TÁCTICA COMPACTA (ESTILO A2)
      ====================================================================== */}
      {activeTab === 'pizarra' && (
        <main className="p-2.5 space-y-2">
          {/* Barra única condensada de herramientas + sistemas */}
          <div className="flex items-center justify-between gap-1 bg-[#181b20] border border-stone-800 rounded-lg px-2 py-1 text-[11px]">
            <div className="flex items-center gap-1">
              <button
                onClick={() => setBoardTool('move')}
                title="Mover fichas"
                className={`px-2 py-1 rounded font-semibold ${
                  boardTool === 'move' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'text-stone-400'
                }`}
              >
                ✋
              </button>
              <button
                onClick={() => setBoardTool('arrow')}
                title="Flecha de desmarque"
                className={`px-2 py-1 rounded font-semibold ${
                  boardTool === 'arrow' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'text-stone-400'
                }`}
              >
                ↗
              </button>
              <button
                onClick={() => setBoardTool('pass')}
                title="Línea de pase"
                className={`px-2 py-1 rounded font-semibold ${
                  boardTool === 'pass' ? 'bg-stone-700 text-stone-100' : 'text-stone-400'
                }`}
              >
                ┄
              </button>
              <span className="h-3.5 w-[1px] bg-stone-800 mx-0.5" />
              <button onClick={() => setLines((prev) => prev.slice(0, -1))} title="Deshacer línea" className="px-1.5 py-1 text-stone-400 hover:text-stone-200">
                ↩
              </button>
              <button
                onClick={() => {
                  setLines([]);
                  setTokens(createInitialTokens(homeFormation, awayFormation));
                  setBallPos({ x: 50, y: 50 });
                }}
                title="Reiniciar"
                className="px-1.5 py-1 text-rose-400/80 hover:text-rose-400"
              >
                🗑️
              </button>
            </div>

            <div className="flex items-center gap-1">
              <select
                value={homeFormation}
                onChange={(e) => applyFormation('home', e.target.value)}
                className="bg-[#121417] border border-stone-800 text-[10px] font-bold rounded px-1.5 py-1 text-amber-400"
              >
                {Object.keys(FORMATIONS).map((f) => (
                  <option key={f} value={f}>
                    LOC {f}
                  </option>
                ))}
              </select>
              <select
                value={awayFormation}
                onChange={(e) => applyFormation('away', e.target.value)}
                className="bg-[#121417] border border-stone-800 text-[10px] font-bold rounded px-1.5 py-1 text-stone-300"
              >
                {Object.keys(FORMATIONS).map((f) => (
                  <option key={f} value={f}>
                    RIV {f}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* CÉSPED DE ALTA VISIBILIDAD (CON FICHAS COMPACTAS) */}
          <div
            ref={pitchRef}
            onPointerDown={handlePointerDownPitch}
            onPointerMove={handlePointerMovePitch}
            onPointerUp={handlePointerUpPitch}
            className="relative w-full h-[calc(100dvh-185px)] min-h-[440px] rounded-lg overflow-hidden border border-stone-800 touch-none"
            style={{ background: 'linear-gradient(180deg, #14221d 0%, #192b24 50%, #14221d 100%)' }}
          >
            <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
              <defs>
                <marker id="arrowhead-yellow" markerWidth="4" markerHeight="4" refX="3" refY="2" orient="auto">
                  <polygon points="0 0, 4 2, 0 4" fill="#d97706" />
                </marker>
                <marker id="arrowhead-blue" markerWidth="4" markerHeight="4" refX="3" refY="2" orient="auto">
                  <polygon points="0 0, 4 2, 0 4" fill="#94a3b8" />
                </marker>
              </defs>
              <g opacity="0.24" stroke="#e7e5e4" strokeWidth="0.3" fill="none">
                <rect x="2" y="2" width="96" height="96" />
                <line x1="2" y1="50" x2="98" y2="50" />
                <circle cx="50" cy="50" r="10" />
                <rect x="22" y="2" width="56" height="15" />
                <rect x="22" y="83" width="56" height="15" />
              </g>
              {lines.map((l, idx) => (
                <line
                  key={idx}
                  x1={l.x1}
                  y1={l.y1}
                  x2={l.x2}
                  y2={l.y2}
                  stroke={l.color}
                  strokeWidth="0.6"
                  strokeDasharray={l.dashed ? '1.4,1.4' : undefined}
                  markerEnd={l.dashed ? 'url(#arrowhead-blue)' : 'url(#arrowhead-yellow)'}
                />
              ))}
              {draftLine && (
                <line
                  x1={draftLine.x1}
                  y1={draftLine.y1}
                  x2={draftLine.x2}
                  y2={draftLine.y2}
                  stroke={draftLine.color}
                  strokeWidth="0.6"
                  strokeDasharray={draftLine.dashed ? '1.4,1.4' : undefined}
                />
              )}
            </svg>

            <div
              onPointerDown={(e) => {
                if (boardTool !== 'move') return;
                e.stopPropagation();
                setDraggingId('ball');
              }}
              style={{ left: `${ballPos.x}%`, top: `${ballPos.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-stone-100 text-[10px] flex items-center justify-center shadow cursor-grab z-20"
            >
              ⚽
            </div>

            {tokens.map((t) => (
              <div
                key={t.id}
                onPointerDown={(e) => {
                  if (boardTool !== 'move') return;
                  e.stopPropagation();
                  setDraggingId(t.id);
                }}
                style={{ left: `${t.x}%`, top: `${t.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-grab active:scale-110 z-10"
              >
                <div
                  className={`w-6 h-6 rounded-full border-[1.5px] flex items-center justify-center font-bold text-[8.5px] tracking-tight shadow ${
                    t.team === 'home'
                      ? 'bg-[#121417] border-amber-400 text-amber-300'
                      : 'bg-stone-200 border-stone-500 text-stone-950'
                  }`}
                >
                  {t.label}
                </div>
              </div>
            ))}
          </div>

          {/* Botones inferiores compactos */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => setShowSaveBoardModal(true)}
              className="py-2 rounded-lg bg-[#181b20] border border-stone-800 text-stone-300 font-semibold text-[11px]"
            >
              💾 Guardar Escenario
            </button>
            <button
              onClick={sendBoardToMister}
              className="py-2 rounded-lg bg-amber-500 text-stone-950 font-bold text-[11px]"
            >
              🧠 Analizar con IA
            </button>
          </div>

          {savedBoards.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <h3 className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Guardados ({savedBoards.length})</h3>
              {savedBoards.map((b) => (
                <div key={b.id} className="bg-[#181b20] border border-stone-800/80 rounded-lg px-3 py-2 flex justify-between items-center gap-2">
                  <div onClick={() => loadSavedBoard(b)} className="cursor-pointer flex-1">
                    <span className="text-[9px] font-bold text-amber-400 uppercase">{b.phase}</span>
                    <p className="text-xs font-bold text-stone-100">{b.title}</p>
                    {b.notes && <p className="text-[11px] text-stone-400 line-clamp-1">{b.notes}</p>}
                  </div>
                  <button onClick={() => deleteSavedBoard(b.id)} className="text-stone-500 hover:text-rose-400 text-xs p-1">
                    🗑️
                  </button>
                </div>
              ))}
            </div>
          )}

          {showSaveBoardModal && (
            <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3">
              <div className="bg-[#181b20] border border-stone-700 w-full max-w-md rounded-xl p-4 space-y-2.5">
                <h3 className="font-bold text-stone-100 text-xs uppercase tracking-wider">Guardar Situación Táctica</h3>
                <input
                  type="text"
                  value={boardTitle}
                  onChange={(e) => setBoardTitle(e.target.value)}
                  placeholder="Ej. Salida 3+2 contra presión de dos puntas"
                  className="w-full bg-[#121417] border border-stone-700 rounded px-2.5 py-1.5 text-xs text-stone-100"
                />
                <select
                  value={boardPhase}
                  onChange={(e) => setBoardPhase(e.target.value)}
                  className="w-full bg-[#121417] border border-stone-700 rounded px-2.5 py-1.5 text-xs text-amber-400 font-bold"
                >
                  <option value="Organización Ofensiva">Organización Ofensiva</option>
                  <option value="Transición Ataque-Defensa">Transición Ataque-Defensa</option>
                  <option value="Organización Defensiva">Organización Defensiva</option>
                  <option value="Transición Defensa-Ataque">Transición Defensa-Ataque</option>
                  <option value="Balón Parado (ABP)">Balón Parado (ABP)</option>
                </select>
                <textarea
                  rows={3}
                  value={boardNotes}
                  onChange={(e) => setBoardNotes(e.target.value)}
                  placeholder="Movimientos, fijaciones y hombres libres..."
                  className="w-full bg-[#121417] border border-stone-700 rounded px-2.5 py-1.5 text-xs text-stone-100"
                />
                <div className="flex gap-2">
                  <button onClick={() => setShowSaveBoardModal(false)} className="flex-1 py-1.5 rounded bg-stone-800 text-xs font-semibold">
                    Cancelar
                  </button>
                  <button onClick={saveCurrentBoard} className="flex-1 py-1.5 rounded bg-amber-500 text-stone-950 text-xs font-bold">
                    Guardar
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      )}

      {/* =====================================================================
          PESTAÑA 2: EL MÍSTER IA (COMPACTO)
      ====================================================================== */}
      {activeTab === 'mister' && (
        <main className="flex flex-col h-[calc(100dvh-95px)] p-3">
          <div className="flex justify-between items-center mb-2 shrink-0">
            <div>
              <h2 className="font-bold text-xs text-stone-100 uppercase tracking-wider">Míster IA · Sala Técnica</h2>
              <p className="text-[10px] text-amber-400">
                Contexto: {modelNotes.length} principios · {scouts.length} fichas · {freeNotes.length} apuntes
              </p>
            </div>
            <div className="flex gap-1.5">
              <button
                onClick={() => setShowDnaEditor(!showDnaEditor)}
                className="px-2 py-1 rounded bg-[#181b20] border border-amber-500/40 text-amber-300 text-[10px] font-bold"
              >
                🧬 ADN
              </button>
              {chatHistory.length > 0 && (
                <button onClick={() => setChatHistory([])} className="text-[10px] text-stone-400 underline px-1">
                  Limpiar
                </button>
              )}
            </div>
          </div>

          {showDnaEditor && (
            <div className="bg-[#181b20] border border-amber-500/40 rounded-lg p-3 mb-2 space-y-2 shrink-0">
              <div className="flex justify-between items-center">
                <span className="text-[11px] font-bold text-amber-400">🧬 Instrucciones Maestras</span>
                <button onClick={() => setAiCustomDna(DEFAULT_AI_DNA)} className="text-[10px] text-stone-400 underline">
                  Restaurar
                </button>
              </div>
              <textarea
                rows={3}
                value={aiCustomDna}
                onChange={(e) => setAiCustomDna(e.target.value)}
                className="w-full bg-[#121417] border border-stone-700 rounded p-2 text-xs text-stone-200 leading-relaxed"
              />
              <button
                onClick={() => {
                  localStorage.setItem('tp_ai_dna', aiCustomDna);
                  setShowDnaEditor(false);
                }}
                className="w-full py-1.5 rounded bg-amber-500 text-stone-950 font-bold text-xs"
              >
                Guardar Personalidad
              </button>
            </div>
          )}

          <div className="flex gap-1.5 overflow-x-auto pb-1.5 mb-1.5 shrink-0 text-[10px]">
            {[
              {
                label: '🎯 Reto min 60',
                prompt: 'Ponme un escenario crítico de partido en el minuto 60 para evaluar mi lectura táctica y qué ajustes haría.'
              },
              {
                label: '🔓 Bloque 1-5-4-1',
                prompt: '¿Cuáles son los mecanismos posicionales más efectivos para desordenar un bloque bajo 1-5-4-1 muy denso por dentro sin caer en centros estériles?'
              },
              {
                label: '🔭 Cruzar Scouting',
                prompt: 'Revisa los jugadores que tengo en mis carpetas de scouting y dime cómo encajan en los principios de mi modelo de juego.'
              }
            ].map((item) => (
              <button
                key={item.label}
                onClick={() => callCoachAi(item.prompt)}
                className="px-2.5 py-1 rounded bg-[#181b20] border border-stone-800 text-stone-300 hover:border-amber-500/40 shrink-0 font-medium"
              >
                {item.label}
              </button>
            ))}
          </div>

          {aiError && (
            <div className="bg-rose-950/60 border border-rose-500/40 rounded p-2.5 mb-2 text-[11px] text-rose-300 shrink-0">
              {aiError}
            </div>
          )}

          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 pb-2">
            {chatHistory.length === 0 ? (
              <div className="bg-[#181b20] border border-stone-800/80 rounded-lg p-4 text-xs text-stone-300 space-y-1.5 leading-relaxed">
                <p className="font-bold text-amber-400">Sala de análisis lista.</p>
                <p className="text-[11px] text-stone-400">
                  Agota automáticamente toda la cuota de Gemini y cambia solo a Groq si añades su clave gratuita en ⚙️.
                </p>
              </div>
            ) : (
              chatHistory.map((m, idx) =>
                m.role === 'user' ? (
                  <div key={idx} className="ml-auto max-w-[85%] bg-amber-500/15 border border-amber-500/35 text-stone-100 rounded-lg rounded-br-none px-3 py-2 text-xs">
                    {m.text}
                  </div>
                ) : (
                  <div
                    key={idx}
                    className="mr-auto max-w-[95%] bg-[#181b20] border border-stone-800 rounded-lg rounded-bl-none p-3 text-xs text-stone-200 leading-relaxed space-y-2"
                  >
                    {m.engine && (
                      <span className="inline-block text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-stone-900 text-stone-400 border border-stone-800">
                        {m.engine}
                      </span>
                    )}
                    <div className="whitespace-pre-line">{m.text}</div>
                    <div className="flex gap-3 pt-1.5 border-t border-stone-800/80">
                      <button
                        onClick={() => {
                          saveModelEntry('Concepto táctico del Míster', 'Organización Ofensiva', m.text);
                          alert('Guardado en tu Modelo de Juego');
                        }}
                        className="text-[10px] text-amber-400 font-bold"
                      >
                        📥 A Modelo
                      </button>
                      <button
                        onClick={() => {
                          saveFreeNote(notebooksList[0] || 'Apuntes Tácticos', 'Nota del Míster IA', m.text);
                          alert(`Guardado en Cuaderno: ${notebooksList[0] || 'Apuntes Tácticos'}`);
                        }}
                        className="text-[10px] text-stone-400 font-bold"
                      >
                        📓 A Cuaderno
                      </button>
                    </div>
                  </div>
                )
              )
            )}
            {isAiLoading && <div className="text-[11px] text-amber-400 animate-pulse">Procesando lectura táctica...</div>}
            <div ref={chatEndRef} />
          </div>

          <div className="pt-1.5 flex gap-1.5 shrink-0">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && callCoachAi()}
              placeholder="Consulta táctica o ajuste de sistema..."
              className="flex-1 bg-[#181b20] border border-stone-800 rounded-lg px-3 py-2 text-xs text-stone-100 focus:border-amber-500 focus:outline-none"
            />
            <button onClick={() => callCoachAi()} className="px-3.5 rounded-lg bg-amber-500 text-stone-950 font-bold text-xs">
              ➤
            </button>
          </div>
        </main>
      )}

      {/* =====================================================================
          PESTAÑA 3: SCOUTING DE ALTA DENSIDAD (ESTILO B2)
      ====================================================================== */}
      {activeTab === 'scouting' && (
        <main className="p-3 space-y-2.5">
          {/* Buscador delgado estilo B2 */}
          <div className="relative">
            <input
              type="text"
              value={scoutSearch}
              onChange={(e) => setScoutSearch(e.target.value)}
              placeholder="🔍 Buscar jugador, club o posición..."
              className="w-full bg-[#181b20] border border-stone-800/90 rounded-lg px-3 py-1.5 text-xs text-stone-100 placeholder:text-stone-500 focus:border-amber-500/60 focus:outline-none"
            />
            {scoutSearch && (
              <button
                onClick={() => setScoutSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 text-xs"
              >
                ✕
              </button>
            )}
          </div>

          {qScout && matchingFoldersAndTeams.length > 0 && (
            <div className="flex gap-1 overflow-x-auto pb-0.5 text-[10px]">
              {matchingFoldersAndTeams.map((m, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setSelectedLeague(m.league);
                    setSelectedTeamFolder(m.team || 'TODOS');
                    setScoutSearch('');
                  }}
                  className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 shrink-0 font-semibold"
                >
                  📂 {m.league} {m.team ? `> ${m.team}` : ''}
                </button>
              ))}
            </div>
          )}

          {/* Fila 1 de chips finos: Ligas */}
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 text-[10.5px] font-medium">
            <button
              onClick={() => {
                setSelectedLeague('TODAS');
                setSelectedTeamFolder('TODOS');
              }}
              className={`px-2.5 py-1 rounded-md border shrink-0 transition-colors ${
                selectedLeague === 'TODAS'
                  ? 'bg-amber-500/15 border-amber-500/50 text-amber-300 font-bold'
                  : 'bg-[#181b20] border-stone-800 text-stone-400'
              }`}
            >
              📁 Todas ({scouts.length})
            </button>
            {displayedLeagues.map((node) => {
              const count = scouts.filter((s) => (s.folder || 'General / Mercado') === node.name).length;
              return (
                <button
                  key={node.name}
                  onClick={() => {
                    setSelectedLeague(node.name);
                    setSelectedTeamFolder('TODOS');
                    if (editingScoutId === null) {
                      setScLeague(node.name);
                      setScTeamFolder('');
                    }
                    setAiScoutTargetLeague(node.name);
                    setAiScoutTargetTeam('');
                  }}
                  className={`px-2.5 py-1 rounded-md border shrink-0 transition-colors ${
                    selectedLeague === node.name
                      ? 'bg-amber-500/15 border-amber-500/50 text-amber-300 font-bold'
                      : 'bg-[#181b20] border-stone-800 text-stone-400'
                  }`}
                >
                  📂 {node.name} ({count})
                </button>
              );
            })}
            <button
              onClick={() => setFolderCreatorMode(folderCreatorMode === 'LEAGUE' ? 'NONE' : 'LEAGUE')}
              className="px-2 py-1 rounded-md bg-[#181b20] border border-stone-800 text-stone-300 hover:border-amber-500/40 shrink-0"
            >
              + Liga
            </button>
          </div>

          {/* Fila 2 de chips finos: Equipos (si hay liga seleccionada) */}
          {selectedLeague !== 'TODAS' && (
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5 text-[10.5px] font-medium">
              <button
                onClick={() => setSelectedTeamFolder('TODOS')}
                className={`px-2.5 py-1 rounded-full border shrink-0 ${
                  selectedTeamFolder === 'TODOS'
                    ? 'bg-stone-200 text-stone-950 border-stone-200 font-bold'
                    : 'bg-[#181b20] border-stone-800 text-stone-400'
                }`}
              >
                Todos los equipos
              </button>
              {displayedTeams.map((teamName) => {
                const tCount = scouts.filter(
                  (s) => (s.folder || 'General / Mercado') === selectedLeague && s.teamFolder === teamName
                ).length;
                return (
                  <button
                    key={teamName}
                    onClick={() => {
                      setSelectedTeamFolder(teamName);
                      if (editingScoutId === null) {
                        setScTeamFolder(teamName);
                      }
                      setAiScoutTargetTeam(teamName);
                    }}
                    className={`px-2.5 py-1 rounded-full border shrink-0 ${
                      selectedTeamFolder === teamName
                        ? 'bg-stone-200 text-stone-950 border-stone-200 font-bold'
                        : 'bg-[#181b20] border-stone-800 text-stone-400'
                    }`}
                  >
                    🛡️ {teamName} ({tCount})
                  </button>
                );
              })}
              <button
                onClick={() => setFolderCreatorMode(folderCreatorMode === 'TEAM' ? 'NONE' : 'TEAM')}
                className="px-2 py-1 rounded-full bg-[#181b20] border border-stone-800 text-amber-400 shrink-0"
              >
                + Equipo
              </button>
            </div>
          )}

          {folderCreatorMode !== 'NONE' && (
            <div className="flex gap-1.5 bg-[#181b20] border border-amber-500/40 p-2 rounded-lg">
              <input
                type="text"
                value={newFolderInput}
                onChange={(e) => setNewFolderInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreateLeagueOrTeam()}
                placeholder={
                  folderCreatorMode === 'LEAGUE'
                    ? 'Nueva carpeta de liga...'
                    : `Nuevo equipo en ${selectedLeague}...`
                }
                className="flex-1 bg-[#121417] border border-stone-700 rounded px-2.5 py-1 text-xs text-stone-100"
              />
              <button onClick={handleCreateLeagueOrTeam} className="px-2.5 py-1 rounded bg-amber-500 text-stone-950 font-bold text-xs">
                Crear
              </button>
            </div>
          )}

          {/* Barra de acciones compacta (Radar IA | + Nueva Ficha | A-Z) */}
          <div className="flex items-center justify-between gap-1.5 pt-0.5">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => {
                  resetScoutForm();
                  setScoutPanel(scoutPanel === 'AI_RADAR' ? 'NONE' : 'AI_RADAR');
                }}
                className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold flex items-center gap-1 ${
                  scoutPanel === 'AI_RADAR'
                    ? 'bg-amber-500 text-stone-950 border-amber-500 font-bold'
                    : 'bg-[#181b20] border-stone-800 text-stone-200 hover:border-amber-500/40'
                }`}
              >
                <span>🔍</span>
                <span>Radar IA</span>
              </button>
              <button
                onClick={() => {
                  if (scoutPanel === 'NEW_FORM') {
                    resetScoutForm();
                    setScoutPanel('NONE');
                  } else {
                    resetScoutForm();
                    setScoutPanel('NEW_FORM');
                  }
                }}
                className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold ${
                  scoutPanel === 'NEW_FORM'
                    ? 'bg-stone-700 border-stone-600 text-white'
                    : 'bg-[#181b20] border-stone-800 text-stone-200 hover:border-stone-600'
                }`}
              >
                {scoutPanel === 'NEW_FORM' ? 'Cerrar' : '+ Nueva Ficha'}
              </button>
            </div>

            <button
              onClick={() => setScoutSortAlpha(!scoutSortAlpha)}
              className={`px-2 py-1 rounded-md border text-[10px] font-semibold ${
                scoutSortAlpha
                  ? 'bg-[#181b20] border-stone-700 text-amber-300'
                  : 'bg-[#181b20] border-stone-800 text-stone-500'
              }`}
            >
              {scoutSortAlpha ? 'A-Z ↓' : 'Recientes'}
            </button>
          </div>

          {/* PANEL A: RADAR HÍBRIDO COMPACTO */}
          {scoutPanel === 'AI_RADAR' && (
            <div className="bg-[#181b20] border border-amber-500/40 rounded-lg p-3 space-y-2.5">
              <div className="flex justify-between items-center">
                <h3 className="text-[11px] font-bold text-amber-400 uppercase tracking-wider">🔭 Radar de Jugadores Reales</h3>
                <button onClick={() => setScoutPanel('NONE')} className="text-stone-400 text-xs">
                  ✕
                </button>
              </div>

              <input
                type="text"
                value={aiScoutQuery}
                onChange={(e) => setAiScoutQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && searchRealPlayersHybrid()}
                placeholder="Ej. mbappe / pedri / jugadores clave del Real Madrid..."
                className="w-full bg-[#121417] border border-stone-700 rounded px-2.5 py-1.5 text-xs text-stone-100"
              />

              <div className="grid grid-cols-2 gap-1.5">
                <select
                  value={aiScoutTargetLeague}
                  onChange={(e) => {
                    setAiScoutTargetLeague(e.target.value);
                    setAiScoutTargetTeam('');
                  }}
                  className="bg-[#121417] border border-stone-800 rounded px-2 py-1 text-[11px] text-amber-400 font-semibold"
                >
                  {displayedLeagues.map((node) => (
                    <option key={node.name} value={node.name}>
                      📂 {node.name}
                    </option>
                  ))}
                </select>
                <select
                  value={aiScoutTargetTeam}
                  onChange={(e) => setAiScoutTargetTeam(e.target.value)}
                  className="bg-[#121417] border border-stone-800 rounded px-2 py-1 text-[11px] text-stone-300"
                >
                  <option value="">-- Raíz de liga --</option>
                  {(scoutTree.find((n) => n.name === aiScoutTargetLeague)?.teams || [])
                    .slice()
                    .sort((a, b) => a.localeCompare(b, 'es'))
                    .map((t) => (
                      <option key={t} value={t}>
                        🛡️ {t}
                      </option>
                    ))}
                </select>
              </div>

              <button
                onClick={searchRealPlayersHybrid}
                disabled={aiScoutLoading}
                className="w-full py-1.5 rounded bg-amber-500 text-stone-950 font-bold text-xs"
              >
                {aiScoutLoading ? 'Buscando...' : 'Buscar'}
              </button>

              {radarStatusMsg && <p className="text-[10px] text-stone-400">{radarStatusMsg}</p>}

              {aiCandidates.length > 0 && (
                <div className="space-y-2 pt-1">
                  {aiCandidates.map((c, idx) => (
                    <div key={idx} className="bg-[#121417] border border-stone-800 rounded p-2.5 space-y-1.5">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="font-bold text-xs text-stone-100">{c.name}</p>
                            {c.sourceBadge && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-stone-800 text-stone-400">
                                {c.sourceBadge}
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-stone-400">
                            {c.club} · {c.age} · {c.foot} · <span className="text-amber-400 font-semibold">{c.role}</span>
                          </p>
                        </div>
                        <button
                          onClick={() => addAiCandidateToFolder(c)}
                          className="px-2 py-1 rounded bg-amber-500 text-stone-950 font-bold text-[10px] shrink-0"
                        >
                          + Archivar
                        </button>
                      </div>
                      <p className="text-[11px] text-stone-300 leading-snug">{c.report}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* PANEL B: FORMULARIO CREAR / EDITAR FICHA */}
          {scoutPanel === 'NEW_FORM' && (
            <div className="bg-[#181b20] border border-amber-500/40 rounded-lg p-3 space-y-2.5">
              <div className="flex justify-between items-center">
                <span className="text-[11px] font-bold text-amber-400 uppercase">
                  {editingScoutId !== null ? `✏️ Editando: ${scName || 'Jugador'}` : '📝 Nueva Ficha'}
                </span>
                <button
                  onClick={() => {
                    resetScoutForm();
                    setScoutPanel('NONE');
                  }}
                  className="text-[10px] text-stone-400 underline"
                >
                  Cancelar
                </button>
              </div>

              {editingScoutId === null && (
                <div className="bg-[#121417] border border-stone-800 rounded p-2 space-y-1.5">
                  <textarea
                    rows={2}
                    value={rawScoutPaste}
                    onChange={(e) => setRawScoutPaste(e.target.value)}
                    placeholder="Pega notas sueltas de un partido para rellenar automáticamente..."
                    className="w-full bg-[#181b20] border border-stone-800 rounded p-1.5 text-[11px] text-stone-100"
                  />
                  <button
                    onClick={autoFillScoutWithAi}
                    disabled={parsingScout}
                    className="w-full py-1 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold text-[10px]"
                  >
                    {parsingScout ? 'Analizando...' : '✨ Estructurar con IA'}
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5">
                <select
                  value={scLeague}
                  onChange={(e) => {
                    setScLeague(e.target.value);
                    setScTeamFolder('');
                  }}
                  className="bg-[#121417] border border-stone-800 rounded px-2 py-1.5 text-[11px] text-amber-400 font-semibold"
                >
                  {displayedLeagues.map((node) => (
                    <option key={node.name} value={node.name}>
                      📂 {node.name}
                    </option>
                  ))}
                </select>
                <select
                  value={scTeamFolder}
                  onChange={(e) => setScTeamFolder(e.target.value)}
                  className="bg-[#121417] border border-stone-800 rounded px-2 py-1.5 text-[11px] text-stone-300"
                >
                  <option value="">-- Raíz de liga --</option>
                  {(scoutTree.find((n) => n.name === scLeague)?.teams || [])
                    .slice()
                    .sort((a, b) => a.localeCompare(b, 'es'))
                    .map((t) => (
                      <option key={t} value={t}>
                        🛡️ {t}
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={scName}
                  onChange={(e) => setScName(e.target.value)}
                  placeholder="Nombre *"
                  className="bg-[#121417] border border-stone-800 rounded px-2.5 py-1.5 text-xs text-stone-100"
                />
                <input
                  type="text"
                  value={scClub}
                  onChange={(e) => setScClub(e.target.value)}
                  placeholder="Club"
                  className="bg-[#121417] border border-stone-800 rounded px-2.5 py-1.5 text-xs text-stone-100"
                />
                <input
                  type="text"
                  value={scAge}
                  onChange={(e) => setScAge(e.target.value)}
                  placeholder="Edad"
                  className="bg-[#121417] border border-stone-800 rounded px-2.5 py-1.5 text-xs text-stone-100"
                />
                <select
                  value={scFoot}
                  onChange={(e) => setScFoot(e.target.value as any)}
                  className="bg-[#121417] border border-stone-800 rounded px-2.5 py-1.5 text-xs text-stone-100"
                >
                  <option value="Diestro">Diestro</option>
                  <option value="Zurdo">Zurdo</option>
                  <option value="Ambidiestro">Ambidiestro</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={scRole}
                  onChange={(e) => setScRole(e.target.value)}
                  placeholder="Rol táctico *"
                  className="bg-[#121417] border border-stone-800 rounded px-2.5 py-1.5 text-xs text-stone-100"
                />
                <select
                  value={scPriority}
                  onChange={(e) => setScPriority(e.target.value as any)}
                  className="bg-[#121417] border border-stone-800 rounded px-2 py-1.5 text-[11px] text-amber-400 font-semibold"
                >
                  <option value="Fichar / Prioritario">Fichar / Prioritario</option>
                  <option value="Seguimiento">Seguimiento</option>
                  <option value="Descartado">Descartado</option>
                </select>
              </div>

              <div className="space-y-1 bg-[#121417] border border-stone-800 p-2 rounded">
                {(
                  [
                    ['tecnica', 'TEC · Técnica'],
                    ['tactica', 'TAC · Táctica'],
                    ['fisico', 'FIS · Físico'],
                    ['defensa', 'DEF · Defensa'],
                    ['mental', 'MEN · Mental']
                  ] as const
                ).map(([key, label]) => (
                  <div key={key} className="flex items-center justify-between text-[11px] gap-2">
                    <span className="text-stone-400 w-24">{label}</span>
                    <input
                      type="range"
                      min={1}
                      max={10}
                      value={scStats[key]}
                      onChange={(e) => setScStats({ ...scStats, [key]: Number(e.target.value) })}
                      className="flex-1 accent-amber-500 h-1"
                    />
                    <span className="font-bold text-amber-400 w-4 text-right">{scStats[key]}</span>
                  </div>
                ))}
              </div>

              <textarea
                rows={3}
                value={scReport}
                onChange={(e) => setScReport(e.target.value)}
                placeholder="Observaciones tácticas..."
                className="w-full bg-[#121417] border border-stone-800 rounded px-2.5 py-1.5 text-xs text-stone-100"
              />

              <button onClick={saveScoutPlayer} className="w-full py-2 rounded bg-amber-500 text-stone-950 font-bold text-xs">
                {editingScoutId !== null ? 'Guardar Cambios' : 'Guardar Ficha'}
              </button>
            </div>
          )}

          {/* LISTADO COMPACTO DE FILAS ESTILO B2 (CON MICRO-BARRAS Y NOTA EN VERDE/ÁMBAR) */}
          <div className="divide-y divide-stone-800/80 border-t border-b border-stone-800/80">
            {filteredScouts.length === 0 ? (
              <div className="py-8 text-center text-xs text-stone-500">
                No hay jugadores en esta vista. Pulsa <strong>🔍 Radar IA</strong> o <strong>+ Nueva Ficha</strong>.
              </div>
            ) : (
              filteredScouts.map((s) => {
                const avg = ((s.stats.tecnica + s.stats.tactica + s.stats.fisico + s.stats.defensa + s.stats.mental) / 5).toFixed(1);
                const isPriority = s.priority === 'Fichar / Prioritario';
                return (
                  <div
                    key={s.id}
                    className={`py-2.5 px-1 space-y-1.5 ${
                      editingScoutId === s.id ? 'bg-amber-500/5' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      {/* Columna izquierda: Nombre, Club, Edad, Pie y Estado */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-bold text-xs text-stone-100 uppercase tracking-wide truncate">{s.name}</h3>
                          {s.teamFolder && (
                            <span className="text-[9px] text-stone-500 truncate">· {s.teamFolder}</span>
                          )}
                        </div>
                        <p className="text-[10.5px] text-stone-400 truncate">
                          {s.club} · {s.age} · {s.foot}
                        </p>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span
                            className={`text-[9.5px] font-semibold px-1.5 py-0.5 rounded border ${
                              isPriority
                                ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                                : s.priority === 'Descartado'
                                ? 'bg-rose-950/40 border-rose-800/50 text-rose-300'
                                : 'bg-[#181b20] border-stone-800 text-stone-400'
                            }`}
                          >
                            {s.priority}
                          </span>
                          <span className="text-[10px] font-semibold text-stone-300 truncate">{s.role}</span>
                        </div>
                      </div>

                      {/* Columna derecha: Micro-barras horizontales + Nota media + Botones */}
                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className="space-y-0.5 w-24">
                          {(
                            [
                              ['TEC', s.stats.tecnica],
                              ['TAC', s.stats.tactica],
                              ['FIS', s.stats.fisico],
                              ['DEF', s.stats.defensa],
                              ['MEN', s.stats.mental]
                            ] as const
                          ).map(([lbl, val]) => (
                            <div key={lbl} className="flex items-center gap-1 text-[8.5px] leading-none">
                              <span className="text-stone-500 w-5 font-mono">{lbl}</span>
                              <div className="flex-1 h-1 bg-stone-800 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${val >= 7 ? 'bg-emerald-500' : 'bg-amber-500'}`}
                                  style={{ width: `${Math.min(100, val * 10)}%` }}
                                />
                              </div>
                              <span className="text-stone-300 font-mono w-3 text-right">{val}</span>
                            </div>
                          ))}
                        </div>

                        <div className="px-2 py-1 rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-400 font-bold text-xs font-mono">
                          {avg}
                        </div>

                        <div className="flex flex-col gap-1">
                          <button
                            onClick={() => startEditScoutPlayer(s)}
                            title="Editar"
                            className="text-stone-400 hover:text-amber-400 text-[11px]"
                          >
                            ✏️
                          </button>
                          <button
                            onClick={() => deleteScout(s.id)}
                            title="Eliminar"
                            className="text-stone-600 hover:text-rose-400 text-[11px]"
                          >
                            🗑️
                          </button>
                        </div>
                      </div>
                    </div>

                    {s.report && (
                      <p className="text-[11px] text-stone-400 leading-snug line-clamp-2">{s.report}</p>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </main>
      )}

      {/* =====================================================================
          PESTAÑA 4: MODELO DE JUEGO (COMPACTO)
      ====================================================================== */}
      {activeTab === 'modelo' && (
        <main className="p-3 space-y-3">
          <div className="bg-[#181b20] border border-stone-800 rounded-lg p-3 space-y-2">
            <input
              type="text"
              value={newModelTitle}
              onChange={(e) => setNewModelTitle(e.target.value)}
              placeholder="Principio táctico (ej. Activación tras pérdida en zona de balón)"
              className="w-full bg-[#121417] border border-stone-800 rounded px-2.5 py-1.5 text-xs text-stone-100"
            />
            <select
              value={newModelPhase}
              onChange={(e) => setNewModelPhase(e.target.value)}
              className="w-full bg-[#121417] border border-stone-800 rounded px-2.5 py-1.5 text-[11px] text-amber-400 font-semibold"
            >
              <option value="Organización Ofensiva">Organización Ofensiva</option>
              <option value="Transición Ataque-Defensa">Transición Ataque-Defensa</option>
              <option value="Organización Defensiva">Organización Defensiva</option>
              <option value="Transición Defensa-Ataque">Transición Defensa-Ataque</option>
              <option value="Balón Parado (ABP)">Balón Parado (ABP)</option>
            </select>
            <textarea
              rows={2}
              value={newModelContent}
              onChange={(e) => setNewModelContent(e.target.value)}
              placeholder="Comportamiento colectivo e individual..."
              className="w-full bg-[#121417] border border-stone-800 rounded px-2.5 py-1.5 text-xs text-stone-100"
            />
            <button
              onClick={() => {
                saveModelEntry(newModelTitle, newModelPhase, newModelContent);
                setNewModelTitle('');
                setNewModelContent('');
              }}
              className="w-full py-1.5 rounded bg-amber-500 text-stone-950 font-bold text-xs"
            >
              + Añadir Principio
            </button>
          </div>

          <div className="flex gap-1 overflow-x-auto pb-0.5 text-[10.5px] font-medium">
            {['TODAS', 'Organización Ofensiva', 'Transición Ataque-Defensa', 'Organización Defensiva', 'Transición Defensa-Ataque', 'Balón Parado (ABP)'].map(
              (ph) => (
                <button
                  key={ph}
                  onClick={() => setNotePhaseFilter(ph)}
                  className={`px-2.5 py-1 rounded border shrink-0 ${
                    notePhaseFilter === ph
                      ? 'bg-amber-500/15 border-amber-500/50 text-amber-300 font-bold'
                      : 'bg-[#181b20] border-stone-800 text-stone-400'
                  }`}
                >
                  {ph}
                </button>
              )
            )}
          </div>

          <div className="divide-y divide-stone-800/80 border-t border-b border-stone-800/80">
            {modelNotes
              .filter((n) => notePhaseFilter === 'TODAS' || n.phase === notePhaseFilter)
              .map((n) => (
                <div key={n.id} className="py-2.5 px-1 space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="text-[9.5px] font-bold text-amber-400 uppercase">{n.phase}</span>
                    <button onClick={() => deleteModelEntry(n.id)} className="text-stone-600 hover:text-rose-400 text-[11px]">
                      🗑️
                    </button>
                  </div>
                  <h3 className="font-bold text-xs text-stone-100">{n.title}</h3>
                  <p className="text-[11px] text-stone-300 leading-snug whitespace-pre-line">{n.content}</p>
                </div>
              ))}
          </div>
        </main>
      )}

      {/* =====================================================================
          PESTAÑA 5: CUADERNOS Y APUNTES LIBRES (COMPACTO)
      ====================================================================== */}
      {activeTab === 'apuntes' && (
        <main className="p-3 space-y-2.5">
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 text-[10.5px] font-medium">
            <button
              onClick={() => setSelectedNotebook('TODOS')}
              className={`px-2.5 py-1 rounded border shrink-0 ${
                selectedNotebook === 'TODOS'
                  ? 'bg-amber-500/15 border-amber-500/50 text-amber-300 font-bold'
                  : 'bg-[#181b20] border-stone-800 text-stone-400'
              }`}
            >
              📚 Todos ({freeNotes.length})
            </button>
            {notebooksList.map((nb) => {
              const count = freeNotes.filter((n) => n.notebook === nb).length;
              return (
                <button
                  key={nb}
                  onClick={() => {
                    setSelectedNotebook(nb);
                    setFnNotebook(nb);
                  }}
                  className={`px-2.5 py-1 rounded border shrink-0 ${
                    selectedNotebook === nb
                      ? 'bg-amber-500/15 border-amber-500/50 text-amber-300 font-bold'
                      : 'bg-[#181b20] border-stone-800 text-stone-400'
                  }`}
                >
                  📓 {nb} ({count})
                </button>
              );
            })}
            <button
              onClick={() => setShowNewNotebookInput(!showNewNotebookInput)}
              className="px-2 py-1 rounded bg-[#181b20] border border-stone-800 text-amber-400 shrink-0"
            >
              + Cuaderno
            </button>
          </div>

          {showNewNotebookInput && (
            <div className="flex gap-1.5 bg-[#181b20] border border-stone-800 p-2 rounded-lg">
              <input
                type="text"
                value={newNotebookName}
                onChange={(e) => setNewNotebookName(e.target.value)}
                placeholder="Nuevo cuaderno..."
                className="flex-1 bg-[#121417] border border-stone-700 rounded px-2.5 py-1 text-xs text-stone-100"
              />
              <button onClick={createNewNotebook} className="px-2.5 py-1 rounded bg-amber-500 text-stone-950 font-bold text-xs">
                Crear
              </button>
            </div>
          )}

          <div className="bg-[#181b20] border border-stone-800 rounded-lg p-3 space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-[10.5px] font-bold text-amber-400">
                {editingNoteId !== null ? '✏️ Editando Apunte' : '📝 Nuevo Apunte'}
              </span>
              {editingNoteId !== null && (
                <button
                  onClick={() => {
                    setEditingNoteId(null);
                    setFnTitle('');
                    setFnContent('');
                  }}
                  className="text-[10px] text-stone-400 underline"
                >
                  Cancelar
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={fnNotebook}
                onChange={(e) => setFnNotebook(e.target.value)}
                className="bg-[#121417] border border-stone-800 rounded px-2 py-1.5 text-[11px] text-amber-400 font-semibold"
              >
                {notebooksList.map((nb) => (
                  <option key={nb} value={nb}>
                    📓 {nb}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={fnTitle}
                onChange={(e) => setFnTitle(e.target.value)}
                placeholder="Título..."
                className="bg-[#121417] border border-stone-800 rounded px-2.5 py-1.5 text-xs text-stone-100"
              />
            </div>

            <textarea
              rows={3}
              value={fnContent}
              onChange={(e) => setFnContent(e.target.value)}
              placeholder="Notas de partido, ajustes observados..."
              className="w-full bg-[#121417] border border-stone-800 rounded px-2.5 py-1.5 text-xs text-stone-100"
            />

            <button
              onClick={() => saveFreeNote(fnNotebook, fnTitle, fnContent)}
              className="w-full py-1.5 rounded bg-amber-500 text-stone-950 font-bold text-xs"
            >
              {editingNoteId !== null ? 'Actualizar Apunte' : '+ Guardar Apunte'}
            </button>
          </div>

          <input
            type="text"
            value={noteSearch}
            onChange={(e) => setNoteSearch(e.target.value)}
            placeholder="🔍 Buscar en mis apuntes..."
            className="w-full bg-[#181b20] border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-100"
          />

          <div className="divide-y divide-stone-800/80 border-t border-b border-stone-800/80">
            {filteredFreeNotes.length === 0 ? (
              <div className="py-6 text-center text-xs text-stone-500">No hay apuntes en este cuaderno.</div>
            ) : (
              filteredFreeNotes.map((n) => (
                <div key={n.id} className="py-2.5 px-1 space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="text-[9.5px] font-semibold text-amber-400">📓 {n.notebook}</span>
                    <div className="flex items-center gap-2">
                      <button onClick={() => startEditFreeNote(n)} className="text-stone-400 hover:text-amber-400 text-[11px]">
                        ✏️
                      </button>
                      <button onClick={() => deleteFreeNote(n.id)} className="text-stone-600 hover:text-rose-400 text-[11px]">
                        🗑️
                      </button>
                    </div>
                  </div>
                  <h3 className="font-bold text-xs text-stone-100">{n.title}</h3>
                  <p className="text-[11px] text-stone-300 leading-snug whitespace-pre-line">{n.content}</p>
                </div>
              ))
            )}
          </div>
        </main>
      )}
    </div>
  );
}