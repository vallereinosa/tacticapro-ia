import React, { useState, useEffect, useRef } from 'react';

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

interface NoteItem {
  id: number;
  title: string;
  tag: string;
  body: string;
  date: string;
}

interface SelectedMatchData {
  fixture: any;
  lineups: any[];
  stats: any[];
  players: any[];
  events: any[];
  standings: any[];
}

const LEAGUE_WEIGHTS: Record<number, number> = {
  2: 1000,   // UEFA Champions League
  3: 950,    // UEFA Europa League
  848: 900,  // UEFA Conference League
  1: 990,    // Mundial
  4: 980,    // Eurocopa
  5: 920,    // UEFA Nations League
  140: 890,  // LaLiga
  39: 885,   // Premier League
  135: 880,  // Serie A
  78: 875,   // Bundesliga
  61: 870,   // Ligue 1
  143: 840,  // Copa del Rey
  45: 830,   // FA Cup
  137: 825,  // Coppa Italia
  141: 750,  // Segunda División
  40: 740,   // Championship
  94: 730,   // Primeira Liga
  88: 725,   // Eredivisie
  253: 700,  // MLS
  71: 710,   // Brasileirão
  128: 705   // Liga Profesional Argentina
};

const YOUTH_REGEX = /\b(U17|U18|U19|U20|U21|U23|Youth|Primavera|Sub-19|Sub-21|Reserve|Reserves|II|B)\b/i;

function formatDateOffset(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().split('T')[0];
}

export default function App() {
  const [geminiKey, setGeminiKey] = useState<string>(() => localStorage.getItem('tp_gemini_key') || '');
  const [footballKey, setFootballKey] = useState<string>(() => localStorage.getItem('tp_football_key') || '');
  const [showSettings, setShowSettings] = useState<boolean>(!localStorage.getItem('tp_football_key'));

  const [activeTab, setActiveTab] = useState<'partidos' | 'pizarra' | 'detalles' | 'copiloto' | 'cuaderno'>('partidos');

  const [selectedDate, setSelectedDate] = useState<string>(() => formatDateOffset(0));
  const [quickFilter, setQuickFilter] = useState<'LIVE' | 'YESTERDAY' | 'TODAY' | 'TOMORROW' | 'CUSTOM'>('TODAY');
  const [fixtures, setFixtures] = useState<any[]>([]);
  const [loadingFixtures, setLoadingFixtures] = useState<boolean>(false);
  const [fixturesError, setFixturesError] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'PRO' | 'TOP_LEAGUES' | 'YOUTH'>('ALL');

  const [selectedMatch, setSelectedMatch] = useState<SelectedMatchData | null>(null);
  const [loadingMatch, setLoadingMatch] = useState<boolean>(false);
  const [pizarraSubtab, setPizarraSubtab] = useState<'lineups' | 'heatmap' | 'stats'>('lineups');
  const [heatmapTeam, setHeatmapTeam] = useState<'home' | 'away'>('home');
  const teamHeatmapCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [selectedPlayer, setSelectedPlayer] = useState<{
    id: number;
    name: string;
    pos: string;
    grid: string;
    isHome: boolean;
    telemetry: any;
  } | null>(null);
  const playerHeatmapCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [aiMode, setAiMode] = useState<'MATCH' | 'GENERAL'>('MATCH');
  const [chatHistoryMatch, setChatHistoryMatch] = useState<ChatMessage[]>([]);
  const [chatHistoryGeneral, setChatHistoryGeneral] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState<string>('');
  const [sendingAi, setSendingAi] = useState<boolean>(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const [notes, setNotes] = useState<NoteItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('tp_notes') || '[]');
    } catch {
      return [];
    }
  });
  const [noteTitle, setNoteTitle] = useState<string>('');
  const [noteTag, setNoteTag] = useState<string>('Análisis de Partido');
  const [noteBody, setNoteBody] = useState<string>('');

  const apiFootballGet = async (endpoint: string) => {
    if (!footballKey) throw new Error('Falta la clave de API-Football');
    const res = await fetch(`https://v3.football.api-sports.io/${endpoint}`, {
      headers: { 'x-apisports-key': footballKey }
    });
    const data = await res.json();
    if (data.errors && Object.keys(data.errors).length > 0) {
      throw new Error(Object.values(data.errors).join(', '));
    }
    return data.response || [];
  };

  const computeMatchImportance = (match: any): number => {
    const leagueId = match.league?.id;
    const leagueName = match.league?.name || '';
    const homeName = match.teams?.home?.name || '';
    const awayName = match.teams?.away?.name || '';

    if (YOUTH_REGEX.test(leagueName) || YOUTH_REGEX.test(homeName) || YOUTH_REGEX.test(awayName)) {
      return -500;
    }

    let score = LEAGUE_WEIGHTS[leagueId] || 100;
    const liveStatuses = ['1H', '2H', 'HT', 'ET', 'P'];
    if (liveStatuses.includes(match.fixture?.status?.short)) {
      score += 150;
    }
    return score;
  };

  const loadFixturesByDate = async (dateStr: string) => {
    if (!footballKey) return;
    setLoadingFixtures(true);
    setFixturesError('');
    try {
      const raw = await apiFootballGet(`fixtures?date=${dateStr}&timezone=Europe/Madrid`);
      const sorted = [...raw].sort((a, b) => computeMatchImportance(b) - computeMatchImportance(a));
      setFixtures(sorted);
    } catch (err: any) {
      setFixturesError(err.message || 'Error al cargar partidos');
    } finally {
      setLoadingFixtures(false);
    }
  };

  const loadLiveFixtures = async () => {
    if (!footballKey) return;
    setQuickFilter('LIVE');
    setLoadingFixtures(true);
    setFixturesError('');
    try {
      const raw = await apiFootballGet(`fixtures?live=all&timezone=Europe/Madrid`);
      const sorted = [...raw].sort((a, b) => computeMatchImportance(b) - computeMatchImportance(a));
      setFixtures(sorted);
    } catch (err: any) {
      setFixturesError(err.message || 'Error al cargar partidos en vivo');
    } finally {
      setLoadingFixtures(false);
    }
  };

  useEffect(() => {
    if (footballKey) loadFixturesByDate(selectedDate);
  }, []);

  const handleSaveApiKeys = () => {
    localStorage.setItem('tp_gemini_key', geminiKey.trim());
    localStorage.setItem('tp_football_key', footballKey.trim());
    setShowSettings(false);
    if (footballKey.trim()) loadFixturesByDate(selectedDate);
  };

  const handleQuickDate = (offset: number, label: 'YESTERDAY' | 'TODAY' | 'TOMORROW') => {
    const dateStr = formatDateOffset(offset);
    setSelectedDate(dateStr);
    setQuickFilter(label);
    loadFixturesByDate(dateStr);
  };

  const openMatchWorkspace = async (fixtureId: number) => {
    setActiveTab('pizarra');
    setLoadingMatch(true);
    try {
      const [fixtureArr, lineups, stats, players, events] = await Promise.all([
        apiFootballGet(`fixtures?id=${fixtureId}`),
        apiFootballGet(`fixtures/lineups?fixture=${fixtureId}`),
        apiFootballGet(`fixtures/statistics?fixture=${fixtureId}`),
        apiFootballGet(`fixtures/players?fixture=${fixtureId}`),
        apiFootballGet(`fixtures/events?fixture=${fixtureId}`)
      ]);

      const fixture = fixtureArr[0];
      if (!fixture) return;

      let standings: any[] = [];
      try {
        const stRes = await apiFootballGet(`standings?league=${fixture.league.id}&season=${fixture.league.season}`);
        standings = stRes[0]?.league?.standings?.[0] || [];
      } catch {}

      setSelectedMatch({ fixture, lineups, stats, players, events, standings });
      setChatHistoryMatch([]);
    } catch (err: any) {
      alert(`Error cargando datos del partido: ${err.message}`);
    } finally {
      setLoadingMatch(false);
    }
  };

  const findPlayerTelemetry = (playerId: number) => {
    if (!selectedMatch?.players) return null;
    for (const teamBlock of selectedMatch.players) {
      const found = teamBlock.players.find((p: any) => p.player.id === playerId);
      if (found) return found;
    }
    return null;
  };

  useEffect(() => {
    if (pizarraSubtab !== 'heatmap' || !selectedMatch || !teamHeatmapCanvasRef.current) return;
    const idx = heatmapTeam === 'home' ? 0 : 1;
    const teamStats = selectedMatch.stats[idx]?.statistics || [];

    const getStatVal = (name: string) => {
      const item = teamStats.find((s: any) => s.type === name);
      if (!item || item.value === null) return 0;
      return parseInt(String(item.value).replace('%', ''), 10) || 0;
    };

    const possession = getStatVal('Ball Possession') || 50;
    const shotsInside = getStatVal('Shots insidebox') || 4;
    const shotsOutside = getStatVal('Shots outsidebox') || 3;

    const canvas = teamHeatmapCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = 300;
    canvas.height = 420;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const zones = [
      { x: 150, y: 310, r: 75, intensity: possession / 100 },
      { x: 75, y: 190, r: 65, intensity: 0.65 },
      { x: 225, y: 190, r: 65, intensity: 0.65 },
      { x: 150, y: 150, r: 70, intensity: Math.min(1, shotsOutside / 8) },
      { x: 150, y: 75, r: 68, intensity: Math.min(1, shotsInside / 10) }
    ];

    zones.forEach((z) => {
      const grad = ctx.createRadialGradient(z.x, z.y, 5, z.x, z.y, z.r);
      grad.addColorStop(0, `rgba(239, 68, 68, ${0.35 + z.intensity * 0.45})`);
      grad.addColorStop(0.55, `rgba(251, 191, 36, ${0.25 + z.intensity * 0.25})`);
      grad.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
      ctx.fill();
    });
  }, [pizarraSubtab, heatmapTeam, selectedMatch]);

  useEffect(() => {
    if (!selectedPlayer || !playerHeatmapCanvasRef.current) return;
    const canvas = playerHeatmapCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = 300;
    canvas.height = 180;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const st = selectedPlayer.telemetry?.statistics?.[0] || {};
    const [r, c] = (selectedPlayer.grid || '3:2').split(':').map(Number);
    const baseX = Math.min(275, Math.max(25, ((r - 1) / 4) * 240 + 30));
    const baseY = Math.min(155, Math.max(25, ((c - 1) / 4) * 130 + 25));
    const activity = Math.min(18, Math.max(5, Math.round(((st.passes?.total || 20) + (st.duels?.total || 5)) / 5)));

    for (let i = 0; i < activity; i++) {
      const offsetX = Math.sin(i * 1.9 + r) * 38;
      const offsetY = Math.cos(i * 2.3 + c) * 26;
      const x = Math.min(285, Math.max(15, baseX + offsetX));
      const y = Math.min(165, Math.max(15, baseY + offsetY));
      const radius = 26 + (i % 3) * 8;

      const grad = ctx.createRadialGradient(x, y, 2, x, y, radius);
      grad.addColorStop(0, 'rgba(239, 68, 68, 0.55)');
      grad.addColorStop(0.5, 'rgba(245, 158, 11, 0.30)');
      grad.addColorStop(1, 'rgba(16, 185, 129, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [selectedPlayer]);

  const buildStrictMatchSystemPrompt = (): string => {
    if (!selectedMatch) return '';
    const { fixture, lineups, stats, events } = selectedMatch;
    const compactPayload = {
      fixture_id: fixture.fixture.id,
      competicion: fixture.league.name,
      pais: fixture.league.country,
      ronda: fixture.league.round,
      fecha: fixture.fixture.date,
      estado: fixture.fixture.status.long,
      marcador_oficial: `${fixture.teams.home.name} ${fixture.goals.home} - ${fixture.goals.away} ${fixture.teams.away.name}`,
      alineaciones: lineups.map((l: any) => ({
        equipo: l.team.name,
        formacion: l.formation,
        titulares: (l.startXI || []).map((p: any) => `${p.player.number} ${p.player.name} (${p.player.pos})`)
      })),
      eventos: (events || []).map((e: any) => `${e.time.elapsed}' ${e.team.name}: ${e.type} - ${e.player.name} (${e.detail})`),
      estadisticas: (stats || []).map((s: any) => ({
        equipo: s.team.name,
        datos: (s.statistics || []).reduce((acc: any, cur: any) => ({ ...acc, [cur.type]: cur.value }), {})
      }))
    };

    return `Eres un analista táctico profesional con licencia UEFA Pro.
REGLAS INQUEBRANTABLES:
1. Analiza EXCLUSIVAMENTE el partido contenido en el siguiente JSON oficial de API-Football.
2. Está TERMINANTEMENTE PROHIBIDO mencionar, comparar o mezclar partidos de categorías inferiores (UEFA Youth League, Sub-19, filiales) o encuentros de otras jornadas.
3. Respeta al 100% el marcador, competición, alineaciones y estadísticas reales del JSON adjunto.

DATOS OFICIALES DEL PARTIDO:
${JSON.stringify(compactPayload)}`;
  };

  const sendAiMessage = async (overrideText?: string) => {
    const text = (overrideText ?? chatInput).trim();
    if (!text || sendingAi) return;

    if (!geminiKey) {
      alert('Configura primero tu clave de Gemini en el icono ⚙️ arriba a la derecha.');
      return;
    }

    if (aiMode === 'MATCH' && !selectedMatch) {
      alert('Selecciona primero un partido en la pestaña Partidos.');
      return;
    }

    if (!overrideText) setChatInput('');
    const currentHistory = aiMode === 'MATCH' ? chatHistoryMatch : chatHistoryGeneral;
    const updatedHistory: ChatMessage[] = [...currentHistory, { role: 'user', text }];

    if (aiMode === 'MATCH') setChatHistoryMatch(updatedHistory);
    else setChatHistoryGeneral(updatedHistory);

    setSendingAi(true);
    try {
      const systemInstruction =
        aiMode === 'MATCH'
          ? buildStrictMatchSystemPrompt()
          : 'Eres un entrenador y director metodológico con licencia UEFA Pro. Responde con rigor táctico, claridad estructural y enfoque práctico sobre sistemas de juego, fases del juego, microciclos y ajustes de pizarra.';

      const contents = updatedHistory.map((m) => ({
        role: m.role,
        parts: [{ text: m.text }]
      }));

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents
          })
        }
      );

      const data = await res.json();
      const reply = data.candidates?.[0]?.content?.parts?.[0]?.text || 'No se recibió respuesta del modelo.';
      const withReply: ChatMessage[] = [...updatedHistory, { role: 'model', text: reply }];

      if (aiMode === 'MATCH') setChatHistoryMatch(withReply);
      else setChatHistoryGeneral(withReply);
    } catch (err: any) {
      const withErr: ChatMessage[] = [...updatedHistory, { role: 'model', text: `Error de conexión: ${err.message}` }];
      if (aiMode === 'MATCH') setChatHistoryMatch(withErr);
      else setChatHistoryGeneral(withErr);
    } finally {
      setSendingAi(false);
    }
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistoryMatch, chatHistoryGeneral, aiMode]);

  const saveManualNote = () => {
    if (!noteTitle.trim() || !noteBody.trim()) return;
    const updated = [
      { id: Date.now(), title: noteTitle.trim(), tag: noteTag, body: noteBody.trim(), date: new Date().toLocaleDateString('es-ES') },
      ...notes
    ];
    setNotes(updated);
    localStorage.setItem('tp_notes', JSON.stringify(updated));
    setNoteTitle('');
    setNoteBody('');
  };

  const saveAiReplyToNotebook = (replyText: string) => {
    const title =
      aiMode === 'MATCH' && selectedMatch
        ? `Análisis: ${selectedMatch.fixture.teams.home.name} vs ${selectedMatch.fixture.teams.away.name}`
        : 'Apunte Metodológico IA';
    const updated = [
      { id: Date.now(), title, tag: aiMode === 'MATCH' ? 'Análisis de Partido' : 'Metodología / UEFA', body: replyText, date: new Date().toLocaleDateString('es-ES') },
      ...notes
    ];
    setNotes(updated);
    localStorage.setItem('tp_notes', JSON.stringify(updated));
    alert('Guardado en tu Cuaderno Digital');
  };

  const deleteNote = (id: number) => {
    const updated = notes.filter((n) => n.id !== id);
    setNotes(updated);
    localStorage.setItem('tp_notes', JSON.stringify(updated));
  };

  const filteredFixtures = fixtures.filter((m) => {
    const isYouth =
      YOUTH_REGEX.test(m.league?.name || '') ||
      YOUTH_REGEX.test(m.teams?.home?.name || '') ||
      YOUTH_REGEX.test(m.teams?.away?.name || '');

    if (categoryFilter === 'PRO' && isYouth) return false;
    if (categoryFilter === 'YOUTH' && !isYouth) return false;
    if (categoryFilter === 'TOP_LEAGUES' && !LEAGUE_WEIGHTS[m.league?.id]) return false;

    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      m.teams?.home?.name?.toLowerCase().includes(q) ||
      m.teams?.away?.name?.toLowerCase().includes(q) ||
      m.league?.name?.toLowerCase().includes(q) ||
      m.league?.country?.toLowerCase().includes(q)
    );
  });

  const activeChatHistory = aiMode === 'MATCH' ? chatHistoryMatch : chatHistoryGeneral;

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 pb-24 select-none font-sans">
      {/* HEADER */}
      <header className="sticky top-0 z-30 bg-[#090d16]/95 backdrop-blur border-b border-slate-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-bold text-sm">
            ⚽
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="font-bold text-base tracking-tight text-white">
                TACTICA <span className="text-emerald-400">PRO</span>
              </h1>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                UEFA AI
              </span>
            </div>
            <p className="text-[11px] text-slate-400">Centro de Análisis & Metodología</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => (activeTab === 'partidos' ? loadFixturesByDate(selectedDate) : selectedMatch && openMatchWorkspace(selectedMatch.fixture.id))}
            className="p-2 rounded-lg bg-slate-800/80 text-slate-300 active:scale-95"
          >
            ↻
          </button>
          <button onClick={() => setShowSettings(true)} className="p-2 rounded-lg bg-slate-800/80 text-slate-300 active:scale-95">
            ⚙️
          </button>
        </div>
      </header>

      {/* MODAL SETTINGS */}
      {showSettings && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#111827] border border-slate-800 w-full max-w-md rounded-2xl p-5 space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-white text-sm">Configuración de Motores API</h2>
              <button onClick={() => setShowSettings(false)} className="text-slate-400 text-xs px-2 py-1">
                Cerrar ✕
              </button>
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">1. Clave IA Gemini (Google AI Studio)</label>
              <input
                type="password"
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
                placeholder="AIzaSy..."
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">2. Clave API-Football (API-Sports Direct)</label>
              <input
                type="password"
                value={footballKey}
                onChange={(e) => setFootballKey(e.target.value)}
                placeholder="Tu API Key..."
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
              />
            </div>
            <button onClick={handleSaveApiKeys} className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm">
              Guardar y Sincronizar
            </button>
          </div>
        </div>
      )}

      {/* VISTA 1: PARTIDOS */}
      {activeTab === 'partidos' && (
        <main className="p-4 space-y-3.5">
          <div className="bg-[#111827] border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
              <span className="text-xs font-medium text-slate-300">
                {loadingFixtures ? 'Cargando jornada...' : `${filteredFixtures.length} partidos ordenados`}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-400">Fecha:</span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  setQuickFilter('CUSTOM');
                  loadFixturesByDate(e.target.value);
                }}
                className="bg-slate-900 border border-slate-700 text-emerald-400 text-xs font-bold rounded-lg px-2.5 py-1.5 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 text-xs font-semibold">
            <button
              onClick={loadLiveFixtures}
              className={`py-2 rounded-xl flex items-center justify-center gap-1.5 ${
                quickFilter === 'LIVE' ? 'bg-rose-500 text-white font-bold' : 'bg-[#111827] border border-slate-800 text-rose-400'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-current animate-pulse" /> Vivo
            </button>
            <button
              onClick={() => handleQuickDate(-1, 'YESTERDAY')}
              className={`py-2 rounded-xl ${
                quickFilter === 'YESTERDAY' ? 'bg-emerald-500 text-slate-950 font-bold' : 'bg-[#111827] border border-slate-800 text-slate-300'
              }`}
            >
              Ayer
            </button>
            <button
              onClick={() => handleQuickDate(0, 'TODAY')}
              className={`py-2 rounded-xl ${
                quickFilter === 'TODAY' ? 'bg-emerald-500 text-slate-950 font-bold' : 'bg-[#111827] border border-slate-800 text-slate-300'
              }`}
            >
              Hoy
            </button>
            <button
              onClick={() => handleQuickDate(1, 'TOMORROW')}
              className={`py-2 rounded-xl ${
                quickFilter === 'TOMORROW' ? 'bg-emerald-500 text-slate-950 font-bold' : 'bg-[#111827] border border-slate-800 text-slate-300'
              }`}
            >
              Mañana
            </button>
          </div>

          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar equipo, competición o país..."
              className="w-full bg-[#111827] border border-slate-800 rounded-xl pl-9 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
            <span className="absolute left-3 top-2.5 text-slate-500 text-sm">🔍</span>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1 text-xs font-semibold">
            {[
              { id: 'ALL', label: 'Todos (Orden Top)' },
              { id: 'PRO', label: 'Solo Primeros Equipos' },
              { id: 'TOP_LEAGUES', label: 'Top Ligas & UEFA' },
              { id: 'YOUTH', label: 'Cantera / Sub-19' }
            ].map((cat) => (
              <button
                key={cat.id}
                onClick={() => setCategoryFilter(cat.id as any)}
                className={`px-3 py-1.5 rounded-lg shrink-0 ${
                  categoryFilter === cat.id ? 'bg-emerald-500 text-slate-950' : 'bg-[#111827] border border-slate-800 text-slate-300'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {fixturesError && <div className="bg-[#111827] border border-rose-500/40 rounded-xl p-4 text-xs text-rose-400">{fixturesError}</div>}

          <div className="space-y-2.5">
            {!loadingFixtures && filteredFixtures.length === 0 && (
              <div className="bg-[#111827] border border-slate-800 rounded-xl p-6 text-center text-xs text-slate-400">
                No hay partidos disponibles para esta fecha o filtro.
              </div>
            )}

            {filteredFixtures.map((m) => {
              const isLive = ['1H', '2H', 'HT', 'ET', 'P'].includes(m.fixture.status.short);
              return (
                <div
                  key={m.fixture.id}
                  onClick={() => openMatchWorkspace(m.fixture.id)}
                  className="bg-[#111827] border border-slate-800 hover:border-emerald-500/50 rounded-2xl p-3.5 transition cursor-pointer active:scale-[0.99]"
                >
                  <div className="flex justify-between items-center text-[11px] mb-2">
                    <div className="flex items-center gap-1.5 truncate max-w-[75%]">
                      <img src={m.league.logo} alt="" className="w-4 h-4 object-contain" />
                      <span className="font-bold text-emerald-400 truncate">{m.league.name}</span>
                      <span className="text-slate-500">· {m.league.country}</span>
                    </div>
                    <div>
                      {isLive ? (
                        <span className="text-rose-400 font-bold animate-pulse">{m.fixture.status.elapsed}&apos;</span>
                      ) : m.fixture.status.short === 'NS' ? (
                        <span className="text-slate-300">
                          {new Date(m.fixture.date).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      ) : (
                        <span className="text-slate-400">{m.fixture.status.short}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="space-y-1.5 flex-1 pr-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <img src={m.teams.home.logo} alt="" className="w-5 h-5 object-contain" />
                          <span className="text-sm font-semibold text-white">{m.teams.home.name}</span>
                        </div>
                        <span className="text-sm font-black text-white">{m.goals.home ?? '-'}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <img src={m.teams.away.logo} alt="" className="w-5 h-5 object-contain" />
                          <span className="text-sm font-semibold text-white">{m.teams.away.name}</span>
                        </div>
                        <span className="text-sm font-black text-white">{m.goals.away ?? '-'}</span>
                      </div>
                    </div>
                    <div className="pl-3 border-l border-slate-800 text-emerald-400 text-xs font-bold flex flex-col items-center">
                      <span>PIZARRA</span>
                      <span className="text-base">›</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </main>
      )}

      {/* VISTA 2: PIZARRA SOFASCORE */}
      {activeTab === 'pizarra' && (
        <main className="p-4 space-y-4">
          {loadingMatch ? (
            <div className="bg-[#111827] border border-slate-800 rounded-2xl p-8 text-center text-xs text-emerald-400 font-bold">
              Descargando alineaciones, estadísticas y telemetría...
            </div>
          ) : !selectedMatch ? (
            <div className="bg-[#111827] border border-slate-800 rounded-2xl p-8 text-center space-y-2">
              <p className="text-slate-300 font-semibold text-sm">Ningún partido cargado en la pizarra</p>
              <p className="text-slate-400 text-xs">Selecciona un encuentro en Partidos para abrir alineaciones y mapas de calor.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-[#111827] border border-slate-800 rounded-2xl p-4 text-center space-y-3">
                <div className="flex justify-between items-center text-[11px] font-bold text-emerald-400 uppercase tracking-wider">
                  <span className="truncate max-w-[70%] text-left">
                    {selectedMatch.fixture.league.name} · {selectedMatch.fixture.league.round}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200">{selectedMatch.fixture.fixture.status.long}</span>
                </div>
                <div className="flex items-center justify-around">
                  <div className="w-1/3 text-center">
                    <img src={selectedMatch.fixture.teams.home.logo} alt="" className="w-11 h-11 mx-auto mb-1.5 object-contain" />
                    <p className="font-bold text-xs sm:text-sm truncate">{selectedMatch.fixture.teams.home.name}</p>
                    <p className="text-[11px] text-emerald-400 font-mono mt-0.5">{selectedMatch.lineups[0]?.formation || '-'}</p>
                  </div>
                  <div className="text-3xl font-black tracking-tight text-white">
                    {selectedMatch.fixture.goals.home ?? 0} - {selectedMatch.fixture.goals.away ?? 0}
                  </div>
                  <div className="w-1/3 text-center">
                    <img src={selectedMatch.fixture.teams.away.logo} alt="" className="w-11 h-11 mx-auto mb-1.5 object-contain" />
                    <p className="font-bold text-xs sm:text-sm truncate">{selectedMatch.fixture.teams.away.name}</p>
                    <p className="text-[11px] text-emerald-400 font-mono mt-0.5">{selectedMatch.lineups[1]?.formation || '-'}</p>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setActiveTab('copiloto');
                    setAiMode('MATCH');
                  }}
                  className="w-full py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-bold text-xs flex items-center justify-center gap-2"
                >
                  ✨ Analizar este partido con IA (Contexto Blindado)
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs font-bold">
                {[
                  { id: 'lineups', label: 'Alineaciones' },
                  { id: 'heatmap', label: 'Mapa Calor' },
                  { id: 'stats', label: 'Estadísticas' }
                ].map((sub) => (
                  <button
                    key={sub.id}
                    onClick={() => setPizarraSubtab(sub.id as any)}
                    className={`py-2 rounded-xl ${
                      pizarraSubtab === sub.id ? 'bg-emerald-500 text-slate-950' : 'bg-[#111827] border border-slate-800 text-slate-300'
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>

              {/* SUBTAB ALINEACIONES */}
              {pizarraSubtab === 'lineups' && (
                <div className="space-y-2">
                  <p className="text-[11px] text-slate-400 text-center">Toca cualquier dorsal para abrir su ficha y mapa de calor individual</p>
                  <div
                    className="rounded-2xl h-[560px] w-full overflow-hidden relative border-2 border-white/20"
                    style={{ background: 'linear-gradient(180deg, #064e3b 0%, #065f46 50%, #064e3b 100%)' }}
                  >
                    <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-35" viewBox="0 0 100 150" preserveAspectRatio="none">
                      <rect x="2" y="2" width="96" height="146" fill="none" stroke="white" strokeWidth="0.6" />
                      <line x1="2" y1="75" x2="98" y2="75" stroke="white" strokeWidth="0.6" />
                      <circle cx="50" cy="75" r="12" fill="none" stroke="white" strokeWidth="0.6" />
                      <rect x="22" y="2" width="56" height="22" fill="none" stroke="white" strokeWidth="0.6" />
                      <rect x="22" y="126" width="56" height="22" fill="none" stroke="white" strokeWidth="0.6" />
                    </svg>

                    {selectedMatch.lineups.length < 2 ? (
                      <div className="flex items-center justify-center h-full text-xs text-slate-200 px-6 text-center">
                        Alineaciones oficiales aún no disponibles para este encuentro.
                      </div>
                    ) : (
                      <div className="relative w-full h-full z-10">
                        {selectedMatch.lineups.map((teamLineup: any, teamIdx: number) => {
                          const isHome = teamIdx === 0;
                          const rows: Record<number, any[]> = {};
                          (teamLineup.startXI || []).forEach((item: any) => {
                            const [r, c] = (item.player.grid || '1:1').split(':').map(Number);
                            if (!rows[r]) rows[r] = [];
                            rows[r].push({ ...item.player, col: c || 1 });
                          });

                          const rowKeys = Object.keys(rows)
                            .map(Number)
                            .sort((a, b) => a - b);
                          const totalRows = rowKeys.length || 4;

                          return rowKeys.map((rKey, rIdx) => {
                            const rowPlayers = rows[rKey].sort((a, b) => a.col - b.col);
                            const progress = totalRows > 1 ? rIdx / (totalRows - 1) : 0;
                            const topPct = isHome ? 6 + progress * 39 : 92 - progress * 39;

                            return rowPlayers.map((p, pIdx) => {
                              const leftPct = ((pIdx + 1) / (rowPlayers.length + 1)) * 100;
                              const telemetry = findPlayerTelemetry(p.id);
                              const rating = telemetry?.statistics?.[0]?.games?.rating;

                              return (
                                <button
                                  key={`${teamIdx}-${p.id}`}
                                  onClick={() =>
                                    setSelectedPlayer({
                                      id: p.id,
                                      name: p.name,
                                      pos: p.pos,
                                      grid: p.grid || '3:2',
                                      isHome,
                                      telemetry
                                    })
                                  }
                                  style={{ top: `${topPct}%`, left: `${leftPct}%` }}
                                  className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center active:scale-110 transition"
                                >
                                  <div
                                    className={`relative w-8 h-8 rounded-full border-2 flex items-center justify-center font-black text-xs shadow-lg ${
                                      isHome ? 'bg-slate-950 border-emerald-400 text-white' : 'bg-white border-sky-500 text-slate-950'
                                    }`}
                                  >
                                    {p.number || '-'}
                                    {rating && (
                                      <span
                                        className={`absolute -top-1.5 -right-2.5 text-[9px] font-black px-1 rounded ${
                                          Number(rating) >= 7.5 ? 'bg-emerald-400 text-slate-950' : 'bg-amber-400 text-slate-950'
                                        }`}
                                      >
                                        {Number(rating).toFixed(1)}
                                      </span>
                                    )}
                                  </div>
                                  <span className="mt-0.5 px-1.5 rounded bg-black/75 text-[10px] font-semibold text-white max-w-[74px] truncate">
                                    {p.name.split(' ').pop()}
                                  </span>
                                </button>
                              );
                            });
                          });
                        })}
                      </div>
                    )}
                  </div>

                  {/* BANQUILLOS */}
                  {selectedMatch.lineups.length >= 2 && (
                    <div className="grid grid-cols-2 gap-2 pt-2">
                      {[0, 1].map((idx) => (
                        <div key={idx} className="bg-[#111827] border border-slate-800 rounded-xl p-3">
                          <p className={`text-[11px] font-bold mb-2 ${idx === 0 ? 'text-emerald-400' : 'text-sky-400'}`}>
                            Suplentes {idx === 0 ? 'Local' : 'Visitante'}
                          </p>
                          <div className="space-y-1.5 text-xs">
                            {(selectedMatch.lineups[idx].substitutes || []).map((s: any) => (
                              <div
                                key={s.player.id}
                                onClick={() =>
                                  setSelectedPlayer({
                                    id: s.player.id,
                                    name: s.player.name,
                                    pos: s.player.pos,
                                    grid: '3:3',
                                    isHome: idx === 0,
                                    telemetry: findPlayerTelemetry(s.player.id)
                                  })
                                }
                                className="flex justify-between items-center py-1 border-b border-slate-800/60 cursor-pointer hover:text-emerald-400"
                              >
                                <span className="truncate">
                                  <strong className="text-slate-400 mr-1">{s.player.number || '-'}</strong>
                                  {s.player.name}
                                </span>
                                <span className="text-[10px] text-slate-500">{s.player.pos}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* SUBTAB MAPA CALOR */}
              {pizarraSubtab === 'heatmap' && (
                <div className="bg-[#111827] border border-slate-800 rounded-2xl p-4 space-y-3">
                  <div className="flex justify-between items-center">
                    <h3 className="text-xs font-bold uppercase text-slate-300">Mapa de Calor Colectivo</h3>
                    <select
                      value={heatmapTeam}
                      onChange={(e) => setHeatmapTeam(e.target.value as any)}
                      className="bg-slate-900 border border-slate-700 text-xs rounded-lg px-2.5 py-1 text-emerald-400 font-semibold"
                    >
                      <option value="home">{selectedMatch.fixture.teams.home.name}</option>
                      <option value="away">{selectedMatch.fixture.teams.away.name}</option>
                    </select>
                  </div>
                  <div
                    className="rounded-xl h-80 relative overflow-hidden border-2 border-white/20"
                    style={{ background: 'linear-gradient(180deg, #064e3b 0%, #065f46 50%, #064e3b 100%)' }}
                  >
                    <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-35" viewBox="0 0 100 150" preserveAspectRatio="none">
                      <rect x="2" y="2" width="96" height="146" fill="none" stroke="white" strokeWidth="0.7" />
                      <line x1="2" y1="75" x2="98" y2="75" stroke="white" strokeWidth="0.7" />
                      <circle cx="50" cy="75" r="12" fill="none" stroke="white" strokeWidth="0.7" />
                    </svg>
                    <canvas ref={teamHeatmapCanvasRef} className="w-full h-full relative z-10" />
                  </div>
                </div>
              )}

              {/* SUBTAB ESTADÍSTICAS */}
              {pizarraSubtab === 'stats' && (
                <div className="bg-[#111827] border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
                  {selectedMatch.stats.length < 2 ? (
                    <p className="text-slate-400 text-center py-4">Sin desglose estadístico disponible.</p>
                  ) : (
                    selectedMatch.stats[0].statistics.map((hs: any, i: number) => {
                      const as = selectedMatch.stats[1].statistics[i];
                      const hVal = hs.value ?? 0;
                      const aVal = as?.value ?? 0;
                      const hNum = parseFloat(String(hVal).replace('%', '')) || 0;
                      const aNum = parseFloat(String(aVal).replace('%', '')) || 0;
                      const total = hNum + aNum || 1;
                      const hPct = Math.round((hNum / total) * 100);

                      return (
                        <div key={hs.type} className="space-y-1">
                          <div className="flex justify-between font-semibold">
                            <span className="text-emerald-400">{hVal}</span>
                            <span className="text-slate-300">{hs.type}</span>
                            <span className="text-sky-400">{aVal}</span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden flex">
                            <div style={{ width: `${hPct}%` }} className="bg-emerald-500 h-full" />
                            <div style={{ width: `${100 - hPct}%` }} className="bg-sky-500 h-full" />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}
        </main>
      )}

      {/* VISTA 3: EVENTOS Y CLASIFICACIÓN */}
      {activeTab === 'detalles' && (
        <main className="p-4 space-y-4">
          {!selectedMatch ? (
            <div className="bg-[#111827] border border-slate-800 rounded-2xl p-8 text-center space-y-2">
              <p className="text-slate-300 font-semibold text-sm">Selecciona un partido primero</p>
              <p className="text-slate-400 text-xs">Aquí verás los eventos minuto a minuto y la tabla de clasificación.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-[#111827] border border-slate-800 rounded-2xl p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase text-emerald-400 tracking-wider">Cronología del Encuentro</h3>
                {selectedMatch.events.length === 0 ? (
                  <p className="text-xs text-slate-400">No hay eventos registrados todavía.</p>
                ) : (
                  selectedMatch.events.map((e: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between py-2 border-b border-slate-800/70 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-emerald-400 font-mono font-bold">{e.time.elapsed}&apos;</span>
                        <span className="font-bold text-white">
                          {e.type === 'Goal' ? '⚽' : e.type === 'Card' ? '🟨' : '🔄'} {e.player.name}
                        </span>
                        <span className="text-slate-400 text-[11px]">({e.detail})</span>
                      </div>
                      <span className="text-[11px] text-slate-400">{e.team.name}</span>
                    </div>
                  ))
                )}
              </div>

              <div className="bg-[#111827] border border-slate-800 rounded-2xl p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase text-emerald-400 tracking-wider">Clasificación de la Competición</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="text-slate-400 border-b border-slate-800">
                      <tr>
                        <th className="py-2">#</th>
                        <th className="py-2">Equipo</th>
                        <th className="py-2 text-center">PJ</th>
                        <th className="py-2 text-center">DG</th>
                        <th className="py-2 text-center font-bold text-white">PTS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {selectedMatch.standings.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-4 text-center text-slate-400">
                            Clasificación no disponible para eliminatorias.
                          </td>
                        </tr>
                      ) : (
                        selectedMatch.standings.map((row: any) => {
                          const isCurrent =
                            row.team.id === selectedMatch.fixture.teams.home.id || row.team.id === selectedMatch.fixture.teams.away.id;
                          return (
                            <tr key={row.team.id} className={isCurrent ? 'bg-emerald-500/15 font-bold text-white' : 'text-slate-300'}>
                              <td className="py-2">{row.rank}</td>
                              <td className="py-2 flex items-center gap-1.5">
                                <img src={row.team.logo} alt="" className="w-4 h-4 object-contain" />
                                <span className="truncate max-w-[130px]">{row.team.name}</span>
                              </td>
                              <td className="py-2 text-center">{row.all.played}</td>
                              <td className="py-2 text-center">{row.goalsDiff}</td>
                              <td className="py-2 text-center font-black text-emerald-400">{row.points}</td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </main>
      )}

      {/* VISTA 4: COPILOTO IA */}
      {activeTab === 'copiloto' && (
        <main className="flex flex-col h-[calc(100vh-130px)] p-4">
          <div className="bg-[#111827] border border-slate-800 rounded-xl p-1.5 grid grid-cols-2 gap-1.5 mb-2.5 shrink-0">
            <button
              onClick={() => setAiMode('MATCH')}
              className={`py-2 rounded-lg font-bold text-xs ${aiMode === 'MATCH' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300'}`}
            >
              🎯 Analista de Partido
            </button>
            <button
              onClick={() => setAiMode('GENERAL')}
              className={`py-2 rounded-lg font-bold text-xs ${aiMode === 'GENERAL' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300'}`}
            >
              🧠 Consultor UEFA Pro
            </button>
          </div>

          <div className="bg-emerald-950/50 border border-emerald-500/30 rounded-xl px-3 py-2 mb-2.5 text-xs text-emerald-300 flex justify-between items-center shrink-0">
            <span className="truncate max-w-[72%]">
              {aiMode === 'GENERAL'
                ? 'Modo Metodología UEFA Pro (Conocimiento Táctico Libre)'
                : selectedMatch
                ? `🎯 ${selectedMatch.fixture.teams.home.name} ${selectedMatch.fixture.goals.home ?? 0}-${selectedMatch.fixture.goals.away ?? 0} ${selectedMatch.fixture.teams.away.name}`
                : '⚠️ Selecciona un partido en Partidos para analizarlo'}
            </span>
            <button
              onClick={() => (aiMode === 'MATCH' ? setChatHistoryMatch([]) : setChatHistoryGeneral([]))}
              className="text-[11px] underline text-slate-400 shrink-0"
            >
              Reiniciar chat
            </button>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-2 mb-1 shrink-0 text-[11px]">
            {(aiMode === 'MATCH'
              ? ['Analiza claves tácticas y resultado real', '¿Qué ajustes harías al descanso?', 'Evalúa rendimiento por carriles y remates']
              : ['¿Cómo defender un 1-4-3-3 en bloque medio?', 'Salida lavolpiana contra presión de 2 puntas', 'Principios de vigilancia ofensiva (rest defense)']
            ).map((p) => (
              <button
                key={p}
                onClick={() => sendAiMessage(p)}
                className="px-3 py-1.5 rounded-lg bg-[#111827] border border-slate-800 text-slate-300 hover:border-emerald-500 shrink-0"
              >
                {p}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto space-y-3 pr-1 pb-2 text-sm">
            {activeChatHistory.length === 0 ? (
              <div className="bg-[#111827] border border-slate-800 rounded-2xl p-4 text-xs text-slate-400 text-center">
                {aiMode === 'MATCH'
                  ? 'Contexto blindado listo. Pregunta cualquier detalle táctico sobre el encuentro seleccionado.'
                  : 'Consulta libre sobre táctica, sistemas de juego, entrenamientos o metodología UEFA.'}
              </div>
            ) : (
              activeChatHistory.map((m, idx) =>
                m.role === 'user' ? (
                  <div key={idx} className="ml-auto max-w-[85%] bg-emerald-500 text-slate-950 font-semibold rounded-2xl rounded-br-sm px-3.5 py-2.5 text-xs">
                    {m.text}
                  </div>
                ) : (
                  <div
                    key={idx}
                    className="mr-auto max-w-[92%] bg-[#111827] border border-slate-800 rounded-2xl rounded-bl-sm p-3.5 text-xs text-slate-200 leading-relaxed space-y-2"
                  >
                    <div className="whitespace-pre-line">{m.text}</div>
                    <button onClick={() => saveAiReplyToNotebook(m.text)} className="text-[11px] text-emerald-400 font-bold pt-1 block">
                      📥 Guardar análisis en Cuaderno
                    </button>
                  </div>
                )
              )
            )}
            {sendingAi && <div className="text-xs text-emerald-400 animate-pulse">Analizando pizarra y estadísticas...</div>}
            <div ref={chatEndRef} />
          </div>

          <div className="pt-2 flex gap-2 shrink-0">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && sendAiMessage()}
              placeholder="Escribe tu consulta táctica..."
              className="flex-1 bg-[#111827] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
            <button onClick={() => sendAiMessage()} className="px-4 rounded-xl bg-emerald-500 text-slate-950 font-bold">
              ➤
            </button>
          </div>
        </main>
      )}

      {/* VISTA 5: CUADERNO DIGITAL */}
      {activeTab === 'cuaderno' && (
        <main className="p-4 space-y-4">
          <div>
            <h2 className="font-bold text-white text-base">Cuaderno Digital</h2>
            <p className="text-xs text-slate-400">Repositorio de apuntes tácticos y modelos de juego</p>
          </div>

          <div className="bg-[#111827] border border-slate-800 rounded-2xl p-4 space-y-3">
            <input
              type="text"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Título (ej. Presión tras pérdida en bloque alto)"
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
            />
            <select
              value={noteTag}
              onChange={(e) => setNoteTag(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-emerald-400 font-semibold"
            >
              <option value="Análisis de Partido">Análisis de Partido</option>
              <option value="Modelo de Juego">Modelo de Juego</option>
              <option value="Metodología / UEFA">Metodología / UEFA</option>
            </select>
            <textarea
              rows={3}
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              placeholder="Escribe tus observaciones tácticas..."
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
            />
            <button onClick={saveManualNote} className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm">
              + Guardar en Cuaderno
            </button>
          </div>

          <div className="space-y-3">
            {notes.length === 0 ? (
              <div className="bg-[#111827] border border-slate-800 rounded-xl p-6 text-center text-xs text-slate-400">
                Tu cuaderno está vacío. Crea un apunte arriba o guarda una respuesta de la IA.
              </div>
            ) : (
              notes.map((n) => (
                <div key={n.id} className="bg-[#111827] border border-slate-800 rounded-2xl p-4 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">{n.tag}</span>
                    <button onClick={() => deleteNote(n.id)} className="text-slate-500 hover:text-rose-400 text-xs">
                      🗑️
                    </button>
                  </div>
                  <h3 className="font-bold text-sm text-white">{n.title}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">{n.body}</p>
                  <p className="text-[10px] text-slate-500 text-right">{n.date}</p>
                </div>
              ))
            )}
          </div>
        </main>
      )}

      {/* MODAL DE JUGADOR ESTILO SOFASCORE */}
      {selectedPlayer && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-3">
          <div className="bg-[#111827] border border-slate-800 w-full max-w-md rounded-2xl p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            {(() => {
              const st = selectedPlayer.telemetry?.statistics?.[0] || {};
              const rating = st.games?.rating ? Number(st.games.rating).toFixed(1) : 'N/D';
              const metrics = [
                { label: 'Goles / Asist.', val: `${st.goals?.total ?? 0} / ${st.goals?.assists ?? 0}` },
                { label: 'Tiros (Puerta)', val: `${st.shots?.total ?? 0} (${st.shots?.on ?? 0})` },
                { label: 'Pases (Precisión)', val: `${st.passes?.total ?? 0} (${st.passes?.accuracy ?? '-'}%)` },
                { label: 'Pases Clave', val: st.passes?.key ?? 0 },
                { label: 'Regates Éxito', val: `${st.dribbles?.success ?? 0}/${st.dribbles?.attempts ?? 0}` },
                { label: 'Duelos Ganados', val: `${st.duels?.won ?? 0}/${st.duels?.total ?? 0}` },
                { label: 'Entradas / Interc.', val: `${st.tackles?.total ?? 0} / ${st.tackles?.interceptions ?? 0}` },
                { label: 'Faltas Com/Rec', val: `${st.fouls?.committed ?? 0} / ${st.fouls?.drawn ?? 0}` },
                { label: 'Paradas (POR)', val: st.goals?.saves ?? 0 }
              ];

              return (
                <>
                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-3">
                      <img
                        src={selectedPlayer.telemetry?.player?.photo || 'https://media.api-sports.io/football/players/0.png'}
                        alt=""
                        className="w-12 h-12 rounded-full bg-slate-800 object-cover border border-slate-600"
                      />
                      <div>
                        <h3 className="font-bold text-white text-base">{selectedPlayer.name}</h3>
                        <p className="text-xs text-slate-400">
                          Posición: {selectedPlayer.pos || 'N/D'} · Minutos: {st.games?.minutes ?? 0}&apos;
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-black text-sm">{rating}</span>
                      <button onClick={() => setSelectedPlayer(null)} className="p-1.5 text-slate-400 hover:text-white">
                        ✕
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <p className="text-[11px] font-bold uppercase text-slate-400">Mapa de Calor Individual</p>
                      <span className="text-[10px] text-emerald-400">Ataque →</span>
                    </div>
                    <div
                      className="rounded-xl h-44 relative overflow-hidden border-2 border-white/20"
                      style={{ background: 'linear-gradient(180deg, #064e3b 0%, #065f46 50%, #064e3b 100%)' }}
                    >
                      <svg className="absolute inset-0 w-full h-full opacity-30 pointer-events-none" viewBox="0 0 150 100" preserveAspectRatio="none">
                        <rect x="2" y="2" width="146" height="96" fill="none" stroke="white" strokeWidth="0.8" />
                        <line x1="75" y1="2" x2="75" y2="98" stroke="white" strokeWidth="0.8" />
                        <circle cx="75" cy="50" r="14" fill="none" stroke="white" strokeWidth="0.8" />
                        <rect x="2" y="22" width="22" height="56" fill="none" stroke="white" strokeWidth="0.8" />
                        <rect x="126" y="22" width="22" height="56" fill="none" stroke="white" strokeWidth="0.8" />
                      </svg>
                      <canvas ref={playerHeatmapCanvasRef} className="w-full h-full relative z-10" />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    {metrics.map((m) => (
                      <div key={m.label} className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5">
                        <p className="text-[10px] text-slate-400">{m.label}</p>
                        <p className="text-sm font-bold text-white mt-0.5">{m.val}</p>
                      </div>
                    ))}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* NAVEGACIÓN INFERIOR */}
      <nav className="fixed bottom-0 inset-x-0 z-40 bg-[#090d16]/95 backdrop-blur border-t border-slate-800 grid grid-cols-5 py-2 text-[10px] font-semibold">
        {[
          { id: 'partidos', icon: '📅', label: 'Partidos' },
          { id: 'pizarra', icon: '🏟️', label: 'Pizarra' },
          { id: 'detalles', icon: '📊', label: 'Eventos' },
          { id: 'copiloto', icon: '🤖', label: 'Copiloto' },
          { id: 'cuaderno', icon: '📓', label: 'Cuaderno' }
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