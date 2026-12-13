import React from 'react';
import { CircleAlert, Package, Store } from 'lucide-react';
import { sellerDepartment, sellerUrl } from '../sellers/departments.js';
import './catalogue-notice.css';

export default function CatalogueNotice({ department, location, radius = 5, sample = false, error, showingCatalogue, onRetry }) {
  if (error) return (
    <section className="em-catalogue-notice is-warning" aria-label="Catalogue connection">
      <CircleAlert size={19} aria-hidden="true"/>
      <div role="status">
        <strong>Couldn’t {showingCatalogue ? 'refresh' : 'load'} the catalogue</strong>
        <p>{showingCatalogue ? 'Showing the last loaded listings.' : 'Try loading products again in a moment.'}</p>
      </div>
      <button onClick={onRetry}>Retry</button>
    </section>
  );

  if (sample) return (
    <section className="em-catalogue-notice" aria-label="Sample listings">
      <Package size={19} aria-hidden="true"/>
      <div><strong>Sample listings</strong><p>Items marked Sample are for browsing.</p></div>
      <a href="/images/starter/photo-credits.html">Photo credits</a>
    </section>
  );

  const dept = sellerDepartment(department);
  const nearby = ['fruits', 'food'].includes(department);
  const title = nearby
    ? (location ? 'No published products nearby' : 'Choose your delivery location')
    : `No products listed in ${dept.name} yet`;

  return (
    <section className="em-catalogue-notice" aria-label="Catalogue availability">
      <Package size={19} aria-hidden="true"/>
      <div role="status">
        <strong>{title}</strong>
        {nearby && <p>Listings appear from stores within {radius} km of your delivery location.</p>}
      </div>
      <a href={sellerUrl(department)}><Store size={16} aria-hidden="true"/>Seller Studio</a>
    </section>
  );
}
