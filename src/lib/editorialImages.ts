import championsNight from '../assets/images/champions_europe_night_1795591579721.jpg';
import laligaStadium from '../assets/images/laliga_spain_stadium_1795591580746.jpg';
import premierPitch from '../assets/images/premier_english_pitch_1795591581262.jpg';
import internationalStadium from '../assets/images/international_world_football_1795591581883.jpg';
import liveBroadcast from '../assets/images/live_stadium_broadcast_1795286963308.jpg';
import teamsStadium from '../assets/images/stadium_royal_backdrop_1795533414333.jpg';
import resultsTrophy from '../assets/images/results_competitions_trophy_1795591582250.jpg';

export const HYMKOORA_OFFICIAL_PORTADA =
  '/assets/aistudio/file_000000002b7081f4a643e8678294fe9a_b92aab64.png';

export const HYMKOORA_AI_PHOTOS = {
  portada: HYMKOORA_OFFICIAL_PORTADA,
  champions: championsNight,
  laliga: laligaStadium,
  premier: premierPitch,
  international: internationalStadium,
  live: liveBroadcast,
  teams: teamsStadium,
  results: resultsTrophy,
} as const;

export interface EditorialPhotoCard {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  to: string;
}

export const EDITORIAL_SHOWCASE_CARDS: EditorialPhotoCard[] = [
  {
    id: 'portada',
    title: 'Portada principal HYMKOORA',
    subtitle: 'Partidos de hoy en horario de España',
    image: HYMKOORA_OFFICIAL_PORTADA,
    to: '/partidos-hoy',
  },
  {
    id: 'champions',
    title: 'UEFA Champions League',
    subtitle: 'Noches europeas, resultados y cruces',
    image: championsNight,
    to: '/liga/2',
  },
  {
    id: 'laliga',
    title: 'LaLiga y Copa del Rey',
    subtitle: 'Primera, Segunda y copa española',
    image: laligaStadium,
    to: '/liga/140',
  },
  {
    id: 'premier',
    title: 'Premier League',
    subtitle: 'Fútbol inglés en tiempo real',
    image: premierPitch,
    to: '/liga/39',
  },
  {
    id: 'international',
    title: 'Fútbol internacional',
    subtitle: 'Mundial, selecciones, África y Asia',
    image: internationalStadium,
    to: '/liga/1',
  },
  {
    id: 'live',
    title: 'Partidos en directo',
    subtitle: 'Minutos, goles y marcadores vivos',
    image: liveBroadcast,
    to: '/directo',
  },
  {
    id: 'teams',
    title: 'Equipos y estadios',
    subtitle: 'Escudos oficiales, plantillas y fichas',
    image: teamsStadium,
    to: '/equipos',
  },
  {
    id: 'results',
    title: 'Resultados y competiciones',
    subtitle: 'Clasificaciones y marcadores finales',
    image: resultsTrophy,
    to: '/resultados',
  },
];
