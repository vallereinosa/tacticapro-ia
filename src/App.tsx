import React, { useState, useEffect, useRef } from 'react';
import {
  Activity,
  Brain,
  BookOpen,
  Settings,
  RefreshCw,
  Send,
  Shield,
  Flame,
  Plus,
  Trash2,
  BookmarkCheck,
  ChevronRight,
  Search,
  Sparkles,
  Trophy,
  Crosshair,
  Sliders,
  Calendar,
  Clock
} from 'lucide-react';

// --- TIPOS DE DATOS ---
interface MatchStat {
  type: string;
  home: number | string;
  away: number | string;
}

interface Match {
  id: number;
  league: string;
  country: string;
  status: string;
  elapsed: number | null;
  kickoffTime?: string;
  dateLabel?: string;
  homeTeam: string;
  awayTeam: string;
  homeGoals: number | null;
  awayGoals: number | null;
  formationHome?: string;
  formationAway?: string;
  stats: MatchStat[];
  zones?: {
    left: number;
    center: number;
    right: number;
    homeTerritorial: number;
  };
}

interface ChatMessage {
  id: string;
  role: 'user' | 'ai';
  text: string;
  timestamp: string;
  matchContext?: string;
}

interface Note {
  id: string;
  title: string;
  category: 'Análisis Partido' | 'Metodología / Curso' | 'Modelo de Juego';
  content: string;
  date: string;
}

// --- DATOS DE DEMOSTRACIÓN ---
const MOCK_MATCHES: Match[] = [
  {
    id: 1001,
    league: 'LaLiga EA Sports',
    country: 'España',
    status: '2T',
    elapsed: 68,
    dateLabel: 'Hoy',
    homeTeam: 'Real Racing Club',
    awayTeam: 'Real Madrid',
    homeGoals: 1,
    awayGoals: 2,
    formationHome: '1-4-2-3-1',
    formationAway: '1-4-3-3',
    stats: [
      { type: 'Posesión de balón (%)', home: 41, away: 59 },
      { type: 'Goles Esperados (xG)', home: 1.38, away: 2.15 },
      { type: 'Tiros totales', home: 9, away: 16 },
      { type: 'Tiros a puerta', home: 4, away: 7 },
      { type: 'Grandes ocasiones', home: 2, away: 4 },
      { type: 'Pases precisos (%)', home: 81, away: 90 },
      { type: 'Duelos ganados (%)', home: 53, away: 47 },
      { type: 'Recuperaciones en campo rival', home: 11, away: 17 },
      { type: 'Faltas cometidas', home: 14, away: 8 }
    ],
    zones: { left: 44, center: 24, right: 32, homeTerritorial: 39 }
  },
  {
    id: 1002,
    league: 'UEFA Champions League',
    country: 'Europa',
    status: 'NS',
    elapsed: null,
    kickoffTime: '21:00',
    dateLabel: 'Hoy',
    homeTeam: 'FC Barcelona',
    awayTeam: 'Bayern München',
    homeGoals: null,
    awayGoals: null,
    formationHome: '1-4-3-3',
    formationAway: '1-4-2-3-1',
    stats: [],
    zones: { left: 33, center: 34, right: 33, homeTerritorial: 50 }
  }
];

const FINISHED_STATUSES = ['FT', 'AET', 'PEN', 'FIN'];
const NOT_STARTED_STATUSES = ['NS', 'TBD', 'PST', 'CANC'];

export default function App() {
  const [activeTab, setActiveTab] = useState<'live' | 'match' | 'ai' | 'notes'>('live');
  const [showSettings, setShowSettings] = useState(false);

  const [geminiKey, setGeminiKey] = useState(() => localStorage.getItem('tp_gemini_key') || '');
  const [footballKey, setFootballKey] = useState(() => localStorage.getItem('tp_football_key') || '');
  const [useDemoData, setUseDemoData] = useState(() => localStorage.getItem('tp_demo_mode') !== 'false');

  const [dateFilter, setDateFilter] = useState<'live' | 'yesterday' | 'today' | 'tomorrow'>('today');
  const [matches, setMatches] = useState<Match[]>(MOCK_MATCHES);
  const [selectedMatch, setSelectedMatch] = useState<Match>(MOCK_MATCHES[0]);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [leagueFilter, setLeagueFilter] = useState('TODAS');
  const [apiStatusMsg, setApiStatusMsg] = useState('');

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'ai',
      text: 'Míster, pizarra conectada. Ahora puedes consultar partidos de ayer, hoy, mañana o buscar cualquier equipo para analizar sus últimos resultados y preparar sus próximos encuentros.',
      timestamp: 'Ahora'
    }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isAiThinking, setIsAiThinking] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const [notes, setNotes] = useState<Note[]>(() => {
    const saved = localStorage.getItem('tp_coach_notes');
    return saved
      ? JSON.parse(saved)
      : [
          {
            id: '1',
            title: 'Transición ataque-defensa en bloque alto',
            category: 'Metodología / Curso',
            content:
              'Cuando el equipo pierde balón en tercio ofensivo con laterales altos, los dos mediocentros deben realizar vigilancia preventiva sobre el mediapunta rival para evitar que giren hacia bandas.',
            date: 'Hoy'
          }
        ];
  });
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNoteCategory, setNewNoteCategory] = useState<Note['category']>('Análisis Partido');
  const [newNoteContent, setNewNoteContent] = useState('');
  const [showNoteForm, setShowNoteForm] = useState(false);

  useEffect(() => {
    localStorage.setItem('tp_gemini_key', geminiKey);
    localStorage.setItem('tp_football_key', footballKey);
    localStorage.setItem('tp_demo_mode', String(useDemoData));
  }, [geminiKey, footballKey, useDemoData]);

  useEffect(() => {
    localStorage.setItem('tp_coach_notes', JSON.stringify(notes));
  }, [notes]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const getFormattedDate = (offsetDays: number) => {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const mapFixturesResponse = (list: any[]): Match[] => {
    return list.map((item: any) => {
      const kickoffDate = new Date(item.fixture.date);
      const timeStr = kickoffDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const dateStr = kickoffDate.toLocaleDateString([], { day: '2-digit', month: '2-digit' });

      return {
        id: item.fixture.id,
        league: item.league.name,
        country: item.league.country,
        status: item.fixture.status.short,
        elapsed: item.fixture.status.elapsed,
        kickoffTime: timeStr,
        dateLabel: dateStr,
        homeTeam: item.teams.home.name,
        awayTeam: item.teams.away.name,
        homeGoals: item.goals.home,
        awayGoals: item.goals.away,
        stats: [],
        zones: { left: 34, center: 33, right: 33, homeTerritorial: 50 }
      };
    });
  };

  const fetchMatchesByMode = async (mode: 'live' | 'yesterday' | 'today' | 'tomorrow' = dateFilter) => {
    setDateFilter(mode);
    setLeagueFilter('TODAS');

    if (useDemoData || !footballKey.trim()) {
      setMatches(MOCK_MATCHES);
      setApiStatusMsg(useDemoData ? 'Modo Simulación activo' : 'Introduce tu API-Football Key en Ajustes');
      return;
    }

    setLoadingMatches(true);
    setApiStatusMsg('Sincronizando calendario...');

    let endpoint = 'https://v3.football.api-sports.io/fixtures?live=all';
    if (mode === 'yesterday') {
      endpoint = `https://v3.football.api-sports.io/fixtures?date=${getFormattedDate(-1)}&timezone=Europe/Madrid`;
    } else if (mode === 'today') {
      endpoint = `https://v3.football.api-sports.io/fixtures?date=${getFormattedDate(0)}&timezone=Europe/Madrid`;
    } else if (mode === 'tomorrow') {
      endpoint = `https://v3.football.api-sports.io/fixtures?date=${getFormattedDate(1)}&timezone=Europe/Madrid`;
    }

    try {
      const res = await fetch(endpoint, {
        method: 'GET',
        headers: { 'x-apisports-key': footballKey.trim() }
      });
      const data = await res.json();

      if (data.errors && Object.keys(data.errors).length > 0) {
        throw new Error(Object.values(data.errors).join(', '));
      }

      if (data.response && data.response.length > 0) {
        const priorityCountries = ['Spain', 'England', 'Italy', 'Germany', 'France', 'World', 'Europe'];
        const sorted = [...data.response].sort((a, b) => {
          const aPrio = priorityCountries.includes(a.league.country) ? 0 : 1;
          const bPrio = priorityCountries.includes(b.league.country) ? 0 : 1;
          return aPrio - bPrio;
        });

        const mapped = mapFixturesResponse(sorted.slice(0, 80));
        setMatches(mapped);
        setSelectedMatch(mapped[0]);
        setApiStatusMsg(`${mapped.length} partidos cargados`);
      } else {
        setMatches([]);
        setApiStatusMsg('Sin partidos programados en este filtro');
      }
    } catch (err: any) {
      setApiStatusMsg(`Error API: ${err.message || 'Revisa tu clave'}`);
    } finally {
      setLoadingMatches(false);
    }
  };

  const searchTeamGlobally = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const query = searchQuery.trim();
    if (!query || useDemoData || !footballKey.trim()) return;

    setLoadingMatches(true);
    setApiStatusMsg(`Buscando "${query}"...`);
    try {
      const teamRes = await fetch(`https://v3.football.api-sports.io/teams?search=${encodeURIComponent(query)}`, {
        headers: { 'x-apisports-key': footballKey.trim() }
      });
      const teamData = await teamRes.json();

      if (!teamData.response || teamData.response.length === 0) {
        setApiStatusMsg(`No se encontró ningún equipo llamado "${query}"`);
        setLoadingMatches(false);
        return;
      }

      const teamId = teamData.response[0].team.id;
      const teamName = teamData.response[0].team.name;

      const [lastRes, nextRes] = await Promise.all([
        fetch(`https://v3.football.api-sports.io/fixtures?team=${teamId}&last=5&timezone=Europe/Madrid`, {
          headers: { 'x-apisports-key': footballKey.trim() }
        }),
        fetch(`https://v3.football.api-sports.io/fixtures?team=${teamId}&next=5&timezone=Europe/Madrid`, {
          headers: { 'x-apisports-key': footballKey.trim() }
        })
      ]);

      const [lastData, nextData] = await Promise.all([lastRes.json(), nextRes.json()]);
      const combined = [...(lastData.response || []), ...(nextData.response || [])];

      if (combined.length > 0) {
        const mapped = mapFixturesResponse(combined);
        setMatches(mapped);
        setSelectedMatch(mapped[0]);
        setLeagueFilter('TODAS');
        setApiStatusMsg(`${teamName}: últimos y próximos partidos`);
      } else {
        setApiStatusMsg(`Sin partidos recientes para ${teamName}`);
      }
    } catch (err: any) {
      setApiStatusMsg(`Error buscando equipo: ${err.message}`);
    } finally {
      setLoadingMatches(false);
    }
  };

  const openMatchDetail = async (match: Match) => {
    setSelectedMatch(match);
    setActiveTab('match');

    if (!useDemoData && footballKey.trim() && match.stats.length === 0 && !NOT_STARTED_STATUSES.includes(match.status)) {
      try {
        const [statsRes, lineupsRes] = await Promise.all([
          fetch(`https://v3.football.api-sports.io/fixtures/statistics?fixture=${match.id}`, {
            headers: { 'x-apisports-key': footballKey.trim() }
          }),
          fetch(`https://v3.football.api-sports.io/fixtures/lineups?fixture=${match.id}`, {
            headers: { 'x-apisports-key': footballKey.trim() }
          })
        ]);

        const [statsData, lineupsData] = await Promise.all([statsRes.json(), lineupsRes.json()]);

        let combined: MatchStat[] = [];
        let possHome = 50;

        if (statsData.response && statsData.response.length === 2) {
          const homeStats = statsData.response[0].statistics;
          const awayStats = statsData.response[1].statistics;
          combined = homeStats.map((s: any, idx: number) => ({
            type: s.type,
            home: s.value ?? 0,
            away: awayStats[idx]?.value ?? 0
          }));
          possHome = parseInt(String(combined.find((x) => x.type === 'Ball Possession')?.home || '50')) || 50;
        }

        const fHome = lineupsData.response?.[0]?.formation || match.formationHome;
        const fAway = lineupsData.response?.[1]?.formation || match.formationAway;

        const updatedMatch: Match = {
          ...match,
          formationHome: fHome,
          formationAway: fAway,
          stats: combined,
          zones: {
            left: 36,
            center: 28,
            right: 36,
            homeTerritorial: possHome
          }
        };
        setSelectedMatch(updatedMatch);
        setMatches((prev) => prev.map((m) => (m.id === match.id ? updatedMatch : m)));
      } catch (e) {
        console.error('Error cargando detalles del partido', e);
      }
    }
  };

  const askTacticalAI = async (promptText: string, focusMatch?: Match) => {
    if (!promptText.trim()) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: promptText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      matchContext: focusMatch ? `${focusMatch.homeTeam} vs ${focusMatch.awayTeam}` : undefined
    };

    setMessages((prev) => [...prev, userMsg]);
    setChatInput('');
    setIsAiThinking(true);
    if (activeTab !== 'ai') setActiveTab('ai');

    if (!geminiKey.trim()) {
      setTimeout(() => {
        setMessages((prev) => [
          ...prev,
          {
            id: (Date.now() + 1).toString(),
            role: 'ai',
            text: '⚠️ Míster, falta configurar tu clave gratuita de Google Gemini en Ajustes (arriba a la derecha).',
            timestamp: 'Ahora'
          }
        ]);
        setIsAiThinking(false);
      }, 400);
      return;
    }

    const allMatchesSummary = matches
      .slice(0, 25)
      .map(
        (m) =>
          `- [${m.league} | ${m.dateLabel || ''}] ${m.homeTeam} ${m.homeGoals ?? '-'} : ${m.awayGoals ?? '-'} ${
            m.awayTeam
          } (${m.status} ${m.elapsed ? m.elapsed + "'" : m.kickoffTime || ''}) | Stats: ${
            m.stats.length > 0 ? m.stats.map((s) => `${s.type}: ${s.home}-${s.away}`).join(', ') : 'Sin desglose aún'
          }`
      )
      .join('\n');

    const systemInstruction = `Eres un Analista Táctico Senior con licencia UEFA Pro y profesor de Escuela Nacional de Entrenadores.
Tu usuario se está formando para sacarse los títulos de entrenador de fútbol.
Tienes acceso al panel de partidos cargados (pasados, en directo y próximos):
${allMatchesSummary}

${focusMatch ? `EL USUARIO TIENE SELECCIONADO EL PARTIDO: ${focusMatch.homeTeam} vs ${focusMatch.awayTeam} (Estado: ${focusMatch.status}).` : ''}

Reglas de respuesta:
1. Habla como un cuerpo técnico profesional (usa terminología táctica precisa: bloque bajo/medio/alto, amplitud, profundidad, intervalo, vigilancia ofensiva, transición ataque-defensa, xG, superioridad posicional/numérica).
2. Si el partido aún no se ha jugado (estado NS/TBD), realiza un **Informe Pre-Partido / Scouting del Rival** con claves tácticas para ganarlo.
3. Si el partido ya terminó o está en vivo, interpreta QUÉ pasó en el césped, POR QUÉ y qué ajustes tácticos harías desde el banquillo.
4. Sé claro, estructurado con viñetas y didáctico.`;

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${geminiKey.trim()}`,
        
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: [{ role: 'user', parts: [{ text: promptText }] }]
          })
        }
      );

      const data = await response.json();
      if (data.error) throw new Error(data.error.message);

      const aiReply =
        data.candidates?.[0]?.content?.parts?.[0]?.text || 'No pude generar el análisis en este momento.';

      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: 'ai',
          text: aiReply,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } catch (error: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: 'ai',
          text: `❌ Error al conectar con Gemini: ${error.message}. Verifica tu clave API en Ajustes.`,
          timestamp: 'Ahora'
        }
      ]);
    } finally {
      setIsAiThinking(false);
    }
  };

  const saveAiToNotebook = (text: string) => {
    const newEntry: Note = {
      id: Date.now().toString(),
      title: `Informe IA — ${selectedMatch.homeTeam} vs ${selectedMatch.awayTeam}`,
      category: 'Análisis Partido',
      content: text,
      date: new Date().toLocaleDateString()
    };
    setNotes([newEntry, ...notes]);
    alert('✅ Análisis guardado en tu Cuaderno de Entrenador');
  };

  const addManualNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteTitle.trim() || !newNoteContent.trim()) return;
    const entry: Note = {
      id: Date.now().toString(),
      title: newNoteTitle,
      category: newNoteCategory,
      content: newNoteContent,
      date: new Date().toLocaleDateString()
    };
    setNotes([entry, ...notes]);
    setNewNoteTitle('');
    setNewNoteContent('');
    setShowNoteForm(false);
  };

  const uniqueLeagues = ['TODAS', ...Array.from(new Set(matches.map((m) => m.league)))];
  const filteredMatches = matches.filter((m) => {
    const matchesLeague = leagueFilter === 'TODAS' || m.league === leagueFilter;
    const matchesSearch =
      m.homeTeam.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.awayTeam.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.league.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesLeague && matchesSearch;
  });

  const renderMatchBadge = (match: Match) => {
    if (FINISHED_STATUSES.includes(match.status)) {
      return (
        <span className="px-2 py-0.5 rounded font-bold text-[10px] bg-slate-800 text-slate-300">
          FINAL {match.dateLabel ? `• ${match.dateLabel}` : ''}
        </span>
      );
    }
    if (NOT_STARTED_STATUSES.includes(match.status)) {
      return (
        <span className="px-2 py-0.5 rounded font-bold text-[10px] bg-sky-500/15 text-sky-400 border border-sky-500/30 flex items-center gap-1">
          <Clock className="w-2.5 h-2.5" /> {match.dateLabel ? `${match.dateLabel} • ` : ''}
          {match.kickoffTime || 'PROG'}
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded font-bold text-[10px] bg-rose-500/20 text-rose-400 border border-rose-500/30">
        EN VIVO {match.elapsed ? `${match.elapsed}'` : ''}
      </span>
    );
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#070B14] text-slate-100 flex flex-col max-w-md mx-auto border-x border-slate-800/80 shadow-2xl relative">
      {/* --- HEADER SUPERIOR --- */}
      <header className="sticky top-0 z-30 bg-[#0B1120]/90 backdrop-blur-md border-b border-slate-800 px-3.5 py-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center shadow-lg shadow-emerald-500/20 shrink-0">
            <Shield className="w-4 h-4 text-white" />
          </div>
          <div>
            <h1 className="font-extrabold text-sm tracking-tight leading-none flex items-center gap-1">
              TACTICA<span className="text-emerald-400">PRO</span>
              <span className="text-[9px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 px-1 py-0.5 rounded">
                UEFA AI
              </span>
            </h1>
            <p className="text-[10px] text-slate-400 mt-0.5">Centro de Análisis & Metodología</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => fetchMatchesByMode(dateFilter)}
            disabled={loadingMatches}
            className="p-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 transition active:scale-95"
            title="Actualizar partidos"
          >
            <RefreshCw className={`w-4 h-4 ${loadingMatches ? 'animate-spin text-emerald-400' : ''}`} />
          </button>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className={`p-2 rounded-lg transition active:scale-95 ${
              showSettings || !geminiKey
                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
            }`}
            title="Configurar Claves API"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* --- PANEL MODAL DE CONFIGURACIÓN --- */}
      {showSettings && (
        <div className="bg-[#0F172A] border-b border-slate-700 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-emerald-400" /> Configuración de Motores API
            </h2>
            <button onClick={() => setShowSettings(false)} className="text-xs text-slate-400 hover:text-white">
              Cerrar ✕
            </button>
          </div>

          <div className="space-y-2.5 text-xs">
            <div>
              <label className="block text-slate-300 font-medium mb-1">1. Clave IA Gemini (Google AI Studio)</label>
              <input
                type="password"
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
                placeholder="Pega aquí tu AIzaSy..."
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:border-emerald-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">2. Clave API-Football (API-Sports)</label>
              <input
                type="password"
                value={footballKey}
                onChange={(e) => setFootballKey(e.target.value)}
                placeholder="Pega aquí tu API-Key de fútbol..."
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:border-emerald-500 outline-none"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-slate-300">Modo Simulación (ahorra cuota API):</span>
              <button
                onClick={() => setUseDemoData(!useDemoData)}
                className={`px-3 py-1 rounded-full font-semibold text-xs transition ${
                  useDemoData ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {useDemoData ? 'ACTIVADO' : 'DATOS REALES EN VIVO'}
              </button>
            </div>
          </div>

          <button
            onClick={() => {
              setShowSettings(false);
              fetchMatchesByMode(dateFilter);
            }}
            className="w-full py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-lg text-xs transition"
          >
            Guardar y Sincronizar
          </button>
        </div>
      )}

      {/* --- CONTENIDO PRINCIPAL --- */}
      <main className="flex-1 overflow-y-auto pb-24 px-3.5 pt-3 space-y-3">
        {/* ================= PESTAÑA 1: DIRECTO & JORNADAS ================= */}
        {activeTab === 'live' && (
          <>
            <div className="flex items-center justify-between bg-slate-900/80 border border-slate-800 rounded-xl px-3 py-2 text-[11px]">
              <span className="flex items-center gap-1.5 text-slate-300 truncate max-w-[60%]">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                <span className="truncate">{apiStatusMsg || (useDemoData ? 'Modo Simulación' : 'Conectado')}</span>
              </span>
              <button
                onClick={() =>
                  askTacticalAI(
                    'Hazme un informe ejecutivo cruzando los partidos cargados ahora mismo: qué tendencias tácticas ves, resultados destacados y claves para los próximos encuentros.'
                  )
                }
                className="text-emerald-400 font-semibold flex items-center gap-1 hover:underline shrink-0"
              >
                <Sparkles className="w-3 h-3" /> Analizar Jornada
              </button>
            </div>

            {/* Selector de Fecha: En Vivo / Ayer / Hoy / Mañana */}
            <div className="grid grid-cols-4 gap-1 bg-[#0F172A] p-1 rounded-xl border border-slate-800">
              {[
                { id: 'live', label: '🔴 Vivo' },
                { id: 'yesterday', label: 'Ayer' },
                { id: 'today', label: 'Hoy' },
                { id: 'tomorrow', label: 'Mañana' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => fetchMatchesByMode(tab.id as any)}
                  className={`py-1.5 rounded-lg text-[11px] font-bold transition ${
                    dateFilter === tab.id
                      ? 'bg-emerald-500 text-slate-950 shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Buscador Local + Búsqueda Global de Equipo en API */}
            <form onSubmit={searchTeamGlobally} className="flex gap-1.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filtrar o buscar equipo..."
                  className="w-full bg-[#0F172A] border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:border-emerald-500 outline-none"
                />
              </div>
              {!useDemoData && searchQuery.trim().length >= 3 && (
                <button
                  type="submit"
                  className="px-2.5 bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 rounded-xl text-[11px] font-bold hover:bg-emerald-500/30 transition whitespace-nowrap"
                >
                  Buscar Club
                </button>
              )}
            </form>

            {/* Filtro de Competiciones */}
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {uniqueLeagues.map((lg) => (
                <button
                  key={lg}
                  onClick={() => setLeagueFilter(lg)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition ${
                    leagueFilter === lg
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200'
                  }`}
                >
                  {lg}
                </button>
              ))}
            </div>

            {/* Lista de Partidos */}
            <div className="space-y-2.5">
              {filteredMatches.length === 0 ? (
                <div className="bg-[#0F172A] border border-slate-800 rounded-2xl p-6 text-center space-y-2">
                  <Calendar className="w-6 h-6 text-slate-500 mx-auto" />
                  <p className="text-xs text-slate-400">
                    No hay partidos mostrados para este filtro. Prueba con <strong>Hoy</strong>, <strong>Ayer</strong> o busca un equipo arriba.
                  </p>
                </div>
              ) : (
                filteredMatches.map((match) => (
                  <div
                    key={match.id}
                    onClick={() => openMatchDetail(match)}
                    className="bg-[#0F172A] hover:bg-slate-800/80 border border-slate-800/90 rounded-2xl p-3 transition cursor-pointer active:scale-[0.99]"
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-400 mb-2">
                      <span className="flex items-center gap-1.5 font-medium text-slate-300 truncate max-w-[60%]">
                        <Trophy className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="truncate">{match.league}</span>
                      </span>
                      {renderMatchBadge(match)}
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="flex items-center justify-between pr-2.5 gap-2">
                          <span className="font-bold text-xs text-white truncate">{match.homeTeam}</span>
                          <span className="font-extrabold text-sm text-emerald-400 shrink-0">
                            {match.homeGoals !== null ? match.homeGoals : '-'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between pr-2.5 gap-2">
                          <span className="font-bold text-xs text-white truncate">{match.awayTeam}</span>
                          <span className="font-extrabold text-sm text-emerald-400 shrink-0">
                            {match.awayGoals !== null ? match.awayGoals : '-'}
                          </span>
                        </div>
                      </div>

                      <div className="pl-2.5 border-l border-slate-800 flex flex-col items-center justify-center text-emerald-400 shrink-0">
                        <ChevronRight className="w-4 h-4" />
                        <span className="text-[9px] font-bold uppercase mt-0.5">Pizarra</span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}

        {/* ================= PESTAÑA 2: MATCH CENTER & MAPA TÁCTICO ================= */}
        {activeTab === 'match' && (
          <div className="space-y-3.5">
            <div className="bg-gradient-to-b from-[#131C31] to-[#0B1120] border border-slate-800 rounded-2xl p-3.5 text-center relative overflow-hidden">
              <span className="text-[10px] font-semibold text-emerald-400 uppercase tracking-wider">
                {selectedMatch.league} •{' '}
                {selectedMatch.elapsed
                  ? `Minuto ${selectedMatch.elapsed}'`
                  : NOT_STARTED_STATUSES.includes(selectedMatch.status)
                  ? `${selectedMatch.dateLabel || ''} ${selectedMatch.kickoffTime || 'Próximo'}`
                  : `Finalizado ${selectedMatch.dateLabel || ''}`}
              </span>

              <div className="flex items-center justify-between mt-3">
                <div className="flex-1 min-w-0">
                  <div className="w-10 h-10 mx-auto rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-extrabold text-xs text-emerald-400 mb-1">
                    {selectedMatch.homeTeam.substring(0, 3).toUpperCase()}
                  </div>
                  <p className="font-bold text-xs text-white leading-tight truncate px-1">{selectedMatch.homeTeam}</p>
                  <span className="text-[10px] text-slate-400">{selectedMatch.formationHome || 'Sistema base'}</span>
                </div>

                <div className="px-2 shrink-0">
                  <div className="text-2xl font-black tracking-tight text-white">
                    {selectedMatch.homeGoals !== null ? selectedMatch.homeGoals : '-'}{' '}
                    <span className="text-slate-600">-</span>{' '}
                    {selectedMatch.awayGoals !== null ? selectedMatch.awayGoals : '-'}
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="w-10 h-10 mx-auto rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-extrabold text-xs text-sky-400 mb-1">
                    {selectedMatch.awayTeam.substring(0, 3).toUpperCase()}
                  </div>
                  <p className="font-bold text-xs text-white leading-tight truncate px-1">{selectedMatch.awayTeam}</p>
                  <span className="text-[10px] text-slate-400">{selectedMatch.formationAway || 'Sistema base'}</span>
                </div>
              </div>

              <button
                onClick={() =>
                  askTacticalAI(
                    NOT_STARTED_STATUSES.includes(selectedMatch.status)
                      ? `Hazme un informe de scouting previo para el partido ${selectedMatch.homeTeam} vs ${selectedMatch.awayTeam}. Analiza el contexto competitivo, posibles planteamientos tácticos y claves para ganar el partido desde el banquillo.`
                      : `Analiza en profundidad el partido ${selectedMatch.homeTeam} (${selectedMatch.homeGoals}) vs ${selectedMatch.awayTeam} (${selectedMatch.awayGoals}). Interpreta sus estadísticas, las zonas de ataque y dime qué ajustes tácticos fueron o serían decisivos.`,
                    selectedMatch
                  )
                }
                className="mt-3.5 w-full py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-extrabold text-xs rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition active:scale-[0.98]"
              >
                <Brain className="w-4 h-4" />{' '}
                {NOT_STARTED_STATUSES.includes(selectedMatch.status)
                  ? 'Informe Pre-Partido con IA'
                  : 'Diagnóstico Táctico con IA'}
              </button>
            </div>

            {/* Mapa de Calor / Carriles de Influencia Táctica */}
            <div className="bg-[#0F172A] border border-slate-800 rounded-2xl p-3.5">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-orange-400" /> Carriles de Ataque
                </h3>
                <span className="text-[10px] text-slate-400">Territorio: {selectedMatch.zones?.homeTerritorial || 50}%</span>
              </div>

              <div className="relative h-40 rounded-xl bg-emerald-950/60 border-2 border-emerald-700/50 overflow-hidden flex flex-col justify-between p-2">
                <div className="absolute inset-y-0 left-1/2 w-0.5 bg-emerald-600/30" />
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full border border-emerald-600/30" />
                <div className="absolute inset-y-6 left-0 w-8 border-r border-y border-emerald-600/30" />
                <div className="absolute inset-y-6 right-0 w-8 border-l border-y border-emerald-600/30" />

                <div
                  className="absolute top-2 left-1/4 w-28 h-20 rounded-full blur-xl pointer-events-none"
                  style={{
                    background: `radial-gradient(circle, rgba(249,115,22,${
                      (selectedMatch.zones?.left || 35) / 60
                    }) 0%, transparent 70%)`
                  }}
                />
                <div
                  className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-24 rounded-full blur-xl pointer-events-none"
                  style={{
                    background: `radial-gradient(circle, rgba(16,185,129,${
                      (selectedMatch.zones?.center || 30) / 55
                    }) 0%, transparent 70%)`
                  }}
                />
                <div
                  className="absolute bottom-2 right-1/4 w-28 h-20 rounded-full blur-xl pointer-events-none"
                  style={{
                    background: `radial-gradient(circle, rgba(239,68,68,${
                      (selectedMatch.zones?.right || 35) / 60
                    }) 0%, transparent 70%)`
                  }}
                />

                <div className="relative z-10 flex justify-between items-center bg-slate-950/70 backdrop-blur-sm px-2.5 py-1 rounded text-[11px]">
                  <span className="text-slate-400">Carril Izquierdo</span>
                  <span className="font-bold text-orange-400">{selectedMatch.zones?.left || 34}%</span>
                </div>
                <div className="relative z-10 flex justify-between items-center bg-slate-950/70 backdrop-blur-sm px-2.5 py-1 rounded text-[11px]">
                  <span className="text-slate-400">Carril Central (Interior)</span>
                  <span className="font-bold text-emerald-400">{selectedMatch.zones?.center || 33}%</span>
                </div>
                <div className="relative z-10 flex justify-between items-center bg-slate-950/70 backdrop-blur-sm px-2.5 py-1 rounded text-[11px]">
                  <span className="text-slate-400">Carril Derecho</span>
                  <span className="font-bold text-rose-400">{selectedMatch.zones?.right || 33}%</span>
                </div>
              </div>
            </div>

            {/* Estadísticas Avanzadas */}
            <div className="bg-[#0F172A] border border-slate-800 rounded-2xl p-3.5 space-y-3">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Crosshair className="w-3.5 h-3.5 text-sky-400" /> Métricas Técnico-Tácticas
              </h3>

              {selectedMatch.stats.length === 0 ? (
                <p className="text-xs text-slate-400 py-3 text-center">
                  {NOT_STARTED_STATUSES.includes(selectedMatch.status)
                    ? 'Las estadísticas en vivo aparecerán cuando comience el encuentro.'
                    : 'No hay desglose estadístico disponible para esta competición.'}
                </p>
              ) : (
                <div className="space-y-3">
                  {selectedMatch.stats.map((st, i) => {
                    const hNum = parseFloat(String(st.home).replace('%', '')) || 0;
                    const aNum = parseFloat(String(st.away).replace('%', '')) || 0;
                    const total = hNum + aNum || 1;
                    const homePct = Math.round((hNum / total) * 100);

                    return (
                      <div key={i} className="space-y-1">
                        <div className="flex justify-between text-xs font-semibold">
                          <span className="text-emerald-400">{st.home}</span>
                          <span className="text-slate-300 font-medium">{st.type}</span>
                          <span className="text-sky-400">{st.away}</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden flex">
                          <div style={{ width: `${homePct}%` }} className="bg-emerald-500 h-full" />
                          <div style={{ width: `${100 - homePct}%` }} className="bg-sky-500 h-full" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= PESTAÑA 3: COPILOTO IA GLOBAL ================= */}
        {activeTab === 'ai' && (
          <div className="flex flex-col h-[calc(100vh-150px)]">
            <div className="flex gap-1.5 overflow-x-auto pb-2 mb-2">
              {[
                '¿Qué ajustes harías al descanso?',
                'Explícame cómo defender un 1-4-4-2 en rombo',
                'Analiza los partidos de la jornada cargados',
                'Dame una tarea de entrenamiento para presión tras pérdida'
              ].map((quick, idx) => (
                <button
                  key={idx}
                  onClick={() => askTacticalAI(quick, selectedMatch)}
                  className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700/80 rounded-full text-[11px] text-emerald-300 whitespace-nowrap transition"
                >
                  {quick}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {messages.map((msg) => (
                <div key={msg.id} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-emerald-600 text-white rounded-br-sm'
                        : 'bg-[#0F172A] border border-slate-800 text-slate-200 rounded-bl-sm'
                    }`}
                  >
                    {msg.matchContext && (
                      <span className="block text-[10px] font-bold text-emerald-200 mb-1">
                        📍 Contexto: {msg.matchContext}
                      </span>
                    )}
                    {msg.text}

                    {msg.role === 'ai' && msg.id !== 'welcome' && (
                      <button
                        onClick={() => saveAiToNotebook(msg.text)}
                        className="mt-2.5 pt-2 border-t border-slate-800 w-full flex items-center justify-end gap-1 text-[10px] font-semibold text-emerald-400 hover:text-emerald-300"
                      >
                        <BookmarkCheck className="w-3.5 h-3.5" /> Guardar en mi Cuaderno
                      </button>
                    )}
                  </div>
                  <span className="text-[9px] text-slate-500 mt-1 px-1">{msg.timestamp}</span>
                </div>
              ))}

              {isAiThinking && (
                <div className="flex items-center gap-2 text-xs text-emerald-400 bg-slate-900/70 border border-slate-800 rounded-xl px-3 py-2 w-fit">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Analizando pizarra y estadísticas...
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                askTacticalAI(chatInput, selectedMatch);
              }}
              className="mt-2 flex gap-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Pregunta sobre táctica, partidos o curso..."
                className="flex-1 bg-[#0F172A] border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:border-emerald-500 outline-none"
              />
              <button
                type="submit"
                disabled={isAiThinking || !chatInput.trim()}
                className="p-2.5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 rounded-xl transition"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}

        {/* ================= PESTAÑA 4: CUADERNO DE ENTRENADOR ================= */}
        {activeTab === 'notes' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-white">Cuaderno Digital</h2>
                <p className="text-[11px] text-slate-400">Apuntes tácticos y modelos de juego</p>
              </div>
              <button
                onClick={() => setShowNoteForm(!showNoteForm)}
                className="px-2.5 py-1.5 bg-emerald-500 text-slate-950 font-bold rounded-xl text-xs flex items-center gap-1 shrink-0"
              >
                <Plus className="w-4 h-4" /> Apunte
              </button>
            </div>

            {showNoteForm && (
              <form onSubmit={addManualNote} className="bg-[#0F172A] border border-slate-700 rounded-2xl p-3.5 space-y-2.5">
                <input
                  type="text"
                  value={newNoteTitle}
                  onChange={(e) => setNewNoteTitle(e.target.value)}
                  placeholder="Título (ej. Salida de balón contra 2 puntas)"
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                />
                <select
                  value={newNoteCategory}
                  onChange={(e) => setNewNoteCategory(e.target.value as Note['category'])}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 outline-none"
                >
                  <option value="Análisis Partido">Análisis Partido</option>
                  <option value="Metodología / Curso">Metodología / Curso</option>
                  <option value="Modelo de Juego">Modelo de Juego</option>
                </select>
                <textarea
                  rows={4}
                  value={newNoteContent}
                  onChange={(e) => setNewNoteContent(e.target.value)}
                  placeholder="Escribe tus observaciones tácticas..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                />
                <button type="submit" className="w-full py-2 bg-emerald-500 text-slate-950 font-bold rounded-lg text-xs">
                  Guardar en el Cuaderno
                </button>
              </form>
            )}

            <div className="space-y-2.5">
              {notes.map((note) => (
                <div key={note.id} className="bg-[#0F172A] border border-slate-800 rounded-2xl p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400">
                        {note.category}
                      </span>
                      <h3 className="font-bold text-xs text-white mt-1.5">{note.title}</h3>
                    </div>
                    <button
                      onClick={() => setNotes(notes.filter((n) => n.id !== note.id))}
                      className="text-slate-500 hover:text-rose-400 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">{note.content}</p>
                  <span className="block text-[10px] text-slate-500 text-right">{note.date}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* --- BARRA DE NAVEGACIÓN INFERIOR (4 COLUMNAS FIJAS EN VERTICAL) --- */}
  <nav
    style={{
      position: 'fixed',
      bottom: 0,
      left: 0,
      right: 0,
      width: '100%',
      maxWidth: '448px',
      margin: '0 auto',
      display: 'grid',
      gridTemplateColumns: 'repeat(4, 1fr)',
      backgroundColor: '#0B1120',
      borderTop: '1px solid #1e293b',
      padding: '8px 4px 12px 4px',
      zIndex: 50
    }}
  >
    <button
      onClick={() => setActiveTab('live')}
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '2px', background: 'none', border: 'none' }}
      className={activeTab === 'live' ? 'text-emerald-400' : 'text-slate-400'}
    >
      <Activity className="w-4 h-4" />
      <span style={{ fontSize: '10px', fontWeight: 600 }}>Directo</span>
    </button>

    <button
      onClick={() => setActiveTab('match')}
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '2px', background: 'none', border: 'none' }}
      className={activeTab === 'match' ? 'text-emerald-400' : 'text-slate-400'}
    >
      <Crosshair className="w-4 h-4" />
      <span style={{ fontSize: '10px', fontWeight: 600 }}>Pizarra</span>
    </button>

    <button
      onClick={() => setActiveTab('ai')}
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '2px', background: 'none', border: 'none' }}
      className={activeTab === 'ai' ? 'text-emerald-400' : 'text-slate-400'}
    >
      <Brain className="w-4 h-4" />
      <span style={{ fontSize: '10px', fontWeight: 600 }}>Copiloto</span>
    </button>

    <button
      onClick={() => setActiveTab('notes')}
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '2px', background: 'none', border: 'none' }}
      className={activeTab === 'notes' ? 'text-emerald-400' : 'text-slate-400'}
    >
      <BookOpen className="w-4 h-4" />
      <span style={{ fontSize: '10px', fontWeight: 600 }}>Cuaderno</span>
    </button>
  </nav>
    </div>
  );
}