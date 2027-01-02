import React, { useState } from 'react';
import { LocationPicker } from './LocationPicker';
import { useLocation } from './LocationProvider';

export default function DeliveryPreference({ pin, onSave, buttonClass }) {
  const { location, choose } = useLocation();
  const [draft, setDraft] = useState(location);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!draft) return;
        choose(draft);
        onSave(draft.pin || '');
      }}
    >
      <LocationPicker
        value={draft}
        initialPin={location ? location.pin : pin}
        onChoose={setDraft}
        required
      />
      <button type="submit" className={buttonClass} disabled={!draft}>
        Save delivery location
      </button>
    </form>
  );
}
