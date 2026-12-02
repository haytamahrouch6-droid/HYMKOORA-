import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BookmarkCheck,
  Calculator,
  CalendarPlus,
  CheckCircle2,
  Cloud,
  Copy,
  Database,
  FolderOpen,
  LogIn,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  OperationType,
  db,
  handleFirestoreError,
  isFirestoreOfflineError,
} from '../lib/firebase';
import {
  SIMULATOR_PRESETS,
  generarCalendarioTodosContraTodos,
  getZoneLabel,
  inferirZonasTabla,
  recalcularClasificacionDesdePartidos,
  sanitizarGoles,
  type CalculatorMatchInput,
  type CustomTournamentMatchRecord,
  type CustomTournamentRecord,
  type SavedSimulationRecord,
  type TablaEquipo,
  type TieBreakerMode,
  type VenueFilter,
} from '../lib/standingsCalculator';

type CalculatorMode = 'simulator' | 'tournaments' | 'saved';

interface SimulatorDraft {
  title: string;
  teams: string[];
  matches: CalculatorMatchInput[];
  tieBreaker: TieBreakerMode;
}

const DRAFT_STORAGE_KEY = 'hymkoora_calculator_draft_v1';

function loadInitialDraft(): SimulatorDraft {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SimulatorDraft>;
      if (
        Array.isArray(parsed.teams) &&
        parsed.teams.length >= 2 &&
        Array.isArray(parsed.matches)
      ) {
        return {
          title:
            typeof parsed.title === 'string' && parsed.title.trim()
              ? parsed.title.slice(0, 120)
              : 'Mi Torneo Simulado',
          teams: parsed.teams
            .map((t) => String(t).trim().slice(0, 60))
            .filter(Boolean)
            .slice(0, 24),
          matches: parsed.matches.map((m, idx) => ({
            id: typeof m.id === 'string' && m.id ? m.id : `sim_${idx}`,
            matchday: Math.max(1, Math.min(99, Math.trunc(Number(m.matchday) || 1))),
            homeTeam: String(m.homeTeam ?? '').trim().slice(0, 60),
            awayTeam: String(m.awayTeam ?? '').trim().slice(0, 60),
            homeGoals: sanitizarGoles(Number(m.homeGoals) || 0),
            awayGoals: sanitizarGoles(Number(m.awayGoals) || 0),
            played: Boolean(m.played),
          })),
          tieBreaker:
            parsed.tieBreaker === 'head_to_head' ? 'head_to_head' : 'standard',
        };
      }
    }
  } catch {
    // Ignore invalid draft storage
  }
  const preset = SIMULATOR_PRESETS[0];
  return {
    title: preset.label,
    teams: [...preset.teams],
    matches: preset.matches.map((m) => ({ ...m })),
    tieBreaker: 'standard',
  };
}

function StandingsTable({
  standings,
  emptyText,
  showZones = true,
}: {
  standings: TablaEquipo[];
  emptyText: string;
  showZones?: boolean;
}) {
  if (standings.length === 0) {
    return (
      <div className="py-10 text-center text-xs text-slate-400">
        {emptyText}
      </div>
    );
  }

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#1d2c4a] text-[11px] uppercase tracking-wide text-slate-400">
              <th className="py-2.5 px-2.5 w-10 text-center">#</th>
              <th className="py-2.5 px-2.5">Equipo</th>
              <th className="py-2.5 px-2 text-center font-mono">PJ</th>
              <th className="py-2.5 px-2 text-center font-mono">G</th>
              <th className="py-2.5 px-2 text-center font-mono">E</th>
              <th className="py-2.5 px-2 text-center font-mono">P</th>
              <th className="py-2.5 px-2 text-center font-mono">GF</th>
              <th className="py-2.5 px-2 text-center font-mono">GC</th>
              <th className="py-2.5 px-2 text-center font-mono">DIF</th>
              <th className="py-2.5 px-2.5 text-center font-mono text-[#f5c451]">PTS</th>
              <th className="py-2.5 px-2.5 text-right hidden sm:table-cell">Racha</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1d2c4a]/60">
            {standings.map((team, idx) => {
              const rank = idx + 1;
              const isLeader = rank === 1 && team.pj > 0;
              const zone = showZones ? inferirZonasTabla(standings.length, rank) : null;
              const zoneRankStyle =
                isLeader
                  ? 'bg-[#f5c451] text-[#05080f]'
                  : zone === 'champions'
                    ? 'bg-[#0066ff]/20 text-[#00a3ff]'
                    : zone === 'europa'
                      ? 'bg-[#f5c451]/15 text-[#f5c451]'
                      : zone === 'conference'
                        ? 'bg-amber-500/20 text-amber-300'
                        : zone === 'relegation'
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'text-slate-400';

              const zoneTextColor =
                zone === 'champions'
                  ? 'text-[#00a3ff]'
                  : zone === 'europa'
                    ? 'text-[#f5c451]'
                    : zone === 'conference'
                      ? 'text-amber-300'
                      : zone === 'relegation'
                        ? 'text-rose-400'
                        : 'text-slate-500';

              return (
                <tr
                  key={team.nombre}
                  className={`h-[40px] transition-colors ${
                    isLeader ? 'bg-[#f5c451]/5 hover:bg-[#f5c451]/10' : 'hover:bg-[#101c33]/60'
                  }`}
                >
                  <td className="px-2.5 text-center font-mono font-bold tabular-nums">
                    <span
                      title={zone ? getZoneLabel(zone) : undefined}
                      className={`inline-flex items-center justify-center w-5 h-5 rounded text-[11px] ${zoneRankStyle}`}
                    >
                      {rank}
                    </span>
                  </td>
                  <td className="px-2.5 font-semibold text-white whitespace-nowrap max-w-[200px]">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="truncate">{team.nombre}</span>
                      {zone && (
                        <span className={`hidden md:inline text-[10px] font-medium shrink-0 ${zoneTextColor}`}>
                          {getZoneLabel(zone)}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-2 text-center font-mono tabular-nums text-slate-300">
                    {team.pj}
                  </td>
                  <td className="px-2 text-center font-mono tabular-nums text-slate-200">
                    {team.g}
                  </td>
                  <td className="px-2 text-center font-mono tabular-nums text-slate-300">
                    {team.e}
                  </td>
                  <td className="px-2 text-center font-mono tabular-nums text-slate-400">
                    {team.p}
                  </td>
                  <td className="px-2 text-center font-mono tabular-nums text-slate-300">
                    {team.gf}
                  </td>
                  <td className="px-2 text-center font-mono tabular-nums text-slate-400">
                    {team.gc}
                  </td>
                  <td
                    className={`px-2 text-center font-mono font-semibold tabular-nums ${
                      team.dif > 0
                        ? 'text-[#00a3ff]'
                        : team.dif < 0
                          ? 'text-rose-400'
                          : 'text-slate-400'
                    }`}
                  >
                    {team.dif > 0 ? `+${team.dif}` : team.dif}
                  </td>
                  <td className="px-2.5 text-center font-mono font-extrabold tabular-nums text-sm text-[#f5c451]">
                    {team.pts}
                  </td>
                  <td className="px-2.5 text-right hidden sm:table-cell">
                    <div className="inline-flex items-center gap-1 justify-end">
                      {team.racha.length === 0 ? (
                        <span className="text-[11px] text-slate-600">—</span>
                      ) : (
                        team.racha.map((r, i) => (
                          <span
                            key={`${team.nombre}_f_${i}`}
                            className={`inline-flex items-center justify-center w-4 h-4 rounded text-[10px] font-mono font-bold ${
                              r === 'G'
                                ? 'bg-[#0066ff]/25 text-[#00a3ff]'
                                : r === 'E'
                                  ? 'bg-[#f5c451]/20 text-[#f5c451]'
                                  : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            {r}
                          </span>
                        ))
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {showZones && standings.length >= 4 && (
        <div className="px-4 py-2.5 border-t border-[#1d2c4a] flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="font-mono font-bold text-[#00a3ff]">#</span>
            <span>Champions / Título</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="font-mono font-bold text-[#f5c451]">#</span>
            <span>Europa</span>
          </span>
          {standings.length >= 16 && (
            <span className="inline-flex items-center gap-1.5">
              <span className="font-mono font-bold text-amber-300">#</span>
              <span>Conference</span>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <span className="font-mono font-bold text-rose-400">#</span>
            <span>Descenso</span>
          </span>
        </div>
      )}
    </div>
  );
}

export function StandingsCalculatorPage() {
  const { user, isAdmin, openAuthModal } = useAuth();
  const [mode, setMode] = useState<CalculatorMode>('simulator');

  // Simulator state
  const [draft, setDraft] = useState<SimulatorDraft>(loadInitialDraft);
  const [venueFilter, setVenueFilter] = useState<VenueFilter>('all');
  const [newTeamName, setNewTeamName] = useState('');
  const [newMatchday, setNewMatchday] = useState<number>(1);
  const [newHomeTeam, setNewHomeTeam] = useState<string>(draft.teams[0] ?? '');
  const [newAwayTeam, setNewAwayTeam] = useState<string>(draft.teams[1] ?? '');
  const [newHomeGoals, setNewHomeGoals] = useState<number>(0);
  const [newAwayGoals, setNewAwayGoals] = useState<number>(0);
  const [newMatchPlayed, setNewMatchPlayed] = useState<boolean>(true);
  const [simNotice, setSimNotice] = useState<string | null>(null);

  // User Cloud Saved Simulations (Firestore)
  const [savedTables, setSavedTables] = useState<SavedSimulationRecord[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [savingToCloud, setSavingToCloud] = useState(false);
  const [savedError, setSavedError] = useState<string | null>(null);

  // Public Firestore custom tournaments state
  const [tournaments, setTournaments] = useState<CustomTournamentRecord[]>([]);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string>('');
  const [tournamentMatches, setTournamentMatches] = useState<CustomTournamentMatchRecord[]>([]);
  const [tournamentVenue, setTournamentVenue] = useState<VenueFilter>('all');
  const [tournamentTieBreaker, setTournamentTieBreaker] = useState<TieBreakerMode>('standard');
  const [loadingTournaments, setLoadingTournaments] = useState(false);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage quota errors
    }
  }, [draft]);

  useEffect(() => {
    if (draft.teams.length >= 2) {
      const nextHome = draft.teams.includes(newHomeTeam) ? newHomeTeam : draft.teams[0];
      if (nextHome !== newHomeTeam) {
        setNewHomeTeam(nextHome);
      }
      if (!draft.teams.includes(newAwayTeam) || newAwayTeam === nextHome) {
        const alt = draft.teams.find((t) => t !== nextHome);
        if (alt && alt !== newAwayTeam) setNewAwayTeam(alt);
      }
    }
  }, [draft.teams, newHomeTeam, newAwayTeam]);

  const simulatorStandings = useMemo(
    () =>
      recalcularClasificacionDesdePartidos(draft.teams, draft.matches, {
        venue: venueFilter,
        tieBreaker: draft.tieBreaker,
      }),
    [draft.teams, draft.matches, venueFilter, draft.tieBreaker],
  );

  const selectedTournament = useMemo(
    () => tournaments.find((t) => t.id === selectedTournamentId) ?? null,
    [tournaments, selectedTournamentId],
  );

  const tournamentStandings = useMemo(() => {
    if (!selectedTournament) return [];
    return recalcularClasificacionDesdePartidos(
      selectedTournament.teamNames,
      tournamentMatches,
      {
        venue: tournamentVenue,
        tieBreaker: tournamentTieBreaker,
      },
    );
  }, [selectedTournament, tournamentMatches, tournamentVenue, tournamentTieBreaker]);

  const loadSavedSimulations = useCallback(async () => {
    if (!user) {
      setSavedTables([]);
      return;
    }
    setLoadingSaved(true);
    setSavedError(null);
    try {
      const snap = await getDocs(collection(db, 'users', user.uid, 'saved_tables'));
      const list: SavedSimulationRecord[] = snap.docs
        .map((d): SavedSimulationRecord => {
          const data = d.data() as Partial<SavedSimulationRecord>;
          return {
            id: data.id || d.id,
            uid: data.uid || user.uid,
            title: data.title || 'Simulación sin título',
            teamNames: Array.isArray(data.teamNames) ? data.teamNames : [],
            tieBreakerMode:
              data.tieBreakerMode === 'head_to_head' ? 'head_to_head' : 'standard',
            matchesCount: Number(data.matchesCount) || 0,
          };
        })
        .sort((a, b) => a.title.localeCompare(b.title, 'es'));
      setSavedTables(list);
    } catch (err) {
      if (isFirestoreOfflineError(err)) {
        setSavedError(
          'Sin conexión con Firestore. Tu borrador local sigue disponible en este navegador.',
        );
      } else {
        try {
          handleFirestoreError(
            err,
            OperationType.LIST,
            `users/${user.uid}/saved_tables`,
          );
        } catch {
          setSavedError('No se pudieron cargar tus simulaciones guardadas.');
        }
      }
    } finally {
      setLoadingSaved(false);
    }
  }, [user]);

  useEffect(() => {
    if (user && mode === 'saved') {
      void loadSavedSimulations();
    }
  }, [user, mode, loadSavedSimulations]);

  const handleSaveCurrentToCloud = async () => {
    if (!user) {
      openAuthModal('login');
      return;
    }
    const cleanTitle = (draft.title.trim() || 'Mi Simulación HYMKOORA').slice(0, 120);
    if (cleanTitle.length < 2) {
      setSimNotice('Pon un nombre de al menos 2 caracteres a tu simulación antes de guardarla.');
      return;
    }
    if (draft.teams.length < 2) {
      setSimNotice('Necesitas al menos 2 equipos para guardar la simulación.');
      return;
    }

    setSavingToCloud(true);
    setSavedError(null);
    const tableId = `sim_${Date.now().toString(36)}`;
    try {
      // Ensure parent user document exists (Master Gate requirement)
      const userSnap = await getDoc(doc(db, 'users', user.uid));
      if (!userSnap.exists()) {
        setSimNotice(
          'Sincronizando tu perfil de usuario... Inténtalo de nuevo en unos segundos.',
        );
        setSavingToCloud(false);
        return;
      }

      const validMatches = draft.matches
        .filter(
          (m) =>
            m.homeTeam.trim() &&
            m.awayTeam.trim() &&
            m.homeTeam.trim() !== m.awayTeam.trim(),
        )
        .slice(0, 450);

      const batch = writeBatch(db);
      const tableRef = doc(db, 'users', user.uid, 'saved_tables', tableId);
      batch.set(tableRef, {
        id: tableId,
        uid: user.uid,
        title: cleanTitle,
        teamNames: draft.teams.slice(0, 24),
        tieBreakerMode: draft.tieBreaker,
        matchesCount: validMatches.length,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      validMatches.forEach((m, idx) => {
        const cleanMatchId = `m_${idx + 1}_${Date.now().toString(36)}`;
        const matchRef = doc(
          db,
          'users',
          user.uid,
          'saved_tables',
          tableId,
          'matches',
          cleanMatchId,
        );
        batch.set(matchRef, {
          id: cleanMatchId,
          tableId,
          uid: user.uid,
          matchday: Math.max(1, Math.min(99, Math.trunc(Number(m.matchday) || 1))),
          homeTeam: m.homeTeam.trim().slice(0, 60),
          awayTeam: m.awayTeam.trim().slice(0, 60),
          homeGoals: sanitizarGoles(m.homeGoals),
          awayGoals: sanitizarGoles(m.awayGoals),
          played: Boolean(m.played),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      await batch.commit();
      setSimNotice(`Simulación "${cleanTitle}" guardada en tu cuenta HYMKOORA.`);
      await loadSavedSimulations();
    } catch (err) {
      if (isFirestoreOfflineError(err)) {
        setSimNotice(
          'Sin conexión con Firestore ahora mismo. Tu simulación sigue guardada en este navegador.',
        );
      } else {
        try {
          handleFirestoreError(
            err,
            OperationType.CREATE,
            `users/${user.uid}/saved_tables/${tableId}`,
          );
        } catch (e2) {
          setSimNotice(
            e2 instanceof Error
              ? 'No se pudo guardar la simulación en tu cuenta.'
              : 'Error guardando en Firestore.',
          );
        }
      }
    } finally {
      setSavingToCloud(false);
    }
  };

  const handleLoadCloudSimulation = async (record: SavedSimulationRecord) => {
    if (!user) return;
    setLoadingSaved(true);
    setSavedError(null);
    try {
      const snap = await getDocs(
        collection(db, 'users', user.uid, 'saved_tables', record.id, 'matches'),
      );
      const loadedMatches: CalculatorMatchInput[] = snap.docs
        .map((d) => {
          const raw = d.data() as Partial<CalculatorMatchInput>;
          return {
            id: raw.id || d.id,
            matchday: Number(raw.matchday) || 1,
            homeTeam: raw.homeTeam || '',
            awayTeam: raw.awayTeam || '',
            homeGoals: sanitizarGoles(Number(raw.homeGoals) || 0),
            awayGoals: sanitizarGoles(Number(raw.awayGoals) || 0),
            played: Boolean(raw.played),
          };
        })
        .sort((a, b) => a.matchday - b.matchday);

      setDraft({
        title: record.title,
        teams: [...record.teamNames],
        matches: loadedMatches,
        tieBreaker: record.tieBreakerMode,
      });
      setMode('simulator');
      setSimNotice(
        `Simulación "${record.title}" cargada desde tu cuenta (${loadedMatches.length} partidos).`,
      );
    } catch (err) {
      if (isFirestoreOfflineError(err)) {
        setSavedError('No hay conexión con Firestore para leer los partidos guardados.');
      } else {
        setSavedError('No se pudo abrir esta simulación.');
      }
    } finally {
      setLoadingSaved(false);
    }
  };

  const handleDeleteCloudSimulation = async (tableId: string) => {
    if (!user) return;
    setLoadingSaved(true);
    setSavedError(null);
    try {
      const matchesSnap = await getDocs(
        collection(db, 'users', user.uid, 'saved_tables', tableId, 'matches'),
      );
      if (!matchesSnap.empty) {
        const batch = writeBatch(db);
        for (const mDoc of matchesSnap.docs) {
          batch.delete(mDoc.ref);
        }
        await batch.commit();
      }
      await deleteDoc(doc(db, 'users', user.uid, 'saved_tables', tableId));
      await loadSavedSimulations();
    } catch (err) {
      if (isFirestoreOfflineError(err)) {
        setSavedError('Sin conexión con Firestore para eliminar esta simulación.');
      } else {
        setSavedError('No se pudo eliminar la simulación.');
      }
    } finally {
      setLoadingSaved(false);
    }
  };

  const loadPublicTournaments = useCallback(async () => {
    setLoadingTournaments(true);
    setFirestoreError(null);
    try {
      const q = query(
        collection(db, 'custom_tournaments'),
        where('publicVisible', '==', true),
      );
      const snap = await getDocs(q);
      const rows: CustomTournamentRecord[] = snap.docs
        .map((d) => {
          const data = d.data() as Partial<CustomTournamentRecord>;
          return {
            id: data.id || d.id,
            name: data.name || 'Torneo HYMKOORA',
            country: data.country || 'Internacional',
            season: data.season || '2025/26',
            description: data.description,
            teamNames: Array.isArray(data.teamNames) ? data.teamNames : [],
            publicVisible: Boolean(data.publicVisible),
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name, 'es'));

      setTournaments(rows);
      setSelectedTournamentId((prev) =>
        prev && rows.some((r) => r.id === prev) ? prev : rows[0]?.id ?? '',
      );
    } catch (err) {
      if (isFirestoreOfflineError(err)) {
        setFirestoreError(
          'Sin conexión con Firestore en este momento. Puedes seguir usando el Simulador Libre sin conexión.',
        );
      } else {
        setFirestoreError('No se pudieron cargar los torneos publicados de HYMKOORA.');
      }
    } finally {
      setLoadingTournaments(false);
    }
  }, []);

  const loadTournamentMatches = useCallback(async (tournamentId: string) => {
    if (!tournamentId) {
      setTournamentMatches([]);
      return;
    }
    setLoadingMatches(true);
    setFirestoreError(null);
    try {
      const q = query(
        collection(db, 'custom_tournaments', tournamentId, 'matches'),
        where('publicVisible', '==', true),
      );
      const snap = await getDocs(q);
      const rows: CustomTournamentMatchRecord[] = snap.docs
        .map((d) => {
          const data = d.data() as Partial<CustomTournamentMatchRecord>;
          return {
            id: data.id || d.id,
            tournamentId,
            matchday: Number(data.matchday) || 1,
            homeTeam: data.homeTeam || '',
            awayTeam: data.awayTeam || '',
            homeGoals: sanitizarGoles(Number(data.homeGoals) || 0),
            awayGoals: sanitizarGoles(Number(data.awayGoals) || 0),
            played: Boolean(data.played),
            publicVisible: Boolean(data.publicVisible),
          };
        })
        .sort((a, b) => a.matchday - b.matchday || a.homeTeam.localeCompare(b.homeTeam, 'es'));
      setTournamentMatches(rows);
    } catch (err) {
      if (isFirestoreOfflineError(err)) {
        setFirestoreError(
          'Cliente sin conexión a Firestore. Usa "Clonar al simulador" si ya cargaste un torneo o prueba en el Simulador Libre.',
        );
      } else {
        setFirestoreError('No se pudieron cargar los partidos del torneo seleccionado.');
      }
    } finally {
      setLoadingMatches(false);
    }
  }, []);

  useEffect(() => {
    if (mode === 'tournaments') {
      void loadPublicTournaments();
    }
  }, [mode, loadPublicTournaments]);

  useEffect(() => {
    if (mode === 'tournaments' && selectedTournamentId) {
      void loadTournamentMatches(selectedTournamentId);
    }
  }, [mode, selectedTournamentId, loadTournamentMatches]);

  const handleAddTeam = (e: FormEvent) => {
    e.preventDefault();
    const clean = newTeamName.trim().slice(0, 60);
    if (!clean) return;
    if (draft.teams.length >= 24) {
      setSimNotice('Máximo 24 equipos por torneo simulado.');
      return;
    }
    if (draft.teams.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      setSimNotice(`"${clean}" ya está en la lista de equipos.`);
      return;
    }
    setDraft((prev) => ({
      ...prev,
      teams: [...prev.teams, clean],
    }));
    setNewTeamName('');
    setSimNotice(null);
  };

  const handleRemoveTeam = (teamName: string) => {
    if (draft.teams.length <= 2) {
      setSimNotice('Deben permanecer al menos 2 equipos en la tabla.');
      return;
    }
    setDraft((prev) => ({
      ...prev,
      teams: prev.teams.filter((t) => t !== teamName),
      matches: prev.matches.filter(
        (m) => m.homeTeam !== teamName && m.awayTeam !== teamName,
      ),
    }));
    setSimNotice(null);
  };

  const handleAddMatch = (e: FormEvent) => {
    e.preventDefault();
    if (!newHomeTeam || !newAwayTeam || newHomeTeam === newAwayTeam) {
      setSimNotice('Selecciona dos equipos distintos para añadir el partido.');
      return;
    }
    const match: CalculatorMatchInput = {
      id: `sim_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      matchday: Math.max(1, Math.min(99, Math.trunc(Number(newMatchday) || 1))),
      homeTeam: newHomeTeam,
      awayTeam: newAwayTeam,
      homeGoals: sanitizarGoles(newHomeGoals),
      awayGoals: sanitizarGoles(newAwayGoals),
      played: newMatchPlayed,
    };
    setDraft((prev) => ({
      ...prev,
      matches: [...prev.matches, match],
    }));
    setSimNotice(null);
  };

  const handleUpdateMatch = (
    matchId: string,
    patch: Partial<Pick<CalculatorMatchInput, 'homeGoals' | 'awayGoals' | 'played'>>,
  ) => {
    setDraft((prev) => ({
      ...prev,
      matches: prev.matches.map((m) =>
        m.id === matchId
          ? {
              ...m,
              ...patch,
              homeGoals:
                patch.homeGoals !== undefined
                  ? sanitizarGoles(patch.homeGoals)
                  : m.homeGoals,
              awayGoals:
                patch.awayGoals !== undefined
                  ? sanitizarGoles(patch.awayGoals)
                  : m.awayGoals,
            }
          : m,
      ),
    }));
  };

  const handleDeleteMatch = (matchId: string) => {
    setDraft((prev) => ({
      ...prev,
      matches: prev.matches.filter((m) => m.id !== matchId),
    }));
  };

  const handleGenerateRoundRobin = (doubleRound: boolean) => {
    const generated = generarCalendarioTodosContraTodos(draft.teams, doubleRound);
    setDraft((prev) => ({
      ...prev,
      matches: generated,
    }));
    setSimNotice(
      `Calendario generado: ${generated.length} partidos (${doubleRound ? 'ida y vuelta' : '1 vuelta'}). Introduce los goles para calcular la tabla.`,
    );
  };

  const handleResetScores = () => {
    setDraft((prev) => ({
      ...prev,
      matches: prev.matches.map((m) => ({
        ...m,
        homeGoals: 0,
        awayGoals: 0,
        played: false,
      })),
    }));
    setSimNotice('Marcadores reiniciados a 0-0 (pendientes).');
  };

  const handleLoadPreset = (presetId: string) => {
    const preset = SIMULATOR_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setDraft((prev) => ({
      ...prev,
      title: preset.label,
      teams: [...preset.teams],
      matches: preset.matches.map((m) => ({ ...m })),
    }));
    setSimNotice(`Plantilla "${preset.label}" cargada.`);
  };

  const handleCloneTournamentToSimulator = () => {
    if (!selectedTournament) return;
    setDraft({
      title: `${selectedTournament.name} (Simulación)`,
      teams: [...selectedTournament.teamNames],
      matches: tournamentMatches.map((m) => ({
        id: m.id,
        matchday: m.matchday,
        homeTeam: m.homeTeam,
        awayTeam: m.awayTeam,
        homeGoals: m.homeGoals,
        awayGoals: m.awayGoals,
        played: m.played,
      })),
      tieBreaker: tournamentTieBreaker,
    });
    setMode('simulator');
    setSimNotice(
      `Torneo "${selectedTournament.name}" clonado al Simulador Libre. Modifica cualquier resultado para probar escenarios sin alterar la base oficial.`,
    );
  };

  const playedMatchesCount = draft.matches.filter((m) => m.played).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#1d2c4a] pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#00a3ff]">
            <Calculator className="w-4 h-4" />
            <span>Calculadora de Tabla · 3 pts victoria · 1 pt empate</span>
          </div>
          <h1 className="text-2xl font-display font-bold text-white mt-1">
            Calculadora de Clasificación y Torneos
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Introduce los goles de cada partido para recalcular PJ, G, E, P, GF, GC, DIF y PTS con filtros de Local/Visitante, zonas y desempate directo.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isAdmin && (
            <Link
              to="/admin"
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#0a1222] border border-[#f5c451]/50 text-xs font-semibold text-[#f5c451] hover:bg-[#101c33] inline-flex items-center gap-1.5 transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Administrar torneos</span>
            </Link>
          )}
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-lg bg-[#0a1222] border border-[#1d2c4a] p-1 gap-1">
          <button
            type="button"
            onClick={() => setMode('simulator')}
            className={`min-h-[36px] px-4 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              mode === 'simulator'
                ? 'bg-[#0066ff] text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>Simulador Libre</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('tournaments')}
            className={`min-h-[36px] px-4 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              mode === 'tournaments'
                ? 'bg-[#0066ff] text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>Torneos HYMKOORA</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('saved')}
            className={`min-h-[36px] px-4 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              mode === 'saved'
                ? 'bg-[#0066ff] text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>Mis Simulaciones</span>
          </button>
        </div>

        {mode === 'simulator' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-400">Plantillas:</span>
            {SIMULATOR_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleLoadPreset(preset.id)}
                className="min-h-[32px] px-2.5 rounded-md bg-[#0a1222] border border-[#1d2c4a] hover:border-[#00a3ff]/60 text-slate-200 hover:text-white transition-colors"
              >
                {preset.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {simNotice && mode === 'simulator' && (
        <div className="rounded-xl bg-[#0066ff]/15 border border-[#00a3ff]/50 px-4 py-2.5 text-xs text-sky-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#00a3ff] shrink-0" />
            <span>{simNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setSimNotice(null)}
            className="text-slate-300 hover:text-white text-[11px]"
          >
            Cerrar
          </button>
        </div>
      )}

      {/* MODE 1: SIMULADOR LIBRE */}
      {mode === 'simulator' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left column: Teams + Match score controls */}
          <div className="xl:col-span-5 space-y-5">
            {/* Teams Manager */}
            <section className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-display font-bold text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#00a3ff]" />
                  <span>Equipos ({draft.teams.length}/24)</span>
                </h2>
                <span className="text-[11px] text-slate-400 font-mono">
                  {playedMatchesCount}/{draft.matches.length} jugados
                </span>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Nombre de tu simulación
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={draft.title}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, title: e.target.value }))
                  }
                  className="w-full min-h-[36px] px-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs text-white focus:outline-none focus:border-[#00a3ff]"
                />
              </div>

              <form onSubmit={handleAddTeam} className="flex gap-2">
                <input
                  type="text"
                  maxLength={60}
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  placeholder="Añadir equipo (ej. Real Betis)"
                  className="flex-1 min-h-[36px] px-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs text-white focus:outline-none focus:border-[#00a3ff]"
                />
                <button
                  type="submit"
                  className="min-h-[36px] px-3.5 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center gap-1 shrink-0 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Añadir</span>
                </button>
              </form>

              <div className="flex flex-wrap gap-1.5">
                {draft.teams.map((team) => (
                  <div
                    key={team}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#05080f] border border-[#1d2c4a] text-xs text-slate-200"
                  >
                    <span className="truncate max-w-[140px]">{team}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTeam(team)}
                      className="text-slate-500 hover:text-rose-400 transition-colors"
                      title={`Quitar ${team}`}
                      aria-label={`Quitar ${team}`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-[#1d2c4a] flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleGenerateRoundRobin(false)}
                  className="min-h-[34px] px-3 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] hover:border-[#00a3ff]/60 text-xs font-semibold text-[#00a3ff] inline-flex items-center gap-1.5 transition-colors"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  <span>Generar 1 vuelta</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleGenerateRoundRobin(true)}
                  className="min-h-[34px] px-3 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] hover:border-[#00a3ff]/60 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 transition-colors"
                >
                  <CalendarPlus className="w-3.5 h-3.5 text-[#f5c451]" />
                  <span>Ida y vuelta</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetScores}
                  className="min-h-[34px] px-3 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] text-xs font-semibold text-slate-300 inline-flex items-center gap-1.5 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reiniciar goles</span>
                </button>
              </div>
            </section>

            {/* Add single match */}
            <form
              onSubmit={handleAddMatch}
              className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-3"
            >
              <h2 className="text-sm font-display font-bold text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#f5c451]" />
                <span>Añadir partido por goles</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Jornada</label>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={newMatchday}
                    onChange={(e) =>
                      setNewMatchday(Math.max(1, Math.min(99, Number(e.target.value) || 1)))
                    }
                    className="w-full min-h-[36px] px-2.5 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Local</label>
                  <select
                    value={newHomeTeam}
                    onChange={(e) => setNewHomeTeam(e.target.value)}
                    className="w-full min-h-[36px] px-2.5 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs text-white"
                  >
                    {draft.teams.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Visitante</label>
                  <select
                    value={newAwayTeam}
                    onChange={(e) => setNewAwayTeam(e.target.value)}
                    className="w-full min-h-[36px] px-2.5 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs text-white"
                  >
                    {draft.teams.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-end gap-3">
                <div className="w-24">
                  <label className="block text-[11px] text-slate-400 mb-1">Goles Local</label>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={newHomeGoals}
                    onChange={(e) => setNewHomeGoals(sanitizarGoles(Number(e.target.value)))}
                    className="w-full min-h-[36px] px-2.5 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs font-mono text-white"
                  />
                </div>
                <div className="w-24">
                  <label className="block text-[11px] text-slate-400 mb-1">Goles Visit.</label>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={newAwayGoals}
                    onChange={(e) => setNewAwayGoals(sanitizarGoles(Number(e.target.value)))}
                    className="w-full min-h-[36px] px-2.5 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs font-mono text-white"
                  />
                </div>
                <label className="inline-flex items-center gap-2 min-h-[36px] text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newMatchPlayed}
                    onChange={(e) => setNewMatchPlayed(e.target.checked)}
                  />
                  <span>Contar en tabla</span>
                </label>
                <button
                  type="submit"
                  className="ml-auto min-h-[36px] px-4 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold transition-colors"
                >
                  Agregar partido
                </button>
              </div>
            </form>
          </div>

          {/* Right column: Standings + Interactive Scoreboard */}
          <div className="xl:col-span-7 space-y-5">
            {/* Live Standings Card */}
            <section className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] overflow-hidden">
              <div className="px-4 py-3 border-b border-[#1d2c4a] flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm sm:text-base font-display font-bold text-white">
                      {draft.title || 'Clasificación Calculada'}
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      {draft.tieBreaker === 'head_to_head'
                        ? 'Desempate: Enfrentamiento directo · PTS · DIF · GF'
                        : 'Desempate: PTS · DIF · GF'}
                      {' · '}
                      {venueFilter === 'all'
                        ? 'Todos los partidos'
                        : venueFilter === 'home'
                          ? 'Solo como Local'
                          : 'Solo como Visitante'}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={savingToCloud}
                    onClick={() => void handleSaveCurrentToCloud()}
                    className="min-h-[34px] px-3 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                  >
                    {user ? <Save className="w-3.5 h-3.5" /> : <LogIn className="w-3.5 h-3.5" />}
                    <span>
                      {savingToCloud
                        ? 'Guardando...'
                        : user
                          ? 'Guardar en Mi Cuenta'
                          : 'Entrar para guardar'}
                    </span>
                  </button>
                </div>

                {/* Venue + Tie-breaker controls */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex rounded-lg bg-[#05080f] border border-[#1d2c4a] p-0.5 gap-0.5 text-[11px]">
                    {(
                      [
                        ['all', 'General'],
                        ['home', 'Local'],
                        ['away', 'Visitante'],
                      ] as [VenueFilter, string][]
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setVenueFilter(key)}
                        className={`min-h-[28px] px-2.5 rounded-md font-semibold transition-colors ${
                          venueFilter === key
                            ? 'bg-[#0066ff] text-white'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <select
                    value={draft.tieBreaker}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        tieBreaker: e.target.value as TieBreakerMode,
                      }))
                    }
                    aria-label="Criterio de desempate"
                    className="min-h-[30px] px-2.5 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-[11px] text-slate-200"
                  >
                    <option value="standard">Desempate: PTS · DIF · GF</option>
                    <option value="head_to_head">Desempate: Enfrentamiento directo</option>
                  </select>
                </div>
              </div>

              <StandingsTable
                standings={simulatorStandings}
                emptyText="Añade al menos 2 equipos para calcular la clasificación."
              />
            </section>

            {/* Editable Match List */}
            <section className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-display font-bold text-white">
                  Partidos y marcadores ({draft.matches.length})
                </h2>
                <span className="text-[11px] text-slate-400">
                  Cambia cualquier gol y la tabla se recalcula al instante
                </span>
              </div>

              {draft.matches.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">
                  Sin partidos aún. Pulsa &quot;Generar 1 vuelta&quot; o añade un partido manualmente.
                </p>
              ) : (
                <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                  {[...draft.matches]
                    .sort((a, b) => a.matchday - b.matchday)
                    .map((m) => (
                      <div
                        key={m.id}
                        className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 px-3 py-2 rounded-lg border text-xs transition-colors ${
                          m.played
                            ? 'bg-[#05080f] border-[#1d2c4a]'
                            : 'bg-[#05080f]/50 border-[#1d2c4a]/60 opacity-85'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span className="font-mono text-[10px] font-bold text-[#00a3ff] shrink-0 w-9">
                            J{m.matchday}
                          </span>
                          <span className="font-semibold text-white truncate text-right flex-1">
                            {m.homeTeam}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <input
                              type="number"
                              min={0}
                              max={99}
                              aria-label={`Goles ${m.homeTeam}`}
                              value={m.homeGoals}
                              onChange={(e) =>
                                handleUpdateMatch(m.id, {
                                  homeGoals: sanitizarGoles(Number(e.target.value)),
                                  played: true,
                                })
                              }
                              className="w-12 h-8 text-center rounded bg-[#0a1222] border border-[#1d2c4a] focus:border-[#00a3ff] focus:outline-none font-mono font-bold text-white tabular-nums"
                            />
                            <span className="text-slate-500 font-mono">-</span>
                            <input
                              type="number"
                              min={0}
                              max={99}
                              aria-label={`Goles ${m.awayTeam}`}
                              value={m.awayGoals}
                              onChange={(e) =>
                                handleUpdateMatch(m.id, {
                                  awayGoals: sanitizarGoles(Number(e.target.value)),
                                  played: true,
                                })
                              }
                              className="w-12 h-8 text-center rounded bg-[#0a1222] border border-[#1d2c4a] focus:border-[#00a3ff] focus:outline-none font-mono font-bold text-white tabular-nums"
                            />
                          </div>
                          <span className="font-semibold text-white truncate flex-1">
                            {m.awayTeam}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 ml-auto">
                          <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={m.played}
                              onChange={(e) =>
                                handleUpdateMatch(m.id, { played: e.target.checked })
                              }
                            />
                            <span>Jugado</span>
                          </label>
                          <button
                            type="button"
                            onClick={() => handleDeleteMatch(m.id)}
                            className="p-1.5 rounded text-slate-500 hover:text-rose-400 transition-colors"
                            title="Eliminar partido"
                            aria-label="Eliminar partido"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* MODE 2: FIRESTORE CUSTOM TOURNAMENTS */}
      {mode === 'tournaments' && (
        <div className="space-y-5">
          {firestoreError && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/40 px-4 py-3 text-xs text-amber-200 flex items-center justify-between gap-3">
              <span>{firestoreError}</span>
              <button
                type="button"
                onClick={() => void loadPublicTournaments()}
                className="px-3 py-1 rounded bg-[#05080f] border border-amber-500/40 text-amber-100 font-semibold shrink-0"
              >
                Reintentar
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Tournament selector */}
            <section className="lg:col-span-4 rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-display font-bold text-white flex items-center gap-2">
                  <Database className="w-4 h-4 text-[#f5c451]" />
                  <span>Torneos publicados ({tournaments.length})</span>
                </h2>
                <button
                  type="button"
                  onClick={() => void loadPublicTournaments()}
                  disabled={loadingTournaments}
                  className="p-1.5 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-slate-300 hover:text-[#00a3ff] disabled:opacity-50"
                  title="Actualizar torneos"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingTournaments ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {loadingTournaments && tournaments.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  Cargando torneos de HYMKOORA...
                </div>
              ) : tournaments.length === 0 ? (
                <div className="py-6 space-y-3 text-xs text-slate-400">
                  <p>
                    Aún no hay torneos personalizados publicados por administración en Firestore.
                  </p>
                  <p>
                    Puedes crear y simular cualquier torneo ahora mismo en el{' '}
                    <button
                      type="button"
                      onClick={() => setMode('simulator')}
                      className="text-[#00a3ff] hover:underline font-semibold"
                    >
                      Simulador Libre
                    </button>
                    {isAdmin ? (
                      <>
                        {' '}o publicar uno nuevo desde el{' '}
                        <Link to="/admin" className="text-[#f5c451] hover:underline font-semibold">
                          Panel Admin
                        </Link>
                        .
                      </>
                    ) : (
                      '.'
                    )}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {tournaments.map((t) => {
                    const active = t.id === selectedTournamentId;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSelectedTournamentId(t.id)}
                        className={`w-full text-left p-3 rounded-lg border transition-colors ${
                          active
                            ? 'bg-[#0066ff]/15 border-[#00a3ff]/70'
                            : 'bg-[#05080f] border-[#1d2c4a] hover:border-[#2a3f6b]'
                        }`}
                      >
                        <div className="text-xs font-bold text-white truncate">
                          {t.name}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                          {t.country} · {t.season} · {t.teamNames.length} equipos
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Selected Tournament Standings & Matches */}
            <section className="lg:col-span-8 space-y-5">
              {selectedTournament ? (
                <>
                  <div className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] overflow-hidden">
                    <div className="px-4 py-3.5 border-b border-[#1d2c4a] space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <h2 className="text-base font-display font-bold text-white">
                            {selectedTournament.name}
                          </h2>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {selectedTournament.country} · Temporada {selectedTournament.season} · {selectedTournament.teamNames.length} equipos
                          </p>
                          {selectedTournament.description && (
                            <p className="text-xs text-slate-300 mt-1">
                              {selectedTournament.description}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={handleCloneTournamentToSimulator}
                          className="min-h-[36px] px-3.5 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Clonar al simulador</span>
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="inline-flex rounded-lg bg-[#05080f] border border-[#1d2c4a] p-0.5 gap-0.5 text-[11px]">
                          {(
                            [
                              ['all', 'General'],
                              ['home', 'Local'],
                              ['away', 'Visitante'],
                            ] as [VenueFilter, string][]
                          ).map(([key, label]) => (
                            <button
                              key={key}
                              type="button"
                              onClick={() => setTournamentVenue(key)}
                              className={`min-h-[28px] px-2.5 rounded-md font-semibold transition-colors ${
                                tournamentVenue === key
                                  ? 'bg-[#0066ff] text-white'
                                  : 'text-slate-300 hover:text-white'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>

                        <select
                          value={tournamentTieBreaker}
                          onChange={(e) =>
                            setTournamentTieBreaker(e.target.value as TieBreakerMode)
                          }
                          aria-label="Desempate del torneo"
                          className="min-h-[30px] px-2.5 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-[11px] text-slate-200"
                        >
                          <option value="standard">Desempate: PTS · DIF · GF</option>
                          <option value="head_to_head">Desempate: Enfrentamiento directo</option>
                        </select>
                      </div>
                    </div>
                    <StandingsTable
                      standings={tournamentStandings}
                      emptyText="Este torneo aún no tiene equipos configurados."
                    />
                  </div>

                  <div className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-3">
                    <h3 className="text-sm font-display font-bold text-white">
                      Resultados y calendario ({tournamentMatches.length})
                    </h3>
                    {loadingMatches ? (
                      <div className="py-6 text-center text-xs text-slate-400">
                        Cargando partidos...
                      </div>
                    ) : tournamentMatches.length === 0 ? (
                      <div className="py-4 text-xs text-slate-400">
                        Este torneo aún no tiene partidos registrados.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {tournamentMatches.map((m) => (
                          <div
                            key={m.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs"
                          >
                            <span className="font-mono text-[10px] font-bold text-[#00a3ff] shrink-0">
                              J{m.matchday}
                            </span>
                            <span className="font-semibold text-white truncate flex-1 text-right">
                              {m.homeTeam}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#0a1222] border border-[#1d2c4a] font-mono font-bold tabular-nums text-[#f5c451] shrink-0">
                              {m.played ? `${m.homeGoals} - ${m.awayGoals}` : 'vs'}
                            </span>
                            <span className="font-semibold text-white truncate flex-1">
                              {m.awayTeam}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-8 text-center text-xs text-slate-400">
                  Selecciona un torneo publicado a la izquierda o prueba el Simulador Libre.
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* MODE 3: USER SAVED CLOUD SIMULATIONS */}
      {mode === 'saved' && (
        <section className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-5 space-y-4">
          {!user ? (
            <div className="max-w-md mx-auto py-8 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-xl bg-[#0066ff]/15 border border-[#00a3ff]/40 flex items-center justify-center text-[#00a3ff]">
                <Cloud className="w-6 h-6" />
              </div>
              <h2 className="text-base font-display font-bold text-white">
                Guarda tus clasificaciones en la nube
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                Inicia sesión con tu cuenta HYMKOORA para guardar múltiples torneos simulados en Firestore y abrirlos desde cualquier dispositivo.
              </p>
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="min-h-[40px] px-5 rounded-xl bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center gap-2 transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>Iniciar sesión</span>
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1d2c4a] pb-3">
                <div>
                  <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
                    <BookmarkCheck className="w-4 h-4 text-[#f5c451]" />
                    <span>Mis simulaciones guardadas ({savedTables.length})</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Sincronizadas de forma privada con tu cuenta ({user.email || user.displayName})
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={savingToCloud}
                    onClick={() => void handleSaveCurrentToCloud()}
                    className="min-h-[36px] px-3.5 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingToCloud ? 'Guardando...' : 'Guardar simulación actual'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void loadSavedSimulations()}
                    disabled={loadingSaved}
                    className="p-2 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-slate-300 hover:text-[#00a3ff]"
                    title="Actualizar lista"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingSaved ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {savedError && (
                <div className="rounded-lg bg-amber-500/10 border border-amber-500/40 px-3.5 py-2.5 text-xs text-amber-200">
                  {savedError}
                </div>
              )}

              {loadingSaved && savedTables.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  Cargando tus simulaciones guardadas...
                </div>
              ) : savedTables.length === 0 ? (
                <div className="py-8 text-center space-y-3 text-xs text-slate-400">
                  <p>
                    Todavía no tienes simulaciones guardadas en la nube.
                  </p>
                  <button
                    type="button"
                    onClick={() => setMode('simulator')}
                    className="min-h-[36px] px-4 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-[#00a3ff] font-semibold"
                  >
                    Ir al Simulador Libre
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {savedTables.map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-xl bg-[#05080f] border border-[#1d2c4a] flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="text-sm font-bold text-white truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-1">
                          {item.teamNames.length} equipos · {item.matchesCount} partidos ·{' '}
                          {item.tieBreakerMode === 'head_to_head'
                            ? 'Enfrentamiento directo'
                            : 'PTS · DIF · GF'}
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1d2c4a]">
                        <button
                          type="button"
                          disabled={loadingSaved}
                          onClick={() => void handleLoadCloudSimulation(item)}
                          className="min-h-[34px] px-3 rounded-lg bg-[#0066ff]/15 border border-[#00a3ff]/50 text-[#00a3ff] hover:bg-[#0066ff] hover:text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                          <span>Cargar tabla</span>
                        </button>
                        <button
                          type="button"
                          disabled={loadingSaved}
                          onClick={() => void handleDeleteCloudSimulation(item.id)}
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-400 transition-colors"
                          title="Eliminar simulación"
                          aria-label={`Eliminar ${item.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
