import { DepartmentOffers } from '../components/ShoppingBenefits';
import React, { useState } from 'react';
import { ArrowUpRight, LayoutDashboard, Package, ShoppingBag, Settings, Plus, Search, Pencil, Trash2, Download, Store, ArrowRight, Check, AlertCircle } from 'lucide-react';
import { useSeller } from './SellerProvider';
import { SELLER_DEPARTMENTS, needsRestock, sellerMoney, sellerUrl } from './departments.js';
import ProductEditor, { departmentStyle } from './ProductEditor';
import ProductImage from './ProductImage';
import SellerOrders from './SellerOrders';
import DeliveryPartners from './DeliveryPartners';
import {useAuth} from '../authentication/AuthProvider';
import ProfileMenu from '../authentication/ProfileMenu';
import {LocationPicker} from '../delivery/NearbyDelivery';
import './studio-layout.css';
const views = [{ id: 'overview', name: 'Overview', Icon: LayoutDashboard }, { id: 'products', name: 'Products', Icon: Package }, { id: 'orders', name: 'Orders', Icon: ShoppingBag }, { id: 'delivery', name: 'Delivery partners', Icon: Store }, { id: 'settings', name: 'Store settings', Icon: Settings }];
function StoreSettings() {
  const repo = useSeller(), [values, setValues] = useState(repo.seller), [error, setError] = useState(''), [saved, setSaved] = useState(false);
  return <section className="em-seller-card em-seller-settings"><h2>Store details</h2><form className="em-seller-form" onSubmit={async e => { e.preventDefault(); setError(''); setSaved(false); try { await repo.settings(values); setSaved(true); } catch (err) { setError(err.message); } }}><div className="em-seller-fields">{[['name','Your name'],['store','Store name'],['city','Store city'],['phone','Mobile number (optional)']].map(([key,label]) => <label key={key}>{label}<input name={key} required={key !== 'phone'} minLength={key === 'phone' ? undefined : 2} maxLength={key === 'phone' ? 10 : 100} type={key === 'phone' ? 'tel' : 'text'} pattern={key === 'phone' ? '[6-9][0-9]{9}' : undefined} value={values[key]} onChange={e => { setSaved(false); setValues({ ...values, [key]: e.target.value }); }}/></label>)}<label className="wide">Store email<input value={repo.seller.email} readOnly/></label><label className="wide">About your store<textarea maxLength={500} rows={4} value={values.description} onChange={e => { setSaved(false); setValues({ ...values, description: e.target.value }); }}/></label>{repo.liveBackend && <label className="wide">Store UPI ID for payment at delivery
    <input name="deliveryUpiId" value={values.deliveryUpiId ?? ''} maxLength={100} autoCapitalize="none"
      spellCheck={false} placeholder="store@bank" onChange={event => {
        setSaved(false);
        setValues(old => ({ ...old, deliveryUpiId: event.target.value }));
      }} />
    <small>Use your store’s receiving UPI ID. The buyer pays the full order total to this ID at delivery. Leave it blank to offer cash only on new orders.</small>
  </label>}</div>{repo.liveBackend && <LocationPicker label="Store pickup location" value={values.location} onChoose={location=>{setSaved(false);setValues(old=>({...old,location,city:location?.city||old.city}));}}/>} {error && <p className="em-seller-error" role="alert">{error}</p>}{saved && <p role="status" className="em-seller-success"><Check size={16}/>Store details saved.</p>}<button className="em-seller-primary" type="submit">Save store details</button></form></section>;
}
export default function SellerWorkspace({ department: dept, navigate, Overview }) {
  const auth=useAuth();
  const repo = useSeller();
  const [view, setView] = useState('overview'), [query, setQuery] = useState(''), [filter, setFilter] = useState('all'), [editor, setEditor] = useState(null), [deleteId, setDeleteId] = useState(null), [notice, setNotice] = useState(''), [error, setError] = useState('');
  const products = repo.products.filter(p => p.sellerId === repo.seller.id && p.department === dept.id);
  const orders = repo.orders.filter(o => o.sellerId === repo.seller.id && o.department === dept.id).sort((a,b) => b.date.localeCompare(a.date));
  const draft = products.filter(product => product.status === 'draft');
  const low = products.filter(needsRestock);
  const totalUnits = products.filter(product => product.status === 'active' && !product.sampleListing)
    .reduce((sum, product) => sum + product.stock, 0);
  const visible = products.filter(p => `${p.name} ${p.sku} ${p.variant}`.toLowerCase().includes(query.toLowerCase()) && (filter === 'all' || (filter === 'low' ? needsRestock(p) : p.status === filter)));
  const run = async fn => { setError(''); try { await fn(); } catch (err) { setError(err.message); } };
  const changeView = id => { setView(id); setNotice(''); setError(''); setDeleteId(null); };
  const table = items => (
    <div className="em-seller-product-list">
      {items.map(product => <article key={product.id} className="em-seller-product-row">
        <div className="em-seller-product-title">
          <ProductImage product={product} department={dept}/>
          <div>
            <strong>{product.name}</strong>
            <small>{product.variant}{product.sku && !product.sampleListing ? ` · ${product.sku}` : ''}</small>
          </div>
        </div>
        <span className={`em-seller-badge ${product.sampleListing ? 'sample' : product.status}`}>
          {product.sampleListing ? 'Sample' : product.status}
        </span>
        <div className="em-seller-stock">
          <strong>{product.sampleListing ? 'Browse only' : `${product.stock} units`}</strong>
          {!product.sampleListing && <small>{product.stock === 0 ? 'Sold out' : product.stock <= 5 ? 'Low stock' : 'In stock'}</small>}
        </div>
        <strong className="em-seller-product-price">{sellerMoney(product.unitPaise)}</strong>
        <div className="em-seller-row-actions">
          <button aria-label={`Edit ${product.name}`} onClick={() => setEditor(product)}><Pencil size={16}/></button>
          <button aria-label={`Delete ${product.name}`} onClick={() => setDeleteId(product.id)}><Trash2 size={16}/></button>
        </div>
        {deleteId === product.id && <div className="em-seller-delete-confirm">
          <span>Delete this listing? Existing orders keep their item details.</span>
          <button onClick={() => run(async () => {
            await repo.deleteProduct(product.id);
            setDeleteId(null);
            setNotice('Listing deleted.');
          })}>Delete listing</button>
          <button onClick={() => setDeleteId(null)}>Keep listing</button>
        </div>}
      </article>)}
    </div>
  );
  const exportProducts = () => {
    const cell = value => `"${String(value).replace(/^[=+@\-\t\r]/, "'$&").replaceAll('"', '""')}"`;
    const csv = [['Product','SKU','Department','Unit','Price INR','Stock','Status'],...products.map(p => [p.name,p.sku,p.department,p.variant,(p.unitPaise / 100).toFixed(2),p.stock,p.status])].map(row => row.map(cell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff'+csv], { type: 'text/csv;charset=utf-8' })), anchor = document.createElement('a');
    anchor.href = url; anchor.download = `${dept.id}-seller-products.csv`; document.body.appendChild(anchor); anchor.click(); anchor.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
    setNotice('CSV export prepared. Your browser may ask where to save it.');
  };
  const switchDepartment = event => {
    changeView('overview');
    setQuery('');
    setFilter('all');
    navigate(sellerUrl(event.target.value));
  };
  const openProducts = status => {
    setQuery('');
    setFilter(status);
    changeView('products');
  };

  return <div className={`em-seller-workspace em-studio-layout department-${dept.id}`} style={departmentStyle(dept)}>
    <aside className="em-seller-sidebar">
      <a className="em-seller-brand" href="/landing.html">
        <img src="/logo.svg" alt="" width="33" height="33"/>
        <span>EdgeMart<small>Seller Studio</small></span>
      </a>
      <label className="em-studio-department">
        <span>Department</span>
        <select aria-label="Switch seller department" value={dept.id} onChange={switchDepartment}>
          {SELLER_DEPARTMENTS.map(department => <option key={department.id} value={department.id}>{department.name}</option>)}
        </select>
      </label>
      <nav aria-label="Seller workspace">
        {views.map(({ id, name, Icon }) => (
          <button key={id} aria-current={view === id ? 'page' : undefined} onClick={() => changeView(id)}>
            <Icon size={18} aria-hidden="true"/>{name}
            {id === 'products' && <span aria-hidden="true">{products.length}</span>}
          </button>
        ))}
      </nav>
      <a className="em-studio-storefront" href={`/?department=${dept.id}`}>
        <ArrowUpRight size={17} aria-hidden="true"/>View storefront
      </a>
    </aside>
    <div className="em-seller-main">
      <header className="em-studio-header">
        <div className="em-studio-heading">
          <strong>{views.find(item => item.id === view).name}</strong>
          <span>{repo.seller.store}</span>
        </div>
        <ProfileMenu
          user={auth.user}
          onLogout={async () => {
            await repo.signout();
            navigate(sellerUrl(dept.id, 'login'));
          }}
          providers={auth.capabilities.providers}
          onConnect={async provider => window.location.assign(await auth.oauth(provider, sellerUrl(dept.id), 'link'))}
          loginUrl={sellerUrl(dept.id, 'login')}
          signupUrl={sellerUrl(dept.id, 'signup')}
        />
      </header>
      <main className="em-seller-content">
        {!repo.persistent && <div className="em-seller-preview-strip" role="alert">
          <AlertCircle size={16}/><span>Storage is unavailable. Changes last only for this visit.</span>
        </div>}
        {repo.error && <div className="em-studio-refresh">
          <p role="status">Couldn’t refresh your store. Showing the last loaded data.</p>
          <button className="em-seller-secondary" onClick={() => repo.refresh()}>Retry refresh</button>
        </div>}
        {notice && <p className="em-seller-success" role="status"><Check size={16}/>{notice}</p>}
        {error && <p className="em-seller-error" role="alert">{error}</p>}
        {view === 'overview' && <>
          <section className="em-studio-summary" aria-label="Store statistics">
            <button onClick={() => openProducts('all')}>
              <span><Package size={17} aria-hidden="true"/>Listings</span>
              <strong>{products.length.toLocaleString('en-IN')}</strong>
              <small>{draft.length} drafts <ArrowRight size={14} aria-hidden="true"/></small>
            </button>
            <button onClick={() => openProducts('low')}>
              <span><AlertCircle size={17} aria-hidden="true"/>Needs restock</span>
              <strong>{low.length.toLocaleString('en-IN')}</strong>
              <small>5 units or fewer <ArrowRight size={14} aria-hidden="true"/></small>
            </button>
            <article>
              <span><Store size={17} aria-hidden="true"/>Available units</span>
              <strong>{totalUnits.toLocaleString('en-IN')}</strong>
              <small>In active listings</small>
            </article>
            <button onClick={() => changeView('orders')}>
              <span><ShoppingBag size={17} aria-hidden="true"/>Orders</span>
              <strong>{orders.length.toLocaleString('en-IN')}</strong>
              <small>View orders <ArrowRight size={14} aria-hidden="true"/></small>
            </button>
          </section>
          <Overview department={dept} products={products} orders={orders} create={() => setEditor({ new: true })} edit={setEditor}/>
          <DepartmentOffers department={dept.id}/>
        </>}
        {view === 'products' && <>
          <div className="em-seller-page-heading">
            <h1>Product listings</h1>
            <button className="em-seller-primary" onClick={() => setEditor({ new: true })}><Plus size={17}/>Add product</button>
          </div>
          <section className="em-seller-card">
            <div className="em-seller-toolbar">
              <label className="em-seller-search">
                <Search size={17} aria-hidden="true"/>
                <input aria-label="Search seller products" type="search" placeholder="Search name, SKU or unit…" value={query} onChange={event => setQuery(event.target.value)}/>
              </label>
              <select aria-label="Filter seller products" value={filter} onChange={event => setFilter(event.target.value)}>
                <option value="all">All listings</option>
                <option value="active">Active</option>
                <option value="draft">Drafts</option>
                <option value="paused">Paused</option>
                <option value="low">Needs restock</option>
              </select>
              <button className="em-seller-secondary" onClick={exportProducts} disabled={!products.length}><Download size={16}/>Export CSV</button>
            </div>
            <p className="em-seller-results" role="status">{visible.length} of {products.length} products</p>
            {visible.length ? table(visible) : <div className="em-seller-empty">
              <Search size={32} aria-hidden="true"/>
              <h3>{products.length ? 'No matching listings' : 'No products yet'}</h3>
              <p>{products.length ? 'Try a different search or filter.' : 'Add a product to start your catalogue.'}</p>
            </div>}
          </section>
        </>}
        {view === 'orders' && <SellerOrders department={dept} orders={orders}/>}
        {view === 'delivery' && <DeliveryPartners/>}
        {view === 'settings' && <StoreSettings key={repo.seller.id}/>}
      </main>
    </div>
    {editor && <ProductEditor department={dept} product={editor.new ? null : editor} onClose={() => setEditor(null)} onSaved={() => {
      setEditor(null);
      setNotice('Listing saved. Active products are visible to buyers.');
    }}/>}
  </div>;
}
