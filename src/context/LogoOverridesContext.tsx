import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db, isClientNetworkOffline } from '../lib/firebase';
import { setLogoOverridesSnapshot } from '../lib/leagueLogos';

export interface LeagueLogoOverrideEntry {
  leagueId: number;
  logoUrl?: string;
}

export interface TeamLogoOverrideEntry {
  teamId: number;
  name?: string;
  logoUrl?: string;
}

interface LogoOverridesContextValue {
  version: number;
  refreshLogoOverrides: () => Promise<void>;
  applyLeagueOverride: (entry: LeagueLogoOverrideEntry) => void;
  applyTeamOverride: (entry: TeamLogoOverrideEntry) => void;
}

const LogoOverridesContext = createContext<LogoOverridesContextValue>({
  version: 0,
  refreshLogoOverrides: async () => {},
  applyLeagueOverride: () => {},
  applyTeamOverride: () => {},
});

export function LogoOverridesProvider({ children }: { children: ReactNode }) {
  const [version, setVersion] = useState(0);
  const [leaguesCache, setLeaguesCache] = useState<LeagueLogoOverrideEntry[]>([]);
  const [teamsCache, setTeamsCache] = useState<TeamLogoOverrideEntry[]>([]);

  const syncSnapshot = useCallback(
    (nextLeagues: LeagueLogoOverrideEntry[], nextTeams: TeamLogoOverrideEntry[]) => {
      setLogoOverridesSnapshot({
        leagues: nextLeagues,
        teams: nextTeams,
      });
      setVersion((v) => v + 1);
    },
    [],
  );

  const refreshLogoOverrides = useCallback(async () => {
    if (isClientNetworkOffline()) return;
    try {
      const [leaguesSnap, teamsSnap] = await Promise.all([
        getDocs(query(collection(db, 'admin_leagues'), where('publicVisible', '==', true))).catch(
          () => null,
        ),
        getDocs(query(collection(db, 'admin_teams'), where('publicVisible', '==', true))).catch(
          () => null,
        ),
      ]);

      const nextLeagues: LeagueLogoOverrideEntry[] = leaguesSnap
        ? leaguesSnap.docs.map((d) => {
            const data = d.data() as { leagueId?: number; logoUrl?: string };
            return {
              leagueId: Number(data.leagueId),
              logoUrl: typeof data.logoUrl === 'string' ? data.logoUrl.trim() : undefined,
            };
          })
        : [];

      const nextTeams: TeamLogoOverrideEntry[] = teamsSnap
        ? teamsSnap.docs.map((d) => {
            const data = d.data() as { teamId?: number; name?: string; logoUrl?: string };
            return {
              teamId: Number(data.teamId),
              name: typeof data.name === 'string' ? data.name : undefined,
              logoUrl: typeof data.logoUrl === 'string' ? data.logoUrl.trim() : undefined,
            };
          })
        : [];

      setLeaguesCache(nextLeagues);
      setTeamsCache(nextTeams);
      syncSnapshot(nextLeagues, nextTeams);
    } catch {
      // Silently ignore when offline or before rules/network ready
    }
  }, [syncSnapshot]);

  useEffect(() => {
    void refreshLogoOverrides();
  }, [refreshLogoOverrides]);

  const applyLeagueOverride = useCallback(
    (entry: LeagueLogoOverrideEntry) => {
      setLeaguesCache((prev) => {
        const filtered = prev.filter((item) => item.leagueId !== entry.leagueId);
        const next = entry.logoUrl?.trim() ? [...filtered, entry] : filtered;
        syncSnapshot(next, teamsCache);
        return next;
      });
    },
    [syncSnapshot, teamsCache],
  );

  const applyTeamOverride = useCallback(
    (entry: TeamLogoOverrideEntry) => {
      setTeamsCache((prev) => {
        const filtered = prev.filter((item) => item.teamId !== entry.teamId);
        const next = entry.logoUrl?.trim() ? [...filtered, entry] : filtered;
        syncSnapshot(leaguesCache, next);
        return next;
      });
    },
    [leaguesCache, syncSnapshot],
  );

  return (
    <LogoOverridesContext.Provider
      value={{
        version,
        refreshLogoOverrides,
        applyLeagueOverride,
        applyTeamOverride,
      }}
    >
      {children}
    </LogoOverridesContext.Provider>
  );
}

export function useLogoOverrides(): LogoOverridesContextValue {
  return useContext(LogoOverridesContext);
}
