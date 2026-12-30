import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Camera, ArrowLeft, ChevronLeft, ChevronRight, X, Images } from 'lucide-react';
import { PageHeader, Reveal } from '../components/ui';
import { fetchGallery } from '../lib/api';

const PLACEHOLDERS = ['Training sessions', 'Match days', 'Team spirit', 'Camps & events'];
// Cloudinary images are resized on the fly; local sample images are used as they are.
export const sized = (url, w) => (url.includes('/upload/') ? url.replace('/upload/', `/upload/c_limit,w_${w},q_auto,f_auto/`) : url);
const plural = (n) => `${n} photo${n === 1 ? '' : 's'}`;

function Lightbox({ items, index, onIndex, onClose }) {
  const start = useRef(null);
  const item = items[index];
  const go = (d) => onIndex((index + d + items.length) % items.length);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  });

  // Swipe left / right on phones.
  const down = (e) => { start.current = e.clientX; };
  const up = (e) => {
    if (start.current == null) return;
    const dx = e.clientX - start.current;
    start.current = null;
    if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
  };

  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={item.title || 'Photo'} onPointerDown={down} onPointerUp={up}>
      <button className="lb-close icon-round" onClick={onClose} aria-label="Close"><X size={20} /></button>
      {items.length > 1 && <button className="lb-nav lb-prev icon-round" onClick={() => go(-1)} aria-label="Previous photo"><ChevronLeft size={22} /></button>}
      <figure>
        <img key={item.id} src={sized(item.imageUrl, 1800)} alt={item.title || ''} draggable="false" />
        <figcaption>
          {item.title && <b>{item.title}</b>}
          <span>{index + 1} / {items.length}</span>
        </figcaption>
      </figure>
      {items.length > 1 && <button className="lb-nav lb-next icon-round" onClick={() => go(1)} aria-label="Next photo"><ChevronRight size={22} /></button>}
    </div>
  );
}

function AlbumView({ album, onBack }) {
  const [open, setOpen] = useState(null);
  return (
    <div className="album-view">
      <button className="btn btn-line album-back" onClick={onBack}><ArrowLeft size={18} /> All albums</button>
      <div className="album-view-head">
        <h2 className="display">{album.title}</h2>
        <span className="muted">{plural(album.items.length)}{album.description ? ` · ${album.description}` : ''}</span>
      </div>
      <ul className="album-grid">
        {album.items.map((p, i) => (
          <Reveal as="li" key={p.id} delay={(i % 4) * 0.04}>
            <button onClick={() => setOpen(i)} aria-label={`Open photo ${i + 1}${p.title ? `: ${p.title}` : ''}`}>
              <img src={sized(p.imageUrl, 700)} alt={p.title || ''} loading="lazy" />
              {p.title && <span>{p.title}</span>}
            </button>
          </Reveal>
        ))}
      </ul>
      {open != null && <Lightbox items={album.items} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </div>
  );
}

export default function Gallery() {
  const [albums, setAlbums] = useState(null);
  const [params, setParams] = useSearchParams();
  useEffect(() => { fetchGallery().then(setAlbums).catch(() => setAlbums([])); }, []);

  const current = albums?.find((a) => a.id === params.get('album'));
  const openAlbum = (id) => { setParams({ album: id }); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const back = () => { setParams({}); };

  return (
    <>
      <PageHeader
        n="04"
        kicker="Gallery"
        title={<>Moments from <span className="gold">the pitch.</span></>}
      />
      <section className="section">
        <div className="wrap">
          {current && <AlbumView album={current} onBack={back} />}

          {!current && albums && albums.length > 0 && (
            <ul className="albums">
              {albums.map((a, i) => (
                <Reveal as="li" key={a.id} delay={(i % 3) * 0.06}>
                  <button className="album-card" onClick={() => openAlbum(a.id)}>
                    <span className="album-stack">
                      {a.items.slice(0, 3).reverse().map((p, j, arr) => (
                        <img key={p.id} src={sized(p.imageUrl, 700)} alt="" loading="lazy" className={`stack-${arr.length - 1 - j}`} />
                      ))}
                    </span>
                    <span className="album-meta">
                      <b>{a.title}</b>
                      <span><Images size={14} /> {plural(a.items.length)}</span>
                    </span>
                  </button>
                </Reveal>
              ))}
            </ul>
          )}

          {!current && albums && albums.length === 0 && (
            <div className="gallery">
              {PLACEHOLDERS.map((t, i) => (
                <Reveal key={t} delay={(i % 3) * 0.08} className={`frame frame-${i}`}>
                  <div className="frame-img pinstripe"><Camera size={30} /><span>Photos coming soon</span></div>
                  <div className="frame-cap"><span>{String(i + 1).padStart(2, '0')}</span><b>{t}</b></div>
                </Reveal>
              ))}
            </div>
          )}
          {!current && <p className="muted center-text">Photos are added by the academy’s admin and coaching staff.</p>}
        </div>
      </section>
    </>
  );
}
