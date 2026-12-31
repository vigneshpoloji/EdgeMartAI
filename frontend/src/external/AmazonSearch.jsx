import React from 'react';
import { ArrowUpRight, Search } from 'lucide-react';

export function AmazonSearch({ tag }) {
  if (!tag) return null;

  return (
    <form
      className="external-amazon-search"
      role="search"
      aria-label="Amazon.in products"
      action="https://www.amazon.in/s"
      method="get"
      target="_blank"
      rel="sponsored noopener"
      onSubmit={(event) => {
        const field = event.currentTarget.elements.namedItem('k');
        field.value = field.value.trim();
        if (!field.reportValidity()) event.preventDefault();
      }}
    >
      <label htmlFor="amazon-query">
        Search Amazon.in
        <span>Affiliate link</span>
      </label>
      <div className="external-search-row">
        <Search size={18} aria-hidden="true" />
        <input
          id="amazon-query"
          type="search"
          name="k"
          placeholder="Search any product"
          maxLength={200}
          enterKeyHint="search"
          required
        />
        <input type="hidden" name="tag" value={tag} />
        <button
          type="submit"
          className="external-primary"
          aria-label="Search Amazon.in in a new tab"
        >
          Search
          <ArrowUpRight size={16} aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
