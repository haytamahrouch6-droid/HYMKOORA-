import { useEffect, useState } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { Megaphone, X } from 'lucide-react';
import { db, isClientNetworkOffline } from '../lib/firebase';

interface SiteBannerData {
  bannerTitle: string;
  bannerMessage: string;
  bannerActive: boolean;
  spotlightText: string;
}

export function SiteAnnouncementBanner() {
  const [banner, setBanner] = useState<SiteBannerData | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (isClientNetworkOffline()) return;
    let cancelled = false;
    getDocs(query(collection(db, 'site_content'), where('publicVisible', '==', true)))
      .then((snap) => {
        if (cancelled || snap.empty) return;
        const mainDoc = snap.docs.find((d) => d.id === 'main') ?? snap.docs[0];
        const data = mainDoc.data() as Partial<SiteBannerData>;
        if (data.bannerActive && (data.bannerTitle || data.bannerMessage)) {
          setBanner({
            bannerTitle: data.bannerTitle ?? '',
            bannerMessage: data.bannerMessage ?? '',
            bannerActive: Boolean(data.bannerActive),
            spotlightText: data.spotlightText ?? '',
          });
        }
      })
      .catch(() => {
        // fail quietly if Firestore banner has not been published yet
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!banner || dismissed) return null;

  return (
    <div className="mb-3.5 rounded-xl bg-[#0066ff]/15 border border-[#f5c451]/55 px-4 py-2.5 flex items-start sm:items-center justify-between gap-3">
      <div className="flex items-start sm:items-center gap-2.5 min-w-0">
        <Megaphone className="w-4 h-4 text-[#f5c451] shrink-0 mt-0.5 sm:mt-0" />
        <div className="text-xs text-slate-100 leading-snug">
          {banner.bannerTitle && (
            <strong className="text-[#f5c451] mr-1.5">{banner.bannerTitle}:</strong>
          )}
          <span>{banner.bannerMessage}</span>
          {banner.spotlightText && (
            <span className="ml-2 text-slate-300">· {banner.spotlightText}</span>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="text-slate-400 hover:text-white shrink-0 p-1"
        aria-label="Ocultar aviso"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
