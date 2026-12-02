import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  Activity,
  Bell,
  CalendarPlus,
  CheckCircle2,
  Database,
  Download,
  Eye,
  EyeOff,
  FileText,
  Globe2,
  KeyRound,
  Lock,
  LogIn,
  Megaphone,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Star,
  Trash2,
  Trophy,
  Users,
  Wrench,
} from 'lucide-react';
import { LeagueBadge, TeamBadge } from '../components/BrandLogo';
import { PinPad } from '../components/PinPad';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { PRIMARY_ADMIN_EMAIL, useAuth } from '../context/AuthContext';
import { useLiveNotifications } from '../context/LiveNotificationsContext';
import { useLogoOverrides } from '../context/LogoOverridesContext';
import {
  clearAdminServerCache,
  clearAdminServerErrors,
  clearClientErrorLogs,
  fetchAdminDiagnostics,
  fetchAdminPinStatus,
  fetchAllTeams,
  fetchFixtures,
  fetchLeagues,
  fetchPlayersDirectory,
  fetchRobotStatus,
  getClientErrorLogs,
  logoutAdminPinApi,
  setupAdminPinApi,
  triggerAdminRobotSync,
  updateAdminRobotConfig,
  verifyAdminPinApi,
  type AdminDiagnosticsPayload,
  type AdminPinStatusPayload,
  type ClientErrorEntry,
} from '../lib/api';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import { OFFICIAL_LEAGUE_LOGO_MAP } from '../lib/leagueLogos';
import {
  generarCalendarioTodosContraTodos,
  recalcularClasificacionDesdePartidos,
  sanitizarGoles,
  type CustomTournamentMatchRecord,
  type CustomTournamentRecord,
} from '../lib/standingsCalculator';
import type { League, Match, TeamSummary, WorldPlayerItem } from '../types/football';

type AdminTab =
  | 'news'
  | 'tournaments'
  | 'teams'
  | 'leagues'
  | 'content'
  | 'users'
  | 'system'
  | 'data';
const NEWS_CATEGORIES = [
  'LaLiga',
  'Champions',
  'Fichajes',
  'Internacional',
  'Análisis',
  'Mercado de transferencias',
  'Clubes',
  'Selecciones',
  'Marruecos',
  'Comunicados oficiales',
  'Fútbol femenino',
] as const;

interface AdminNewsDoc {
  id: string;
  title: string;
  summary: string;
  content: string;
  category: string;
  imageUrl?: string;
  authorName: string;
  authorUid: string;
  published: boolean;
  featured: boolean;
}

interface AdminTeamDoc {
  docId: string;
  teamId: number;
  name: string;
  shortCode: string;
  country: string;
  leagueName: string;
  logoUrl?: string;
  featured: boolean;
  publicVisible: boolean;
}

interface AdminLeagueDoc {
  docId: string;
  leagueId: number;
  name: string;
  country: string;
  logoUrl?: string;
  priority: number;
  featured: boolean;
  publicVisible: boolean;
}

interface SiteContentDoc {
  docId: string;
  bannerTitle: string;
  bannerMessage: string;
  bannerActive: boolean;
  spotlightText: string;
  publicVisible: boolean;
}

interface AdminUserRow {
  uid: string;
  displayName: string;
  email?: string;
  provider?: string;
  favoriteTeamsCount: number;
  favoriteLeaguesCount: number;
}

interface AdminRoleRow {
  uid: string;
  email: string;
  displayName: string;
}

export function AdminPage() {
  const { user, authReady, isAdmin, openAuthModal, signInWithGoogle } = useAuth();
  const { triggerTestAlert } = useLiveNotifications();
  const [tab, setTab] = useState<AdminTab>('news');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Server-verified Admin PIN session (token kept strictly in React memory)
  const [pinStatus, setPinStatus] = useState<AdminPinStatusPayload | null>(null);
  const [pinStatusLoading, setPinStatusLoading] = useState(true);
  const [adminPinToken, setAdminPinToken] = useState<string | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinBusy, setPinBusy] = useState(false);
  const [changePinOpen, setChangePinOpen] = useState(false);
  const [newAdminPin, setNewAdminPin] = useState('');

  useEffect(() => {
    let cancelled = false;
    setPinStatusLoading(true);
    fetchAdminPinStatus()
      .then((status) => {
        if (!cancelled) setPinStatus(status);
      })
      .catch(() => {
        if (!cancelled) setPinStatus({ configured: true, source: 'claimed' });
      })
      .finally(() => {
        if (!cancelled) setPinStatusLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const isPrimaryAdmin =
    Boolean(user?.emailVerified) && user?.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL;

  // Data stores
  const [newsList, setNewsList] = useState<AdminNewsDoc[]>([]);
  const [managedTeams, setManagedTeams] = useState<AdminTeamDoc[]>([]);
  const [managedLeagues, setManagedLeagues] = useState<AdminLeagueDoc[]>([]);
  const [siteContentExists, setSiteContentExists] = useState(false);
  const [usersList, setUsersList] = useState<AdminUserRow[]>([]);
  const [adminRoles, setAdminRoles] = useState<AdminRoleRow[]>([]);

  // Reference pickers from API
  const [apiTeams, setApiTeams] = useState<TeamSummary[]>([]);
  const [apiLeagues, setApiLeagues] = useState<League[]>([]);

  // News form
  const [newsTitle, setNewsTitle] = useState('');
  const [newsSummary, setNewsSummary] = useState('');
  const [newsContent, setNewsContent] = useState('');
  const [newsCategory, setNewsCategory] = useState<string>('LaLiga');
  const [newsImageUrl, setNewsImageUrl] = useState('');
  const [newsPublished, setNewsPublished] = useState(true);
  const [newsFeatured, setNewsFeatured] = useState(false);

  const { refreshLogoOverrides, applyTeamOverride, applyLeagueOverride } = useLogoOverrides();

  // Team form
  const [selectedTeamId, setSelectedTeamId] = useState<number>(86);
  const [teamLogoUrl, setTeamLogoUrl] = useState('');
  const [teamFeatured, setTeamFeatured] = useState(true);
  const [teamPublic, setTeamPublic] = useState(true);

  // League form
  const [selectedLeagueId, setSelectedLeagueId] = useState<number>(140);
  const [leagueLogoUrl, setLeagueLogoUrl] = useState('');
  const [leaguePriority, setLeaguePriority] = useState<number>(10);
  const [leagueFeatured, setLeagueFeatured] = useState(true);
  const [leaguePublic, setLeaguePublic] = useState(true);

  // Site content form
  const [bannerTitle, setBannerTitle] = useState('HYMKOORA en directo');
  const [bannerMessage, setBannerMessage] = useState('');
  const [bannerActive, setBannerActive] = useState(false);
  const [spotlightText, setSpotlightText] = useState('');
  const [contentPublic, setContentPublic] = useState(true);

  // Custom tournaments state & forms
  const [customTournaments, setCustomTournaments] = useState<CustomTournamentRecord[]>([]);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string>('');
  const [tournamentMatches, setTournamentMatches] = useState<CustomTournamentMatchRecord[]>([]);
  const [tournName, setTournName] = useState('');
  const [tournCountry, setTournCountry] = useState('España');
  const [tournSeason, setTournSeason] = useState('2025/26');
  const [tournDescription, setTournDescription] = useState('');
  const [tournTeamsText, setTournTeamsText] = useState(
    'Real Madrid\nFC Barcelona\nAtlético de Madrid\nAthletic Club',
  );
  const [tournPublic, setTournPublic] = useState(true);

  const [matchFormDay, setMatchFormDay] = useState<number>(1);
  const [matchFormHome, setMatchFormHome] = useState<string>('');
  const [matchFormAway, setMatchFormAway] = useState<string>('');
  const [matchFormHomeGoals, setMatchFormHomeGoals] = useState<number>(0);
  const [matchFormAwayGoals, setMatchFormAwayGoals] = useState<number>(0);
  const [matchFormPlayed, setMatchFormPlayed] = useState<boolean>(true);

  // System diagnostics & live inspector state
  const [diagnosticsData, setDiagnosticsData] = useState<AdminDiagnosticsPayload | null>(null);
  const [diagnosticsLoading, setDiagnosticsLoading] = useState(false);
  const [clientErrors, setClientErrors] = useState<ClientErrorEntry[]>([]);
  const [inspectorLoading, setInspectorLoading] = useState(false);
  const [inspectorTodayMatches, setInspectorTodayMatches] = useState<Match[]>([]);
  const [inspectorTomorrowMatches, setInspectorTomorrowMatches] = useState<Match[]>([]);
  const [inspectorPlayers, setInspectorPlayers] = useState<WorldPlayerItem[]>([]);
  const [inspectorQuery, setInspectorQuery] = useState('');

  const loadAdminData = useCallback(async () => {
    if (!user || !isAdmin) return;
    setBusy(true);
    try {
      const [teamsRes, leaguesRes] = await Promise.all([
        fetchAllTeams().catch(() => ({ data: [] as TeamSummary[] })),
        fetchLeagues().catch(() => ({ data: [] as League[] })),
      ]);
      setApiTeams(teamsRes.data ?? []);
      setApiLeagues(leaguesRes.data ?? []);

      if (isPrimaryAdmin) {
        const [newsSnap, teamSnap, leagueSnap, contentSnap, usersSnap, rolesSnap, tournSnap] =
          await Promise.all([
            getDocs(collection(db, 'news')).catch((err) => {
              handleFirestoreError(err, OperationType.LIST, 'news');
              return null;
            }),
            getDocs(collection(db, 'admin_teams')).catch(() => null),
            getDocs(collection(db, 'admin_leagues')).catch(() => null),
            getDocs(collection(db, 'site_content')).catch(() => null),
            getDocs(collection(db, 'users')).catch(() => null),
            getDocs(collection(db, 'admins')).catch(() => null),
            getDocs(collection(db, 'custom_tournaments')).catch(() => null),
          ]);

        if (newsSnap) {
          setNewsList(
            newsSnap.docs.map((d) => {
              const x = d.data() as AdminNewsDoc;
              return { ...x, id: x.id || d.id };
            }),
          );
        }
        if (teamSnap) {
          setManagedTeams(
            teamSnap.docs.map((d) => ({
              docId: d.id,
              ...(d.data() as Omit<AdminTeamDoc, 'docId'>),
            })),
          );
        }
        if (leagueSnap) {
          setManagedLeagues(
            leagueSnap.docs.map((d) => ({
              docId: d.id,
              ...(d.data() as Omit<AdminLeagueDoc, 'docId'>),
            })),
          );
        }
        if (contentSnap) {
          const main = contentSnap.docs.find((d) => d.id === 'main');
          if (main) {
            const c = main.data() as SiteContentDoc;
            setSiteContentExists(true);
            setBannerTitle(c.bannerTitle ?? '');
            setBannerMessage(c.bannerMessage ?? '');
            setBannerActive(Boolean(c.bannerActive));
            setSpotlightText(c.spotlightText ?? '');
            setContentPublic(Boolean(c.publicVisible));
          } else {
            setSiteContentExists(false);
          }
        }
        if (usersSnap) {
          setUsersList(
            usersSnap.docs.map((d) => {
              const u = d.data() as {
                uid?: string;
                displayName?: string;
                email?: string;
                provider?: string;
                favoriteTeamIds?: number[];
                favoriteLeagueIds?: number[];
              };
              return {
                uid: u.uid || d.id,
                displayName: u.displayName || 'Aficionado',
                email: u.email,
                provider: u.provider,
                favoriteTeamsCount: u.favoriteTeamIds?.length ?? 0,
                favoriteLeaguesCount: u.favoriteLeagueIds?.length ?? 0,
              };
            }),
          );
        }
        if (rolesSnap) {
          setAdminRoles(
            rolesSnap.docs.map((d) => d.data() as AdminRoleRow),
          );
        }
        if (tournSnap) {
          const loadedTournaments: CustomTournamentRecord[] = tournSnap.docs.map((d) => {
            const raw = d.data() as Partial<CustomTournamentRecord>;
            return {
              id: raw.id || d.id,
              name: raw.name || 'Torneo HYMKOORA',
              country: raw.country || 'Internacional',
              season: raw.season || '2025/26',
              description: raw.description,
              teamNames: Array.isArray(raw.teamNames) ? raw.teamNames : [],
              publicVisible: Boolean(raw.publicVisible),
            };
          });
          setCustomTournaments(loadedTournaments);
          setSelectedTournamentId((prev) =>
            prev && loadedTournaments.some((t) => t.id === prev)
              ? prev
              : loadedTournaments[0]?.id ?? '',
          );
        }
      }
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Error cargando datos del panel.',
      });
    } finally {
      setBusy(false);
    }
  }, [user, isAdmin, isPrimaryAdmin]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  useEffect(() => {
    const managed = managedTeams.find((m) => m.teamId === selectedTeamId);
    const apiMatch = apiTeams.find((t) => t.id === selectedTeamId);
    setTeamLogoUrl(managed?.logoUrl ?? apiMatch?.logo ?? '');
  }, [selectedTeamId, managedTeams, apiTeams]);

  useEffect(() => {
    const managed = managedLeagues.find((m) => m.leagueId === selectedLeagueId);
    const apiMatch = apiLeagues.find((l) => l.id === selectedLeagueId);
    setLeagueLogoUrl(
      managed?.logoUrl ?? OFFICIAL_LEAGUE_LOGO_MAP[selectedLeagueId] ?? apiMatch?.logo ?? '',
    );
  }, [selectedLeagueId, managedLeagues, apiLeagues]);

  const loadSystemDiagnostics = useCallback(async () => {
    if (!adminPinToken) return;
    setDiagnosticsLoading(true);
    setClientErrors(getClientErrorLogs());
    try {
      const payload = await fetchAdminDiagnostics(adminPinToken);
      setDiagnosticsData(payload);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo leer el diagnóstico del servidor.';
      if (/caducada|requerida/i.test(msg)) {
        setAdminPinToken(null);
      }
      setFeedback({ kind: 'err', text: msg });
    } finally {
      setDiagnosticsLoading(false);
    }
  }, [adminPinToken]);

  const loadDataInspector = useCallback(async () => {
    setInspectorLoading(true);
    try {
      const todayIso = new Intl.DateTimeFormat('en-CA', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date());
      const dt = new Date(`${todayIso}T12:00:00`);
      dt.setDate(dt.getDate() + 1);
      const tomorrowIso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;

      const [robotRes, tomorrowRes, playersRes] = await Promise.all([
        fetchRobotStatus().catch(() => null),
        fetchFixtures({ date: tomorrowIso }).catch(() => null),
        fetchPlayersDirectory({ leagueId: 'all' }).catch(() => null),
      ]);
      if (robotRes) setInspectorTodayMatches(robotRes.matches ?? []);
      if (tomorrowRes) setInspectorTomorrowMatches(tomorrowRes.data ?? []);
      if (playersRes) setInspectorPlayers(playersRes.data?.players ?? []);
    } finally {
      setInspectorLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'system' && adminPinToken && user && isAdmin) {
      void loadSystemDiagnostics();
    } else if (tab === 'data' && user && isAdmin) {
      void loadDataInspector();
    }
  }, [tab, adminPinToken, user, isAdmin, loadSystemDiagnostics, loadDataInspector]);

  const loadSelectedTournamentMatches = useCallback(
    async (tournamentId: string) => {
      if (!user || !isAdmin || !tournamentId) {
        setTournamentMatches([]);
        return;
      }
      try {
        const snap = await getDocs(
          collection(db, 'custom_tournaments', tournamentId, 'matches'),
        );
        const rows: CustomTournamentMatchRecord[] = snap.docs
          .map((d) => {
            const raw = d.data() as Partial<CustomTournamentMatchRecord>;
            return {
              id: raw.id || d.id,
              tournamentId,
              matchday: Number(raw.matchday) || 1,
              homeTeam: raw.homeTeam || '',
              awayTeam: raw.awayTeam || '',
              homeGoals: sanitizarGoles(Number(raw.homeGoals) || 0),
              awayGoals: sanitizarGoles(Number(raw.awayGoals) || 0),
              played: Boolean(raw.played),
              publicVisible: Boolean(raw.publicVisible),
            };
          })
          .sort((a, b) => a.matchday - b.matchday || a.homeTeam.localeCompare(b.homeTeam, 'es'));
        setTournamentMatches(rows);
      } catch (err) {
        try {
          handleFirestoreError(
            err,
            OperationType.LIST,
            `custom_tournaments/${tournamentId}/matches`,
          );
        } catch (e2) {
          setFeedback({
            kind: 'err',
            text: e2 instanceof Error ? e2.message : 'No se pudieron cargar los partidos del torneo.',
          });
        }
      }
    },
    [user, isAdmin],
  );

  const selectedTournament =
    customTournaments.find((t) => t.id === selectedTournamentId) ?? null;

  useEffect(() => {
    if (selectedTournamentId) {
      void loadSelectedTournamentMatches(selectedTournamentId);
    } else {
      setTournamentMatches([]);
    }
  }, [selectedTournamentId, loadSelectedTournamentMatches]);

  useEffect(() => {
    if (selectedTournament && selectedTournament.teamNames.length >= 2) {
      setMatchFormHome((prev) =>
        selectedTournament.teamNames.includes(prev)
          ? prev
          : selectedTournament.teamNames[0],
      );
      setMatchFormAway((prev) => {
        if (selectedTournament.teamNames.includes(prev) && prev !== selectedTournament.teamNames[0]) {
          return prev;
        }
        return selectedTournament.teamNames[1] ?? selectedTournament.teamNames[0];
      });
    }
  }, [selectedTournament]);

  const handleCreateNews = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const title = newsTitle.trim();
    const summary = newsSummary.trim();
    const content = newsContent.trim();
    if (title.length < 3 || summary.length < 5 || content.length < 5) {
      setFeedback({
        kind: 'err',
        text: 'Completa título (mín. 3), resumen (mín. 5) y contenido (mín. 5 caracteres).',
      });
      return;
    }
    const id = `news_${Date.now()}`;
    setBusy(true);
    setFeedback(null);
    try {
      await setDoc(doc(db, 'news', id), {
        id,
        title: title.slice(0, 160),
        summary: summary.slice(0, 500),
        content: content.slice(0, 4000),
        category: NEWS_CATEGORIES.includes(newsCategory as (typeof NEWS_CATEGORIES)[number])
          ? newsCategory
          : 'LaLiga',
        ...(newsImageUrl.trim() ? { imageUrl: newsImageUrl.trim().slice(0, 500) } : {}),
        authorName: (user.displayName || 'Administrador HYMKOORA').slice(0, 100),
        authorUid: user.uid,
        published: newsPublished,
        featured: newsFeatured,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewsTitle('');
      setNewsSummary('');
      setNewsContent('');
      setNewsImageUrl('');
      setFeedback({ kind: 'ok', text: 'Noticia guardada y sincronizada en Firestore.' });
      await loadAdminData();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, `news/${id}`);
      } catch (e2) {
        setFeedback({
          kind: 'err',
          text: e2 instanceof Error ? e2.message : 'No se pudo crear la noticia.',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleToggleNewsPublished = async (item: AdminNewsDoc) => {
    setBusy(true);
    try {
      await updateDoc(doc(db, 'news', item.id), {
        published: !item.published,
        updatedAt: serverTimestamp(),
        ...(item.imageUrl ? { imageUrl: item.imageUrl } : { imageUrl: deleteField() }),
      });
      await loadAdminData();
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'No se pudo actualizar la noticia.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteNews = async (newsId: string) => {
    setBusy(true);
    try {
      await deleteDoc(doc(db, 'news', newsId));
      setFeedback({ kind: 'ok', text: 'Noticia eliminada.' });
      await loadAdminData();
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'No se pudo eliminar la noticia.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveTeam = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const found = apiTeams.find((t) => t.id === selectedTeamId);
    if (!found) {
      setFeedback({ kind: 'err', text: 'Selecciona un equipo válido del listado.' });
      return;
    }
    const cleanLogo = teamLogoUrl.trim().slice(0, 500);
    if (cleanLogo && !/^https:\/\//i.test(cleanLogo)) {
      setFeedback({ kind: 'err', text: 'La URL del escudo debe empezar por https://.' });
      return;
    }
    const docId = `team_${found.id}`;
    const already = managedTeams.some((m) => m.docId === docId);
    setBusy(true);
    setFeedback(null);
    try {
      const effectiveLogo = cleanLogo || found.logo || '';
      if (already) {
        await updateDoc(doc(db, 'admin_teams', docId), {
          name: found.name.slice(0, 100),
          shortCode: (found.shortCode || found.name.slice(0, 3).toUpperCase()).slice(0, 10),
          country: (found.country || 'Internacional').slice(0, 60),
          leagueName: (found.leagueName || 'Fútbol').slice(0, 100),
          logoUrl: effectiveLogo ? effectiveLogo.slice(0, 500) : deleteField(),
          featured: teamFeatured,
          publicVisible: teamPublic,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'admin_teams', docId), {
          teamId: found.id,
          name: found.name.slice(0, 100),
          shortCode: (found.shortCode || found.name.slice(0, 3).toUpperCase()).slice(0, 10),
          country: (found.country || 'Internacional').slice(0, 60),
          leagueName: (found.leagueName || 'Fútbol').slice(0, 100),
          ...(effectiveLogo ? { logoUrl: effectiveLogo.slice(0, 500) } : {}),
          featured: teamFeatured,
          publicVisible: teamPublic,
          updatedBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      applyTeamOverride({
        teamId: found.id,
        name: found.name,
        logoUrl: teamPublic && cleanLogo ? cleanLogo : undefined,
      });
      setFeedback({ kind: 'ok', text: `Equipo ${found.name} guardado con su escudo oficial.` });
      await loadAdminData();
      void refreshLogoOverrides();
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'No se pudo guardar el equipo.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveLeague = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const found = apiLeagues.find((l) => l.id === selectedLeagueId);
    if (!found) {
      setFeedback({ kind: 'err', text: 'Selecciona una competición válida.' });
      return;
    }
    const cleanLogo = leagueLogoUrl.trim().slice(0, 500);
    if (cleanLogo && !/^https:\/\//i.test(cleanLogo)) {
      setFeedback({ kind: 'err', text: 'La URL del logo debe empezar por https://.' });
      return;
    }
    const docId = `league_${found.id}`;
    const already = managedLeagues.some((m) => m.docId === docId);
    const safePriority = Math.max(0, Math.min(1000, Math.trunc(Number(leaguePriority) || 0)));
    setBusy(true);
    setFeedback(null);
    try {
      if (already) {
        await updateDoc(doc(db, 'admin_leagues', docId), {
          name: found.name.slice(0, 100),
          country: (found.country || 'Mundo').slice(0, 60),
          logoUrl: cleanLogo ? cleanLogo : deleteField(),
          priority: safePriority,
          featured: leagueFeatured,
          publicVisible: leaguePublic,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'admin_leagues', docId), {
          leagueId: found.id,
          name: found.name.slice(0, 100),
          country: (found.country || 'Mundo').slice(0, 60),
          ...(cleanLogo ? { logoUrl: cleanLogo } : {}),
          priority: safePriority,
          featured: leagueFeatured,
          publicVisible: leaguePublic,
          updatedBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      applyLeagueOverride({
        leagueId: found.id,
        logoUrl: leaguePublic && cleanLogo ? cleanLogo : undefined,
      });
      setFeedback({ kind: 'ok', text: `Competición ${found.name} y logotipo actualizados.` });
      await loadAdminData();
      void refreshLogoOverrides();
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'No se pudo guardar la competición.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSiteContent = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    setFeedback(null);
    try {
      if (siteContentExists) {
        await updateDoc(doc(db, 'site_content', 'main'), {
          bannerTitle: bannerTitle.trim().slice(0, 140),
          bannerMessage: bannerMessage.trim().slice(0, 400),
          bannerActive,
          spotlightText: spotlightText.trim().slice(0, 300),
          publicVisible: contentPublic,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'site_content', 'main'), {
          docId: 'main',
          bannerTitle: bannerTitle.trim().slice(0, 140),
          bannerMessage: bannerMessage.trim().slice(0, 400),
          bannerActive,
          spotlightText: spotlightText.trim().slice(0, 300),
          publicVisible: contentPublic,
          updatedBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setSiteContentExists(true);
      setFeedback({ kind: 'ok', text: 'Contenido global actualizado en toda la plataforma.' });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'No se pudo actualizar el contenido.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleAdminRole = async (u: AdminUserRow, currentlyAdmin: boolean) => {
    if (!user || !isPrimaryAdmin || u.uid === user.uid) return;
    setBusy(true);
    setFeedback(null);
    try {
      if (currentlyAdmin) {
        await deleteDoc(doc(db, 'admins', u.uid));
        setFeedback({ kind: 'ok', text: `Permiso de administrador revocado para ${u.displayName}.` });
      } else {
        await setDoc(doc(db, 'admins', u.uid), {
          uid: u.uid,
          email: (u.email || 'sin-correo@hymkoora.com').slice(0, 180),
          displayName: (u.displayName || 'Admin HYMKOORA').slice(0, 100),
          grantedBy: user.uid,
          createdAt: serverTimestamp(),
        });
        setFeedback({ kind: 'ok', text: `Rol de administrador asignado a ${u.displayName}.` });
      }
      await loadAdminData();
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'No se pudo actualizar el rol de administrador.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateCustomTournament = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const name = tournName.trim().slice(0, 120);
    const country = tournCountry.trim().slice(0, 60);
    const season = tournSeason.trim().slice(0, 32);
    const description = tournDescription.trim().slice(0, 400);
    const teamNames = Array.from(
      new Set(
        tournTeamsText
          .split(/\r?\n|,/)
          .map((t) => t.trim().slice(0, 60))
          .filter(Boolean),
      ),
    ).slice(0, 24);

    if (name.length < 2 || country.length < 2 || season.length < 2) {
      setFeedback({
        kind: 'err',
        text: 'Completa nombre, país y temporada (mínimo 2 caracteres cada uno).',
      });
      return;
    }
    if (teamNames.length < 2) {
      setFeedback({
        kind: 'err',
        text: 'Introduce al menos 2 equipos distintos (uno por línea o separados por coma).',
      });
      return;
    }

    const id = `tourn_${Date.now()}`;
    setBusy(true);
    setFeedback(null);
    try {
      await setDoc(doc(db, 'custom_tournaments', id), {
        id,
        name,
        country,
        season,
        ...(description ? { description } : {}),
        teamNames,
        publicVisible: tournPublic,
        updatedBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTournName('');
      setTournDescription('');
      setSelectedTournamentId(id);
      setFeedback({
        kind: 'ok',
        text: `Torneo "${name}" guardado en Firestore con ${teamNames.length} equipos.`,
      });
      await loadAdminData();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, `custom_tournaments/${id}`);
      } catch (e2) {
        setFeedback({
          kind: 'err',
          text: e2 instanceof Error ? e2.message : 'No se pudo crear el torneo.',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleToggleTournamentVisibility = async (t: CustomTournamentRecord) => {
    if (!user) return;
    const nextPublic = !t.publicVisible;
    setBusy(true);
    setFeedback(null);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'custom_tournaments', t.id), {
        publicVisible: nextPublic,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
      const matchesSnap = await getDocs(
        collection(db, 'custom_tournaments', t.id, 'matches'),
      );
      for (const mDoc of matchesSnap.docs) {
        batch.update(mDoc.ref, {
          publicVisible: nextPublic,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      setFeedback({
        kind: 'ok',
        text: nextPublic
          ? `Torneo "${t.name}" publicado en la Calculadora HYMKOORA.`
          : `Torneo "${t.name}" ocultado al público.`,
      });
      await loadAdminData();
      if (selectedTournamentId === t.id) {
        await loadSelectedTournamentMatches(t.id);
      }
    } catch (err) {
      try {
        handleFirestoreError(
          err,
          OperationType.UPDATE,
          `custom_tournaments/${t.id}`,
        );
      } catch (e2) {
        setFeedback({
          kind: 'err',
          text: e2 instanceof Error ? e2.message : 'No se pudo cambiar la visibilidad.',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteTournament = async (tournamentId: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      const matchesSnap = await getDocs(
        collection(db, 'custom_tournaments', tournamentId, 'matches'),
      );
      if (!matchesSnap.empty) {
        const batch = writeBatch(db);
        for (const mDoc of matchesSnap.docs) {
          batch.delete(mDoc.ref);
        }
        await batch.commit();
      }
      await deleteDoc(doc(db, 'custom_tournaments', tournamentId));
      if (selectedTournamentId === tournamentId) {
        setSelectedTournamentId('');
        setTournamentMatches([]);
      }
      setFeedback({ kind: 'ok', text: 'Torneo y partidos eliminados de Firestore.' });
      await loadAdminData();
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'No se pudo eliminar el torneo.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleAddTournamentMatch = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !selectedTournament) return;
    if (!matchFormHome || !matchFormAway || matchFormHome === matchFormAway) {
      setFeedback({
        kind: 'err',
        text: 'Elige un equipo local y un visitante distintos.',
      });
      return;
    }
    const matchId = `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const safeDay = Math.max(1, Math.min(99, Math.trunc(Number(matchFormDay) || 1)));
    const homeGoals = sanitizarGoles(matchFormHomeGoals);
    const awayGoals = sanitizarGoles(matchFormAwayGoals);
    setBusy(true);
    setFeedback(null);
    try {
      await setDoc(
        doc(db, 'custom_tournaments', selectedTournament.id, 'matches', matchId),
        {
          id: matchId,
          tournamentId: selectedTournament.id,
          matchday: safeDay,
          homeTeam: matchFormHome,
          awayTeam: matchFormAway,
          homeGoals,
          awayGoals,
          played: matchFormPlayed,
          publicVisible: selectedTournament.publicVisible,
          updatedBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      );
      setFeedback({
        kind: 'ok',
        text: `Partido ${matchFormHome} ${homeGoals}-${awayGoals} ${matchFormAway} guardado.`,
      });
      await loadSelectedTournamentMatches(selectedTournament.id);
    } catch (err) {
      try {
        handleFirestoreError(
          err,
          OperationType.CREATE,
          `custom_tournaments/${selectedTournament.id}/matches/${matchId}`,
        );
      } catch (e2) {
        setFeedback({
          kind: 'err',
          text: e2 instanceof Error ? e2.message : 'No se pudo guardar el partido.',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateTournamentMatch = async (
    match: CustomTournamentMatchRecord,
    nextHomeGoals: number,
    nextAwayGoals: number,
    nextPlayed: boolean,
  ) => {
    if (!user || !selectedTournament) return;
    setBusy(true);
    try {
      await updateDoc(
        doc(db, 'custom_tournaments', selectedTournament.id, 'matches', match.id),
        {
          homeGoals: sanitizarGoles(nextHomeGoals),
          awayGoals: sanitizarGoles(nextAwayGoals),
          played: nextPlayed,
          publicVisible: selectedTournament.publicVisible,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        },
      );
      await loadSelectedTournamentMatches(selectedTournament.id);
    } catch (err) {
      try {
        handleFirestoreError(
          err,
          OperationType.UPDATE,
          `custom_tournaments/${selectedTournament.id}/matches/${match.id}`,
        );
      } catch (e2) {
        setFeedback({
          kind: 'err',
          text: e2 instanceof Error ? e2.message : 'No se pudo actualizar el marcador.',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateTournamentCalendar = async () => {
    if (!user || !selectedTournament) return;
    const generated = generarCalendarioTodosContraTodos(
      selectedTournament.teamNames,
      false,
    );
    if (generated.length === 0) return;
    setBusy(true);
    setFeedback(null);
    try {
      const batch = writeBatch(db);
      for (const m of generated) {
        const ref = doc(
          db,
          'custom_tournaments',
          selectedTournament.id,
          'matches',
          m.id,
        );
        batch.set(ref, {
          id: m.id,
          tournamentId: selectedTournament.id,
          matchday: m.matchday,
          homeTeam: m.homeTeam,
          awayTeam: m.awayTeam,
          homeGoals: 0,
          awayGoals: 0,
          played: false,
          publicVisible: selectedTournament.publicVisible,
          updatedBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      setFeedback({
        kind: 'ok',
        text: `${generated.length} partidos generados para "${selectedTournament.name}".`,
      });
      await loadSelectedTournamentMatches(selectedTournament.id);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'No se pudo generar el calendario.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteTournamentMatch = async (matchId: string) => {
    if (!selectedTournament) return;
    setBusy(true);
    try {
      await deleteDoc(
        doc(db, 'custom_tournaments', selectedTournament.id, 'matches', matchId),
      );
      await loadSelectedTournamentMatches(selectedTournament.id);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'No se pudo eliminar el partido.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handlePinGateSubmit = async () => {
    if (!/^\d{4,6}$/.test(pinInput)) {
      setPinError('Introduce un PIN numérico de 4 a 6 dígitos.');
      return;
    }
    setPinBusy(true);
    setPinError(null);
    try {
      const res =
        pinStatus?.source === 'unclaimed'
          ? await setupAdminPinApi(pinInput)
          : await verifyAdminPinApi(pinInput);
      setAdminPinToken(res.token);
      setPinStatus({ configured: true, source: res.source });
      setPinInput('');
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'PIN administrador incorrecto.');
    } finally {
      setPinBusy(false);
    }
  };

  const handleChangeAdminPin = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminPinToken) return;
    if (!/^\d{4,6}$/.test(newAdminPin)) {
      setFeedback({ kind: 'err', text: 'El nuevo PIN debe tener entre 4 y 6 dígitos.' });
      return;
    }
    setPinBusy(true);
    setFeedback(null);
    try {
      const res = await setupAdminPinApi(newAdminPin, adminPinToken);
      setAdminPinToken(res.token);
      setNewAdminPin('');
      setChangePinOpen(false);
      setFeedback({ kind: 'ok', text: 'PIN de administrador HYMKOORA actualizado correctamente.' });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'No se pudo cambiar el PIN administrador.',
      });
    } finally {
      setPinBusy(false);
    }
  };

  const handleLockAdminPanel = async () => {
    if (adminPinToken) {
      await logoutAdminPinApi(adminPinToken).catch(() => {});
    }
    setAdminPinToken(null);
    setDiagnosticsData(null);
    setPinInput('');
    setPinError(null);
    setChangePinOpen(false);
  };

  const handleClearServerCache = async () => {
    if (!adminPinToken) return;
    setDiagnosticsLoading(true);
    try {
      const res = await clearAdminServerCache(adminPinToken);
      setFeedback({
        kind: 'ok',
        text: `Caché del servidor limpiada (${res.clearedEntries} entradas liberadas).`,
      });
      await loadSystemDiagnostics();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo limpiar la caché.';
      if (/caducada|requerida/i.test(msg)) setAdminPinToken(null);
      setFeedback({ kind: 'err', text: msg });
    } finally {
      setDiagnosticsLoading(false);
    }
  };

  const handleClearErrorLogs = async () => {
    if (!adminPinToken) return;
    setDiagnosticsLoading(true);
    try {
      clearClientErrorLogs();
      setClientErrors([]);
      const res = await clearAdminServerErrors(adminPinToken);
      setFeedback({
        kind: 'ok',
        text: `Registros limpiados (${res.clearedErrors} entradas del servidor eliminadas).`,
      });
      await loadSystemDiagnostics();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo limpiar el registro de errores.';
      if (/caducada|requerida/i.test(msg)) setAdminPinToken(null);
      setFeedback({ kind: 'err', text: msg });
    } finally {
      setDiagnosticsLoading(false);
    }
  };

  const handleAdminRobotSync = async () => {
    if (!adminPinToken) return;
    setDiagnosticsLoading(true);
    try {
      await triggerAdminRobotSync(adminPinToken);
      setFeedback({ kind: 'ok', text: 'Sincronización manual del Robot HYMKOORA completada.' });
      await loadSystemDiagnostics();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo ejecutar la sincronización.';
      if (/caducada|requerida/i.test(msg)) setAdminPinToken(null);
      setFeedback({ kind: 'err', text: msg });
    } finally {
      setDiagnosticsLoading(false);
    }
  };

  const handleToggleAdminRobot = async () => {
    if (!adminPinToken || !diagnosticsData) return;
    setDiagnosticsLoading(true);
    try {
      await updateAdminRobotConfig(adminPinToken, { enabled: !diagnosticsData.robot.enabled });
      setFeedback({
        kind: 'ok',
        text: !diagnosticsData.robot.enabled
          ? 'Monitor automático HYMKOORA activado.'
          : 'Monitor automático HYMKOORA pausado.',
      });
      await loadSystemDiagnostics();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo actualizar el robot.';
      if (/caducada|requerida/i.test(msg)) setAdminPinToken(null);
      setFeedback({ kind: 'err', text: msg });
    } finally {
      setDiagnosticsLoading(false);
    }
  };

  const handleDownloadBackup = () => {
    try {
      const payload = {
        app: 'HYMKOORA',
        generatedAt: new Date().toISOString(),
        exportedBy: user?.email || user?.uid || 'admin',
        news: newsList,
        managedTeams,
        managedLeagues,
        customTournaments,
        siteContent: {
          bannerTitle,
          bannerMessage,
          bannerActive,
          spotlightText,
          publicVisible: contentPublic,
        },
        diagnostics: diagnosticsData,
        clientErrors,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `hymkoora-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setFeedback({
        kind: 'ok',
        text: 'Copia de seguridad (.json) descargada correctamente.',
      });
    } catch {
      setFeedback({
        kind: 'err',
        text: 'No se pudo generar la copia de seguridad.',
      });
    }
  };

  if (pinStatusLoading) {
    return (
      <div className="p-8 rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] text-center text-sm text-slate-300">
        Verificando acceso de administrador HYMKOORA...
      </div>
    );
  }

  if (!adminPinToken) {
    const isUnclaimed = pinStatus?.source === 'unclaimed';
    return (
      <div className="max-w-md mx-auto my-6 rounded-2xl bg-[#0a1222] border border-[#1d2c4a] p-6 sm:p-7 space-y-5 shadow-2xl">
        <div className="text-center space-y-1.5">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#0066ff]/15 border border-[#00a3ff]/40 flex items-center justify-center text-[#00a3ff]">
            <KeyRound className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-display font-bold text-white">
            {isUnclaimed
              ? 'Configurar PIN Administrador HYMKOORA'
              : 'Acceso Administrador HYMKOORA'}
          </h1>
          <p className="text-xs text-slate-300 leading-relaxed">
            {isUnclaimed
              ? 'Primera configuración del panel: elige tu PIN numérico de administrador (4 a 6 dígitos) para proteger la gestión.'
              : 'Introduce tu PIN numérico de administrador HYMKOORA para desbloquear el panel privado.'}
          </p>
        </div>

        <PinPad
          value={pinInput}
          onChange={(next) => {
            setPinError(null);
            setPinInput(next);
          }}
          onSubmit={() => void handlePinGateSubmit()}
          minLength={4}
          maxLength={6}
          busy={pinBusy}
          error={pinError}
          title={isUnclaimed ? 'Crear PIN Admin HYMKOORA' : 'PIN Administrador HYMKOORA'}
          subtitle={
            isUnclaimed
              ? 'Se guardará cifrado de forma segura en el servidor'
              : 'Verificación segura en el servidor'
          }
          submitLabel={isUnclaimed ? 'Guardar PIN y entrar' : 'Desbloquear panel'}
        />
      </div>
    );
  }

  if (!authReady) {
    return (
      <div className="p-8 rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] text-center text-sm text-slate-300">
        Verificando sesión de administración...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-lg mx-auto my-8 rounded-2xl bg-[#0a1222] border border-[#1d2c4a] p-6 sm:p-8 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#0066ff]/15 border border-[#00a3ff]/40 flex items-center justify-center text-[#00a3ff]">
          <Lock className="w-7 h-7" />
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f5c451]/15 border border-[#f5c451]/40 text-[11px] font-bold text-[#f5c451]">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>PIN Administrador HYMKOORA verificado</span>
        </div>
        <h1 className="text-xl font-display font-bold text-white">
          Conectar cuenta Firebase Administradora
        </h1>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          Para leer y editar noticias, equipos, ligas, contenido y usuarios en la base de datos Firestore, inicia sesión con la cuenta autorizada (<strong className="text-white">{PRIMARY_ADMIN_EMAIL}</strong>).
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="w-full sm:w-auto min-h-[42px] px-5 rounded-xl bg-[#0066ff] hover:bg-[#00a3ff] text-white font-bold text-xs inline-flex items-center justify-center gap-2"
          >
            <LogIn className="w-4 h-4" />
            <span>Entrar con Google</span>
          </button>
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="w-full sm:w-auto min-h-[42px] px-5 rounded-xl bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] text-white font-semibold text-xs"
          >
            Otro método de acceso
          </button>
          <button
            type="button"
            onClick={() => void handleLockAdminPanel()}
            className="w-full sm:w-auto min-h-[42px] px-4 rounded-xl bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] text-slate-300 font-semibold text-xs inline-flex items-center justify-center gap-1.5"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Bloquear PIN</span>
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto my-8 rounded-2xl bg-[#0a1222] border border-red-500/40 p-6 sm:p-8 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-red-500/15 border border-red-500/40 flex items-center justify-center text-red-300">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h1 className="text-xl font-display font-bold text-white">Acceso restringido</h1>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          Has iniciado sesión como <strong className="text-white">{user.email || user.displayName}</strong>
          {!user.emailVerified ? ' (correo pendiente de verificación)' : ''}, pero esta cuenta no tiene permisos de administración en Firestore.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Link
            to="/"
            className="inline-flex items-center justify-center min-h-[40px] px-5 rounded-xl bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold"
          >
            Volver al inicio
          </Link>
          <button
            type="button"
            onClick={() => void handleLockAdminPanel()}
            className="inline-flex items-center justify-center min-h-[40px] px-4 rounded-xl bg-[#05080f] border border-[#1d2c4a] text-slate-300 text-xs font-semibold"
          >
            Bloquear PIN
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#f5c451]">
            <ShieldCheck className="w-4 h-4" />
            <span>Panel privado · PIN Admin verificado · {user.email}</span>
          </div>
          <h1 className="text-2xl font-display font-bold text-white mt-1">
            Administración HYMKOORA
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {pinStatus?.source === 'claimed' && (
            <button
              type="button"
              onClick={() => setChangePinOpen((v) => !v)}
              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0a1222] border border-[#1d2c4a] hover:border-[#00a3ff]/60 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#00a3ff]" />
              <span>Cambiar PIN Admin</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleLockAdminPanel()}
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0a1222] border border-[#1d2c4a] hover:border-red-400/60 text-xs font-semibold text-slate-200 hover:text-red-300 inline-flex items-center gap-1.5"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Bloquear panel</span>
          </button>
          <Link
            to="/noticias"
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#0a1222] border border-[#1d2c4a] hover:border-[#00a3ff]/60 text-xs font-semibold text-[#00a3ff] inline-flex items-center gap-1.5"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Ver Noticias</span>
          </Link>
        </div>
      </div>

      {changePinOpen && pinStatus?.source === 'claimed' && (
        <form
          onSubmit={(e) => void handleChangeAdminPin(e)}
          className="rounded-[13px] bg-[#0a1222] border border-[#00a3ff]/50 p-4 flex flex-wrap items-end gap-3"
        >
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs text-slate-300 mb-1">
              Nuevo PIN Administrador HYMKOORA (4 a 6 dígitos)
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={newAdminPin}
              onChange={(e) => setNewAdminPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="•••••"
              className="w-full min-h-[38px] px-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-sm font-mono tracking-widest text-white focus:outline-none focus:border-[#00a3ff]"
            />
          </div>
          <button
            type="submit"
            disabled={pinBusy || newAdminPin.length < 4}
            className="min-h-[38px] px-4 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] disabled:opacity-50 text-white font-bold text-xs"
          >
            Actualizar PIN
          </button>
          <button
            type="button"
            onClick={() => setChangePinOpen(false)}
            className="min-h-[38px] px-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs text-slate-300"
          >
            Cancelar
          </button>
        </form>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            ['news', 'Noticias', FileText],
            ['tournaments', 'Torneos', Trophy],
            ['teams', 'Equipos', Shield],
            ['leagues', 'Ligas', Globe2],
            ['content', 'Contenido global', Megaphone],
            ['users', 'Usuarios y Roles', Users],
            ['system', 'Sistema y API', Activity],
            ['data', 'Partidos, Jugadores y Logos', Database],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              tab === key
                ? 'bg-[#0066ff] text-white'
                : 'bg-[#0a1222] border border-[#1d2c4a] text-slate-300 hover:text-white'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-xs border flex items-center gap-2 ${
            feedback.kind === 'ok'
              ? 'bg-[#0066ff]/15 border-[#00a3ff]/50 text-sky-200'
              : 'bg-red-500/15 border-red-500/40 text-red-200'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* TAB: NEWS */}
      {tab === 'news' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form
            onSubmit={(e) => void handleCreateNews(e)}
            className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-5 space-y-3.5"
          >
            <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#00a3ff]" />
              <span>Publicar noticia editorial</span>
            </h2>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Titular</label>
              <input
                type="text"
                required
                value={newsTitle}
                onChange={(e) => setNewsTitle(e.target.value)}
                placeholder="Ej. Previa de la jornada europea en horario de España"
                className="w-full min-h-[38px] px-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs sm:text-sm text-white focus:outline-none focus:border-[#00a3ff]"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Categoría</label>
                <select
                  value={newsCategory}
                  onChange={(e) => setNewsCategory(e.target.value)}
                  className="w-full min-h-[38px] px-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs sm:text-sm text-white focus:outline-none focus:border-[#00a3ff]"
                >
                  {NEWS_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">URL imagen (opcional)</label>
                <input
                  type="url"
                  value={newsImageUrl}
                  onChange={(e) => setNewsImageUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full min-h-[38px] px-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs sm:text-sm text-white focus:outline-none focus:border-[#00a3ff]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Resumen corto</label>
              <input
                type="text"
                required
                value={newsSummary}
                onChange={(e) => setNewsSummary(e.target.value)}
                placeholder="Breve entradilla de la noticia..."
                className="w-full min-h-[38px] px-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs sm:text-sm text-white focus:outline-none focus:border-[#00a3ff]"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Contenido completo</label>
              <textarea
                rows={4}
                required
                value={newsContent}
                onChange={(e) => setNewsContent(e.target.value)}
                placeholder="Redacción completa del artículo..."
                className="w-full p-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs sm:text-sm text-white focus:outline-none focus:border-[#00a3ff]"
              />
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-200">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newsPublished}
                  onChange={(e) => setNewsPublished(e.target.checked)}
                />
                <span>Publicar inmediatamente</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newsFeatured}
                  onChange={(e) => setNewsFeatured(e.target.checked)}
                />
                <span>Destacar arriba</span>
              </label>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[40px] px-5 rounded-xl bg-[#0066ff] hover:bg-[#00a3ff] disabled:opacity-50 text-white font-bold text-xs"
            >
              Guardar noticia
            </button>
          </form>

          <div className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-5 space-y-3">
            <h2 className="text-base font-display font-bold text-white">
              Noticias registradas ({newsList.length})
            </h2>
            {newsList.length === 0 ? (
              <p className="text-xs text-slate-400">
                Aún no hay noticias editoriales creadas. Crea la primera en el formulario.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                {newsList.map((n) => (
                  <div
                    key={n.id}
                    className="p-3 rounded-xl bg-[#05080f] border border-[#1d2c4a] space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-[#f5c451]">
                          {n.category} {n.featured ? '· Destacada' : ''}
                        </span>
                        <h3 className="text-xs sm:text-sm font-semibold text-white">{n.title}</h3>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleToggleNewsPublished(n)}
                          className="p-1.5 rounded-lg bg-[#0a1222] border border-[#1d2c4a] text-slate-300 hover:text-[#00a3ff]"
                          title={n.published ? 'Ocultar' : 'Publicar'}
                        >
                          {n.published ? <Eye className="w-3.5 h-3.5 text-[#00a3ff]" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteNews(n.id)}
                          className="p-1.5 rounded-lg bg-[#141e30] border border-[#29374c] text-slate-400 hover:text-red-400"
                          title="Eliminar"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-400 line-clamp-2">{n.summary}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: CUSTOM TOURNAMENTS */}
      {tab === 'tournaments' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <form
              onSubmit={(e) => void handleCreateCustomTournament(e)}
              className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-5 space-y-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#f5c451]" />
                  <span>Crear torneo personalizado</span>
                </h2>
                <Link
                  to="/calculadora"
                  className="text-xs font-semibold text-[#00a3ff] hover:underline"
                >
                  Abrir Calculadora pública
                </Link>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Nombre del torneo</label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={tournName}
                  onChange={(e) => setTournName(e.target.value)}
                  placeholder="Ej. Copa HYMKOORA Verano"
                  className="w-full min-h-[38px] px-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs sm:text-sm text-white focus:outline-none focus:border-[#00a3ff]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">País o región</label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={tournCountry}
                    onChange={(e) => setTournCountry(e.target.value)}
                    placeholder="España / Internacional"
                    className="w-full min-h-[38px] px-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs sm:text-sm text-white focus:outline-none focus:border-[#00a3ff]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Temporada</label>
                  <input
                    type="text"
                    required
                    maxLength={32}
                    value={tournSeason}
                    onChange={(e) => setTournSeason(e.target.value)}
                    placeholder="2025/26"
                    className="w-full min-h-[38px] px-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs sm:text-sm text-white focus:outline-none focus:border-[#00a3ff]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  Descripción breve (opcional)
                </label>
                <input
                  type="text"
                  maxLength={400}
                  value={tournDescription}
                  onChange={(e) => setTournDescription(e.target.value)}
                  placeholder="Reglas o formato del torneo..."
                  className="w-full min-h-[38px] px-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs sm:text-sm text-white focus:outline-none focus:border-[#00a3ff]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  Equipos participantes (uno por línea o separados por coma, 2 a 24)
                </label>
                <textarea
                  rows={4}
                  required
                  value={tournTeamsText}
                  onChange={(e) => setTournTeamsText(e.target.value)}
                  className="w-full p-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs text-white focus:outline-none focus:border-[#00a3ff]"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={tournPublic}
                  onChange={(e) => setTournPublic(e.target.checked)}
                />
                <span>Publicar inmediatamente en la Calculadora HYMKOORA</span>
              </label>
              <div>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[40px] px-5 rounded-xl bg-[#0066ff] hover:bg-[#00a3ff] disabled:opacity-50 text-white font-bold text-xs"
                >
                  Guardar torneo en Firestore
                </button>
              </div>
            </form>

            <div className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-5 space-y-3">
              <h2 className="text-base font-display font-bold text-white">
                Torneos guardados ({customTournaments.length})
              </h2>
              {customTournaments.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Aún no hay torneos personalizados. Crea el primero en el formulario para añadir partidos y publicar la clasificación.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[430px] overflow-y-auto pr-1">
                  {customTournaments.map((t) => {
                    const isSelected = t.id === selectedTournamentId;
                    return (
                      <div
                        key={t.id}
                        className={`p-3 rounded-xl border transition-colors ${
                          isSelected
                            ? 'bg-[#0066ff]/10 border-[#00a3ff]/60'
                            : 'bg-[#05080f] border-[#1d2c4a]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedTournamentId(t.id)}
                            className="text-left min-w-0 flex-1"
                          >
                            <div className="text-xs sm:text-sm font-bold text-white truncate">
                              {t.name}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {t.country} · {t.season} · {t.teamNames.length} equipos ·{' '}
                              <span className={t.publicVisible ? 'text-[#00a3ff]' : 'text-slate-400'}>
                                {t.publicVisible ? 'Público' : 'Oculto'}
                              </span>
                            </div>
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleToggleTournamentVisibility(t)}
                              className="p-1.5 rounded-lg bg-[#0a1222] border border-[#1d2c4a] text-slate-300 hover:text-[#00a3ff]"
                              title={t.publicVisible ? 'Ocultar torneo' : 'Publicar torneo'}
                            >
                              {t.publicVisible ? (
                                <Eye className="w-3.5 h-3.5 text-[#00a3ff]" />
                              ) : (
                                <EyeOff className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteTournament(t.id)}
                              className="p-1.5 rounded-lg bg-[#0a1222] border border-[#1d2c4a] text-slate-400 hover:text-red-400"
                              title="Eliminar torneo"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {selectedTournament && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              <div className="xl:col-span-6 rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-display font-bold text-white">
                      Partidos de {selectedTournament.name}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Añade resultados por goles o genera una vuelta completa
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleGenerateTournamentCalendar()}
                    className="min-h-[34px] px-3 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] text-xs font-semibold text-[#00a3ff] inline-flex items-center gap-1.5"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    <span>Generar 1 vuelta</span>
                  </button>
                </div>

                <form
                  onSubmit={(e) => void handleAddTournamentMatch(e)}
                  className="p-3.5 rounded-xl bg-[#05080f] border border-[#1d2c4a] space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Jornada</label>
                      <input
                        type="number"
                        min={1}
                        max={99}
                        value={matchFormDay}
                        onChange={(e) =>
                          setMatchFormDay(Math.max(1, Math.min(99, Number(e.target.value) || 1)))
                        }
                        className="w-full min-h-[34px] px-2.5 rounded bg-[#0a1222] border border-[#1d2c4a] text-xs font-mono text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Local</label>
                      <select
                        value={matchFormHome}
                        onChange={(e) => setMatchFormHome(e.target.value)}
                        className="w-full min-h-[34px] px-2.5 rounded bg-[#0a1222] border border-[#1d2c4a] text-xs text-white"
                      >
                        {selectedTournament.teamNames.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Visitante</label>
                      <select
                        value={matchFormAway}
                        onChange={(e) => setMatchFormAway(e.target.value)}
                        className="w-full min-h-[34px] px-2.5 rounded bg-[#0a1222] border border-[#1d2c4a] text-xs text-white"
                      >
                        {selectedTournament.teamNames.map((name) => (
                          <option key={name} value={name}>
                            {name}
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
                        value={matchFormHomeGoals}
                        onChange={(e) =>
                          setMatchFormHomeGoals(sanitizarGoles(Number(e.target.value)))
                        }
                        className="w-full min-h-[34px] px-2.5 rounded bg-[#0a1222] border border-[#1d2c4a] text-xs font-mono text-white"
                      />
                    </div>
                    <div className="w-24">
                      <label className="block text-[11px] text-slate-400 mb-1">Goles Visit.</label>
                      <input
                        type="number"
                        min={0}
                        max={99}
                        value={matchFormAwayGoals}
                        onChange={(e) =>
                          setMatchFormAwayGoals(sanitizarGoles(Number(e.target.value)))
                        }
                        className="w-full min-h-[34px] px-2.5 rounded bg-[#0a1222] border border-[#1d2c4a] text-xs font-mono text-white"
                      />
                    </div>
                    <label className="inline-flex items-center gap-1.5 min-h-[34px] text-xs text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={matchFormPlayed}
                        onChange={(e) => setMatchFormPlayed(e.target.checked)}
                      />
                      <span>Jugado</span>
                    </label>
                    <button
                      type="submit"
                      disabled={busy}
                      className="ml-auto min-h-[34px] px-4 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold"
                    >
                      Añadir partido
                    </button>
                  </div>
                </form>

                {tournamentMatches.length === 0 ? (
                  <p className="text-xs text-slate-400 py-3">
                    Aún no hay partidos en este torneo.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                    {tournamentMatches.map((m) => (
                      <div
                        key={m.id}
                        className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span className="font-mono text-[10px] font-bold text-[#00a3ff] w-7 shrink-0">
                            J{m.matchday}
                          </span>
                          <span className="font-semibold text-white truncate flex-1 text-right">
                            {m.homeTeam}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <input
                              type="number"
                              min={0}
                              max={99}
                              defaultValue={m.homeGoals}
                              onBlur={(e) => {
                                const val = sanitizarGoles(Number(e.target.value));
                                if (val !== m.homeGoals) {
                                  void handleUpdateTournamentMatch(m, val, m.awayGoals, true);
                                }
                              }}
                              className="w-11 h-7 text-center rounded bg-[#0a1222] border border-[#1d2c4a] font-mono font-bold text-white"
                            />
                            <span className="text-slate-500 font-mono">-</span>
                            <input
                              type="number"
                              min={0}
                              max={99}
                              defaultValue={m.awayGoals}
                              onBlur={(e) => {
                                const val = sanitizarGoles(Number(e.target.value));
                                if (val !== m.awayGoals) {
                                  void handleUpdateTournamentMatch(m, m.homeGoals, val, true);
                                }
                              }}
                              className="w-11 h-7 text-center rounded bg-[#0a1222] border border-[#1d2c4a] font-mono font-bold text-white"
                            />
                          </div>
                          <span className="font-semibold text-white truncate flex-1">
                            {m.awayTeam}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 ml-auto">
                          <button
                            type="button"
                            onClick={() =>
                              void handleUpdateTournamentMatch(
                                m,
                                m.homeGoals,
                                m.awayGoals,
                                !m.played,
                              )
                            }
                            className={`px-2 py-1 rounded text-[10px] font-semibold border ${
                              m.played
                                ? 'bg-[#0066ff]/15 border-[#00a3ff]/40 text-[#00a3ff]'
                                : 'bg-[#0a1222] border-[#1d2c4a] text-slate-400'
                            }`}
                          >
                            {m.played ? 'Jugado' : 'Pend.'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteTournamentMatch(m.id)}
                            className="p-1 text-slate-400 hover:text-red-400"
                            title="Eliminar partido"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Live recalculated standings preview */}
              <div className="xl:col-span-6 rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] overflow-hidden">
                <div className="px-4 py-3 border-b border-[#1d2c4a] flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-display font-bold text-white">
                      Vista previa clasificación · {selectedTournament.name}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Calculado automáticamente (PTS · DIF · GF)
                    </p>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#1d2c4a] text-[11px] uppercase text-slate-400">
                        <th className="py-2 px-2.5 text-center">#</th>
                        <th className="py-2 px-2.5">Equipo</th>
                        <th className="py-2 px-2 text-center font-mono">PJ</th>
                        <th className="py-2 px-2 text-center font-mono">G</th>
                        <th className="py-2 px-2 text-center font-mono">E</th>
                        <th className="py-2 px-2 text-center font-mono">P</th>
                        <th className="py-2 px-2 text-center font-mono">GF</th>
                        <th className="py-2 px-2 text-center font-mono">GC</th>
                        <th className="py-2 px-2 text-center font-mono">DIF</th>
                        <th className="py-2 px-2.5 text-center font-mono text-[#f5c451]">PTS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1d2c4a]/60">
                      {recalcularClasificacionDesdePartidos(
                        selectedTournament.teamNames,
                        tournamentMatches,
                      ).map((row, idx) => (
                        <tr key={row.nombre} className="h-[38px] hover:bg-[#101c33]/60">
                          <td className="px-2.5 text-center font-mono font-bold tabular-nums text-slate-300">
                            {idx + 1}
                          </td>
                          <td className="px-2.5 font-semibold text-white truncate max-w-[140px]">
                            {row.nombre}
                          </td>
                          <td className="px-2 text-center font-mono tabular-nums text-slate-300">
                            {row.pj}
                          </td>
                          <td className="px-2 text-center font-mono tabular-nums text-slate-300">
                            {row.g}
                          </td>
                          <td className="px-2 text-center font-mono tabular-nums text-slate-300">
                            {row.e}
                          </td>
                          <td className="px-2 text-center font-mono tabular-nums text-slate-400">
                            {row.p}
                          </td>
                          <td className="px-2 text-center font-mono tabular-nums text-slate-300">
                            {row.gf}
                          </td>
                          <td className="px-2 text-center font-mono tabular-nums text-slate-400">
                            {row.gc}
                          </td>
                          <td className="px-2 text-center font-mono tabular-nums text-slate-200">
                            {row.dif > 0 ? `+${row.dif}` : row.dif}
                          </td>
                          <td className="px-2.5 text-center font-mono font-bold tabular-nums text-[#f5c451]">
                            {row.pts}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: TEAMS */}
      {tab === 'teams' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form
            onSubmit={(e) => void handleSaveTeam(e)}
            className="rounded-[13px] bg-[#141e30] border border-[#29374c] p-5 space-y-3.5"
          >
            <h2 className="text-base font-display font-bold text-white">
              Administrar equipos y escudos oficiales
            </h2>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Seleccionar club o selección</label>
              <select
                value={selectedTeamId}
                onChange={(e) => setSelectedTeamId(Number(e.target.value))}
                className="w-full min-h-[38px] px-3 rounded-lg bg-[#101a2b] border border-[#35445a] text-xs sm:text-sm text-white"
              >
                {apiTeams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.country} · {t.leagueName})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="block text-xs text-slate-300">URL oficial del escudo (https://)</label>
                <button
                  type="button"
                  onClick={() => {
                    const apiMatch = apiTeams.find((t) => t.id === selectedTeamId);
                    setTeamLogoUrl(apiMatch?.logo ?? '');
                  }}
                  className="text-[11px] font-semibold text-[#00a3ff] hover:underline"
                >
                  Restablecer oficial
                </button>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-lg bg-[#05080f] border border-[#29374c] flex items-center justify-center shrink-0 p-1">
                  <TeamBadge
                    teamId={selectedTeamId}
                    name={apiTeams.find((t) => t.id === selectedTeamId)?.name ?? 'Club'}
                    logo={teamLogoUrl.trim() || undefined}
                    size="md"
                  />
                </div>
                <input
                  type="url"
                  value={teamLogoUrl}
                  onChange={(e) => setTeamLogoUrl(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 min-h-[38px] px-3 rounded-lg bg-[#101a2b] border border-[#35445a] text-xs text-white"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-200">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={teamFeatured}
                  onChange={(e) => setTeamFeatured(e.target.checked)}
                />
                <span>Destacado en HYMKOORA</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={teamPublic}
                  onChange={(e) => setTeamPublic(e.target.checked)}
                />
                <span>Visible públicamente</span>
              </label>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[40px] px-5 rounded-xl bg-[#0066ff] hover:bg-[#00a3ff] text-white font-bold text-xs"
            >
              Guardar equipo
            </button>
          </form>

          <div className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-5 space-y-3">
            <h2 className="text-base font-display font-bold text-white">
              Equipos gestionados ({managedTeams.length})
            </h2>
            {managedTeams.length === 0 ? (
              <p className="text-xs text-slate-400">Sin equipos fijados en administración aún.</p>
            ) : (
              <div className="space-y-2 max-h-[380px] overflow-y-auto">
                {managedTeams.map((t) => (
                  <div
                    key={t.docId}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#05080f] border border-[#1d2c4a]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <TeamBadge
                        teamId={t.teamId}
                        name={t.name}
                        shortCode={t.shortCode}
                        logo={t.logoUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          {t.name} ({t.shortCode})
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {t.country} · {t.leagueName} {t.featured ? '· Destacado' : ''}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void deleteDoc(doc(db, 'admin_teams', t.docId)).then(() => {
                          applyTeamOverride({ teamId: t.teamId, name: t.name, logoUrl: undefined });
                          void loadAdminData();
                          void refreshLogoOverrides();
                        })
                      }
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-400"
                      title="Eliminar"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: LEAGUES */}
      {tab === 'leagues' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form
            onSubmit={(e) => void handleSaveLeague(e)}
            className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-5 space-y-3.5"
          >
            <h2 className="text-base font-display font-bold text-white">
              Administrar ligas, prioridades y logos
            </h2>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Competición</label>
              <select
                value={selectedLeagueId}
                onChange={(e) => setSelectedLeagueId(Number(e.target.value))}
                className="w-full min-h-[38px] px-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs sm:text-sm text-white"
              >
                {apiLeagues.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} ({l.country})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="block text-xs text-slate-300">URL oficial del logo (https://)</label>
                <button
                  type="button"
                  onClick={() => {
                    const apiMatch = apiLeagues.find((l) => l.id === selectedLeagueId);
                    setLeagueLogoUrl(OFFICIAL_LEAGUE_LOGO_MAP[selectedLeagueId] ?? apiMatch?.logo ?? '');
                  }}
                  className="text-[11px] font-semibold text-[#00a3ff] hover:underline"
                >
                  Restablecer oficial
                </button>
              </div>
              <div className="flex items-center gap-3">
                <LeagueBadge
                  leagueId={selectedLeagueId}
                  name={apiLeagues.find((l) => l.id === selectedLeagueId)?.name ?? 'Liga'}
                  countryCode={apiLeagues.find((l) => l.id === selectedLeagueId)?.countryCode}
                  logo={leagueLogoUrl.trim() || undefined}
                  size="md"
                />
                <input
                  type="url"
                  value={leagueLogoUrl}
                  onChange={(e) => setLeagueLogoUrl(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 min-h-[38px] px-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs text-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Prioridad (0 - 1000)</label>
              <input
                type="number"
                min={0}
                max={1000}
                value={leaguePriority}
                onChange={(e) => setLeaguePriority(Number(e.target.value))}
                className="w-full min-h-[38px] px-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs sm:text-sm text-white"
              />
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-200">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={leagueFeatured}
                  onChange={(e) => setLeagueFeatured(e.target.checked)}
                />
                <span>Destacar competición</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={leaguePublic}
                  onChange={(e) => setLeaguePublic(e.target.checked)}
                />
                <span>Visible públicamente</span>
              </label>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[40px] px-5 rounded-xl bg-[#0066ff] hover:bg-[#00a3ff] text-white font-bold text-xs"
            >
              Guardar competición
            </button>
          </form>

          <div className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-5 space-y-3">
            <h2 className="text-base font-display font-bold text-white">
              Competiciones gestionadas ({managedLeagues.length})
            </h2>
            {managedLeagues.length === 0 ? (
              <p className="text-xs text-slate-400">Sin ligas personalizadas aún.</p>
            ) : (
              <div className="space-y-2 max-h-[380px] overflow-y-auto">
                {managedLeagues.map((l) => (
                  <div
                    key={l.docId}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#05080f] border border-[#1d2c4a]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <LeagueBadge
                        leagueId={l.leagueId}
                        name={l.name}
                        logo={l.logoUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate flex items-center gap-1.5">
                          {l.featured && <Star className="w-3 h-3 text-[#f5c451] fill-[#f5c451]" />}
                          <span>{l.name}</span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {l.country} · Prioridad {l.priority}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void deleteDoc(doc(db, 'admin_leagues', l.docId)).then(() => {
                          applyLeagueOverride({ leagueId: l.leagueId, logoUrl: undefined });
                          void loadAdminData();
                          void refreshLogoOverrides();
                        })
                      }
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-400"
                      title="Eliminar"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: CONTENT */}
      {tab === 'content' && (
        <form
          onSubmit={(e) => void handleSaveSiteContent(e)}
          className="max-w-2xl rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-5 space-y-4"
        >
          <h2 className="text-base font-display font-bold text-white">
            Banner informativo global de HYMKOORA
          </h2>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Título del aviso</label>
            <input
              type="text"
              value={bannerTitle}
              onChange={(e) => setBannerTitle(e.target.value)}
              placeholder="Ej. Jornada Champions League"
              className="w-full min-h-[38px] px-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs sm:text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Mensaje principal</label>
            <textarea
              rows={3}
              value={bannerMessage}
              onChange={(e) => setBannerMessage(e.target.value)}
              placeholder="Ej. Sigue todos los goles en directo con horario oficial de España."
              className="w-full p-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs sm:text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Texto destacado secundario</label>
            <input
              type="text"
              value={spotlightText}
              onChange={(e) => setSpotlightText(e.target.value)}
              placeholder="Ej. TODO EL FÚTBOL EN UN SOLO LUGAR"
              className="w-full min-h-[38px] px-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs sm:text-sm text-white"
            />
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-200">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={bannerActive}
                onChange={(e) => setBannerActive(e.target.checked)}
              />
              <span>Mostrar banner en la cabecera de la web</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={contentPublic}
                onChange={(e) => setContentPublic(e.target.checked)}
              />
              <span>Público</span>
            </label>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="min-h-[40px] px-5 rounded-xl bg-[#0066ff] hover:bg-[#00a3ff] text-white font-bold text-xs"
          >
            Guardar contenido global
          </button>
        </form>
      )}

      {/* TAB: USERS & ROLES */}
      {tab === 'users' && (
        <div className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-display font-bold text-white">
              Usuarios registrados ({usersList.length})
            </h2>
            {!isPrimaryAdmin && (
              <span className="text-xs text-slate-400">
                Solo el administrador principal puede gestionar roles globales.
              </span>
            )}
          </div>

          {usersList.length === 0 ? (
            <p className="text-xs text-slate-400">
              No hay usuarios visibles o aún no se han sincronizado cuentas en Firestore.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#1d2c4a] text-[11px] uppercase text-slate-400">
                    <th className="py-2.5 px-3">Usuario</th>
                    <th className="py-2.5 px-3">Correo</th>
                    <th className="py-2.5 px-3">Proveedor</th>
                    <th className="py-2.5 px-3 text-center">Equipos / Ligas</th>
                    <th className="py-2.5 px-3 text-right">Rol Admin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1d2c4a]/60">
                  {usersList.map((u) => {
                    const hasRoleDoc = adminRoles.some((r) => r.uid === u.uid);
                    const isMain = u.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL;
                    return (
                      <tr key={u.uid} className="hover:bg-[#101c33]/60">
                        <td className="py-2.5 px-3 font-semibold text-white">{u.displayName}</td>
                        <td className="py-2.5 px-3 text-slate-300">{u.email || '—'}</td>
                        <td className="py-2.5 px-3 text-slate-400">{u.provider || '—'}</td>
                        <td className="py-2.5 px-3 text-center font-mono text-slate-300">
                          {u.favoriteTeamsCount} / {u.favoriteLeaguesCount}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {isMain ? (
                            <span className="px-2 py-0.5 rounded bg-[#f5c451]/20 text-[#f5c451] font-bold">
                              Principal
                            </span>
                          ) : isPrimaryAdmin ? (
                            <button
                              type="button"
                              onClick={() => void handleToggleAdminRole(u, hasRoleDoc)}
                              className={`px-2.5 py-1 rounded border font-semibold ${
                                hasRoleDoc
                                  ? 'bg-[#0066ff]/15 border-[#00a3ff]/50 text-[#00a3ff]'
                                  : 'bg-[#05080f] border-[#1d2c4a] text-slate-300 hover:text-white'
                              }`}
                            >
                              {hasRoleDoc ? 'Quitar Admin' : 'Hacer Admin'}
                            </button>
                          ) : (
                            <span className="text-slate-400">
                              {hasRoleDoc ? 'Admin' : 'Usuario'}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB: SYSTEM & API DIAGNOSTICS */}
      {tab === 'system' && (
        <div className="space-y-5">
          <div className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
                <Wrench className="w-4 h-4 text-[#00a3ff]" />
                <span>Diagnóstico de Conexión, API, Servidor, Caché y Robot</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {diagnosticsData
                  ? `Última comprobación: ${new Date(diagnosticsData.generatedAt).toLocaleString('es-ES')}`
                  : 'Supervisión en tiempo real del backend HYMKOORA y proveedores deportivos.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={diagnosticsLoading}
                onClick={() => void loadSystemDiagnostics()}
                className="min-h-[36px] px-3 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] text-xs font-semibold text-white inline-flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#00a3ff] ${diagnosticsLoading ? 'animate-spin' : ''}`} />
                <span>Actualizar</span>
              </button>
              <button
                type="button"
                disabled={diagnosticsLoading}
                onClick={() => void handleAdminRobotSync()}
                className="min-h-[36px] px-3 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-xs font-bold text-white inline-flex items-center gap-1.5"
              >
                <Activity className="w-3.5 h-3.5" />
                <span>Sincronizar Robot</span>
              </button>
              <button
                type="button"
                disabled={diagnosticsLoading}
                onClick={() => void handleClearServerCache()}
                className="min-h-[36px] px-3 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-[#f5c451]/45 text-xs font-semibold text-[#f5c451]"
              >
                Limpiar caché API
              </button>
              <button
                type="button"
                disabled={diagnosticsLoading}
                onClick={() => void handleClearErrorLogs()}
                className="min-h-[36px] px-3 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-red-500/40 text-xs font-semibold text-red-300"
              >
                Limpiar errores
              </button>
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="min-h-[36px] px-3 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-[#00a3ff]/45 text-xs font-semibold text-[#00a3ff] inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Copia de seguridad (.json)</span>
              </button>
              <button
                type="button"
                onClick={() => triggerTestAlert('news')}
                className="min-h-[36px] px-3 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] text-xs font-semibold text-white inline-flex items-center gap-1.5"
              >
                <Bell className="w-3.5 h-3.5 text-[#00a3ff]" />
                <span>Probar notificación</span>
              </button>
            </div>
          </div>

          {diagnosticsData && (
            <>
              {/* Overview Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#00a3ff]">
                    Servidor & Memoria
                  </div>
                  <div className="text-lg font-mono font-bold text-white">
                    {diagnosticsData.server.heapUsedMb} MB / {diagnosticsData.server.rssMb} MB
                  </div>
                  <div className="text-xs text-slate-400">
                    Uptime: {Math.floor(diagnosticsData.server.uptimeSeconds / 60)} min · {diagnosticsData.server.nodeVersion}
                  </div>
                </div>

                <div className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#00a3ff]">
                    Caché en Memoria
                  </div>
                  <div className="text-lg font-mono font-bold text-white">
                    {diagnosticsData.cache.totalEntries} entradas
                  </div>
                  <div className="text-xs text-slate-400">
                    En curso: {diagnosticsData.cache.inFlightRequests} · Deduplicadas: {diagnosticsData.diagnostics.dedupedHits}
                  </div>
                </div>

                <div className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#f5c451]">
                    Base de Datos SQLite
                  </div>
                  <div className="text-lg font-mono font-bold text-white">
                    {diagnosticsData.database.storedMatches} partidos
                  </div>
                  <div className="text-xs text-slate-400">
                    {diagnosticsData.database.storedStandings} tablas ·{' '}
                    {diagnosticsData.database.lastSavedAt
                      ? new Date(diagnosticsData.database.lastSavedAt).toLocaleTimeString('es-ES')
                      : 'Sin guardado aún'}
                  </div>
                </div>

                <div className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#00a3ff]">
                      Robot HYMKOORA
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleToggleAdminRobot()}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                        diagnosticsData.robot.enabled
                          ? 'bg-[#0066ff]/20 border-[#00a3ff]/50 text-[#00a3ff]'
                          : 'bg-[#05080f] border-[#1d2c4a] text-slate-400'
                      }`}
                    >
                      {diagnosticsData.robot.enabled ? 'Activo' : 'Pausado'}
                    </button>
                  </div>
                  <div className="text-sm font-mono font-bold text-white">
                    {diagnosticsData.robot.stats.liveMatches} en vivo · {diagnosticsData.robot.stats.totalMatchesToday} hoy
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Ciclos: {diagnosticsData.robot.totalSyncRuns} · Cada {diagnosticsData.robot.intervalSeconds}s
                  </div>
                </div>
              </div>

              {/* Integrations & Providers Status */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-3">
                  <h3 className="text-sm font-display font-bold text-white">
                    Estado de Proveedores API
                  </h3>
                  <div className="space-y-2">
                    {diagnosticsData.diagnostics.providers.map((prov) => (
                      <div
                        key={prov.provider}
                        className="p-3 rounded-xl bg-[#05080f] border border-[#1d2c4a] flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="font-bold text-white uppercase">{prov.provider}</div>
                          <div className="text-[11px] text-slate-400">
                            Peticiones: {prov.totalRequests} · Éxitos: {prov.successCount} · Reintentos: {prov.retries}
                          </div>
                        </div>
                        <div className="text-right font-mono text-[11px]">
                          <div className={prov.errorCount > 0 ? 'text-[#f5c451]' : 'text-[#00a3ff]'}>
                            {prov.lastLatencyMs !== null ? `${prov.lastLatencyMs} ms` : '—'} · Errores: {prov.errorCount}
                          </div>
                          {prov.lastErrorMessage && (
                            <div className="text-red-300 truncate max-w-[240px]">
                              {prov.lastErrorMessage}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-3">
                  <h3 className="text-sm font-display font-bold text-white">
                    Seguridad e Integraciones Configuradas
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {[
                      [
                        'API-Football Key',
                        diagnosticsData.integrations.apiFootballConfigured ? 'Configurada' : 'Fallback ESPN',
                      ],
                      [
                        'PIN Administrador',
                        diagnosticsData.integrations.adminPinSource === 'env'
                          ? 'Variable entorno'
                          : diagnosticsData.integrations.adminPinConfigured
                            ? 'Configurado (servidor)'
                            : 'Pendiente',
                      ],
                      [
                        'Push Web (VAPID)',
                        diagnosticsData.integrations.vapidConfigured ? 'Activo' : 'Desactivado',
                      ],
                      [
                        'Suscriptores Push',
                        `${diagnosticsData.integrations.pushSubscribers} dispositivos`,
                      ],
                    ].map(([label, val]) => (
                      <div
                        key={label}
                        className="p-3 rounded-xl bg-[#05080f] border border-[#1d2c4a] flex flex-col gap-0.5"
                      >
                        <span className="text-[11px] text-slate-400">{label}</span>
                        <span className="font-semibold text-white">{val}</span>
                      </div>
                    ))}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Prefijos en caché:{' '}
                    {Object.entries(diagnosticsData.cache.byPrefix)
                      .map(([k, v]) => `${k} (${v})`)
                      .join(' · ') || 'Sin entradas activas'}
                  </div>
                </div>
              </div>

              {/* Error Ring Buffers (Server + Client) */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-3">
                  <h3 className="text-sm font-display font-bold text-white">
                    Registro de Errores del Servidor ({diagnosticsData.diagnostics.recentErrors.length})
                  </h3>
                  {diagnosticsData.diagnostics.recentErrors.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Sin errores registrados en el servidor.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                      {diagnosticsData.diagnostics.recentErrors.map((entry) => (
                        <div
                          key={entry.id}
                          className="p-2.5 rounded-lg bg-[#05080f] border border-red-500/30 text-xs space-y-0.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 font-mono">
                            <span className="text-[#f5c451] uppercase">{entry.provider}</span>
                            <span>
                              {entry.statusCode ? `HTTP ${entry.statusCode} · ` : ''}
                              {new Date(entry.timestamp).toLocaleTimeString('es-ES')}
                            </span>
                          </div>
                          <div className="text-white font-medium break-words">{entry.message}</div>
                          <div className="text-[11px] text-slate-400 truncate">{entry.endpoint}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-3">
                  <h3 className="text-sm font-display font-bold text-white">
                    Registro de Errores del Navegador ({clientErrors.length})
                  </h3>
                  {clientErrors.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Sin errores recientes en el cliente durante esta sesión.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                      {clientErrors.map((entry) => (
                        <div
                          key={entry.id}
                          className="p-2.5 rounded-lg bg-[#05080f] border border-red-500/30 text-xs space-y-0.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 font-mono">
                            <span>{entry.statusCode ? `HTTP ${entry.statusCode}` : 'RED'}</span>
                            <span>{new Date(entry.timestamp).toLocaleTimeString('es-ES')}</span>
                          </div>
                          <div className="text-white font-medium break-words">{entry.message}</div>
                          <div className="text-[11px] text-slate-400 truncate">{entry.url}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB: MATCHES, PLAYERS & LOGOS INSPECTOR */}
      {tab === 'data' && (
        <div className="space-y-5">
          <div className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-display font-bold text-white">
                Supervisión de Partidos, Equipos, Jugadores y Logos Oficiales
              </h2>
              <p className="text-xs text-slate-400">
                Hoy: {inspectorTodayMatches.length} · Mañana: {inspectorTomorrowMatches.length} · Equipos: {apiTeams.length} · Ligas: {apiLeagues.length} · Jugadores cargados: {inspectorPlayers.length}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={inspectorQuery}
                onChange={(e) => setInspectorQuery(e.target.value)}
                placeholder="Filtrar partido, jugador o liga..."
                className="min-h-[36px] px-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs text-white focus:outline-none focus:border-[#00a3ff]"
              />
              <button
                type="button"
                disabled={inspectorLoading}
                onClick={() => void loadDataInspector()}
                className="min-h-[36px] px-3 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-xs font-bold text-white inline-flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${inspectorLoading ? 'animate-spin' : ''}`} />
                <span>Recargar</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Matches Today & Tomorrow */}
            <div className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-3">
              <h3 className="text-sm font-display font-bold text-white">
                Partidos de Hoy y Mañana (
                {
                  [...inspectorTodayMatches, ...inspectorTomorrowMatches].filter((m) => {
                    const q = inspectorQuery.trim().toLowerCase();
                    if (!q) return true;
                    return `${m.homeTeam.name} ${m.awayTeam.name} ${m.leagueName}`
                      .toLowerCase()
                      .includes(q);
                  }).length
                }
                )
              </h3>
              <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                {[...inspectorTodayMatches, ...inspectorTomorrowMatches]
                  .filter((m) => {
                    const q = inspectorQuery.trim().toLowerCase();
                    if (!q) return true;
                    return `${m.homeTeam.name} ${m.awayTeam.name} ${m.leagueName}`
                      .toLowerCase()
                      .includes(q);
                  })
                  .slice(0, 40)
                  .map((m) => (
                    <Link
                      key={`${m.date}-${m.id}`}
                      to={`/partido/${m.id}`}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] text-xs transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] text-[#00a3ff] font-semibold truncate">
                          {m.leagueName} · {m.date} · {m.kickoffTime}
                        </div>
                        <div className="text-white font-semibold truncate">
                          {m.homeTeam.name} vs {m.awayTeam.name}
                        </div>
                      </div>
                      <span className="font-mono font-bold text-[#f5c451] shrink-0">
                        {m.homeScore !== null && m.awayScore !== null
                          ? `${m.homeScore}-${m.awayScore}`
                          : m.statusShort}
                      </span>
                    </Link>
                  ))}
              </div>
            </div>

            {/* Players Directory Preview */}
            <div className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-display font-bold text-white">
                  Jugadores y Fotografías ({inspectorPlayers.length})
                </h3>
                <Link to="/jugadores" className="text-xs font-semibold text-[#00a3ff] hover:underline">
                  Abrir directorio completo →
                </Link>
              </div>
              <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                {inspectorPlayers
                  .filter((p) => {
                    const q = inspectorQuery.trim().toLowerCase();
                    if (!q) return true;
                    return `${p.name} ${p.teamName} ${p.leagueName}`.toLowerCase().includes(q);
                  })
                  .slice(0, 30)
                  .map((p) => (
                    <Link
                      key={p.id}
                      to={`/jugador/${p.playerId}?team=${p.teamId}&league=${p.leagueId}&season=${p.season}`}
                      className="flex items-center justify-between gap-2.5 p-2 rounded-xl bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] text-xs transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PlayerAvatar
                          name={p.name}
                          photo={p.photo}
                          jerseyNumber={p.jerseyNumber}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate">
                            {p.name} {p.jerseyNumber ? `#${p.jerseyNumber}` : ''}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {p.teamName} · {p.position} · {p.leagueName}
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] font-mono text-[#00a3ff] shrink-0">
                        {p.goals ?? 0}G · {p.assists ?? 0}A
                      </span>
                    </Link>
                  ))}
              </div>
            </div>
          </div>

          {/* Active Custom Logos Summary */}
          <div className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-2">
            <h3 className="text-sm font-display font-bold text-white">
              Resumen de Escudos y Logos Personalizados ({managedTeams.length} equipos · {managedLeagues.length} ligas)
            </h3>
            <p className="text-xs text-slate-400">
              Para modificar cualquier escudo o logotipo oficial, utiliza las pestañas <strong className="text-white">Equipos</strong> o <strong className="text-white">Ligas</strong> de este panel.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

