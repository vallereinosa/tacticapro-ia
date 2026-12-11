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
}

// ============================================================================
// SISTEMAS TÁCTICOS PREDEFINIDOS
// ============================================================================
const FORMATIONS: Record<string, { home: [number, number, string][]; away: [number, number, string][] }> = {
  '1-4-3-3': {
    home: [
      [50, 8, 'POR'],
      [16, 20, 'LI'], [38, 18, 'DFC'], [62, 18, 'DFC'], [84, 20, 'LD'],
      [50, 29, 'MCD'], [30, 35, 'INT'], [70, 35, 'INT'],
      [18, 44, 'EI'], [50, 46, 'DC'], [82, 44, 'ED']
    ],
    away: [
      [50, 92, 'POR'],
      [84, 80, 'LI'], [62, 82, 'DFC'], [38, 82, 'DFC'], [16, 80, 'LD'],
      [50, 71, 'MCD'], [70, 65, 'INT'], [30, 65, 'INT'],
      [82, 56, 'EI'], [50, 54, 'DC'], [18, 56, 'ED']
    ]
  },
  '1-4-2-3-1': {
    home: [
      [50, 8, 'POR'],
      [16, 20, 'LI'], [38, 18, 'DFC'], [62, 18, 'DFC'], [84, 20, 'LD'],
      [36, 29, 'MC'], [64, 29, 'MC'],
      [18, 38, 'EI'], [50, 38, 'MP'], [82, 38, 'ED'],
      [50, 46, 'DC']
    ],
    away: [
      [50, 92, 'POR'],
      [84, 80, 'LI'], [62, 82, 'DFC'], [38, 82, 'DFC'], [16, 80, 'LD'],
      [64, 71, 'MC'], [36, 71, 'MC'],
      [82, 62, 'EI'], [50, 62, 'MP'], [18, 62, 'ED'],
      [50, 54, 'DC']
    ]
  },
  '1-4-4-2': {
    home: [
      [50, 8, 'POR'],
      [16, 20, 'LI'], [38, 18, 'DFC'], [62, 18, 'DFC'], [84, 20, 'LD'],
      [16, 33, 'MI'], [38, 31, 'MC'], [62, 31, 'MC'], [84, 33, 'MD'],
      [36, 44, 'DC'], [64, 44, 'DC']
    ],
    away: [
      [50, 92, 'POR'],
      [84, 80, 'LI'], [62, 82, 'DFC'], [38, 82, 'DFC'], [16, 80, 'LD'],
      [84, 67, 'MI'], [62, 69, 'MC'], [38, 69, 'MC'], [16, 67, 'MD'],
      [64, 56, 'DC'], [36, 56, 'DC']
    ]
  },
  '1-3-5-2': {
    home: [
      [50, 8, 'POR'],
      [26, 19, 'DFC'], [50, 17, 'DFC'], [74, 19, 'DFC'],
      [12, 31, 'CAR'], [36, 29, 'MC'], [50, 35, 'MP'], [64, 29, 'MC'], [88, 31, 'CAR'],
      [36, 45, 'DC'], [64, 45, 'DC']
    ],
    away: [
      [50, 92, 'POR'],
      [74, 81, 'DFC'], [50, 83, 'DFC'], [26, 81, 'DFC'],
      [88, 69, 'CAR'], [64, 71, 'MC'], [50, 65, 'MP'], [36, 71, 'MC'], [12, 69, 'CAR'],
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
// HELPER DE PETICIÓN A GEMINI CON RESPALDO AUTOMÁTICO
// ============================================================================
async function requestGeminiWithFallback(apiKey: string, preferredModel: string, payload: any) {
  const modelsToTry = Array.from(new Set([preferredModel.trim(), 'gemini-3.5-flash-lite', 'gemini-3-flash-preview']));
  let lastError = 'Error desconocido en Gemini';

  for (const modelName of modelsToTry) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey.trim())}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }
    );

    const data = await res.json();
    if (res.ok) {
      return { data, usedModel: modelName };
    }

    lastError = data?.error?.message || `Error HTTP ${res.status}`;
    const isTransientOrDeprecated =
      res.status === 503 ||
      res.status === 429 ||
      res.status === 404 ||
      lastError.toLowerCase().includes('high demand') ||
      lastError.toLowerCase().includes('no longer available');

    if (!isTransientOrDeprecated) {
      throw new Error(lastError);
    }
  }

  throw new Error(lastError);
}

// ============================================================================
// COMPONENTE PRINCIPAL
// ============================================================================
export default function App() {
  // Configuración Motor IA
  const [geminiKey, setGeminiKey] = useState<string>(() => localStorage.getItem('tp_gemini_key') || '');
  const [aiModel, setAiModel] = useState<string>(() => {
    const saved = localStorage.getItem('tp_ai_model') || '';
    if (!saved || saved.includes('2.5') || saved === 'gemini-3-pro-preview') {
      localStorage.setItem('tp_ai_model', 'gemini-3.5-flash-lite');
      return 'gemini-3.5-flash-lite';
    }
    return saved;
  });
  const [aiCustomDna, setAiCustomDna] = useState<string>(() => localStorage.getItem('tp_ai_dna') || DEFAULT_AI_DNA);
  const [showSettings, setShowSettings] = useState<boolean>(!localStorage.getItem('tp_gemini_key'));
  const [showDnaEditor, setShowDnaEditor] = useState<boolean>(false);

  // Navegación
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
  // 2. EL MÍSTER (IA CON MEMORIA CRUZADA)
  // --------------------------------------------------------------------------
  const [chatHistory, setChatHistory] = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput] = useState<string>('');
  const [isAiLoading, setIsAiLoading] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string>('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // --------------------------------------------------------------------------
  // 3. SCOUTING JERÁRQUICO + EDICIÓN DE FICHAS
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

  // Radar IA de jugadores reales
  const [aiScoutQuery, setAiScoutQuery] = useState<string>('');
  const [aiScoutTargetLeague, setAiScoutTargetLeague] = useState<string>('Primera División');
  const [aiScoutTargetTeam, setAiScoutTargetTeam] = useState<string>('');
  const [aiScoutLoading, setAiScoutLoading] = useState<boolean>(false);
  const [aiCandidates, setAiCandidates] = useState<AiScoutCandidate[]>([]);

  // Formulario manual / edición / texto bruto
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
      color: boardTool === 'arrow' ? '#fbbf24' : '#38bdf8',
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
    callGeminiAi(prompt);
  };

  // ============================================================================
  // CONSTRUCCIÓN DE CONTEXTO VIVO (MODELO + SCOUTING + APUNTES + ADN PROPIO)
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

MEMORIA ACTUAL DEL ENTRENADOR (Úsala automáticamente cuando sea relevante):
[MODELO DE JUEGO DEL ENTRENADOR]:
${modelSummary}

[BASE DE DATOS DE SCOUTING POR LIGAS Y EQUIPOS]:
${scoutSummary}

[APUNTES RECIENTES DE SUS CUADERNOS]:
${recentFreeNotes}`;
  };

  const callGeminiAi = async (overridePrompt?: string) => {
    const text = (overridePrompt ?? chatInput).trim();
    if (!text || isAiLoading) return;

    if (!geminiKey.trim()) {
      setShowSettings(true);
      return;
    }

    if (!overridePrompt) setChatInput('');
    setAiError('');

    const updatedHistory: ChatMsg[] = [...chatHistory, { role: 'user', text }];
    setChatHistory(updatedHistory);
    setIsAiLoading(true);

    try {
      const { data } = await requestGeminiWithFallback(geminiKey, aiModel, {
        system_instruction: {
          parts: [{ text: buildFullCoachSystemInstruction() }]
        },
        contents: updatedHistory.map((m) => ({
          role: m.role,
          parts: [{ text: m.text }]
        })),
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 2048
        }
      });

      const replyText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!replyText) {
        throw new Error('La IA devolvió una respuesta vacía.');
      }

      setChatHistory([...updatedHistory, { role: 'model', text: replyText }]);
    } catch (err: any) {
      setAiError(`Fallo en motor IA: ${err.message}`);
    } finally {
      setIsAiLoading(false);
    }
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, isAiLoading]);

  // ============================================================================
  // SCOUTING JERÁRQUICO: LIGAS, SUBCARPETAS DE EQUIPOS, RADAR IA Y EDICIÓN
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

  const searchRealPlayersWithAi = async () => {
    if (!aiScoutQuery.trim()) return;
    if (!geminiKey.trim()) {
      setShowSettings(true);
      return;
    }

    setAiScoutLoading(true);
    setAiCandidates([]);
    try {
      const prompt = `Eres un director de scouting internacional de élite con conocimiento enciclopédico de fútbol profesional, Primera y Segunda División, ligas emergentes y fútbol base/sub-21.
El entrenador ha escrito esta búsqueda en el Radar IA: "${aiScoutQuery}".

REGLAS OBLIGATORIAS DE BÚSQUEDA:
1. Si la búsqueda menciona un apellido, apodo, nombre corto o jugador concreto (por ejemplo "mbappe" -> Kylian Mbappé, "pedri" -> Pedri González, "yamal" -> Lamine Yamal, "vini" -> Vinícius Júnior, "bellingham" -> Jude Bellingham, etc.), el PRIMER elemento del array DEBE SER OBLIGATORIAMENTE ese jugador exacto con su club actual actualizado, y los otros 3 deben ser jugadores reales de perfil táctico similar o compañeros relacionados.
2. Si la búsqueda es por perfil, posición o plantilla (por ejemplo "pivotes posicionales sub-23" o "plantilla del Real Madrid"), devuelve 4 futbolistas reales que encajen directamente.
3. Usa el nombre futbolístico más reconocido del jugador (ej. "Kylian Mbappé" en lugar de nombres burocráticos largos).
4. Devuelve ÚNICAMENTE un array JSON válido (sin markdown ni texto fuera del JSON) con entre 1 y 4 objetos con esta estructura exacta:
[
  {
    "name": "Nombre futbolístico real (ej. Kylian Mbappé)",
    "club": "Club actual y liga",
    "age": "Edad actual (ej. 27 años)",
    "foot": "Diestro",
    "role": "Rol táctico específico (ej. Delantero móvil / Extremo izquierdo)",
    "tecnica": 9,
    "tactica": 8,
    "fisico": 10,
    "defensa": 4,
    "mental": 9,
    "report": "Análisis táctico real de su juego: cómo se perfila, qué ventajas genera con balón, comportamiento sin balón y por qué encaja en lo pedido."
  }
]`;

      const { data } = await requestGeminiWithFallback(geminiKey, aiModel, {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        tools: [{ google_search: {} }],
        generationConfig: { temperature: 0.4 }
      });

      const rawText = data?.candidates?.[0]?.content?.parts
        ?.map((p: any) => p.text || '')
        .join('')
        .trim();

      if (!rawText) {
        throw new Error('No se recibieron resultados del Radar IA.');
      }

      // Limpia posibles bloques ```json ... ``` si el modelo los incluye al usar Google Search
      const cleanedJson = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      const jsonMatch = cleanedJson.match(/\[[\s\S]*\]/);
      const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : cleanedJson);

      if (Array.isArray(parsed)) {
        setAiCandidates(parsed);
      }
    } catch (err: any) {
      alert(`Error en el Radar IA: ${err.message}`);
    } finally {
      setAiScoutLoading(false);
    }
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
    if (!geminiKey.trim()) {
      setShowSettings(true);
      return;
    }

    setParsingScout(true);
    try {
      const prompt = `Extrae y estructura un informe de scouting profesional a partir de estas notas/estadísticas brutas. Devuelve ÚNICAMENTE un JSON válido sin markdown ni texto extra:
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
  "report": "Informe táctico detallado: fortalezas, debilidades, encaje en sistemas y veredicto."
}

TEXTO BRUTO:
${rawScoutPaste}`;

      const { data } = await requestGeminiWithFallback(geminiKey, aiModel, {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json' }
      });

      const parsed = JSON.parse(data.candidates[0].content.parts[0].text);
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

  return (
    <div className="min-h-[100dvh] bg-[#090d16] text-slate-100 pb-28 select-none font-sans">
      {/* HEADER CON SAFE AREA SUPERIOR PARA MÓVIL */}
      <header className="sticky top-0 z-30 bg-[#090d16]/95 backdrop-blur border-b border-slate-800 px-4 pt-[max(0.85rem,env(safe-area-inset-top))] pb-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-black text-sm shrink-0">
            TP
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="font-bold text-base tracking-tight text-white">
                TACTICA <span className="text-emerald-400">LAB</span>
              </h1>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                PRO COACH
              </span>
            </div>
            <p className="text-[11px] text-slate-400">Pizarra · Gemini 3.5 · Scouting · Apuntes</p>
          </div>
        </div>
        <button
          onClick={() => setShowSettings(true)}
          className="px-3 py-1.5 rounded-lg bg-slate-800/90 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 shrink-0"
        >
          <span>⚙️</span>
          <span>{geminiKey ? 'Motor IA' : 'Activar IA'}</span>
        </button>
      </header>

      {/* MODAL CONFIGURACIÓN MOTOR IA */}
      {showSettings && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#111827] border border-slate-800 w-full max-w-md rounded-2xl p-5 space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-white text-sm">Configuración del Motor IA</h2>
              <button onClick={() => setShowSettings(false)} className="text-slate-400 text-xs px-2 py-1">
                Cerrar ✕
              </button>
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Clave API de Google AI Studio</label>
              <input
                type="password"
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
                placeholder="AIzaSy..."
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Modelo de Razonamiento</label>
              <select
                value={aiModel}
                onChange={(e) => setAiModel(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-emerald-400 font-bold mb-2"
              >
                <option value="gemini-3.5-flash-lite">⚡ Gemini 3.5 Flash-Lite (Rápido · Estable)</option>
                <option value="gemini-3.1-pro-preview">🧠 Gemini 3.1 Pro (Análisis Táctico Profundo)</option>
                <option value="gemini-3-flash-preview">🔥 Gemini 3 Flash (Preview)</option>
              </select>
              <input
                type="text"
                value={aiModel}
                onChange={(e) => setAiModel(e.target.value)}
                placeholder="ID exacto del modelo..."
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-400"
              />
            </div>
            <button
              onClick={() => {
                localStorage.setItem('tp_gemini_key', geminiKey.trim());
                localStorage.setItem('tp_ai_model', aiModel.trim());
                setShowSettings(false);
              }}
              className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm"
            >
              Guardar y Activar
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
          PESTAÑA 1: PIZARRA TÁCTICA INTERACTIVA
      ====================================================================== */}
      {activeTab === 'pizarra' && (
        <main className="p-4 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-[#111827] border border-slate-800 rounded-xl p-2.5 flex items-center justify-between">
              <span className="text-[11px] font-bold text-emerald-400">LOCAL</span>
              <select
                value={homeFormation}
                onChange={(e) => applyFormation('home', e.target.value)}
                className="bg-slate-900 border border-slate-700 text-xs font-bold rounded-lg px-2 py-1 text-white"
              >
                {Object.keys(FORMATIONS).map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div className="bg-[#111827] border border-slate-800 rounded-xl p-2.5 flex items-center justify-between">
              <span className="text-[11px] font-bold text-sky-400">RIVAL</span>
              <select
                value={awayFormation}
                onChange={(e) => applyFormation('away', e.target.value)}
                className="bg-slate-900 border border-slate-700 text-xs font-bold rounded-lg px-2 py-1 text-white"
              >
                {Object.keys(FORMATIONS).map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-1.5 bg-[#111827] border border-slate-800 rounded-xl p-2 text-xs font-semibold">
            <div className="flex gap-1">
              <button
                onClick={() => setBoardTool('move')}
                className={`px-2.5 py-1.5 rounded-lg ${boardTool === 'move' ? 'bg-emerald-500 text-slate-950 font-bold' : 'text-slate-300'}`}
              >
                ✋ Mover
              </button>
              <button
                onClick={() => setBoardTool('arrow')}
                className={`px-2.5 py-1.5 rounded-lg ${boardTool === 'arrow' ? 'bg-amber-400 text-slate-950 font-bold' : 'text-slate-300'}`}
              >
                ↗ Movimiento
              </button>
              <button
                onClick={() => setBoardTool('pass')}
                className={`px-2.5 py-1.5 rounded-lg ${boardTool === 'pass' ? 'bg-sky-400 text-slate-950 font-bold' : 'text-slate-300'}`}
              >
                ┄ Pase
              </button>
            </div>
            <div className="flex gap-1">
              <button onClick={() => setLines((prev) => prev.slice(0, -1))} className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-300">
                ↩
              </button>
              <button
                onClick={() => {
                  setLines([]);
                  setTokens(createInitialTokens(homeFormation, awayFormation));
                  setBallPos({ x: 50, y: 50 });
                }}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-rose-400"
              >
                🗑️
              </button>
            </div>
          </div>

          <div
            ref={pitchRef}
            onPointerDown={handlePointerDownPitch}
            onPointerMove={handlePointerMovePitch}
            onPointerUp={handlePointerUpPitch}
            className="relative w-full h-[540px] rounded-2xl overflow-hidden border-2 border-white/25 touch-none shadow-xl"
            style={{ background: 'linear-gradient(180deg, #064e3b 0%, #065f46 50%, #064e3b 100%)' }}
          >
            <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
              <defs>
                <marker id="arrowhead-yellow" markerWidth="4" markerHeight="4" refX="3" refY="2" orient="auto">
                  <polygon points="0 0, 4 2, 0 4" fill="#fbbf24" />
                </marker>
                <marker id="arrowhead-blue" markerWidth="4" markerHeight="4" refX="3" refY="2" orient="auto">
                  <polygon points="0 0, 4 2, 0 4" fill="#38bdf8" />
                </marker>
              </defs>
              <g opacity="0.35" stroke="white" strokeWidth="0.4" fill="none">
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
                  strokeWidth="0.7"
                  strokeDasharray={l.dashed ? '1.5,1.5' : undefined}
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
                  strokeWidth="0.7"
                  strokeDasharray={draftLine.dashed ? '1.5,1.5' : undefined}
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
              className="absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-white text-[11px] flex items-center justify-center shadow-md cursor-grab z-20"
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
                  className={`w-7 h-7 rounded-full border-2 flex items-center justify-center font-black text-[11px] shadow-md ${
                    t.team === 'home' ? 'bg-slate-950 border-emerald-400 text-white' : 'bg-white border-sky-500 text-slate-950'
                  }`}
                >
                  {t.label}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setShowSaveBoardModal(true)}
              className="py-2.5 rounded-xl bg-[#111827] border border-slate-700 text-slate-200 font-bold text-xs"
            >
              💾 Guardar Situación
            </button>
            <button onClick={sendBoardToMister} className="py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs">
              🧠 Analizar Pizarra con IA
            </button>
          </div>

          {savedBoards.length > 0 && (
            <div className="space-y-2 pt-2">
              <h3 className="text-xs font-bold uppercase text-slate-400">Situaciones Guardadas ({savedBoards.length})</h3>
              {savedBoards.map((b) => (
                <div key={b.id} className="bg-[#111827] border border-slate-800 rounded-xl p-3 flex justify-between items-center gap-2">
                  <div onClick={() => loadSavedBoard(b)} className="cursor-pointer flex-1">
                    <span className="text-[10px] font-bold text-emerald-400 uppercase">{b.phase}</span>
                    <p className="text-sm font-bold text-white">{b.title}</p>
                    {b.notes && <p className="text-xs text-slate-400 line-clamp-1">{b.notes}</p>}
                  </div>
                  <button onClick={() => deleteSavedBoard(b.id)} className="text-slate-500 hover:text-rose-400 text-xs p-2">
                    🗑️
                  </button>
                </div>
              ))}
            </div>
          )}

          {showSaveBoardModal && (
            <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-[#111827] border border-slate-800 w-full max-w-md rounded-2xl p-5 space-y-3">
                <h3 className="font-bold text-white text-sm">Guardar Situación Táctica</h3>
                <input
                  type="text"
                  value={boardTitle}
                  onChange={(e) => setBoardTitle(e.target.value)}
                  placeholder="Ej. Salida 3+2 contra presión de dos puntas"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                />
                <select
                  value={boardPhase}
                  onChange={(e) => setBoardPhase(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-emerald-400 font-bold"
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
                  placeholder="Explicación de movimientos, fijaciones y hombres libres..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                />
                <div className="flex gap-2">
                  <button onClick={() => setShowSaveBoardModal(false)} className="flex-1 py-2 rounded-xl bg-slate-800 text-xs font-bold">
                    Cancelar
                  </button>
                  <button onClick={saveCurrentBoard} className="flex-1 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold">
                    Guardar
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      )}

      {/* =====================================================================
          PESTAÑA 2: EL MÍSTER (TU PROPIA IA ENTRENABLE)
      ====================================================================== */}
      {activeTab === 'mister' && (
        <main className="flex flex-col h-[calc(100dvh-150px)] p-4">
          <div className="flex justify-between items-center mb-2 shrink-0">
            <div>
              <h2 className="font-bold text-sm text-white">El Míster · Tu IA Táctica</h2>
              <p className="text-[11px] text-emerald-400">
                Lee {modelNotes.length} principios, {scouts.length} fichas y {freeNotes.length} apuntes
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setShowDnaEditor(!showDnaEditor)}
                className="px-2.5 py-1 rounded-lg bg-slate-800 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold"
              >
                🧬 Entrenar ADN IA
              </button>
              {chatHistory.length > 0 && (
                <button onClick={() => setChatHistory([])} className="text-[11px] text-slate-400 underline">
                  Limpiar
                </button>
              )}
            </div>
          </div>

          {showDnaEditor && (
            <div className="bg-[#111827] border border-emerald-500/40 rounded-2xl p-3.5 mb-2.5 space-y-2 shrink-0">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-emerald-400">🧬 Instrucciones Maestras de tu IA</span>
                <button onClick={() => setAiCustomDna(DEFAULT_AI_DNA)} className="text-[10px] text-slate-400 underline">
                  Restaurar base
                </button>
              </div>
              <textarea
                rows={4}
                value={aiCustomDna}
                onChange={(e) => setAiCustomDna(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-slate-200 leading-relaxed"
              />
              <button
                onClick={() => {
                  localStorage.setItem('tp_ai_dna', aiCustomDna);
                  setShowDnaEditor(false);
                }}
                className="w-full py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs"
              >
                Guardar Personalidad de mi IA
              </button>
            </div>
          )}

          <div className="flex gap-2 overflow-x-auto pb-2 mb-2 shrink-0 text-[11px]">
            {[
              {
                label: '🎯 Ponme un reto de partido',
                prompt: 'Ponme un escenario crítico de partido en el minuto 60 para evaluar mi lectura táctica y qué ajustes haría.'
              },
              {
                label: '🔓 Romper bloque bajo 1-5-4-1',
                prompt: '¿Cuáles son los mecanismos posicionales más efectivos para desordenar un bloque bajo 1-5-4-1 muy denso por dentro sin caer en centros estériles?'
              },
              {
                label: '🔭 Cruzar Scouting con mi Modelo',
                prompt: 'Revisa los jugadores que tengo en mis carpetas de scouting y dime cómo encajan en los principios de mi modelo de juego.'
              }
            ].map((item) => (
              <button
                key={item.label}
                onClick={() => callGeminiAi(item.prompt)}
                className="px-3 py-1.5 rounded-lg bg-[#111827] border border-slate-800 text-emerald-300 hover:border-emerald-500 shrink-0 font-semibold"
              >
                {item.label}
              </button>
            ))}
          </div>

          {aiError && (
            <div className="bg-rose-950/60 border border-rose-500/40 rounded-xl p-3 mb-2 text-xs text-rose-300 shrink-0">
              {aiError}
            </div>
          )}

          <div className="flex-1 overflow-y-auto space-y-3 pr-1 pb-2">
            {chatHistory.length === 0 ? (
              <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5 text-xs text-slate-300 space-y-2 leading-relaxed">
                <p className="font-bold text-emerald-400">Tu cuerpo técnico IA está operativo con {aiModel}.</p>
                <p>
                  Pulsa <strong>🧬 Entrenar ADN IA</strong> arriba si quieres moldear cómo piensa, qué estilo prioriza o cómo te exige. Todo lo que guardes en{' '}
                  <strong>Modelo</strong>, <strong>Scouting</strong> y <strong>Apuntes</strong> pasa a formar parte de su memoria automáticamente.
                </p>
              </div>
            ) : (
              chatHistory.map((m, idx) =>
                m.role === 'user' ? (
                  <div key={idx} className="ml-auto max-w-[85%] bg-emerald-500 text-slate-950 font-semibold rounded-2xl rounded-br-sm px-3.5 py-2.5 text-xs">
                    {m.text}
                  </div>
                ) : (
                  <div
                    key={idx}
                    className="mr-auto max-w-[94%] bg-[#111827] border border-slate-800 rounded-2xl rounded-bl-sm p-3.5 text-xs text-slate-200 leading-relaxed space-y-2"
                  >
                    <div className="whitespace-pre-line">{m.text}</div>
                    <div className="flex gap-3 pt-1">
                      <button
                        onClick={() => {
                          saveModelEntry('Concepto táctico del Míster', 'Organización Ofensiva', m.text);
                          alert('Guardado en tu Modelo de Juego');
                        }}
                        className="text-[11px] text-emerald-400 font-bold"
                      >
                        📥 A Modelo de Juego
                      </button>
                      <button
                        onClick={() => {
                          saveFreeNote(notebooksList[0] || 'Apuntes Tácticos', 'Nota del Míster IA', m.text);
                          alert(`Guardado en Cuaderno: ${notebooksList[0] || 'Apuntes Tácticos'}`);
                        }}
                        className="text-[11px] text-sky-400 font-bold"
                      >
                        📓 A Cuaderno de Apuntes
                      </button>
                    </div>
                  </div>
                )
              )
            )}
            {isAiLoading && <div className="text-xs text-emerald-400 animate-pulse">Analizando estructuras y ventajas...</div>}
            <div ref={chatEndRef} />
          </div>

          <div className="pt-2 flex gap-2 shrink-0">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && callGeminiAi()}
              placeholder="Consulta táctica, ajuste de sistema o debate..."
              className="flex-1 bg-[#111827] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
            <button onClick={() => callGeminiAi()} className="px-4 rounded-xl bg-emerald-500 text-slate-950 font-bold">
              ➤
            </button>
          </div>
        </main>
      )}

      {/* =====================================================================
          PESTAÑA 3: SCOUTING JERÁRQUICO + EDICIÓN DE FICHAS
      ====================================================================== */}
      {activeTab === 'scouting' && (
        <main className="p-4 space-y-3.5">
          <div className="flex justify-between items-center gap-2">
            <div>
              <h2 className="font-bold text-white text-base">Scouting · Ligas y Equipos</h2>
              <p className="text-xs text-slate-400">Jerarquía por carpetas, orden A-Z y Radar IA</p>
            </div>
            <div className="flex gap-1.5">
              <button
                onClick={() => setScoutSortAlpha(!scoutSortAlpha)}
                title="Ordenar carpetas y jugadores alfabéticamente"
                className={`px-2.5 py-2 rounded-xl font-bold text-xs border ${
                  scoutSortAlpha ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300' : 'bg-[#111827] border-slate-700 text-slate-400'
                }`}
              >
                {scoutSortAlpha ? 'A-Z ↓' : 'Orden'}
              </button>
              <button
                onClick={() => {
                  resetScoutForm();
                  setScoutPanel(scoutPanel === 'AI_RADAR' ? 'NONE' : 'AI_RADAR');
                }}
                className={`px-3 py-2 rounded-xl font-bold text-xs ${
                  scoutPanel === 'AI_RADAR' ? 'bg-sky-400 text-slate-950' : 'bg-[#111827] border border-sky-500/40 text-sky-300'
                }`}
              >
                🔍 Radar IA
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
                className={`px-3 py-2 rounded-xl font-bold text-xs ${
                  scoutPanel === 'NEW_FORM' ? 'bg-slate-700 text-white' : 'bg-emerald-500 text-slate-950'
                }`}
              >
                {scoutPanel === 'NEW_FORM' ? 'Cerrar' : '+ Ficha'}
              </button>
            </div>
          </div>

          {/* BUSCADOR INSTANTÁNEO */}
          <div className="relative">
            <input
              type="text"
              value={scoutSearch}
              onChange={(e) => setScoutSearch(e.target.value)}
              placeholder="🔎 Buscar jugador, equipo, rol o carpeta (ej. Real Madrid, pivote...)"
              className="w-full bg-[#111827] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
            />
            {scoutSearch && (
              <button
                onClick={() => setScoutSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs"
              >
                ✕
              </button>
            )}
          </div>

          {qScout && matchingFoldersAndTeams.length > 0 && (
            <div className="flex gap-1.5 overflow-x-auto pb-1 text-[11px]">
              {matchingFoldersAndTeams.map((m, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setSelectedLeague(m.league);
                    setSelectedTeamFolder(m.team || 'TODOS');
                    setScoutSearch('');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 shrink-0 font-semibold"
                >
                  📂 Ir a {m.league} {m.team ? `> ${m.team}` : ''}
                </button>
              ))}
            </div>
          )}

          {/* NIVEL 1: CARPETAS DE LIGA / CATEGORÍA */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs font-semibold">
              <button
                onClick={() => {
                  setSelectedLeague('TODAS');
                  setSelectedTeamFolder('TODOS');
                }}
                className={`px-3 py-1.5 rounded-lg shrink-0 ${
                  selectedLeague === 'TODAS' ? 'bg-emerald-500 text-slate-950 font-bold' : 'bg-[#111827] border border-slate-800 text-slate-300'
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
                    className={`px-3 py-1.5 rounded-lg shrink-0 ${
                      selectedLeague === node.name
                        ? 'bg-emerald-500 text-slate-950 font-bold'
                        : 'bg-[#111827] border border-slate-800 text-slate-300'
                    }`}
                  >
                    📂 {node.name} ({count})
                  </button>
                );
              })}
              <button
                onClick={() => setFolderCreatorMode(folderCreatorMode === 'LEAGUE' ? 'NONE' : 'LEAGUE')}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-emerald-400 font-bold shrink-0"
              >
                + Liga
              </button>
            </div>

            {/* NIVEL 2: SUBCARPETAS DE EQUIPOS */}
            {selectedLeague !== 'TODAS' && (
              <div className="bg-[#111827]/70 border border-slate-800/80 rounded-xl p-2.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase text-slate-400">
                    Equipos dentro de {selectedLeague}
                  </span>
                  <button
                    onClick={() => setFolderCreatorMode(folderCreatorMode === 'TEAM' ? 'NONE' : 'TEAM')}
                    className="text-[11px] font-bold text-sky-400"
                  >
                    + Añadir Equipo
                  </button>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-[11px] font-semibold">
                  <button
                    onClick={() => setSelectedTeamFolder('TODOS')}
                    className={`px-2.5 py-1 rounded-lg shrink-0 ${
                      selectedTeamFolder === 'TODOS' ? 'bg-sky-400 text-slate-950 font-bold' : 'bg-slate-900 text-slate-300 border border-slate-800'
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
                        className={`px-2.5 py-1 rounded-lg shrink-0 ${
                          selectedTeamFolder === teamName
                            ? 'bg-sky-400 text-slate-950 font-bold'
                            : 'bg-slate-900 text-slate-300 border border-slate-800'
                        }`}
                      >
                        🛡️ {teamName} ({tCount})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {folderCreatorMode !== 'NONE' && (
              <div className="flex gap-2 bg-[#111827] border border-emerald-500/40 p-2.5 rounded-xl">
                <input
                  type="text"
                  value={newFolderInput}
                  onChange={(e) => setNewFolderInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleCreateLeagueOrTeam()}
                  placeholder={
                    folderCreatorMode === 'LEAGUE'
                      ? 'Nombre de nueva carpeta de liga/categoría...'
                      : `Nombre del equipo dentro de ${selectedLeague}...`
                  }
                  className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white"
                />
                <button onClick={handleCreateLeagueOrTeam} className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs">
                  Crear
                </button>
              </div>
            )}
          </div>

          {/* PANEL A: RADAR IA PARA INTEGRAR JUGADORES REALES */}
          {scoutPanel === 'AI_RADAR' && (
            <div className="bg-[#111827] border border-sky-500/40 rounded-2xl p-4 space-y-3">
              <div>
                <h3 className="text-xs font-bold text-sky-400 uppercase">🔭 Buscador de Jugadores Reales con IA</h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Busca por apellido, apodo (ej. &quot;mbappe&quot;, &quot;pedri&quot;), equipo o perfil táctico y archívalos en su carpeta.
                </p>
              </div>

              <textarea
                rows={2}
                value={aiScoutQuery}
                onChange={(e) => setAiScoutQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    searchRealPlayersWithAi();
                  }
                }}
                placeholder="Ej. mbappe / 4 jugadores clave del Real Madrid / pivotes sub-21..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-white"
              />

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Carpeta Liga:</label>
                  <select
                    value={aiScoutTargetLeague}
                    onChange={(e) => {
                      setAiScoutTargetLeague(e.target.value);
                      setAiScoutTargetTeam('');
                    }}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-emerald-400 font-bold"
                  >
                    {displayedLeagues.map((node) => (
                      <option key={node.name} value={node.name}>
                        📂 {node.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Subcarpeta Equipo (Opcional):</label>
                  <select
                    value={aiScoutTargetTeam}
                    onChange={(e) => setAiScoutTargetTeam(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-sky-400 font-bold"
                  >
                    <option value="">-- Raíz de la liga --</option>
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
              </div>

              <button
                onClick={searchRealPlayersWithAi}
                disabled={aiScoutLoading}
                className="w-full py-2.5 rounded-xl bg-sky-400 text-slate-950 font-bold text-xs"
              >
                {aiScoutLoading ? 'Buscando en tiempo real...' : 'Buscar Jugadores Reales'}
              </button>

              {aiCandidates.length > 0 && (
                <div className="space-y-2.5 pt-2">
                  {aiCandidates.map((c, idx) => (
                    <div key={idx} className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <p className="font-bold text-sm text-white">{c.name}</p>
                          <p className="text-[11px] text-slate-400">
                            {c.club} · {c.age} · {c.foot}
                          </p>
                          <p className="text-[11px] font-bold text-sky-400 mt-0.5">{c.role}</p>
                        </div>
                        <button
                          onClick={() => addAiCandidateToFolder(c)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-[11px] shrink-0"
                        >
                          + Archivar
                        </button>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">{c.report}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* PANEL B: FORMULARIO CREAR / EDITAR FICHA DE JUGADOR */}
          {scoutPanel === 'NEW_FORM' && (
            <div className="bg-[#111827] border border-emerald-500/40 rounded-2xl p-4 space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-emerald-400 uppercase">
                  {editingScoutId !== null ? `✏️ Editando ficha: ${scName || 'Jugador'}` : '📝 Nueva Ficha de Scouting'}
                </span>
                <button
                  onClick={() => {
                    resetScoutForm();
                    setScoutPanel('NONE');
                  }}
                  className="text-[11px] text-slate-400 underline"
                >
                  Cancelar
                </button>
              </div>

              {editingScoutId === null && (
                <div className="bg-slate-900/90 border border-emerald-500/30 rounded-xl p-3 space-y-2">
                  <p className="text-[11px] font-bold text-emerald-400">✨ Rellenar Ficha desde Notas Sueltas</p>
                  <textarea
                    rows={2}
                    value={rawScoutPaste}
                    onChange={(e) => setRawScoutPaste(e.target.value)}
                    placeholder="Pega notas de un partido o stats y la IA estructurará los datos..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-xs text-white"
                  />
                  <button
                    onClick={autoFillScoutWithAi}
                    disabled={parsingScout}
                    className="w-full py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold text-xs"
                  >
                    {parsingScout ? 'Analizando perfil...' : 'Estructurar Automáticamente'}
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Carpeta Liga</label>
                  <select
                    value={scLeague}
                    onChange={(e) => {
                      setScLeague(e.target.value);
                      setScTeamFolder('');
                    }}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-emerald-400 font-bold"
                  >
                    {displayedLeagues.map((node) => (
                      <option key={node.name} value={node.name}>
                        📂 {node.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Subcarpeta Equipo</label>
                  <select
                    value={scTeamFolder}
                    onChange={(e) => setScTeamFolder(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-sky-400 font-bold"
                  >
                    <option value="">-- Raíz de la liga --</option>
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
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={scName}
                  onChange={(e) => setScName(e.target.value)}
                  placeholder="Nombre del jugador *"
                  className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  value={scClub}
                  onChange={(e) => setScClub(e.target.value)}
                  placeholder="Club actual"
                  className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  value={scAge}
                  onChange={(e) => setScAge(e.target.value)}
                  placeholder="Edad / Año"
                  className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                />
                <select
                  value={scFoot}
                  onChange={(e) => setScFoot(e.target.value as any)}
                  className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                >
                  <option value="Diestro">Diestro</option>
                  <option value="Zurdo">Zurdo</option>
                  <option value="Ambidiestro">Ambidiestro</option>
                </select>
              </div>

              <input
                type="text"
                value={scRole}
                onChange={(e) => setScRole(e.target.value)}
                placeholder="Rol táctico (ej. Pivote posicional / Lateral inverso) *"
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              />

              <select
                value={scPriority}
                onChange={(e) => setScPriority(e.target.value as any)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-emerald-400 font-bold"
              >
                <option value="Fichar / Prioritario">🟢 Fichar / Prioritario</option>
                <option value="Seguimiento">🟡 En Seguimiento</option>
                <option value="Descartado">🔴 Descartado</option>
              </select>

              <div className="space-y-2 bg-slate-900/70 p-3 rounded-xl">
                <p className="text-[11px] font-bold text-slate-400 uppercase">Valoración por Dimensiones (1-10)</p>
                {(
                  [
                    ['tecnica', 'Técnica / Perfilado'],
                    ['tactica', 'Inteligencia Táctica'],
                    ['fisico', 'Físico / Ritmo'],
                    ['defensa', 'Impacto Sin Balón'],
                    ['mental', 'Personalidad / Liderazgo']
                  ] as const
                ).map(([key, label]) => (
                  <div key={key} className="flex items-center justify-between text-xs gap-2">
                    <span className="text-slate-300 w-36">{label}</span>
                    <input
                      type="range"
                      min={1}
                      max={10}
                      value={scStats[key]}
                      onChange={(e) => setScStats({ ...scStats, [key]: Number(e.target.value) })}
                      className="flex-1 accent-emerald-500"
                    />
                    <span className="font-bold text-emerald-400 w-5 text-right">{scStats[key]}</span>
                  </div>
                ))}
              </div>

              <textarea
                rows={4}
                value={scReport}
                onChange={(e) => setScReport(e.target.value)}
                placeholder="Observaciones de comportamiento con balón, sin balón y contexto..."
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              />

              <button onClick={saveScoutPlayer} className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm">
                {editingScoutId !== null ? 'Guardar Cambios de Ficha' : 'Guardar Jugador'}
              </button>
            </div>
          )}

          {/* LISTADO DE JUGADORES FILTRADOS Y ORDENADOS */}
          <div className="space-y-3">
            {filteredScouts.length === 0 ? (
              <div className="bg-[#111827] border border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400 space-y-1">
                <p>No hay jugadores que coincidan con este filtro.</p>
                <p>
                  Usa <strong>🔍 Radar IA</strong> para buscar futbolistas reales o pulsa <strong>+ Ficha</strong>.
                </p>
              </div>
            ) : (
              filteredScouts.map((s) => {
                const avg = ((s.stats.tecnica + s.stats.tactica + s.stats.fisico + s.stats.defensa + s.stats.mental) / 5).toFixed(1);
                return (
                  <div
                    key={s.id}
                    className={`bg-[#111827] border rounded-2xl p-4 space-y-3 ${
                      editingScoutId === s.id ? 'border-emerald-400' : 'border-slate-800'
                    }`}
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap mb-1">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-emerald-300">
                            📂 {s.folder || 'General'}
                          </span>
                          {s.teamFolder && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-sky-500/15 text-sky-300">
                              🛡️ {s.teamFolder}
                            </span>
                          )}
                          <span className="text-[10px] px-2 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-800">
                            {s.priority}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-bold text-base text-white">{s.name}</h3>
                          <span className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 font-black text-xs">{avg}</span>
                        </div>
                        <p className="text-xs text-slate-400">
                          {s.club} · {s.age} · {s.foot}
                        </p>
                        <p className="text-xs font-bold text-emerald-400 mt-0.5">{s.role}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => startEditScoutPlayer(s)}
                          title="Editar ficha del jugador"
                          className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 text-xs font-semibold"
                        >
                          ✏️ Editar
                        </button>
                        <button
                          onClick={() => deleteScout(s.id)}
                          title="Eliminar ficha"
                          className="text-slate-500 hover:text-rose-400 text-xs p-1"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-5 gap-1.5 text-center text-[10px]">
                      {[
                        ['TEC', s.stats.tecnica],
                        ['TAC', s.stats.tactica],
                        ['FIS', s.stats.fisico],
                        ['DEF', s.stats.defensa],
                        ['MEN', s.stats.mental]
                      ].map(([lbl, val]) => (
                        <div key={lbl as string} className="bg-slate-900 rounded-lg p-1.5 border border-slate-800">
                          <span className="text-slate-400 block">{lbl}</span>
                          <span className="font-black text-white text-xs">{val}</span>
                        </div>
                      ))}
                    </div>

                    {s.report && <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">{s.report}</p>}
                  </div>
                );
              })
            )}
          </div>
        </main>
      )}

      {/* =====================================================================
          PESTAÑA 4: MODELO DE JUEGO (PRINCIPIOS ESTRUCTURALES)
      ====================================================================== */}
      {activeTab === 'modelo' && (
        <main className="p-4 space-y-4">
          <div>
            <h2 className="font-bold text-white text-base">Modelo de Juego</h2>
            <p className="text-xs text-slate-400">Principios tácticos por fases (alimentan al Míster IA)</p>
          </div>

          <div className="bg-[#111827] border border-slate-800 rounded-2xl p-4 space-y-3">
            <input
              type="text"
              value={newModelTitle}
              onChange={(e) => setNewModelTitle(e.target.value)}
              placeholder="Principio táctico (ej. Activación tras pérdida en zona de balón)"
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
            />
            <select
              value={newModelPhase}
              onChange={(e) => setNewModelPhase(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-emerald-400 font-bold"
            >
              <option value="Organización Ofensiva">Organización Ofensiva</option>
              <option value="Transición Ataque-Defensa">Transición Ataque-Defensa</option>
              <option value="Organización Defensiva">Organización Defensiva</option>
              <option value="Transición Defensa-Ataque">Transición Defensa-Ataque</option>
              <option value="Balón Parado (ABP)">Balón Parado (ABP)</option>
            </select>
            <textarea
              rows={3}
              value={newModelContent}
              onChange={(e) => setNewModelContent(e.target.value)}
              placeholder="Desarrolla el comportamiento colectivo e individual..."
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
            />
            <button
              onClick={() => {
                saveModelEntry(newModelTitle, newModelPhase, newModelContent);
                setNewModelTitle('');
                setNewModelContent('');
              }}
              className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm"
            >
              + Añadir Principio al Modelo
            </button>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1 text-[11px] font-semibold">
            {['TODAS', 'Organización Ofensiva', 'Transición Ataque-Defensa', 'Organización Defensiva', 'Transición Defensa-Ataque', 'Balón Parado (ABP)'].map(
              (ph) => (
                <button
                  key={ph}
                  onClick={() => setNotePhaseFilter(ph)}
                  className={`px-3 py-1.5 rounded-lg shrink-0 ${
                    notePhaseFilter === ph ? 'bg-emerald-500 text-slate-950' : 'bg-[#111827] border border-slate-800 text-slate-300'
                  }`}
                >
                  {ph}
                </button>
              )
            )}
          </div>

          <div className="space-y-3">
            {modelNotes
              .filter((n) => notePhaseFilter === 'TODAS' || n.phase === notePhaseFilter)
              .map((n) => (
                <div key={n.id} className="bg-[#111827] border border-slate-800 rounded-2xl p-4 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">{n.phase}</span>
                    <button onClick={() => deleteModelEntry(n.id)} className="text-slate-500 hover:text-rose-400 text-xs">
                      🗑️
                    </button>
                  </div>
                  <h3 className="font-bold text-sm text-white">{n.title}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">{n.content}</p>
                  <p className="text-[10px] text-slate-500 text-right">{n.date}</p>
                </div>
              ))}
          </div>
        </main>
      )}

      {/* =====================================================================
          PESTAÑA 5: CUADERNOS Y APUNTES LIBRES
      ====================================================================== */}
      {activeTab === 'apuntes' && (
        <main className="p-4 space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="font-bold text-white text-base">Cuadernos y Apuntes</h2>
              <p className="text-xs text-slate-400">Notas de partidos, ideas sueltas y reflexiones por cuaderno</p>
            </div>
            <button
              onClick={() => setShowNewNotebookInput(!showNewNotebookInput)}
              className="px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-emerald-400 font-bold text-xs"
            >
              + Cuaderno
            </button>
          </div>

          {showNewNotebookInput && (
            <div className="flex gap-2 bg-[#111827] border border-slate-800 p-2.5 rounded-xl">
              <input
                type="text"
                value={newNotebookName}
                onChange={(e) => setNewNotebookName(e.target.value)}
                placeholder="Nombre del cuaderno (ej. Champions 26/27)..."
                className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white"
              />
              <button onClick={createNewNotebook} className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs">
                Crear
              </button>
            </div>
          )}

          <div className="flex gap-1.5 overflow-x-auto pb-1 text-xs font-semibold">
            <button
              onClick={() => setSelectedNotebook('TODOS')}
              className={`px-3 py-1.5 rounded-lg shrink-0 ${
                selectedNotebook === 'TODOS' ? 'bg-emerald-500 text-slate-950 font-bold' : 'bg-[#111827] border border-slate-800 text-slate-300'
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
                  className={`px-3 py-1.5 rounded-lg shrink-0 ${
                    selectedNotebook === nb ? 'bg-emerald-500 text-slate-950 font-bold' : 'bg-[#111827] border border-slate-800 text-slate-300'
                  }`}
                >
                  📓 {nb} ({count})
                </button>
              );
            })}
          </div>

          <div className="bg-[#111827] border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-emerald-400">
                {editingNoteId !== null ? '✏️ Editando Apunte' : '📝 Nuevo Apunte'}
              </span>
              {editingNoteId !== null && (
                <button
                  onClick={() => {
                    setEditingNoteId(null);
                    setFnTitle('');
                    setFnContent('');
                  }}
                  className="text-[11px] text-slate-400 underline"
                >
                  Cancelar edición
                </button>
              )}
            </div>

            <select
              value={fnNotebook}
              onChange={(e) => setFnNotebook(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-emerald-400 font-bold"
            >
              {notebooksList.map((nb) => (
                <option key={nb} value={nb}>
                  📓 Cuaderno: {nb}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={fnTitle}
              onChange={(e) => setFnTitle(e.target.value)}
              placeholder="Título del apunte..."
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
            />

            <textarea
              rows={4}
              value={fnContent}
              onChange={(e) => setFnContent(e.target.value)}
              placeholder="Escribe tus notas, observaciones de un partido, ajustes que viste en directo..."
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
            />

            <button
              onClick={() => saveFreeNote(fnNotebook, fnTitle, fnContent)}
              className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm"
            >
              {editingNoteId !== null ? 'Actualizar Apunte' : '+ Guardar Apunte en Cuaderno'}
            </button>
          </div>

          <input
            type="text"
            value={noteSearch}
            onChange={(e) => setNoteSearch(e.target.value)}
            placeholder="🔍 Buscar en mis apuntes..."
            className="w-full bg-[#111827] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white"
          />

          <div className="space-y-3">
            {filteredFreeNotes.length === 0 ? (
              <div className="bg-[#111827] border border-slate-800 rounded-2xl p-6 text-center text-xs text-slate-400">
                No hay apuntes en este cuaderno todavía.
              </div>
            ) : (
              filteredFreeNotes.map((n) => (
                <div key={n.id} className="bg-[#111827] border border-slate-800 rounded-2xl p-4 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-sky-500/20 text-sky-300">📓 {n.notebook}</span>
                    <div className="flex items-center gap-2">
                      <button onClick={() => startEditFreeNote(n)} className="text-slate-400 hover:text-emerald-400 text-xs">
                        ✏️
                      </button>
                      <button onClick={() => deleteFreeNote(n.id)} className="text-slate-500 hover:text-rose-400 text-xs">
                        🗑️
                      </button>
                    </div>
                  </div>
                  <h3 className="font-bold text-sm text-white">{n.title}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">{n.content}</p>
                  <p className="text-[10px] text-slate-500 text-right">{n.date}</p>
                </div>
              ))
            )}
          </div>
        </main>
      )}

      {/* BARRA DE NAVEGACIÓN INFERIOR ELEVADA PARA MÓVIL */}
      <nav className="fixed bottom-3 inset-x-3 z-40 bg-[#0d1322]/95 backdrop-blur-md border border-slate-700/80 rounded-2xl shadow-2xl grid grid-cols-5 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] text-[10px] font-semibold">
        {[
          { id: 'pizarra', icon: '🏟️', label: 'Pizarra' },
          { id: 'mister', icon: '🧠', label: 'El Míster' },
          { id: 'scouting', icon: '🔭', label: 'Scouting' },
          { id: 'modelo', icon: '🧭', label: 'Modelo' },
          { id: 'apuntes', icon: '📓', label: 'Apuntes' }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex flex-col items-center gap-1 ${activeTab === tab.id ? 'text-emerald-400' : 'text-slate-400'}`}
          >
            <span className="text-base">{tab.icon}</span>
            <span>{tab.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}