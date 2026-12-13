import React from 'react';
import { ChevronDown, LayoutGrid, Package, Store } from 'lucide-react';
import { useAuth } from './AuthProvider';
import { useCheckout } from '../checkout/CheckoutProvider';
import { SELLER_DEPARTMENTS, sellerUrl } from '../sellers/departments.js';
import ProfileMenu from './ProfileMenu';
import './account-bar.css';

export default function AccountBar({ department }) {
  const auth = useAuth();
  const checkout = useCheckout();
  const returnTo = `/?department=${department}`;

  return (
    <header className="em-shopping-bar" data-department={department}>
      <a className="em-shopping-brand" href="/landing.html">
        <img src="/logo.svg" width="32" height="32" alt=""/>
        <span>EdgeMart <b>AI</b></span>
      </a>
      <nav className="em-shopping-actions" aria-label="Shopping dashboard">
        <label className="em-shopping-department">
          <LayoutGrid size={16} aria-hidden="true"/>
          <select
            aria-label="Switch shopping department"
            value={department}
            onChange={event => window.location.assign(`/?department=${event.target.value}`)}
          >
            {SELLER_DEPARTMENTS.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <ChevronDown size={14} aria-hidden="true"/>
        </label>
        <a className="em-shopping-action" href={sellerUrl(department)}>
          <Store size={17} aria-hidden="true"/>Seller Studio
        </a>
        <button className="em-shopping-action" onClick={() => checkout.setHistoryOpen(true)}>
          <Package size={17} aria-hidden="true"/>My orders
        </button>
        <ProfileMenu
          user={auth.user}
          onLogout={auth.logout}
          providers={auth.capabilities.providers}
          onConnect={async provider => window.location.assign(await auth.oauth(provider, returnTo, 'link'))}
        />
      </nav>
    </header>
  );
}
