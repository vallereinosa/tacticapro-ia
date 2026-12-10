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

interface ScoutPlayer {
  id: number;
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

interface NotebookEntry {
  id: number;
  title: string;
  phase: string;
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

// ============================================================================
// COMPONENTE PRINCIPAL
// ============================================================================
export default function App() {
  // Configuración Motor IA
  const [geminiKey, setGeminiKey] = useState<string>(() => localStorage.getItem('tp_gemini_key') || '');
  const [aiModel, setAiModel] = useState<'gemini-2.5-flash' | 'gemini-2.5-pro'>(
    () => (localStorage.getItem('tp_ai_model') as any) || 'gemini-2.5-flash'
  );
  const [aiCustomDna, setAiCustomDna] = useState<string>(() => localStorage.getItem('tp_ai_dna') || DEFAULT_AI_DNA);
  const [showSettings, setShowSettings] = useState<boolean>(!localStorage.getItem('tp_gemini_key'));
  const [showDnaEditor, setShowDnaEditor] = useState<boolean>(false);

  // Navegación
  const [activeTab, setActiveTab] = useState<'pizarra' | 'mister' | 'scouting' | 'cuaderno'>('pizarra');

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
  // 3. SCOUTING
  // --------------------------------------------------------------------------
  const [scouts, setScouts] = useState<ScoutPlayer[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('tp_scouts') || '[]');
    } catch {
      return [];
    }
  });
  const [showNewScout, setShowNewScout] = useState<boolean>(false);
  const [rawScoutPaste, setRawScoutPaste] = useState<string>('');
  const [parsingScout, setParsingScout] = useState<boolean>(false);

  const [scName, setScName] = useState('');
  const [scClub, setScClub] = useState('');
  const [scAge, setScAge] = useState('');
  const [scFoot, setScFoot] = useState<'Diestro' | 'Zurdo' | 'Ambidiestro'>('Diestro');
  const [scRole, setScRole] = useState('');
  const [scPriority, setScPriority] = useState<'Fichar / Prioritario' | 'Seguimiento' | 'Descartado'>('Seguimiento');
  const [scStats, setScStats] = useState({ tecnica: 7, tactica: 7, fisico: 7, defensa: 6, mental: 7 });
  const [scReport, setScReport] = useState('');

  // --------------------------------------------------------------------------
  // 4. CUADERNO DE AUTOR
  // --------------------------------------------------------------------------
  const [notes, setNotes] = useState<NotebookEntry[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('tp_notebook') || '[]');
    } catch {
      return [];
    }
  });
  const [notePhaseFilter, setNotePhaseFilter] = useState<string>('TODAS');
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNotePhase, setNewNotePhase] = useState('Organización Ofensiva');
  const [newNoteContent, setNewNoteContent] = useState('');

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
  // CONSTRUCCIÓN DE CONTEXTO VIVO (MODELO DE JUEGO + SCOUTING + ADN PROPIO)
  // ============================================================================
  const buildFullCoachSystemInstruction = (): string => {
    const modelSummary =
      notes.length > 0
        ? notes
            .slice(0, 15)
            .map((n) => `- [${n.phase}] ${n.title}: ${n.content}`)
            .join('\n')
        : 'Sin principios guardados todavía.';

    const scoutSummary =
      scouts.length > 0
        ? scouts
            .slice(0, 15)
            .map((s) => `- ${s.name} (${s.club}, ${s.age} años, ${s.foot}) | Rol: ${s.role} | Estado: ${s.priority} | Notas: ${s.report}`)
            .join('\n')
        : 'Sin jugadores ojeados todavía.';

    return `${aiCustomDna}

MEMORIA ACTUAL DEL ENTRENADOR (Úsala automáticamente cuando sea relevante):
[MODELO DE JUEGO DEL ENTRENADOR]:
${modelSummary}

[BASE DE DATOS DE SCOUTING DEL ENTRENADOR]:
${scoutSummary}`;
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
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${aiModel}:generateContent?key=${encodeURIComponent(geminiKey.trim())}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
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
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        const apiMsg = data?.error?.message || `Error HTTP ${response.status}`;
        throw new Error(apiMsg);
      }

      const replyText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!replyText) {
        throw new Error('La IA devolvió una respuesta vacía.');
      }

      setChatHistory([...updatedHistory, { role: 'model', text: replyText }]);
    } catch (err: any) {
      setAiError(`Fallo en motor IA (${aiModel}): ${err.message}`);
    } finally {
      setIsAiLoading(false);
    }
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, isAiLoading]);

  // ============================================================================
  // SCOUTING + AUTO-RELLENO IA
  // ============================================================================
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

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey.trim())}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json' }
          })
        }
      );

      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Error analizando texto');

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
    const updated: ScoutPlayer[] = [
      {
        id: Date.now(),
        name: scName.trim(),
        club: scClub.trim() || 'Sin club',
        age: scAge.trim() || '-',
        foot: scFoot,
        role: scRole.trim(),
        priority: scPriority,
        stats: scStats,
        report: scReport.trim(),
        date: new Date().toLocaleDateString('es-ES')
      },
      ...scouts
    ];
    setScouts(updated);
    localStorage.setItem('tp_scouts', JSON.stringify(updated));
    setScName('');
    setScClub('');
    setScAge('');
    setScRole('');
    setScReport('');
    setShowNewScout(false);
  };

  const deleteScout = (id: number) => {
    const updated = scouts.filter((s) => s.id !== id);
    setScouts(updated);
    localStorage.setItem('tp_scouts', JSON.stringify(updated));
  };

  // ============================================================================
  // CUADERNO DE AUTOR
  // ============================================================================
  const saveNotebookEntry = (title: string, phase: string, content: string) => {
    if (!title.trim() || !content.trim()) return;
    const updated: NotebookEntry[] = [
      { id: Date.now(), title: title.trim(), phase, content: content.trim(), date: new Date().toLocaleDateString('es-ES') },
      ...notes
    ];
    setNotes(updated);
    localStorage.setItem('tp_notebook', JSON.stringify(updated));
  };

  const deleteNotebookEntry = (id: number) => {
    const updated = notes.filter((n) => n.id !== id);
    setNotes(updated);
    localStorage.setItem('tp_notebook', JSON.stringify(updated));
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 pb-24 select-none font-sans">
      {/* HEADER */}
      <header className="sticky top-0 z-30 bg-[#090d16]/95 backdrop-blur border-b border-slate-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-black text-sm">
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
            <p className="text-[11px] text-slate-400">Pizarra · IA Propia · Scouting</p>
          </div>
        </div>
        <button
          onClick={() => setShowSettings(true)}
          className="px-3 py-1.5 rounded-lg bg-slate-800/90 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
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
              <label className="text-xs text-slate-400 block mb-1">Clave API de Google Gemini (AI Studio)</label>
              <input
                type="password"
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
                placeholder="AIzaSy..."
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Potencia de Razonamiento</label>
              <select
                value={aiModel}
                onChange={(e) => setAiModel(e.target.value as any)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-emerald-400 font-bold"
              >
                <option value="gemini-2.5-flash">⚡ Gemini 2.5 Flash (Rápido · Uso Diario Ilimitado)</option>
                <option value="gemini-2.5-pro">🧠 Gemini 2.5 Pro (Análisis Táctico Profundo)</option>
              </select>
            </div>
            <button
              onClick={() => {
                localStorage.setItem('tp_gemini_key', geminiKey.trim());
                localStorage.setItem('tp_ai_model', aiModel);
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
            className="relative w-full h-[520px] rounded-2xl overflow-hidden border-2 border-white/25 touch-none shadow-xl"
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
        <main className="flex flex-col h-[calc(100vh-130px)] p-4">
          <div className="flex justify-between items-center mb-2 shrink-0">
            <div>
              <h2 className="font-bold text-sm text-white">El Míster · Tu IA Táctica</h2>
              <p className="text-[11px] text-emerald-400">
                Conectada a {notes.length} principios y {scouts.length} informes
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

          {/* EDITOR DEL ADN DE TU IA */}
          {showDnaEditor && (
            <div className="bg-[#111827] border border-emerald-500/40 rounded-2xl p-3.5 mb-2.5 space-y-2 shrink-0">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-emerald-400">🧬 Instrucciones Maestras de tu IA</span>
                <button
                  onClick={() => setAiCustomDna(DEFAULT_AI_DNA)}
                  className="text-[10px] text-slate-400 underline"
                >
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

          {/* Disparadores Rápidos */}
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
                prompt: 'Revisa los jugadores que tengo en mi base de datos de scouting y dime cómo encajan en los principios de mi modelo de juego.'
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
                <p className="font-bold text-emerald-400">Tu cuerpo técnico IA está operativo.</p>
                <p>
                  Pulsa <strong>🧬 Entrenar ADN IA</strong> arriba si quieres moldear cómo piensa, qué estilo prioriza o cómo te exige. Todo lo que guardes en{' '}
                  <strong>Modelo</strong> y <strong>Scouting</strong> pasa a formar parte de su memoria automáticamente.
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
                    <button
                      onClick={() => {
                        saveNotebookEntry('Concepto táctico del Míster', 'Organización Ofensiva', m.text);
                        alert('Guardado en tu Modelo de Juego');
                      }}
                      className="text-[11px] text-emerald-400 font-bold pt-1 block"
                    >
                      📥 Guardar en mi Modelo de Juego
                    </button>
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
          PESTAÑA 3: SCOUTING Y PERFILES DE JUGADOR
      ====================================================================== */}
      {activeTab === 'scouting' && (
        <main className="p-4 space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="font-bold text-white text-base">Scouting & Perfiles</h2>
              <p className="text-xs text-slate-400">Base de datos propia de talento y roles</p>
            </div>
            <button
              onClick={() => setShowNewScout(!showNewScout)}
              className="px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs"
            >
              {showNewScout ? 'Cerrar' : '+ Nuevo Informe'}
            </button>
          </div>

          {showNewScout && (
            <div className="bg-[#111827] border border-slate-800 rounded-2xl p-4 space-y-4">
              <div className="bg-slate-900/90 border border-emerald-500/30 rounded-xl p-3 space-y-2">
                <p className="text-[11px] font-bold text-emerald-400">✨ Estructurador Automático con IA</p>
                <textarea
                  rows={2}
                  value={rawScoutPaste}
                  onChange={(e) => setRawScoutPaste(e.target.value)}
                  placeholder="Pega notas sueltas de un partido o stats de FBref/Transfermarkt y la IA rellenará la ficha..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-xs text-white"
                />
                <button
                  onClick={autoFillScoutWithAi}
                  disabled={parsingScout}
                  className="w-full py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold text-xs"
                >
                  {parsingScout ? 'Analizando perfil...' : 'Generar Ficha desde Texto'}
                </button>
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
                  placeholder="Equipo / Liga"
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
                rows={3}
                value={scReport}
                onChange={(e) => setScReport(e.target.value)}
                placeholder="Observaciones de comportamiento con balón, sin balón y contexto..."
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              />

              <button onClick={saveScoutPlayer} className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm">
                Guardar Informe de Scouting
              </button>
            </div>
          )}

          <div className="space-y-3">
            {scouts.length === 0 ? (
              <div className="bg-[#111827] border border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">
                Aún no tienes jugadores registrados. Pulsa <strong>+ Nuevo Informe</strong> para crear tu primera ficha.
              </div>
            ) : (
              scouts.map((s) => {
                const avg = ((s.stats.tecnica + s.stats.tactica + s.stats.fisico + s.stats.defensa + s.stats.mental) / 5).toFixed(1);
                return (
                  <div key={s.id} className="bg-[#111827] border border-slate-800 rounded-2xl p-4 space-y-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-base text-white">{s.name}</h3>
                          <span className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 font-black text-xs">{avg}</span>
                        </div>
                        <p className="text-xs text-slate-400">
                          {s.club} · {s.age} años · {s.foot}
                        </p>
                        <p className="text-xs font-bold text-emerald-400 mt-0.5">{s.role}</p>
                      </div>
                      <button onClick={() => deleteScout(s.id)} className="text-slate-500 hover:text-rose-400 text-xs">
                        🗑️
                      </button>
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
          PESTAÑA 4: CUADERNO DE AUTOR (MODELO DE JUEGO)
      ====================================================================== */}
      {activeTab === 'cuaderno' && (
        <main className="p-4 space-y-4">
          <div>
            <h2 className="font-bold text-white text-base">Modelo de Juego & Apuntes</h2>
            <p className="text-xs text-slate-400">Tu libro de estilo (alimenta directamente a tu IA)</p>
          </div>

          <div className="bg-[#111827] border border-slate-800 rounded-2xl p-4 space-y-3">
            <input
              type="text"
              value={newNoteTitle}
              onChange={(e) => setNewNoteTitle(e.target.value)}
              placeholder="Principio táctico (ej. Activación tras pérdida en zona de balón)"
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
            />
            <select
              value={newNotePhase}
              onChange={(e) => setNewNotePhase(e.target.value)}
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
              value={newNoteContent}
              onChange={(e) => setNewNoteContent(e.target.value)}
              placeholder="Desarrolla el comportamiento colectivo e individual..."
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
            />
            <button
              onClick={() => {
                saveNotebookEntry(newNoteTitle, newNotePhase, newNoteContent);
                setNewNoteTitle('');
                setNewNoteContent('');
              }}
              className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm"
            >
              + Añadir a mi Modelo de Juego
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
            {notes
              .filter((n) => notePhaseFilter === 'TODAS' || n.phase === notePhaseFilter)
              .map((n) => (
                <div key={n.id} className="bg-[#111827] border border-slate-800 rounded-2xl p-4 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">{n.phase}</span>
                    <button onClick={() => deleteNotebookEntry(n.id)} className="text-slate-500 hover:text-rose-400 text-xs">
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

      {/* NAVEGACIÓN INFERIOR */}
      <nav className="fixed bottom-0 inset-x-0 z-40 bg-[#090d16]/95 backdrop-blur border-t border-slate-800 grid grid-cols-4 py-2 text-[11px] font-semibold">
        {[
          { id: 'pizarra', icon: '🏟️', label: 'Pizarra' },
          { id: 'mister', icon: '🧠', label: 'El Míster' },
          { id: 'scouting', icon: '🔭', label: 'Scouting' },
          { id: 'cuaderno', icon: '📓', label: 'Modelo' }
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