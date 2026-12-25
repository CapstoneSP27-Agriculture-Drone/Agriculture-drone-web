import { X, ZoomIn, ZoomOut } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import { Modal } from './Modal';
import { errorText } from './model';
import { kycApi } from './session';
import { useLoad } from './useLoad';

/** Link ảnh sống 1 giờ, xin link mới trước khi hết. */
const RENEW_MS = 55 * 60_000;
const ZOOMS = [1, 1.5, 2, 3];

export function KycPhoto({ label, photoKey }: { label: string; photoKey: string | null }) {
  return (
    <figure className="kyc-photo">
      <figcaption>{label}</figcaption>
      {photoKey ? (
        <Photo label={label} photoKey={photoKey} />
      ) : (
        <div className="kyc-frame">
          <p>Hồ sơ không có ảnh này.</p>
        </div>
      )}
    </figure>
  );
}

/** Ảnh công khai, có sẵn link. */
export function PublicPhoto({ label, url }: { label: string; url: string | null }) {
  return (
    <figure className="kyc-photo">
      <figcaption>{label}</figcaption>
      {url && /^https?:/i.test(url) ? (
        <PhotoView label={label} url={url} />
      ) : (
        <div className="kyc-frame">
          <p>Hồ sơ không có ảnh này.</p>
        </div>
      )}
    </figure>
  );
}

function Photo({ label, photoKey }: { label: string; photoKey: string }) {
  const load = useCallback(() => kycApi.imageUrl(photoKey), [photoKey]);
  const { data: url, error, loading, reload } = useLoad(load);
  useEffect(() => {
    if (!url) return;
    const timer = setTimeout(reload, RENEW_MS);
    return () => clearTimeout(timer);
  }, [url, reload]);

  if (!url) {
    return (
      <div className="kyc-frame">
        {loading ? (
          <p role="status">Đang tải ảnh</p>
        ) : (
          <>
            <p role="alert">{errorText(error)}</p>
            <button type="button" className="button button-quiet" onClick={reload}>
              Thử lại
            </button>
          </>
        )}
      </div>
    );
  }

  return <PhotoView label={label} url={url} heic={/\.hei[cf]$/i.test(photoKey)} loading={loading} onReload={reload} />;
}

interface PhotoViewProps {
  label: string;
  url: string;
  heic?: boolean;
  loading?: boolean;
  /** Xin link mới trước khi thử lại; ảnh công khai thì không cần. */
  onReload?: () => void;
}

function PhotoView({ label, url, heic = false, loading = false, onReload }: PhotoViewProps) {
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number | null>(null);

  const retry = () => {
    setBrokenUrl(null);
    onReload?.();
  };

  if (brokenUrl === url) {
    return (
      <div className="kyc-frame">
        <p role="alert">
          {heic
            ? 'Ảnh HEIC, trình duyệt này không hiển thị được.'
            : 'Trình duyệt không hiển thị được ảnh này.'}
        </p>
        <div className="kyc-buttons">
          <a href={url} target="_blank" rel="noreferrer" className="button button-main">
            Mở ảnh gốc
          </a>
          <button type="button" className="button button-quiet" disabled={loading} onClick={retry}>
            Tải lại
          </button>
        </div>
      </div>
    );
  }

  const image = <img src={url} alt={label} referrerPolicy="no-referrer" onError={() => setBrokenUrl(url)} />;
  const step = zoom === null ? 0 : ZOOMS.indexOf(zoom);

  return (
    <>
      <button type="button" className="kyc-frame" aria-label={`Phóng to ảnh ${label}`} onClick={() => setZoom(1)}>
        {image}
        <span className="kyc-zoom" aria-hidden>
          <ZoomIn size={18} />
        </span>
      </button>
      {zoom !== null && (
        <Modal label={label} className="kyc-viewer" onClose={() => setZoom(null)}>
          <div className="kyc-viewer-bar">
            <b>{label}</b>
            <a href={url} target="_blank" rel="noreferrer" className="button button-quiet">
              Mở ảnh gốc
            </a>
            <button
              type="button"
              className="button button-quiet"
              aria-label="Thu nhỏ"
              disabled={step === 0}
              onClick={() => setZoom(ZOOMS[step - 1]!)}
            >
              <ZoomOut size={18} aria-hidden />
            </button>
            <button
              type="button"
              className="button button-quiet"
              aria-label="Phóng to"
              disabled={step === ZOOMS.length - 1}
              onClick={() => setZoom(ZOOMS[step + 1]!)}
            >
              <ZoomIn size={18} aria-hidden />
            </button>
            <button type="button" className="button button-quiet" aria-label="Đóng" onClick={() => setZoom(null)}>
              <X size={18} aria-hidden />
            </button>
          </div>
          <div className="kyc-viewer-body" tabIndex={0} role="group" aria-label="Vùng xem ảnh, cuộn để di chuyển">
            <div style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}>{image}</div>
          </div>
        </Modal>
      )}
    </>
  );
}
