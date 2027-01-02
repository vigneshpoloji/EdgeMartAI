import React from 'react';
import { useLocation } from './LocationProvider';
import { LocationPicker } from './LocationPicker';
export { LocationPicker };

export default function NearbyDelivery({ department }) {
  const { location, choose } = useLocation();
  return (
    <section className="em-nearby">
      <div>
        <span className="em-delivery-eyebrow">YOUR NEIGHBOURHOOD, DELIVERED</span>
        <h2>
          {department === 'food' ? 'Fresh from nearby kitchens.' : 'Fresh picks, closer to you.'}
        </h2>
        <p>Browse stores within 5 km. Availability is checked again when you confirm your order.</p>
      </div>
      <LocationPicker onChoose={choose} value={location} />
    </section>
  );
}
