import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

interface RouteSeoEntry {
  title: string;
  description: string;
}

const ROUTE_SEO: Array<[RegExp, RouteSeoEntry]> = [
  [
    /^\/directo/,
    {
      title: 'HYMKOORA — Partidos en directo y marcadores en vivo',
      description:
        'Sigue los marcadores de fútbol en directo minuto a minuto, goles, tarjetas, cambios y estadísticas de todas las ligas del mundo en HYMKOORA.',
    },
  ],
  [
    /^\/calendario/,
    {
      title: 'HYMKOORA — Calendario completo de partidos',
      description:
        'Consulta el calendario de fútbol por día: partidos de hoy, mañana y próximas jornadas con horarios adaptados en HYMKOORA.',
    },
  ],
  [
    /^\/resultados/,
    {
      title: 'HYMKOORA — Resultados de fútbol de hoy y ayer',
      description:
        'Todos los resultados finales, goles y goleadores de LaLiga, Premier League, Champions, Botola Pro y ligas mundiales en HYMKOORA.',
    },
  ],
  [
    /^\/clasificaciones/,
    {
      title: 'HYMKOORA — Clasificaciones 3-1-0 y últimos 5 resultados',
      description:
        'Tablas de clasificación actualizadas con últimos 5 resultados: LaLiga, Segunda División, Premier League, Champions, Botola Pro, Serie A y ligas del mundo.',
    },
  ],
  [
    /^\/calculadora/,
    {
      title: 'HYMKOORA — Calculadora de Tabla y Torneos',
      description:
        'Simula resultados por goles y calcula al instante puntos (3-1-0), diferencia de goles, goles a favor y clasificación ordenada en HYMKOORA.',
    },
  ],
  [
    /^\/(competiciones|ligas|logos-ligas)/,
    {
      title: 'HYMKOORA — Logos oficiales de todas las ligas y competiciones',
      description:
        'Explora los logotipos oficiales de todas las ligas masculinas y femeninas del mundo por país y competición: Champions, LaLiga, Premier, Bundesliga, Serie A, Ligue 1 y más.',
    },
  ],
  [
    /^\/equipos/,
    {
      title: 'HYMKOORA — Equipos, escudos oficiales y plantillas',
      description:
        'Directorio completo de clubes y selecciones con escudos oficiales, últimos cinco resultados, plantillas y estadísticas en HYMKOORA.',
    },
  ],
  [
    /^\/jugadores/,
    {
      title: 'HYMKOORA — Futbolistas, fotos y estadísticas reales',
      description:
        'Explora fichas individuales de futbolistas con fotografías oficiales, goles, asistencias, tarjetas y trayectoria en HYMKOORA.',
    },
  ],
  [
    /^\/noticias/,
    {
      title: 'HYMKOORA — Noticias de fútbol mundial',
      description:
        'Últimas noticias, fichajes y actualidad de LaLiga, Champions League, Premier League, Marruecos y fútbol internacional en HYMKOORA.',
    },
  ],
  [
    /^\/favoritos/,
    {
      title: 'HYMKOORA — Mis equipos, ligas y partidos favoritos',
      description:
        'Gestiona tus equipos y ligas favoritas para recibir alertas automáticas de inicio, goles, tarjetas y final en HYMKOORA.',
    },
  ],
  [
    /^\/asistente/,
    {
      title: 'HYMKOORA — Asistente inteligente de fútbol',
      description:
        'Pregunta por partidos de hoy, horarios, resultados, equipos y clasificaciones al instante en HYMKOORA.',
    },
  ],
  [
    /^\/configuracion/,
    {
      title: 'HYMKOORA — Configuración de idioma, país y formato horario',
      description:
        'Configura el idioma (8 idiomas), zona horaria IANA por país o región con horario de verano automático y formato 24h o 12h AM/PM en HYMKOORA.',
    },
  ],
  [
    /^\/(hymkoora-tv|guia-tv)/,
    {
      title: 'HYMKOORA TV — Guía mundial de canales y fútbol en directo',
      description:
        'Descubre dónde ver el fútbol mundial en canales de TV y plataformas de streaming oficiales por país, fecha y competición en HYMKOORA TV.',
    },
  ],
  [
    /^\/comparador/,
    {
      title: 'HYMKOORA — Comparador oficial de equipos',
      description:
        'Compara dos clubes o selecciones cara a cara: puntos, victorias, empates, derrotas, goles, racha y enfrentamientos directos en HYMKOORA.',
    },
  ],
  [
    /^\/fichajes/,
    {
      title: 'HYMKOORA — Mercado de fichajes y traspasos oficiales',
      description:
        'Sigue las últimas altas, cesiones y movimientos oficiales del mercado de transferencias del fútbol mundial en HYMKOORA.',
    },
  ],
  [
    /^\/estadios/,
    {
      title: 'HYMKOORA — Estadios de fútbol del mundo',
      description:
        'Consulta estadios oficiales, capacidad, ciudad y clubes locales de las principales ligas en HYMKOORA.',
    },
  ],
  [
    /^\/video/,
    {
      title: 'HYMKOORA — Vídeos y resúmenes oficiales de fútbol',
      description:
        'Resúmenes oficiales, goles y jugadas destacadas de fútbol internacional en HYMKOORA.',
    },
  ],
  [
    /^\/alineaciones/,
    {
      title: 'HYMKOORA — Alineaciones confirmadas y formaciones',
      description:
        'Consulta los onces titulares confirmados, sistemas tácticos y bajas por partido en HYMKOORA.',
    },
  ],
  [
    /^\/estadisticas-mundiales/,
    {
      title: 'HYMKOORA — Estadísticas mundiales de goleadores y asistentes',
      description:
        'Rankings oficiales de máximos goleadores, asistentes y estadísticas de ligas mundiales en HYMKOORA.',
    },
  ],
  [
    /^\/futbol-femenino/,
    {
      title: 'HYMKOORA — Fútbol femenino mundial',
      description:
        'Sigue Liga F, Champions Femenina, NWSL, WSL y Liga MX Femenil con marcadores, tablas y noticias en HYMKOORA.',
    },
  ],
  [
    /^\/botola/,
    {
      title: 'HYMKOORA — Fútbol de Marruecos y Botola Pro',
      description:
        'Toda la actualidad de la Botola Pro, Botola 2, Selección de Marruecos y futbolistas marroquíes en HYMKOORA.',
    },
  ],
  [
    /^\/notificaciones/,
    {
      title: 'HYMKOORA — Centro de notificaciones y alertas en directo',
      description:
        'Configura alertas Push en tiempo real de goles, alineaciones confirmadas, tarjetas, descanso, final y noticias favoritas en HYMKOORA.',
    },
  ],
  [
    /^\/cuenta/,
    {
      title: 'HYMKOORA — Mi cuenta, perfil e historial',
      description:
        'Accede a tu cuenta HYMKOORA, gestiona tus equipos favoritos, revisa tu historial de consultas y protege tu perfil.',
    },
  ],
  [
    /^\/admin/,
    {
      title: 'HYMKOORA — Panel de administración',
      description:
        'Gestión privada de noticias, competiciones, clubes, diagnósticos API y copias de seguridad de HYMKOORA.',
    },
  ],
];

const DEFAULT_SEO: RouteSeoEntry = {
  title: 'HYMKOORA — La Casa del Fútbol Mundial',
  description:
    'HYMKOORA – Todo el fútbol mundial en un solo lugar. Partidos en directo, resultados, clasificaciones 3-1-0, jugadores, equipos y HYMKOORA TV.',
};

export function useDocumentSEO() {
  const { pathname } = useLocation();

  useEffect(() => {
    const matched = ROUTE_SEO.find(([re]) => re.test(pathname))?.[1] ?? DEFAULT_SEO;
    document.title = matched.title;

    const setMeta = (selector: string, content: string) => {
      const el = document.querySelector(selector);
      if (el) el.setAttribute('content', content);
    };

    setMeta('meta[name="description"]', matched.description);
    setMeta('meta[property="og:title"]', matched.title);
    setMeta('meta[property="og:description"]', matched.description);
    setMeta('meta[name="twitter:title"]', matched.title);
    setMeta('meta[name="twitter:description"]', matched.description);

    const canonicalUrl = `${window.location.origin}${pathname}`;
    setMeta('meta[property="og:url"]', canonicalUrl);
    let canonicalLink = document.querySelector('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.setAttribute('href', canonicalUrl);
  }, [pathname]);
}
