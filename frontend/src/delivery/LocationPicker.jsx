import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Navigation } from 'lucide-react';
import { addressWithPlace, byPin, nearDevice } from './postal.js';
import { validateLocation } from './location.model.js';
import './delivery.css';

function position() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject();
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude, source: 'gps' }),
      reject,
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 },
    );
  });
}

export function LocationPicker({
  onChoose,
  value,
  label = 'Delivery location',
  initialPin = '',
  initialArea = '',
  setAddress,
  required = false,
}) {
  const [pin, setPin] = useState(initialPin || value?.pin || '');
  const [choices, setChoices] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [retry, setRetry] = useState(false);
  const sequence = useRef(0);
  const pinField = useRef(null);
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    // A pending or invalid change must never submit a previous location.
    const needsSelection = !value && (pin || editing);
    pinField.current?.setCustomValidity(
      busy || (needsSelection ? error || 'Choose a location first.' : ''),
    );
  }, [value, pin, editing, busy, error]);
  const lastFill = useRef(value?.pin === pin ? value : null);
  const callback = useRef(onChoose);
  // Another picker in the checkout or department dialog can update this context.
  useEffect(() => {
    if (value?.pin && value.pin !== pin) {
      sequence.current++;
      setBusy('');
      setPin(value.pin);
      setChoices([]);
      setError('');
      setRetry(false);
      lastFill.current = value;
    }
  }, [value]);
  callback.current = onChoose;

  function fill(place) {
    const previous = lastFill.current;
    lastFill.current = place;
    setAddress?.((old) => addressWithPlace(old, place, previous));
  }

  function select(place) {
    setError('');
    fill(place);
    callback.current(place);
  }

  async function lookup(next, restore = false) {
    const id = ++sequence.current;
    setPin(next);
    setError('');
    setRetry(false);
    setChoices([]);
    setBusy('');
    if (!restore) {
      setEditing(true);
      callback.current(null);
      fill({ pin: next });
    }
    if (next.length !== 6) return;
    if (!/^[1-9]\d{5}$/.test(next)) {
      setError('Enter a six-digit PIN that starts with 1 to 9.');
      return;
    }
    setBusy('Looking up PIN code…');
    try {
      const list = await byPin(next);
      if (id !== sequence.current) return;
      if (!list.length) {
        setError('PIN not found. Check the number or use your current location.');
        return;
      }
      setChoices(list);
      const saved = restore && list.find((p) => p.area === (value?.area || initialArea));
      if (saved || list.length === 1) select(saved || list[0]);
      else fill({ ...list[0], area: '' });
    } catch {
      if (id !== sequence.current) return;
      setError('Could not load this PIN. Check your connection and try again.');
      setRetry(true);
    } finally {
      if (id === sequence.current) setBusy('');
    }
  }

  useEffect(() => {
    if (pin && value?.source !== 'gps') lookup(pin, true);
    return () => {
      sequence.current++;
    };
  }, []);

  async function locate() {
    const id = ++sequence.current;
    setBusy('Finding your location…');
    setRetry(false);
    setError('');
    try {
      const fix = await position();
      if (id !== sequence.current) return;
      if (validateLocation(fix)) throw new Error();
      const nearby = await nearDevice(fix).catch(() => null);
      if (id !== sequence.current) return;
      setChoices([]);
      setPin(nearby?.pin || '');
      select(nearby || fix);
    } catch {
      if (id === sequence.current)
        setError('Location unavailable. Allow location access or enter your PIN code.');
    } finally {
      if (id === sequence.current) setBusy('');
    }
  }
  const gps = value?.source === 'gps';
  return (
    <div className="em-location-picker">
      <strong>
        <MapPin size={16} />
        {label}
      </strong>
      <div className="em-location-options">
        <button type="button" onClick={locate} disabled={busy.startsWith('Finding')}>
          <Navigation size={16} />
          Use current location
        </button>
        <span>or</span>
        <label>
          PIN code
          <input
            type="text"
            name="pin"
            ref={pinField}
            inputMode="numeric"
            autoComplete="postal-code"
            placeholder="6-digit PIN"
            pattern="[1-9][0-9]{5}"
            maxLength={6}
            required={required && !gps}
            value={pin}
            onChange={(e) => lookup(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />
        </label>
      </div>
      {choices.length > 1 && (
        <label>
          Locality
          <select
            required
            value={value?.area || ''}
            onChange={(e) => select(choices.find((item) => item.area === e.target.value))}
          >
            <option value="" disabled>
              Choose your locality
            </option>
            {choices.map((item) => (
              <option key={item.area} value={item.area}>
                {item.area}
              </option>
            ))}
          </select>
        </label>
      )}
      <small role="status">
        {busy ||
          (value ? (
            <>
              {value.pin ? (
                <b>{[value.area, value.city, value.state].filter(Boolean).join(', ')}</b>
              ) : gps ? (
                'Current location selected.'
              ) : (
                'Saved location selected.'
              )}
              {gps &&
                (value.pin
                  ? ' Check the suggested PIN and locality.'
                  : ' Enter your PIN if needed.')}
              {value.source === 'pin' && ' Approximate location. Use GPS for a closer match.'}
            </>
          ) : choices.length > 1 ? (
            choices[0].city + ', ' + choices[0].state
          ) : (
            ''
          ))}
      </small>
      {error && <p role="alert">{error}</p>}
      {retry && (
        <button type="button" onClick={() => lookup(pin)}>
          Retry PIN lookup
        </button>
      )}
    </div>
  );
}
