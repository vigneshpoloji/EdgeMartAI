import {LocationPicker} from '../../delivery/LocationPicker';
import { orderNotice } from '../../checkout/orderNotice';
import { useAuth } from '../../authentication/AuthProvider';
import useBuyerCatalogue from '../../sellers/useBuyerCatalogue';
import { DepartmentOffers, DeliveryEstimate } from '../../components/ShoppingBenefits';
import { DepartmentPhoto } from '../../components/DepartmentPhoto';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, ShoppingCart, Heart, X, Plus, Minus, Trash2, Package, ArrowLeft, SlidersHorizontal, Scale, Check, Download, MapPin, Share2, ArrowRight, Headphones, Grid2X2, List, Tag, User, Bell, Menu, ChevronRight, Truck, RotateCcw, CreditCard, MessageSquare, Pencil, Bookmark, CheckCircle2, Clock, Monitor, Keyboard, Camera } from 'lucide-react';
import { ELECTRONICS_PRODUCTS as suppliedProducts } from '../../data';
import { catalogueMedia } from './catalogue-media';
import { STORAGE_KEY, initialState, emptyAddress, money, uid, variants, cartKey, hydrateCart, addLine, totals, validateAddress, normalizeState } from './commerce';
import './storefront.css';
import './storefront-effects.css';
import './commerce.css';
import CheckoutLifecycle from '../../components/CheckoutLifecycle';
import { OrderHistoryContent } from '../../checkout/OrderHistory';


const nativeCatalogue = suppliedProducts.map(p => ({ ...p, image: catalogueMedia[p.id]?.[0] || p.image, images: catalogueMedia[p.id] || p.images }));

function readRoute() {
  const params = new URLSearchParams(window.location.search);
  const allowed = ['shop', 'product', 'cart', 'checkout', 'orders', 'order', 'wishlist', 'account', 'support', 'notifications'];
  return { page: allowed.includes(params.get('page')) ? params.get('page') : params.has('product') ? 'product' : 'shop', id: params.get('product') || params.get('order') || '', category: params.get('category') || 'All' };
}

function Image({ product, src, className = '' }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src, product.id]);
  return failed || !(src || product.image) ? <div className={`ec-no-image ${className}`} role="img" aria-label={`${product.brand}: product photo unavailable`}><Monitor size={34}/><small>Photo not available</small></div> : <img className={className} src={src || product.image} alt={product.name} loading="lazy" onError={() => setFailed(true)}/>;
}
function Empty({ icon: Icon = Package, title, text, action }) {
  return <div className="es-empty"><Icon size={40}/><h2>{title}</h2><p>{text}</p>{action}</div>;
}
function Dialog({ title, onClose, children }) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current.focus();
    function keydown(e) {
      if (e.key === 'Escape') closeRef.current();
      if (e.key !== 'Tab') return;
      const nodes = [...ref.current.querySelectorAll('button,input,select,textarea,a[href]')].filter(n => !n.disabled && n.getClientRects().length);
      const first = nodes[0], last = nodes[nodes.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { e.preventDefault(); last?.focus(); }
      if (!e.shiftKey && (document.activeElement === last || document.activeElement === ref.current)) { e.preventDefault(); first?.focus(); }
    }
    document.addEventListener('keydown', keydown);
    return () => { document.body.style.overflow = overflow; document.removeEventListener('keydown', keydown); if (previous?.isConnected) previous.focus(); };
  }, []);
  return <div className="es-overlay" onMouseDown={e => e.target === e.currentTarget && onClose()}><section className="es-dialog" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}><header><h2>{title}</h2><button title="Close" onClick={onClose}><X size={20}/></button></header><div className="es-dialog-body">{children}</div></section></div>;
}
function AddressForm({ initial, onSave, onCancel }) {
  const [place,setPlace]=useState(null);
  const [draft, setDraft] = useState({  ...emptyAddress, area:'', ...initial });
  const [error, setError] = useState('');
  return <form onSubmit={e => { e.preventDefault(); const message = validateAddress(draft) || (!place && 'Select your locality.'); if (message) setError(message); else onSave(draft); }}><LocationPicker initialPin={draft.pin} initialArea={draft.area} onChoose={setPlace} value={place} setAddress={setDraft} required/><div className="es-address">{[['name', 'Full name'], ['phone', 'Mobile number'], ['street', 'Street / apartment / landmark'], ['city', 'City / district'], ['state', 'State'], ['area', 'Locality / landmark (optional)']].map(([key, label]) => <label key={key}>{label}<input required={key!=='area'} maxLength={key === 'phone' ? 10 : 160} autoComplete={{ name: 'name', phone: 'tel-national', street: 'street-address', city: 'address-level2', state: 'address-level1', area: 'address-line2' }[key]} inputMode={key==='phone' ? 'numeric' : 'text'} value={draft[key]} onChange={e => setDraft(old => ({ ...old, [key]: e.target.value }))}/></label>)}</div><label>Address type<select value={draft.label} onChange={e => setDraft(old => ({ ...old, label: e.target.value }))}><option>Home</option><option>Work</option><option>Other</option></select></label>{error && <p className="es-error" role="alert">{error}</p>}<div className="ec-actions"><button type="submit" className="es-primary"><Check size={16}/> Save address</button>{onCancel && <button type="button" onClick={onCancel}>Cancel</button>}</div></form>;
}
function Summary({ amount, children }) {
  return <aside className="ec-summary"><h2>Price details</h2><dl><div><dt>Items</dt><dd>{money(amount.subtotal)}</dd></div><div><dt>Coupon discount</dt><dd className="ec-green">-{money(amount.discount)}</dd></div><div><dt>Delivery</dt><dd>{amount.shipping ? money(amount.shipping) : 'Free'}</dd></div><div className="ec-summary-total"><dt>Total</dt><dd>{money(amount.total)}</dd></div></dl>{amount.savings > 0 && <p className="ec-green">You save {money(amount.savings)} against listed MRP</p>}{children}<small>{orderNotice}</small></aside>;
}

function SearchField({ query, onQuery, onSearch, onChoose , products }) {
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(-1);
  const suggestions = query.trim() ? products.filter(p => `${p.name} ${p.brand} ${p.subCategory}`.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 5) : [];
  useEffect(() => setActive(-1), [query]);
  const open = focused && query.trim().length > 0;
  return <div className="es-search ec-search" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false); }}><Search size={19}/><input role="combobox" aria-label="Search electronics" aria-autocomplete="list" aria-expanded={open} aria-controls="ec-search-options" aria-activedescendant={open && active >= 0 ? `ec-suggestion-${active}` : undefined} placeholder="Search electronics, brands and more" value={query} onFocus={() => setFocused(true)} onChange={e => onQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') setFocused(false); if (e.key === 'ArrowDown') { e.preventDefault(); setFocused(true); setActive(old => Math.min(old + 1, suggestions.length - 1)); } if (e.key === 'ArrowUp') { e.preventDefault(); setActive(old => Math.max(old - 1, 0)); } if (e.key === 'Enter') { e.preventDefault(); setFocused(false); active >= 0 && suggestions[active] ? onChoose(suggestions[active]) : onSearch(); } }}/>{query && <button title="Clear search" onClick={() => onQuery('')}><X size={15}/></button>}<button title="Search products" onClick={() => { setFocused(false); onSearch(); }}><ArrowRight size={17}/></button>{open && <div className="ec-search-options" id="ec-search-options" role="listbox" aria-label="Search suggestions">{suggestions.map((p, i) => <button key={p.id} id={`ec-suggestion-${i}`} role="option" aria-selected={active === i} onClick={() => { setFocused(false); onChoose(p); }}><span>{p.name}</span><strong>{money(p.price)}</strong></button>)}{!suggestions.length && <p>No matching products</p>}</div>}</div>;
}

function catalogueTools(products) {
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return normalizeState(JSON.parse(raw));
    const legacy = name => JSON.parse(localStorage.getItem(`edgemart.electronics.${name}.v1`) || '[]');
    const address = legacy('address');
    const addresses = address && !Array.isArray(address) && address.name ? [{ ...emptyAddress, ...address, id: uid() }] : [];
    const cart = legacy('cart').flatMap(line => { const product = products.find(p => p.id === line?.id); if (!product) return []; return [{ ...line, variant: variants(product).some(v => v.name === line.variant) ? line.variant : variants(product)[0].name }]; });
    return normalizeState({ ...initialState, cart, wishlist: legacy('wishlist'), recent: legacy('recent'), orders: legacy('orders'), addresses, defaultAddress: addresses[0]?.id || '' });
  } catch { return normalizeState(null); }
}
return {loadState};
}

export default function ElectronicsDashboard({ onBackToLanding }) {
  const products = useBuyerCatalogue('electronics', nativeCatalogue, 'Electronics');

  const {loadState} = useMemo(()=>catalogueTools(products),[products]);

  const auth = useAuth();
  const [state,setState]=useState(()=>{const saved=loadState();const user=auth.user;return {...saved,profile:{...initialState.profile,...(saved.profile.email===user.email?saved.profile:{}),name:user.name||user.email.split('@')[0],email:user.email,previewSession:true}};});
  const [storageError, setStorageError] = useState(false);
  const [route, setRoute] = useState(readRoute);
  const [query, setQuery] = useState(()=>new URLSearchParams(window.location.search).get('q') || '');
  const [brand, setBrand] = useState([]);
  const ceiling = Math.max(0,...products.map(p => p.price));
  const [maxPrice, setMaxPrice] = useState(ceiling);
  const previousCeiling=useRef(ceiling);
  useEffect(()=>{const before=previousCeiling.current;setMaxPrice(value=>value===before?ceiling:Math.min(value,ceiling));previousCeiling.current=ceiling;},[ceiling]);
  const [rating, setRating] = useState(0);
  const [stock, setStock] = useState(false);
  const [fast, setFast] = useState(false);
  const [deals, setDeals] = useState(false);
  const [sort, setSort] = useState('featured');
  const [layout, setLayout] = useState('grid');
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [modal, setModal] = useState(null);
  const [notice, setNotice] = useState('');
  const [compare, setCompare] = useState([]);
  const [color, setColor] = useState('');
  const [qty, setQty] = useState(1);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [productTab, setProductTab] = useState('details');

  const [selectedAddress, setSelectedAddress] = useState(state.defaultAddress);

  const [buyNow, setBuyNow] = useState(null);
  const [checkoutSnapshot, setCheckoutSnapshot] = useState(null);

  const [accountTab, setAccountTab] = useState('profile');
  const [orderQuery, setOrderQuery] = useState('');
  const [orderFilter, setOrderFilter] = useState('all');
  const [reviewSort, setReviewSort] = useState('newest');
  const root = useRef(null);
  const categories = ['All', ...new Set(products.map(p => p.subCategory))];
  const brands = [...new Set(products.map(p => p.brand))];
  const cart = useMemo(() => hydrateCart(state.cart, products), [state.cart, products]);
  const later = useMemo(() => hydrateCart(state.later, products), [state.later, products]);
  const checkoutLines = checkoutSnapshot || (buyNow ? hydrateCart([buyNow], products) : cart);
  const amount = totals(cart);
  const product = products.find(p => p.id === route.id);
  const order = state.orders.find(o => o.id === route.id);
  const address = state.addresses.find(a => a.id === selectedAddress);
  const defaultAddress = state.addresses.find(a => a.id === state.defaultAddress);
  const unread = state.notifications.filter(n => !n.read).length;

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); setStorageError(false); } catch { setStorageError(true); }
  }, [state]);
  useEffect(() => { const pop = () => { setRoute(readRoute()); setMenu(false); setModal(null); }; window.addEventListener('popstate', pop); return () => window.removeEventListener('popstate', pop); }, []);
  useEffect(() => { document.title = route.page === 'product' && product ? `${product.brand} - EdgeMart Electronics` : `${route.page === 'shop' ? 'Shop' : route.page.charAt(0).toUpperCase() + route.page.slice(1)} - EdgeMart Electronics`; }, [route.page, route.id]);
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(''), 4200); return () => clearTimeout(timer); }, [notice]);
  useEffect(() => setPage(1), [query, brand, maxPrice, rating, stock, fast, deals, sort, route.category, route.page]);
  
  useEffect(() => {
    if (route.page !== 'product' || !product) return;
    setColor(variants(product)[0].name); setQty(1); setPhotoIndex(0); setZoom(false); setProductTab('details');
    setState(old => ({ ...old, recent: [product.id, ...old.recent.filter(id => id !== product.id)].slice(0, 8) }));
  }, [route.id, route.page]);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)'); let frame;
    const update = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => root.current?.style.setProperty('--scroll-shift', `${media.matches ? 0 : Math.min(window.scrollY * .08, 22)}px`)); };
    window.addEventListener('scroll', update, { passive: true }); media.addEventListener('change', update); update();
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', update); media.removeEventListener('change', update); };
  }, []);
  function navigate(next, id = '', category = 'All') {
    const url = new URL(window.location.href); url.searchParams.set('page', next); url.searchParams.set('department', 'electronics');
    url.searchParams.delete('product'); url.searchParams.delete('order'); url.searchParams.delete('category');
    if (id) url.searchParams.set(next === 'product' ? 'product' : 'order', id);
    if (category !== 'All') url.searchParams.set('category', category);
    window.history.pushState({}, '', url); setRoute({ page: next, id, category }); setMenu(false); setModal(null); setFiltersOpen(false); window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function resetFilters() { setQuery(''); setBrand([]); setMaxPrice(ceiling); setRating(0); setStock(false); setFast(false); setDeals(false); setSort('featured'); }
  function goShop(category = 'All') { resetFilters(); navigate('shop', '', category); }
  function notify(text) { setNotice(text); }
  function eventState(old, text) { return { ...old, notifications: [{ id: uid(), text, date: new Date().toISOString(), read: false }, ...old.notifications].slice(0, 50) }; }
  function saveProduct(id) { setState(old => ({ ...old, wishlist: old.wishlist.includes(id) ? old.wishlist.filter(x => x !== id) : [...old.wishlist, id] })); }
  function add(product, variant = variants(product)[0].name, quantity = 1) { setState(old => ({ ...old, cart: addLine(old.cart, product, variant, quantity) })); notify(`${product.name} added to cart`); }
  function changeQuantity(key, change) { setState(old => ({ ...old, cart: old.cart.flatMap(line => cartKey(line) !== key ? [line] : Number(line.quantity) + change <= 0 ? [] : [{ ...line, quantity: Math.min(10, Number(line.quantity) + change) }]) })); }
  function removeLine(key) { setState(old => ({ ...old, cart: old.cart.filter(line => cartKey(line) !== key) })); }
  function moveLater(line) { setState(old => ({ ...old, cart: old.cart.filter(x => cartKey(x) !== line.key), later: addLine(old.later, line, line.variant, line.quantity) })); notify('Moved to save for later'); }
  function restoreLater(line) { setState(old => ({ ...old, later: old.later.filter(x => cartKey(x) !== line.key), cart: addLine(old.cart, line, line.variant, line.quantity) })); }
  function startCheckout(line = null) { setCheckoutSnapshot(line ? hydrateCart([line], products) : cart.map(item => ({ ...item }))); setBuyNow(line); setSelectedAddress(state.defaultAddress || state.addresses[0]?.id || ''); navigate('checkout'); }
  
  function saveAddress(draft) {
    const id = draft.id || uid();
    setState(old => ({ ...old, addresses: [...old.addresses.filter(a => a.id !== id), { ...draft, id }], defaultAddress: old.defaultAddress || id }));
    setSelectedAddress(id); setModal(null); notify('Address saved');
  }
  function deleteAddress(id) { setState(old => { const addresses = old.addresses.filter(a => a.id !== id); return { ...old, addresses, defaultAddress: old.defaultAddress === id ? addresses[0]?.id || '' : old.defaultAddress }; }); if (selectedAddress === id) setSelectedAddress(''); }
  
  function cancelOrder(order) { setState(old => eventState({ ...old, orders: old.orders.map(o => o.id === order.id ? { ...o, status: 'Cancelled' } : o) }, `Order ${order.id.slice(0, 11)} cancelled`)); setModal(null); notify('Preview order cancelled'); }
  function download(order) {
    const text = ['EdgeMart preview receipt - not a tax invoice', order.id, new Date(order.date).toLocaleString('en-IN'), order.status, order.payment, ...order.items.map(line => `${line.name} | ${line.variant} | ${line.quantity} x ${money(line.unitPrice || line.price)}`), `Delivery: ${money(order.shipping || 0)}`, `Discount: ${money(order.discount || 0)}`, `Total: ${money(order.total)}`, `${order.address.name}, ${order.address.street}, ${order.address.city} ${order.address.pin}`].join('\n');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = `${order.id}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function share(product) { const url = new URL(window.location.href); url.searchParams.set('page', 'product'); url.searchParams.set('product', product.id); try { await navigator.clipboard.writeText(url.href); notify('Product link copied'); } catch { setModal({ kind: 'link', url: url.href }); } }
  function toggleCompare(id) { if (!compare.includes(id) && compare.length >= 3) { notify('Select up to three products'); return; } setCompare(old => old.includes(id) ? old.filter(x => x !== id) : [...old, id]); }
  const filtered = products.filter(p => (route.page !== 'wishlist' || state.wishlist.includes(p.id)) && (route.category === 'All' || p.subCategory === route.category) && `${p.name} ${p.brand} ${p.subCategory}`.toLowerCase().includes(query.trim().toLowerCase()) && (!brand.length || brand.includes(p.brand)) && p.price <= maxPrice && p.rating >= rating && (!stock || p.inStock) && (!fast || p.primeDelivery) && (!deals || p.discountPercent >= 18)).sort((a, b) => sort === 'low' ? a.price - b.price : sort === 'high' ? b.price - a.price : sort === 'rating' ? b.rating - a.rating : sort === 'discount' ? b.discountPercent - a.discountPercent : 0);
  const activeFilters = [query && ['search', `Search: ${query}`, () => setQuery('')], route.category !== 'All' && ['category', route.category, () => navigate(route.page)], ...brand.map(b => [b, b, () => setBrand(old => old.filter(x => x !== b))]), maxPrice < ceiling && ['price', `Under ${money(maxPrice)}`, () => setMaxPrice(ceiling)], rating > 0 && ['rating', `${rating}+ stars`, () => setRating(0)], stock && ['stock', 'In stock', () => setStock(false)], fast && ['fast', 'Express eligible', () => setFast(false)], deals && ['deals', 'Deals', () => setDeals(false)]].filter(Boolean);
  const displayedOrders = state.orders.filter(o => `${o.id} ${o.items.map(p => p.name).join(' ')}`.toLowerCase().includes(orderQuery.toLowerCase()) && (orderFilter === 'all' || (orderFilter === 'cancelled' ? o.status === 'Cancelled' : o.status !== 'Cancelled')));

  function ProductCard({ p }) {
    return <article className="es-product"><div className="es-product-image"><button className="es-image-button" onClick={() => navigate('product', p.id)}><Image product={p}/></button><button className="es-save" title={state.wishlist.includes(p.id) ? 'Remove from wishlist' : 'Save product'} aria-pressed={state.wishlist.includes(p.id)} onClick={() => saveProduct(p.id)}><Heart size={18} fill={state.wishlist.includes(p.id) ? 'currentColor' : 'none'}/></button>{p.discountPercent > 0 && <span className="ec-discount">{p.discountPercent}% off</span>}</div><div className="es-product-body"><small>{p.brand}</small><button className="es-product-name" onClick={() => navigate('product', p.id)}>{p.name}</button><div className="ec-rating"> {p.sellerProduct ? 'New' : p.rating} <span>({p.ratingsCount.toLocaleString('en-IN')})</span></div><div className="es-price"><strong>{money(p.price)}</strong>{p.originalPrice > p.price && <del>{money(p.originalPrice)}</del>}</div><small className="es-stock">{p.inStock ? 'In stock' : 'Unavailable'}</small><div className="es-product-actions"><button className="es-primary" disabled={(!p.inStock) || p.inStock === false} onClick={() => add(p)}><Plus size={16}/> Add to cart</button><button title="Compare product" aria-pressed={compare.includes(p.id)} onClick={() => toggleCompare(p.id)}><Scale size={17}/></button></div><DeliveryEstimate department="electronics" product={p}/></div></article>;
  }
  function AddressCard({ a, selectable = false }) {
    return <article className={`ec-address-card ${selectable && selectedAddress === a.id ? 'selected' : ''}`}><div>{selectable && <input type="radio" name="checkout-address" aria-label={`Deliver to ${a.name}, ${a.street}`} checked={selectedAddress === a.id} onChange={() => setSelectedAddress(a.id)}/>}<strong>{a.name}</strong><span className="ec-badge">{a.label}</span>{state.defaultAddress === a.id && <small>Default</small>}</div><p>{a.street}<br/>{a.city}, {a.state} {a.pin}<br/>{a.phone}</p><div className="ec-actions"><button onClick={() => setModal({ kind: 'address', address: a })}><Pencil size={14}/> Edit</button><button title="Delete address" onClick={() => setModal({ kind: 'deleteAddress', address: a })}><Trash2 size={15}/></button>{state.defaultAddress !== a.id && <button onClick={() => setState(old => ({ ...old, defaultAddress: a.id }))}>Set default</button>}</div></article>;
  }
  function CartLine({ line, saved = false, readonly = false }) {
    return <article className="ec-cart-line"><button className="ec-cart-image" onClick={() => navigate('product', line.id)}><Image product={line}/></button><div><button className="ec-text-link" onClick={() => navigate('product', line.id)}>{line.name}</button><small>{line.variant}</small><strong>{money(line.unitPrice || line.price)}</strong>{!readonly && <div className="ec-actions">{!saved && <div className="es-quantity"><button title={`Decrease ${line.brand} quantity`} onClick={() => changeQuantity(line.key, -1)}><Minus size={14}/></button><span>{line.quantity}</span><button title={`Increase ${line.brand} quantity`} disabled={line.quantity >= 10} onClick={() => changeQuantity(line.key, 1)}><Plus size={14}/></button></div>}{saved ? <button className="es-primary" disabled={!line.inStock} onClick={() => restoreLater(line)}>Move to cart</button> : <button onClick={() => moveLater(line)}><Bookmark size={14}/> Save for later</button>}<button title="Remove product" onClick={() => saved ? setState(old => ({ ...old, later: old.later.filter(x => cartKey(x) !== line.key) })) : removeLine(line.key)}><Trash2 size={15}/></button></div>}{readonly && <small>Quantity: {line.quantity}</small>}</div><strong>{money((line.unitPrice || line.price) * line.quantity)}</strong></article>;
  }

  return <div className={`es-store ec-store es-layout-${layout}`} ref={root}>
    {storageError && <p role="alert" className="es-error ec-storage-warning">Browser storage is unavailable. Your changes may be lost after refresh.</p>}
    <header className="es-header">
      <button title="Browse menu" onClick={() => setMenu(true)}><Menu size={21}/></button>
      <button className="es-brand" onClick={() => goShop()}><strong>EdgeMart<span>Electronics</span></strong></button>
      <SearchField products={products} query={query} onQuery={value => { setQuery(value); if (!['shop', 'wishlist'].includes(route.page)) navigate('shop'); }} onSearch={() => navigate('shop')} onChoose={p => navigate('product', p.id)}/>
      <nav>
        <button onClick={() => navigate('account')}><User size={19}/><span>{state.profile.name ? state.profile.name.split(' ')[0] : 'Account'}</span></button>
        <button onClick={() => navigate('orders')}><Package size={19}/><span>Orders</span></button>
        <button title={`${unread} unread notifications`} aria-label={`Notifications, ${unread} unread`} onClick={() => navigate('notifications')}><Bell size={19}/>{unread > 0 && <sup>{unread}</sup>}</button>
        <button onClick={() => { resetFilters(); navigate('wishlist'); }}><Heart size={19}/><span>Saved ({state.wishlist.length})</span></button>
        <button onClick={() => { setBuyNow(null); navigate('cart'); }}><ShoppingCart size={19}/><span>Cart ({cart.reduce((n, p) => n + p.quantity, 0)})</span></button>
      </nav>
    </header>
    <nav className="es-category-nav" aria-label="Product categories">{categories.map(c => <button className={route.page === 'shop' && route.category === c ? 'active' : ''} key={c} onClick={() => goShop(c)}>{c === 'All' ? 'All electronics' : c}</button>)}<button onClick={() => { goShop(); setDeals(true); }}><Tag size={14}/> Deals</button><button onClick={() => navigate('support')}><Headphones size={14}/> Support</button></nav>
    <main className="ec-main">
      <nav className="ec-breadcrumb" aria-label="Breadcrumb"><button onClick={() => goShop()}>Electronics</button>{route.page !== 'shop' && <><ChevronRight size={13}/><span>{route.page === 'product' ? product?.brand || 'Product' : route.page === 'order' ? 'Order details' : route.page}</span></>}</nav>

      {['shop', 'wishlist'].includes(route.page) && <>
        <div className="es-title"><div><p>{route.page === 'wishlist' ? `${state.wishlist.length} SAVED PRODUCTS` : 'THE ELECTRONICS STORE'}</p><h1>{route.page === 'wishlist' ? 'Your wishlist' : route.category === 'All' ? 'Electronics for every day' : route.category}</h1></div><button className="es-address-link" onClick={() => { setAccountTab('addresses'); navigate('account'); }}><MapPin size={16}/>{defaultAddress ? `${defaultAddress.city} ${defaultAddress.pin}` : 'Choose delivery address'}</button></div>
        {route.page === 'shop' && route.category === 'All' && !query && !activeFilters.length && <div className="ec-category-tiles">{categories.slice(1).map((c, i) => { const Icon = [Monitor, Headphones, Keyboard, Camera][i] || Package; return <button key={c} onClick={() => goShop(c)}><Icon size={23}/><span>{c}</span><ChevronRight size={16}/></button>; })}</div>}
        {route.page === 'shop' && !query && !activeFilters.length && <section className="ec-featured"><header><div><span className="es-eyebrow">THE EDGEMART EDIT</span><h2>A little more focus. A lot more possibility.</h2></div><button onClick={() => { setDeals(true); setSort('discount'); }}><Tag size={16}/> Shop deals <ArrowRight size={16}/></button></header><div className="ec-india-feature"><DepartmentPhoto department="electronics" eager/><div className="ec-featured-items">{products.filter(p => p.id !== 'e0').slice(0, 3).map(p => <button key={p.id} onClick={() => navigate('product', p.id)}><span><strong>{p.brand}</strong><small>{money(p.price)}</small></span><ArrowRight size={18}/></button>)}</div></div></section>}
        <div className="ec-catalogue"><aside className={`es-filters ${filtersOpen ? 'open' : ''}`}><div className="es-filter-heading"><h2>Filters</h2><button onClick={resetFilters}>Reset</button></div><fieldset><legend>Brand</legend>{brands.map(b => <label className="es-check" key={b}><input type="checkbox" checked={brand.includes(b)} onChange={() => setBrand(old => old.includes(b) ? old.filter(x => x !== b) : [...old, b])}/>{b}</label>)}</fieldset><label>Maximum price <strong>{money(maxPrice)}</strong><input type="range" min="0" max={ceiling} step="1" value={maxPrice} onChange={e => setMaxPrice(Number(e.target.value))}/></label><label>Customer rating<select value={rating} onChange={e => setRating(Number(e.target.value))}><option value="0">All ratings</option><option value="4">4 stars & above</option><option value="4.5">4.5 stars & above</option></select></label>{[['stock', 'In stock only', stock, setStock], ['fast', 'Express eligible', fast, setFast], ['deals', 'Deals: 18% off or more', deals, setDeals]].map(([key, label, value, setter]) => <label className="es-check" key={key}><input type="checkbox" checked={value} onChange={e => setter(e.target.checked)}/>{label}</label>)}</aside><section><div className="es-toolbar"><span>{filtered.length} products</span><button className="es-mobile-filter" onClick={() => setFiltersOpen(!filtersOpen)}><SlidersHorizontal size={16}/> Filters</button><div className="ec-layout-toggle" role="group" aria-label="Product layout"><button title="Grid view" aria-pressed={layout === 'grid'} onClick={() => setLayout('grid')}><Grid2X2 size={17}/></button><button title="List view" aria-pressed={layout === 'list'} onClick={() => setLayout('list')}><List size={17}/></button></div><select aria-label="Sort products" value={sort} onChange={e => setSort(e.target.value)}><option value="featured">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="rating">Top rated</option><option value="discount">Biggest discount</option></select></div>{activeFilters.length > 0 && <div className="ec-filter-chips">{activeFilters.map(([key, title, remove]) => <button key={key} onClick={remove}>{title}<X size={13}/></button>)}<button onClick={() => { resetFilters(); navigate(route.page); }}>Clear all</button></div>}{route.page === 'shop' && <DepartmentOffers department="electronics"/>}
<div className="es-grid">{filtered.slice((page - 1) * 4, page * 4).map(p => <ProductCard key={p.id} p={p}/>)}</div>{!filtered.length && <Empty icon={route.page === 'wishlist' ? Heart : Search} title={route.page === 'wishlist' && !state.wishlist.length ? 'Save something you love' : 'No matching products'} text="Browse the catalogue or adjust your filters." action={<button className="es-primary" onClick={() => goShop()}>Browse products</button>}/>}<div className="ec-pagination">{Array.from({ length: Math.ceil(filtered.length / 4) }, (_, i) => <button key={i} aria-label={`Page ${i + 1}`} aria-current={page === i + 1 ? 'page' : undefined} className={page === i + 1 ? 'active' : ''} onClick={() => setPage(i + 1)}>{i + 1}</button>)}</div></section></div>
        {state.recent.length > 0 && <section className="es-recent"><header><h2>Recently viewed</h2><button onClick={() => setState(old => ({ ...old, recent: [] }))}>Clear history</button></header><div>{state.recent.map(id => products.find(p => p.id === id)).filter(Boolean).map(p => <button key={p.id} onClick={() => navigate('product', p.id)}><Image product={p}/><span><strong>{p.brand}</strong><small>{money(p.price)}</small></span></button>)}</div></section>}
      </>}

      {route.page === 'product' && (!product ? <Empty title="Product unavailable" action={<button onClick={() => goShop()}>Back to products</button>}/> : <>
        <div className="ec-pdp"><section className="ec-gallery"><button className={`ec-main-photo ${zoom ? 'zoom' : ''}`} title={zoom ? 'Zoom out' : 'Zoom product photo'} onClick={() => setZoom(!zoom)}><Image product={product} src={(product.images || [product.image])[photoIndex]}/></button><div className="es-thumbnails">{(product.images || [product.image]).map((src, i) => <button aria-label={`View product image ${i + 1}`} aria-pressed={photoIndex === i} key={`${src}-${i}`} onClick={() => { setPhotoIndex(i); setZoom(false); }}><Image product={product} src={src}/></button>)}</div><div className="ec-actions"><button onClick={() => saveProduct(product.id)} aria-pressed={state.wishlist.includes(product.id)}><Heart size={16}/>{state.wishlist.includes(product.id) ? 'Saved' : 'Save'}</button><button onClick={() => share(product)}><Share2 size={16}/> Share</button><button onClick={() => toggleCompare(product.id)} aria-pressed={compare.includes(product.id)}><Scale size={16}/> Compare</button></div></section><section className="ec-product-info"><button className="ec-text-link" onClick={() => { goShop(); setBrand([product.brand]); }}>Visit {product.brand} collection</button><h1>{product.name}</h1><button className="ec-review-link" onClick={() => setProductTab('reviews')}> {product.sellerProduct ? 'New' : product.rating} / 5 · {product.ratingsCount.toLocaleString('en-IN')} catalogue ratings</button><div className="ec-pdp-price"><strong>{money(product.price + (variants(product).find(v => v.name === color)?.delta || 0))}</strong>{product.originalPrice > product.price && <del>{money(product.originalPrice)}</del>}<span>{product.discountPercent}% off</span></div><small>Inclusive of applicable taxes in catalogue pricing</small><fieldset className="ec-variants"><legend>Choose variant: {color}</legend>{variants(product).map(v => <button key={v.name} className={color === v.name ? 'active' : ''} aria-pressed={color === v.name} onClick={() => setColor(v.name)}>{v.hex && <span style={{ background: v.hex }}/ >}{v.name}{v.delta > 0 && ` (+${money(v.delta)})`}</button>)}</fieldset><div className="ec-product-highlights">{Object.entries(product.featuresTable || product.specs || {}).slice(0, 4).map(([key, value]) => <div key={key}><strong>{key}</strong><span>{value}</span></div>)}</div><div className="ec-assurances"><span><Truck size={19}/>Delivery selection at checkout</span><span><RotateCcw size={19}/>{product.returnDays || 7}-day catalogue return window</span><span><Package size={19}/>{product.openBoxDelivery ? 'Open-box eligible' : 'Standard delivery'}</span></div></section><aside className="ec-buybox"><strong className="ec-green">{product.inStock ? 'In stock' : 'Currently unavailable'}</strong><p>Sold by {product.store || 'EdgeMart catalogue'}</p><button onClick={() => { setAccountTab('addresses'); navigate('account'); }}><MapPin size={15}/>{defaultAddress ? `${defaultAddress.city} ${defaultAddress.pin}` : 'Add delivery address'}</button><label>Quantity<select value={qty} onChange={e => setQty(Number(e.target.value))}>{Array.from({ length: 10 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label><button className="es-primary" disabled={!product.inStock} onClick={() => add(product, color || variants(product)[0].name, qty)}><ShoppingCart size={17}/> Add to cart</button><button className="ec-buy-now" disabled={!product.inStock} onClick={() => startCheckout({ id: product.id, variant: color || variants(product)[0].name, quantity: qty })}>Buy now <ArrowRight size={17}/></button><small>{orderNotice}</small></aside></div>
        <div className="ec-tabs" role="tablist" aria-label="Product information">{[['details', 'Product details'], ['specs', 'Specifications'], ['reviews', 'Ratings & reviews'], ['questions', 'Questions & answers']].map(([key, label]) => <button key={key} role="tab" aria-selected={productTab === key} aria-controls={`ec-panel-${key}`} id={`ec-tab-${key}`} onClick={() => setProductTab(key)}>{label}</button>)}</div><section className="ec-product-panel" role="tabpanel" id={`ec-panel-${productTab}`} aria-labelledby={`ec-tab-${productTab}`}>
          {productTab === 'details' && <><h2>About this product</h2>{product.aboutItem?.length ? <ul>{product.aboutItem.map(text => <li key={text}>{text}</li>)}</ul> : <p>{product.name}. Explore the specifications for technical details.</p>}<h3>In the box</h3>{product.boxContents ? <ul>{product.boxContents.map(text => <li key={text}>{text}</li>)}</ul> : <p>Packaging contents have not been supplied for this item.</p>}<h3>Warranty & returns</h3><p>{product.specs?.Warranty || 'Warranty information is pending seller confirmation.'}</p><p>Catalogue return window: {product.returnDays || 7} days. Seller-approved eligibility and pickup terms are required before live sales.</p></>}
          {productTab === 'specs' && <><h2>Technical specifications</h2><table className="ec-spec-table"><tbody>{Object.entries({ ...product.featuresTable, ...product.specs }).map(([key, value]) => <tr key={key}><th scope="row">{key}</th><td>{value}</td></tr>)}</tbody></table></>}
          {productTab === 'reviews' && <><div className="ec-section-heading"><div><h2>Customer reviews</h2><p>{product.sellerProduct ? 'New' : product.rating} / 5 from supplied catalogue. Local reviews below are unverified.</p></div><button onClick={() => setModal({ kind: 'review', product })}><Pencil size={15}/> Write a review</button></div><select aria-label="Sort reviews" value={reviewSort} onChange={e => setReviewSort(e.target.value)}><option value="newest">Newest first</option><option value="highest">Highest rated</option><option value="lowest">Lowest rated</option></select>{state.reviews.filter(r => r.productId === product.id).sort((a, b) => reviewSort === 'highest' ? b.rating - a.rating : reviewSort === 'lowest' ? a.rating - b.rating : b.date.localeCompare(a.date)).map(r => <article className="ec-review" key={r.id}><strong>{r.title}</strong><div className="ec-rating">{r.sellerProduct ? 'New' : r.rating} / 5</div><small>{r.name} · {new Date(r.date).toLocaleDateString('en-IN')} · Local, unverified review</small><p>{r.text}</p><button aria-pressed={r.helpful} onClick={() => setState(old => ({ ...old, reviews: old.reviews.map(x => x.id === r.id ? { ...x, helpful: !x.helpful } : x) }))}><Check size={14}/> {r.helpful ? 'Marked helpful' : 'Helpful'}</button></article>)}{!state.reviews.some(r => r.productId === product.id) && <p>No local reviews yet.</p>}</>}
          {productTab === 'questions' && <><div className="ec-section-heading"><h2>Product questions</h2><button onClick={() => setModal({ kind: 'question', product })}><MessageSquare size={15}/> Ask a question</button></div>{state.questions.filter(q => q.productId === product.id).map(q => <article className="ec-review" key={q.id}><strong>{q.text}</strong><small>{q.name} · Saved locally, awaiting a seller connection</small></article>)}{!state.questions.some(q => q.productId === product.id) && <p>No questions yet.</p>}</>}
        </section><section className="ec-related"><div className="ec-section-heading"><h2>You may also like</h2><button onClick={() => goShop(product.subCategory)}>See category <ArrowRight size={16}/></button></div><div className="es-grid">{products.filter(p => p.id !== product.id).slice(0, 3).map(p => <ProductCard key={p.id} p={p}/>)}</div></section>
      </>)}

      {route.page === 'cart' && <><div className="es-title"><h1>Shopping cart <small>{cart.reduce((n, line) => n + line.quantity, 0)} items</small></h1><button onClick={() => goShop()}>Continue shopping <ArrowRight size={16}/></button></div>{cart.length ? <div className="ec-two-col"><section>{cart.map(line => <CartLine key={line.key} line={line}/>)}<p className="es-local-note">Check delivery fees and available discounts at checkout.</p></section><Summary amount={{ ...amount, discount: 0, shipping: amount.subtotal >= 999 ? 0 : 49, total: amount.subtotal + (amount.subtotal >= 999 ? 0 : 49) }}><button className="es-primary" onClick={() => startCheckout()}>Proceed to checkout <ArrowRight size={16}/></button></Summary></div> : <Empty icon={ShoppingCart} title="Your cart is empty" text="Your next upgrade is waiting in the catalogue." action={<button className="es-primary" onClick={() => goShop()}>Start shopping</button>}/>}<section className="ec-later"><h2>Saved for later ({later.length})</h2>{later.map(line => <CartLine key={line.key} line={line} saved/>)}{!later.length && <p>Products you save for later will appear here.</p>}</section></>}

      {route.page === 'checkout' && (checkoutLines.length ? <CheckoutLifecycle items={checkoutLines.map(line => ({ ...line, category: 'electronics' }))} initialAddress={address || defaultAddress} onBack={() => { setCheckoutSnapshot(null); setBuyNow(null); navigate('cart'); }} onClose={() => { setCheckoutSnapshot(null); setBuyNow(null); goShop(); }} onComplete={() => { setCheckoutSnapshot(checkoutLines.map(line => ({ ...line }))); setState(old => ({ ...old, cart: buyNow ? old.cart : [] })); setBuyNow(null); }} /> : <Empty title="Nothing to check out" action={<button onClick={() => goShop()}>Browse products</button>}/> )}

      {route.page === 'orders' && <><OrderHistoryContent onClose={() => goShop()}/>{state.orders.length > 0 && <details className="ec-legacy-orders"><summary>Earlier electronics preview receipts ({state.orders.length})</summary>{state.orders.map(saved => <button key={saved.id} onClick={() => navigate('order', saved.id)}>{saved.id} · {money(saved.total)} · {saved.payment || 'Not paid'}</button>)}</details>}</>}

      {route.page === 'order' && (!order ? <Empty title="Order not found" action={<button onClick={() => navigate('orders')}>Your orders</button>}/> : <><div className="es-title"><div><p>{order.id}</p><h1>{order.status}</h1></div><button onClick={() => download(order)}><Download size={16}/> Download receipt</button></div><p className="es-local-note">This order is stored locally. No payment or fulfilment service has received it.</p><div className="ec-two-col"><section><div className="ec-timeline"><div className="done"><CheckCircle2 size={22}/><strong>Preview saved</strong><small>{new Date(order.date).toLocaleString('en-IN')}</small></div><div><Clock size={22}/><strong>Payment & confirmation</strong><small>Backend required</small></div><div><Package size={22}/><strong>Dispatch</strong><small>Not initiated</small></div><div><Truck size={22}/><strong>Delivery</strong><small>Not scheduled</small></div></div>{order.items.map((line, i) => <div key={`${line.id}-${i}`}><CartLine line={line} readonly/><div className="ec-actions ec-order-item-actions"><button disabled={!products.find(p => p.id === line.id)?.inStock} onClick={() => add(products.find(p => p.id === line.id), line.variant)}><ShoppingCart size={15}/> Buy again</button><button onClick={() => { const p = products.find(p => p.id === line.id); if (p) setModal({ kind: 'review', product: p }); }}> Review</button>{order.status !== 'Cancelled' && <button onClick={() => setModal({ kind: 'return', order, line })}><RotateCcw size={15}/> Return / replace preview</button>}</div></div>)}<div className="ec-actions">{order.status !== 'Cancelled' && <button onClick={() => setModal({ kind: 'cancel', order })}>Cancel order</button>}<button onClick={() => { navigate('support'); setModal({ kind: 'ticket', orderId: order.id }); }}><Headphones size={16}/> Get help</button></div>{state.returns.filter(r => r.orderId === order.id).map(r => <div className="ec-request" key={r.id}><strong>{r.type} request · Local draft</strong><p>{r.reason}</p><small>{r.id} · No pickup or refund requested</small><button onClick={() => setState(old => ({ ...old, returns: old.returns.filter(x => x.id !== r.id) }))}>Withdraw draft</button></div>)}</section><aside className="ec-summary"><h2>Order summary</h2><p><strong>{order.address.name}</strong><br/>{order.address.street}<br/>{order.address.city} {order.address.pin}<br/>{order.address.phone}</p><p>{order.payment} · {order.paymentMethod || 'Unspecified'}</p><dl><div><dt>Delivery</dt><dd>{money(order.shipping || 0)}</dd></div><div><dt>Discount</dt><dd>{money(order.discount || 0)}</dd></div><div className="ec-summary-total"><dt>Total</dt><dd>{money(order.total)}</dd></div></dl></aside></div></>)}

      {route.page === 'account' && <><div className="es-title"><h1>Your account</h1><div className="ec-actions"><span className="ec-badge">Signed in · {auth.user.email}</span></div></div><div className="ec-account"><aside className="ec-account-nav">{[['profile', User, 'Profile'], ['addresses', MapPin, 'Addresses'], ['preferences', Bell, 'Preferences']].map(([key, Icon, label]) => <button className={accountTab === key ? 'active' : ''} key={key} onClick={() => setAccountTab(key)}><Icon size={17}/>{label}</button>)}<button onClick={() => navigate('orders')}><Package size={17}/> Orders</button><button onClick={() => { resetFilters(); navigate('wishlist'); }}><Heart size={17}/> Wishlist</button><button onClick={() => navigate('support')}><Headphones size={17}/> Help centre</button></aside><section>{accountTab === 'profile' && <ProfileForm profile={state.profile} onSave={profile => { setState(old => ({ ...old, profile })); notify('Local profile saved'); }}/ >}{accountTab === 'addresses' && <><div className="ec-section-heading"><h2>Saved addresses</h2><button onClick={() => setModal({ kind: 'address' })}><Plus size={16}/> Add address</button></div><div className="ec-address-grid">{state.addresses.map(a => <AddressCard a={a} key={a.id}/>)}</div>{!state.addresses.length && <Empty icon={MapPin} title="Add your first address" text="Choose a default address to speed up checkout."/>}</>}{accountTab === 'preferences' && <><h2>Preferences & privacy</h2><p>Manage your contact details, saved addresses and shopping preferences.</p><label className="es-check"><input type="checkbox" checked={state.profile.orderUpdates !== false} onChange={e => setState(old => ({ ...old, profile: { ...old.profile, orderUpdates: e.target.checked } }))}/> Show local order updates</label><button onClick={() => setState(old => ({ ...old, recent: [] }))}>Clear browsing history</button><p>Keep passwords and payment details out of your profile.</p></>}</section></div></>}

      {route.page === 'notifications' && <><div className="es-title"><h1>Notifications</h1><button disabled={!unread} onClick={() => setState(old => ({ ...old, notifications: old.notifications.map(n => ({ ...n, read: true })) }))}>Mark all as read</button></div>{state.notifications.filter(n => state.profile.orderUpdates !== false || !n.text.startsWith('Order')).map(n => <article className={`ec-notification ${n.read ? '' : 'unread'}`} key={n.id}><Bell size={20}/><div><strong>{n.text}</strong><small>{new Date(n.date).toLocaleString('en-IN')}</small></div><button title="Dismiss notification" onClick={() => setState(old => ({ ...old, notifications: old.notifications.filter(x => x.id !== n.id) }))}><X size={16}/></button></article>)}{!state.notifications.length && <Empty icon={Bell} title="You're all caught up" text="Updates from your local shopping activity will appear here."/>}</>}

      {route.page === 'support' && <><div className="es-title"><div><p>HELP CENTRE</p><h1>How can we help?</h1></div><button className="es-primary" onClick={() => setModal({ kind: 'ticket' })}><MessageSquare size={17}/> New support request</button></div><div className="ec-help-topics">{[['Orders & tracking', 'Check order details and status.', Package, () => navigate('orders')], ['Returns & replacements', 'Live returns require retailer support.', RotateCcw, () => navigate('orders')], ['Address book', 'Add or update a delivery address.', MapPin, () => { setAccountTab('addresses'); navigate('account'); }]].map(([title, text, Icon, action]) => <button key={title} onClick={action}><Icon size={25}/><span><strong>{title}</strong><small>{text}</small></span><ChevronRight size={17}/></button>)}</div><section className="es-help ec-faq"><h2>Frequently asked questions</h2>{[['Can I pay and receive delivery now?', orderNotice], ['How do I use a promo code?', 'Enter EDGEMART10 at checkout for 10% off an item total of ₹500 or more, up to ₹200.'], ['Where can I manage my orders?', 'Open Orders to see your purchases and any available tracking or cancellation options.'], ['Are reviews verified purchases?', 'Locally submitted reviews are unverified and stay on this device. Supplied catalogue rating counts are separate.'], ['How do returns work?', 'Check the seller’s return policy before confirming your order. Contact the seller about refunds or replacements.']].map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section><section className="ec-support-tickets"><h2>Your support requests</h2>{state.tickets.map(t => <article className="ec-request" key={t.id}><strong>{t.subject}</strong><small>{t.id} · {t.status} · Saved locally</small><p>{t.message}</p>{t.orderId && <button onClick={() => navigate('order', t.orderId)}>View related order</button>}{t.status === 'Draft' && <button onClick={() => setState(old => ({ ...old, tickets: old.tickets.map(x => x.id === t.id ? { ...x, status: 'Closed locally' } : x) }))}>Close request</button>}</article>)}{!state.tickets.length && <p>No support requests yet. Requests are saved locally until a helpdesk is connected.</p>}</section></>}
    </main>
    <footer className="ec-footer"><div><strong>EdgeMart Electronics</strong><p>Browse. Compare. Find your next upgrade.</p></div><div><h3>Shopping</h3><button onClick={() => goShop()}>All electronics</button><button onClick={() => { resetFilters(); navigate('wishlist'); }}>Wishlist</button><button onClick={() => navigate('cart')}>Cart</button></div><div><h3>Your account</h3><button onClick={() => navigate('account')}>Profile & addresses</button><button onClick={() => navigate('orders')}>Orders & receipts</button><button onClick={() => navigate('notifications')}>Notifications</button></div><div><h3>Help</h3><button onClick={() => navigate('support')}>Help centre</button><button onClick={() => setModal({ kind: 'policy' })}>Privacy & store terms</button><button onClick={onBackToLanding || (() => window.location.assign('/landing.html'))}>Other departments</button></div></footer>
    {compare.length > 0 && <div className="es-compare-bar"><span>{compare.length} selected</span><button disabled={compare.length < 2} onClick={() => setModal({ kind: 'compare' })}><Scale size={16}/> Compare</button><button onClick={() => setCompare([])}>Clear</button></div>}
    {notice && <div className="es-toast" role="status"><Check size={18}/>{notice}</div>}
    {menu && <Dialog title="Browse EdgeMart" onClose={() => setMenu(false)}><div className="ec-menu">{categories.map(c => <button key={c} onClick={() => goShop(c)}>{c === 'All' ? 'All electronics' : c}<ChevronRight size={17}/></button>)}<hr/><button onClick={() => navigate('account')}>Your account <User size={17}/></button><button onClick={() => navigate('orders')}>Orders <Package size={17}/></button><button onClick={() => navigate('support')}>Help centre <Headphones size={17}/></button></div></Dialog>}
    {modal && <Dialog title={{ address: modal.address ? 'Edit address' : 'Add address', deleteAddress: 'Delete address', compare: 'Compare products', review: 'Write a product review', question: 'Ask a product question', cancel: 'Cancel order', return: 'Return / replacement draft', ticket: 'Support request', link: 'Product link', policy: 'Store information' }[modal.kind]} onClose={() => setModal(null)}>
      
      {modal.kind === 'address' && <AddressForm initial={modal.address} onSave={saveAddress} onCancel={() => setModal(null)}/>}
      {modal.kind === 'deleteAddress' && <><p>Remove {modal.address.label.toLowerCase()} address for {modal.address.name}?</p><div className="ec-actions"><button className="es-primary" onClick={() => { deleteAddress(modal.address.id); setModal(null); }}>Delete address</button><button onClick={() => setModal(null)}>Keep address</button></div></>}
      {modal.kind === 'cancel' && <><p>Cancel this local preview order? Its details and receipt will remain available.</p><button className="es-primary" onClick={() => cancelOrder(modal.order)}>Confirm cancellation</button></>}
      {modal.kind === 'link' && <label>Product URL<input readOnly value={modal.url} onFocus={e => e.target.select()}/></label>}
      {modal.kind === 'policy' && <><h3>Orders and privacy</h3><p>{orderNotice}</p><p>Review the seller’s delivery coverage, warranty and returns policy before confirming. Support drafts stay in this browser.</p></>}
      {modal.kind === 'compare' && <div className="ec-compare"><table><thead><tr><th>Product</th>{compare.map(id => products.find(p => p.id === id)).filter(Boolean).map(p => <th key={p.id}><Image product={p}/><button className="ec-text-link" onClick={() => navigate('product', p.id)}>{p.name}</button></th>)}</tr></thead><tbody>{['Price', 'Rating', 'Category', 'Stock', 'Warranty', 'Connectivity'].map(key => <tr key={key}><th scope="row">{key}</th>{compare.map(id => products.find(p => p.id === id)).filter(Boolean).map(p => <td key={p.id}>{key === 'Price' ? money(p.price) : key === 'Rating' ? `${p.rating} / 5` : key === 'Category' ? p.subCategory : key === 'Stock' ? p.inStock ? 'In stock' : 'Unavailable' : p.specs?.[key] || p.featuresTable?.[key] || 'Not supplied'}</td>)}</tr>)}</tbody></table></div>}
      {modal.kind === 'review' && <ReviewForm product={modal.product} profile={state.profile} onSave={review => { setState(old => ({ ...old, reviews: [{ ...review, id: uid(), productId: modal.product.id, date: new Date().toISOString(), helpful: false }, ...old.reviews] })); setModal(null); setProductTab('reviews'); notify('Unverified review saved locally'); }}/>}
      {modal.kind === 'question' && <form onSubmit={e => { e.preventDefault(); const form = new FormData(e.currentTarget); const text = String(form.get('question')).trim(); if (!text) return; setState(old => ({ ...old, questions: [{ id: uid(), productId: modal.product.id, text, name: state.profile.name || 'Guest', date: new Date().toISOString() }, ...old.questions] })); setModal(null); notify('Question saved locally'); }}><label>Your question<textarea required name="question" maxLength={1000}/></label><p>Saved on this device. Not sent to a seller.</p><button type="submit" className="es-primary">Save question</button></form>}
      {modal.kind === 'return' && <RequestForm type="return" onSave={data => { setState(old => eventState({ ...old, returns: [{ ...data, id: uid(), orderId: modal.order.id, productId: modal.line.id, variant: modal.line.variant, date: new Date().toISOString() }, ...old.returns] }, 'Return request draft saved locally')); setModal(null); notify('Return draft saved. No pickup or refund initiated.'); }}/>}
      {modal.kind === 'ticket' && <RequestForm type="ticket" orders={state.orders} orderId={modal.orderId} onSave={data => { setState(old => eventState({ ...old, tickets: [{ ...data, id: uid(), date: new Date().toISOString(), status: 'Draft' }, ...old.tickets] }, 'Support request saved locally')); setModal(null); notify('Support draft saved. Not sent to a helpdesk.'); }}/>}
    </Dialog>}
  </div>;
}

function ProfileForm({ profile, onSave }) {
  const [draft, setDraft] = useState(profile);
  const [error, setError] = useState('');
  useEffect(() => setDraft(profile), [profile]);
  return <form className="ec-profile-form" onSubmit={e => { e.preventDefault(); if (!draft.name.trim()) { setError('Enter your name.'); return; } if (draft.phone && !/^[6-9]\d{9}$/.test(draft.phone)) { setError('Enter a valid mobile number.'); return; } setError(''); onSave(draft); }}><h2>Personal information</h2><p>Keep your contact details ready for your next order.</p><label>Full name<input required maxLength={100} value={draft.name} onChange={e => setDraft(old => ({ ...old, name: e.target.value }))}/></label><label>Email<input type="email" maxLength={160} value={draft.email} onChange={e => setDraft(old => ({ ...old, email: e.target.value }))}/></label><label>Mobile number<input inputMode="numeric" maxLength={10} value={draft.phone} onChange={e => setDraft(old => ({ ...old, phone: e.target.value }))}/></label>{error && <p role="alert" className="es-error">{error}</p>}<button type="submit" className="es-primary"><Check size={16}/> Save profile</button></form>;
}
function ReviewForm({ product, profile, onSave }) {
  const [score, setScore] = useState(5);
  const [error, setError] = useState('');
  return <form onSubmit={e => { e.preventDefault(); const data = new FormData(e.currentTarget); const review = { rating: score, name: String(data.get('name')).trim(), title: String(data.get('title')).trim(), text: String(data.get('text')).trim() }; if (!review.name || !review.title || !review.text) { setError('Complete your name, review title and review.'); return; } onSave(review); }}><p>{product.name}</p><div className="ec-rating-picker" role="group" aria-label="Review rating">{[1, 2, 3, 4, 5].map(n => <button type="button" title={`Rating ${n} out of 5`} aria-label={`Rating ${n} out of 5`} key={n} aria-pressed={score === n} onClick={() => setScore(n)}>{n}</button>)}</div><label>Name<input name="name" required defaultValue={profile.name} maxLength={100}/></label><label>Review title<input name="title" required maxLength={140}/></label><label>Your review<textarea name="text" required maxLength={2000}/></label><p>Local, unverified review. Not published to other customers.</p>{error && <p role="alert" className="es-error">{error}</p>}<button type="submit" className="es-primary">Save review</button></form>;
}
function RequestForm({ type, orders = [], orderId = '', onSave }) {
  const [error, setError] = useState('');
  return <form onSubmit={e => { e.preventDefault(); const data = Object.fromEntries(new FormData(e.currentTarget)); if (Object.values(data).some(value => typeof value === 'string' && value !== '' && !value.trim())) { setError('Please enter meaningful details.'); return; } onSave(data); }}><p className="es-local-note">This request is a local draft. No seller, carrier or support agent receives it.</p>{type === 'return' ? <><label>Request type<select name="type"><option>Replacement</option><option>Return</option></select></label><label>Reason<select name="reason"><option>Damaged product</option><option>Wrong item received</option><option>Product not working</option><option>Missing parts</option><option>Other</option></select></label><label>Additional details<textarea name="details" required maxLength={1500}/></label></> : <><label>Related order<select name="orderId" defaultValue={orderId}><option value="">General question</option>{orders.map(o => <option value={o.id} key={o.id}>{o.id}</option>)}</select></label><label>Subject<input name="subject" required maxLength={140}/></label><label>Message<textarea name="message" required maxLength={2000}/></label></>}{error && <p className="es-error" role="alert">{error}</p>}<button type="submit" className="es-primary">Save request draft</button></form>;
}

