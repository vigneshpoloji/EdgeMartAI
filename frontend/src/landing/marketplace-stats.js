import { backend } from '../integrations/api.client.js';

const formatCount = new Intl.NumberFormat('en-IN');
const fields = [...document.querySelectorAll('[data-stat]')];

async function loadMarketplaceStats() {
  try {
    const counts = await backend.api('/api/catalogue/stats');
    const values = fields.map(field => counts[field.dataset.stat]);
    if (!values.every(value => Number.isSafeInteger(value) && value >= 0)) {
      throw new Error('Invalid marketplace counts');
    }

    fields.forEach((field, index) => {
      field.textContent = formatCount.format(values[index]);
    });
  } catch {
    document.querySelector('.marketplace-stats-status').hidden = false;
  }
}

const departmentCount = document.getElementById('shopping-department-count');
departmentCount.textContent = formatCount.format(document.querySelectorAll('#departments .department-card').length);
void loadMarketplaceStats();
