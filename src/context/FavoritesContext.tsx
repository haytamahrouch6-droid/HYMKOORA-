import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { OperationType, db, handleFirestoreError, isClientNetworkOffline } from '../lib/firebase';
import { useAuth } from './AuthContext';
import type { FavoritePlayerRef, Match } from '../types/football';

interface FavoritesState {
  favoriteMatchIds: number[];
  favoriteTeamIds: number[];
  favoriteLeagueIds: number[];
  favoritePlayers: FavoritePlayerRef[];
}

interface FavoritesContextValue extends FavoritesState {
  favoritePlayerIds: number[];
  favoritePlayerNames: string[];
  syncedToCloud: boolean;
  isFavoriteMatch: (matchId: number) => boolean;
  isFavoriteTeam: (teamId: number) => boolean;
  isFavoriteLeague: (leagueId: number) => boolean;
  isFavoritePlayer: (playerId: number) => boolean;
  isFollowedMatch: (match: Match) => boolean;
  toggleFavoriteMatch: (matchId: number) => void;
  toggleFavoriteTeam: (teamId: number) => void;
  toggleFavoriteLeague: (leagueId: number) => void;
  toggleFavoritePlayer: (player: FavoritePlayerRef) => void;
}

const STORAGE_KEY = 'hymkoora_favorites_v2';
const PLAYERS_STORAGE_KEY = 'hymkoora_favorite_players_v1';

const DEFAULT_STATE: FavoritesState = {
  favoriteMatchIds: [],
  favoriteTeamIds: [86, 83, 364], // Real Madrid, FC Barcelona, Liverpool
  favoriteLeagueIds: [140, 39, 2], // LaLiga, Premier League, Champions League
  favoritePlayers: [],
};

function normalizeIds(raw: unknown, maxLen: number): number[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<number>();
  const out: number[] = [];
  for (const item of raw) {
    if (typeof item === 'number' && Number.isInteger(item) && item > 0 && !seen.has(item)) {
      seen.add(item);
      out.push(item);
      if (out.length >= maxLen) break;
    }
  }
  return out;
}

function normalizePlayers(raw: unknown, maxLen = 150): FavoritePlayerRef[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<number>();
  const out: FavoritePlayerRef[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as Partial<FavoritePlayerRef>;
    if (
      typeof candidate.id === 'number' &&
      Number.isInteger(candidate.id) &&
      candidate.id > 0 &&
      typeof candidate.name === 'string' &&
      candidate.name.trim().length >= 1 &&
      !seen.has(candidate.id)
    ) {
      seen.add(candidate.id);
      out.push({
        id: candidate.id,
        name: candidate.name.trim().slice(0, 80),
        teamName:
          typeof candidate.teamName === 'string' && candidate.teamName.trim()
            ? candidate.teamName.trim().slice(0, 80)
            : undefined,
        photo: typeof candidate.photo === 'string' && candidate.photo.trim() ? candidate.photo.trim() : null,
      });
      if (out.length >= maxLen) break;
    }
  }
  return out;
}

function normalizePlayerNames(names: string[], maxLen = 150): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of names) {
    const trimmed = raw.trim().slice(0, 80);
    if (trimmed.length >= 1 && !seen.has(trimmed.toLowerCase())) {
      seen.add(trimmed.toLowerCase());
      out.push(trimmed);
      if (out.length >= maxLen) break;
    }
  }
  return out;
}

const FavoritesContext = createContext<FavoritesContextValue | null>(null);

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { user, authReady, userDocData, userDocLoaded } = useAuth();
  const [syncedToCloud, setSyncedToCloud] = useState(false);

  const [state, setState] = useState<FavoritesState>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const rawPlayers = localStorage.getItem(PLAYERS_STORAGE_KEY);
      const parsedPlayers = rawPlayers ? normalizePlayers(JSON.parse(rawPlayers), 150) : [];
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<FavoritesState>;
        return {
          favoriteMatchIds: normalizeIds(parsed.favoriteMatchIds, 150),
          favoriteTeamIds: Array.isArray(parsed.favoriteTeamIds)
            ? normalizeIds(parsed.favoriteTeamIds, 150)
            : DEFAULT_STATE.favoriteTeamIds,
          favoriteLeagueIds: Array.isArray(parsed.favoriteLeagueIds)
            ? normalizeIds(parsed.favoriteLeagueIds, 100)
            : DEFAULT_STATE.favoriteLeagueIds,
          favoritePlayers:
            Array.isArray(parsed.favoritePlayers) && parsed.favoritePlayers.length > 0
              ? normalizePlayers(parsed.favoritePlayers, 150)
              : parsedPlayers,
        };
      }
      if (parsedPlayers.length > 0) {
        return { ...DEFAULT_STATE, favoritePlayers: parsedPlayers };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_STATE;
  });

  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          favoriteMatchIds: state.favoriteMatchIds,
          favoriteTeamIds: state.favoriteTeamIds,
          favoriteLeagueIds: state.favoriteLeagueIds,
        }),
      );
      localStorage.setItem(PLAYERS_STORAGE_KEY, JSON.stringify(state.favoritePlayers));
    } catch {
      // ignore storage errors
    }
  }, [state]);

  // Hydrate favorites from shared AuthContext Firestore snapshot
  useEffect(() => {
    if (!authReady || !user || isClientNetworkOffline()) {
      setSyncedToCloud(false);
      return;
    }
    if (!userDocLoaded || !userDocData) {
      return;
    }
    const data = userDocData as Partial<FavoritesState> & {
      favoritePlayerIds?: unknown;
      favoritePlayerNames?: unknown;
    };
    const currentPlayersMap = new Map(
      stateRef.current.favoritePlayers.map((p) => [p.id, p]),
    );
    let nextPlayers = stateRef.current.favoritePlayers;
    if (Array.isArray(data.favoritePlayerIds)) {
      const remoteIds = normalizeIds(data.favoritePlayerIds, 150);
      const remoteNames = Array.isArray(data.favoritePlayerNames)
        ? data.favoritePlayerNames.map((n) => (typeof n === 'string' ? n.trim().slice(0, 80) : ''))
        : [];
      nextPlayers = remoteIds.map((pid, idx) => {
        const localExisting = currentPlayersMap.get(pid);
        const fallbackName = remoteNames[idx] || `Jugador #${pid}`;
        return localExisting
          ? localExisting
          : { id: pid, name: fallbackName };
      });
    }
    setState({
      favoriteMatchIds: normalizeIds(data.favoriteMatchIds, 150),
      favoriteTeamIds: normalizeIds(data.favoriteTeamIds, 150),
      favoriteLeagueIds: normalizeIds(data.favoriteLeagueIds, 100),
      favoritePlayers: nextPlayers,
    });
    setSyncedToCloud(true);
  }, [authReady, user, userDocData, userDocLoaded]);

  const persistFavorites = useCallback(
    (nextState: FavoritesState) => {
      setState(nextState);
      if (!user || isClientNetworkOffline()) return;

      const userPath = `users/${user.uid}`;
      const userRef = doc(db, 'users', user.uid);
      const cleanPlayers = normalizePlayers(nextState.favoritePlayers, 150);
      const bounded = {
        favoriteMatchIds: normalizeIds(nextState.favoriteMatchIds, 150),
        favoriteTeamIds: normalizeIds(nextState.favoriteTeamIds, 150),
        favoriteLeagueIds: normalizeIds(nextState.favoriteLeagueIds, 100),
        favoritePlayerIds: cleanPlayers.map((p) => p.id),
        favoritePlayerNames: normalizePlayerNames(
          cleanPlayers.map((p) => p.name),
          150,
        ),
      };

      void updateDoc(userRef, {
        ...bounded,
        updatedAt: serverTimestamp(),
      }).catch(async () => {
        // Fallback if document was not initialized yet
        try {
          const provider = user.providerData?.[0]?.providerId;
          const safeProvider =
            provider === 'google.com' || provider === 'facebook.com' || provider === 'password'
              ? provider
              : 'other';
          await setDoc(userRef, {
            uid: user.uid.slice(0, 128),
            displayName: (user.displayName || user.email?.split('@')[0] || 'Aficionado HYMKOORA').slice(0, 100),
            ...(user.email ? { email: user.email.slice(0, 180) } : {}),
            ...(user.photoURL ? { photoURL: user.photoURL.slice(0, 500) } : {}),
            provider: safeProvider,
            ...bounded,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (writeErr) {
          try {
            handleFirestoreError(writeErr, OperationType.WRITE, userPath);
          } catch {
            // Local storage remains updated; cloud sync will retry on next action
          }
        }
      });
    },
    [user],
  );

  const favoritePlayerIds = useMemo(
    () => state.favoritePlayers.map((p) => p.id),
    [state.favoritePlayers],
  );
  const favoritePlayerNames = useMemo(
    () => normalizePlayerNames(state.favoritePlayers.map((p) => p.name), 150),
    [state.favoritePlayers],
  );

  const isFavoriteMatch = useCallback(
    (matchId: number) => state.favoriteMatchIds.includes(matchId),
    [state.favoriteMatchIds],
  );
  const isFavoriteTeam = useCallback(
    (teamId: number) => state.favoriteTeamIds.includes(teamId),
    [state.favoriteTeamIds],
  );
  const isFavoriteLeague = useCallback(
    (leagueId: number) => state.favoriteLeagueIds.includes(leagueId),
    [state.favoriteLeagueIds],
  );
  const isFavoritePlayer = useCallback(
    (playerId: number) => state.favoritePlayers.some((p) => p.id === playerId),
    [state.favoritePlayers],
  );
  const isFollowedMatch = useCallback(
    (match: Match) =>
      state.favoriteMatchIds.includes(match.id) ||
      state.favoriteTeamIds.includes(match.homeTeam.id) ||
      state.favoriteTeamIds.includes(match.awayTeam.id),
    [state.favoriteMatchIds, state.favoriteTeamIds],
  );

  const toggleFavoriteMatch = useCallback(
    (matchId: number) => {
      const prev = stateRef.current;
      const exists = prev.favoriteMatchIds.includes(matchId);
      const nextMatchIds = exists
        ? prev.favoriteMatchIds.filter((id) => id !== matchId)
        : normalizeIds([...prev.favoriteMatchIds, matchId], 150);
      persistFavorites({ ...prev, favoriteMatchIds: nextMatchIds });
    },
    [persistFavorites],
  );

  const toggleFavoriteTeam = useCallback(
    (teamId: number) => {
      const prev = stateRef.current;
      const exists = prev.favoriteTeamIds.includes(teamId);
      const nextTeamIds = exists
        ? prev.favoriteTeamIds.filter((id) => id !== teamId)
        : normalizeIds([...prev.favoriteTeamIds, teamId], 150);
      persistFavorites({ ...prev, favoriteTeamIds: nextTeamIds });
    },
    [persistFavorites],
  );

  const toggleFavoriteLeague = useCallback(
    (leagueId: number) => {
      const prev = stateRef.current;
      const exists = prev.favoriteLeagueIds.includes(leagueId);
      const nextLeagueIds = exists
        ? prev.favoriteLeagueIds.filter((id) => id !== leagueId)
        : normalizeIds([...prev.favoriteLeagueIds, leagueId], 100);
      persistFavorites({ ...prev, favoriteLeagueIds: nextLeagueIds });
    },
    [persistFavorites],
  );

  const toggleFavoritePlayer = useCallback(
    (player: FavoritePlayerRef) => {
      const prev = stateRef.current;
      const exists = prev.favoritePlayers.some((p) => p.id === player.id);
      const nextPlayers = exists
        ? prev.favoritePlayers.filter((p) => p.id !== player.id)
        : normalizePlayers([...prev.favoritePlayers, player], 150);
      persistFavorites({ ...prev, favoritePlayers: nextPlayers });
    },
    [persistFavorites],
  );

  const contextValue = useMemo<FavoritesContextValue>(
    () => ({
      ...state,
      favoritePlayerIds,
      favoritePlayerNames,
      syncedToCloud,
      isFavoriteMatch,
      isFavoriteTeam,
      isFavoriteLeague,
      isFavoritePlayer,
      isFollowedMatch,
      toggleFavoriteMatch,
      toggleFavoriteTeam,
      toggleFavoriteLeague,
      toggleFavoritePlayer,
    }),
    [
      state,
      favoritePlayerIds,
      favoritePlayerNames,
      syncedToCloud,
      isFavoriteMatch,
      isFavoriteTeam,
      isFavoriteLeague,
      isFavoritePlayer,
      isFollowedMatch,
      toggleFavoriteMatch,
      toggleFavoriteTeam,
      toggleFavoriteLeague,
      toggleFavoritePlayer,
    ],
  );

  return (
    <FavoritesContext.Provider value={contextValue}>
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites(): FavoritesContextValue {
  const ctx = useContext(FavoritesContext);
  if (!ctx) {
    throw new Error('useFavorites debe usarse dentro de FavoritesProvider');
  }
  return ctx;
}
