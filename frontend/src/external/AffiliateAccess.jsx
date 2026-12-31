import React, { useEffect } from 'react';
import { useAuth } from '../authentication/AuthProvider';
import AuthLoading from '../authentication/AuthLoading';

export const affiliateLogin = '/?auth=login&returnTo=%2Fexternal-deals.html';

export default function AffiliateAccess({ children }) {
  const { loading, user, refreshSession } = useAuth();

  useEffect(() => {
    if (!loading && !user) window.location.replace(affiliateLogin);
  }, [loading, user]);

  useEffect(() => {
    const recheck = (event) => {
      if (event.persisted) refreshSession().catch(() => {});
    };
    window.addEventListener('pageshow', recheck);
    return () => window.removeEventListener('pageshow', recheck);
  }, [refreshSession]);

  return loading || !user ? <AuthLoading /> : children;
}
