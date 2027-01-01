import { isStoreLink, storeLinks } from './storeLinks.js';
import { withFlipkartOffers } from './flipkartOffers.js';
import { productArtwork } from './productArtwork.js';
import React, { useState, useEffect } from "react";
import { AmazonSearch } from "./AmazonSearch.jsx";
import { createRoot } from "react-dom/client";
import { ArrowUpRight, BookOpen, RefreshCw } from "lucide-react";
import { SELLER_DEPARTMENTS } from "../sellers/departments.js";
import { amazonSearchTag, externalLink, merchantName } from "./external.model.js";
import "./external-deals.css";

const departments = [...SELLER_DEPARTMENTS, { id: 'fashion', name: 'Fashion' }];
const mobileView = window.matchMedia('(max-width: 600px)');
const subscribeToViewport = (notify) => {
  mobileView.addEventListener('change', notify);
  return () => mobileView.removeEventListener('change', notify);
};

export function RecommendationCard({ entry, onEdit }) {
  const store = isStoreLink(entry);
  const link = store ? entry.link : externalLink(entry.merchant, entry.link);
  const art = store
    ? { src: '/images/affiliate/' + entry.id + '.svg', width: 320, height: 260, viewBox: '0 0 320 260' }
    : productArtwork(entry.merchant, link, entry.illustrationId);
  const dept = departments.find((item) => item.id === entry.department);
  const merchant = store ? entry.label : merchantName(entry.merchant);
  const direct = store && !entry.affiliate;
  const linkLabel = direct ? 'No commission' : 'Affiliate link';
  const destination = {
    href: link,
    target: '_blank',
    rel: direct ? 'noopener noreferrer' : 'sponsored noopener',
    referrerPolicy: 'strict-origin-when-cross-origin',
  };
  const clipId = React.useId();
  const [x, y, width, height] = art ? art.viewBox.split(' ') : [];
  const preview = art ? (
    <svg viewBox={art.viewBox} role="img" aria-label={`Illustration of ${entry.name}`}>
      <clipPath id={clipId}>
        <rect x={x} y={y} width={width} height={height} />
      </clipPath>
      <image href={art.src} width={art.width} height={art.height} clipPath={`url(#${clipId})`} />
    </svg>
  ) : (
    <BookOpen size={48} aria-hidden="true" />
  );
  return (
    <article className="external-card">
      {link ? (
        <a className="external-art" {...destination} aria-label={`View ${entry.name} on ${merchant} (${linkLabel.toLowerCase()})`}>
          {preview}
        </a>
      ) : (
        <div className="external-art">{preview}</div>
      )}
      <div className="external-card-top">
        <span className="external-category">{dept?.name || 'Recommendation'}</span>
        <span>{onEdit ? entry.status : link ? linkLabel : merchant}</span>
      </div>
      <h2>{link ? <a {...destination}>{entry.name}</a> : entry.name}</h2>
      <details className="external-notes">
        <summary>Why we picked it</summary>
        <p className="external-description">{entry.description}</p>
      </details>
      {link ? (
        <a className="external-buy" {...destination}>
          View on {merchant}
          <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      ) : (
        <p className="external-link-pending">Recommendation only · purchase link coming soon</p>
      )}
      {onEdit && (
        <button className="external-secondary" onClick={() => onEdit(entry)}>
          Edit recommendation
        </button>
      )}
    </article>
  );
}

export function ExternalDealsPage() {
  const [products, setProducts] = useState([]);
  const mobile = React.useSyncExternalStore(subscribeToViewport, () => mobileView.matches);
  const stores = storeLinks(mobile);
  const entries = [...products, ...stores];
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [department, setDepartment] = useState("all");
  const [merchant, setMerchant] = useState("all");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch("/api/external-recommendations", {
          signal: controller.signal,
          credentials: "omit",
        });
        if (!response.ok) throw new Error();
        const catalogue = await response.json();
        if (!Array.isArray(catalogue)) throw new Error();
        if (!controller.signal.aborted) setProducts(withFlipkartOffers(catalogue));
      } catch {
        if (!controller.signal.aborted)
          setError("Recommendations could not be loaded.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [revision]);

  const shown = entries.filter(
    (e) =>
      (merchant === "all" || merchant === e.merchant) &&
      (department === "all" || department === e.department),
  );
  const flipkartLinks = products.some((entry) => entry.merchant === 'flipkart' && externalLink('flipkart', entry.link));
  const searchTag = amazonSearchTag(entries);
  const amazonLinks = entries.some(
    (e) => e.merchant === "amazon" && externalLink(e.merchant, e.link),
  );
  return (
    <div className="external-page">
      <a className="external-skip" href="#recommendations">
        Skip to recommendations
      </a>
      <header className="external-header">
        <a className="external-brand" href="/landing.html">
          <img src="/logo.svg" alt="" />
          EdgeMart AI
        </a>
        <a href="/landing.html">
          Shopping home
          <ArrowUpRight size={16} />
        </a>
      </header>
      <main className="external-main">
        <section className="external-intro">
          <h1>Affiliate Store</h1>
          <p className="external-disclosure">
            {amazonLinks && <>As an Amazon Associate I earn from qualifying purchases. </>}
            {flipkartLinks && <>We may earn commission on qualifying Flipkart purchases through Cuelinks. </>}
            {mobile && <>We may earn commission on AJIOGRAM purchases through Cuelinks. </>}
            Images are illustrations. Check the store for price and availability.
          </p>
        </section>
        <section id="recommendations">
          <div className="external-toolbar">
            <AmazonSearch tag={searchTag} />
            <div className="external-filters">
              <label>
                Department
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                >
                  <option value="all">All departments</option>
                  {departments.filter((d) =>
                    entries.some((e) => e.department === d.id),
                  ).map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Merchant
                <select
                  value={merchant}
                  onChange={(e) => setMerchant(e.target.value)}
                >
                  <option value="all">All merchants</option>
                  <option value="amazon">Amazon</option>
                  {stores.map((store) => (
                    <option key={store.id} value={store.merchant}>{store.label}</option>
                  ))}
                </select>
              </label>
            </div>
          </div>
          {loading ? (
            <p className="external-empty" role="status">
              Loading recommendations…
            </p>
          ) : error ? (
            <div className="external-empty">
              <p role="alert" className="external-error">
                {error}
              </p>
              <button
                className="external-secondary"
                onClick={() => setRevision((value) => value + 1)}
              >
                <RefreshCw size={16} />
                Retry
              </button>
            </div>
          ) : shown.length ? (
            <div className="external-grid" aria-label="Product recommendations">
              {shown.map((entry) => (
                <RecommendationCard key={entry.id} entry={entry} />
              ))}
            </div>
          ) : (
            <div className="external-empty">
              <BookOpen size={34} />
              <h2>
                {entries.length
                  ? "No matching recommendations."
                  : "Fresh recommendations are on their way."}
              </h2>
              <p>
                Browse EdgeMart’s own stores while we prepare this collection.
              </p>
              <a href="/landing.html">Explore EdgeMart</a>
            </div>
          )}
        </section>
      </main>
      <footer className="external-footer">
        <span>EdgeMart AI · Your everyday. With an edge.</span>
        <a href="/privacy.html">Privacy policy</a>
        <a href="/terms.html">Terms of service</a>
      </footer>
    </div>
  );
}
createRoot(document.getElementById("external-root")).render(
  <ExternalDealsPage />,
);
