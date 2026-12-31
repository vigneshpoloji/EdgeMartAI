import { AuthProvider } from "../authentication/AuthProvider";
import AffiliateAccess, { affiliateLogin } from "./AffiliateAccess";
import React, { useState, useEffect } from "react";
import { AmazonSearch } from "./AmazonSearch.jsx";
import { createRoot } from "react-dom/client";
import { ArrowUpRight, BookOpen, RefreshCw } from "lucide-react";
import { SELLER_DEPARTMENTS } from "../sellers/departments.js";
import { amazonSearchTag, externalLink, merchantName } from "./external.model.js";
import "./external-deals.css";

export function RecommendationCard({ entry }) {
  const link = externalLink(entry.merchant, entry.link);
  const dept = SELLER_DEPARTMENTS.find((item) => item.id === entry.department);
  return (
    <article className="external-card">
      <div className="external-card-top">
        <span className="external-category">
          {dept?.name || "Recommendation"}
        </span>
        <span>
          {merchantName(entry.merchant)}
          {link ? " · affiliate link" : ""}
        </span>
      </div>
      <div className="external-symbol" aria-hidden="true">
        {dept?.icon || "◇"}
      </div>
      <h2>{entry.name}</h2>
      <p className="external-description">{entry.description}</p>
      {link ? (
        <a
          className="external-buy"
          href={link}
          target="_blank"
          rel="sponsored noopener"
          referrerPolicy="strict-origin-when-cross-origin"
        >
          Buy on {merchantName(entry.merchant)}
          <ArrowUpRight size={17} />
        </a>
      ) : (
        <p className="external-link-pending">
          Recommendation only · purchase link coming soon
        </p>
      )}
    </article>
  );
}

export function ExternalDealsPage() {
  const [entries, setEntries] = useState([]);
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
          credentials: "same-origin",
        });
        if (response.status === 401) {
          window.location.replace(affiliateLogin);
          return;
        }
        if (!response.ok) throw new Error();
        const products = await response.json();
        if (!Array.isArray(products)) throw new Error();
        if (!controller.signal.aborted) setEntries(products);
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
          <span className="external-eyebrow">
            EDGEMART / A LITTLE MORE TO DISCOVER
          </span>
          <h1>External deals.</h1>
          <p>
            Original recommendations for your everyday. Explore products from
            Amazon.in through clearly labelled external links.
          </p>
          <div className="external-notice">
            <BookOpen size={21} />
            <div>
              <strong>Shop with the merchant</strong>
              <p>
                Purchase links open the merchant’s website. The merchant
                confirms prices and availability and handles payment, delivery
                and returns.
              </p>
            </div>
          </div>
          <p className="external-disclosure">
            Affiliate links are labelled. EdgeMart may earn a commission from
            qualifying purchases made through those links.
            {amazonLinks && (
              <> As an Amazon Associate I earn from qualifying purchases.</>
            )}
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
                  {SELLER_DEPARTMENTS.filter((d) =>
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
            <div className="external-grid">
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
  <AuthProvider>
    <AffiliateAccess>
      <ExternalDealsPage />
    </AffiliateAccess>
  </AuthProvider>,
);
