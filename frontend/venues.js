// ── BOKEH PARTICLES ──────────────────────────
(function () {
  const c = document.getElementById('bokehContainer');
  if (!c) return;
  const warm = ['rgba(255,170,40,', 'rgba(255,120,20,', 'rgba(200,90,10,'];
  const cool = ['rgba(40,100,255,', 'rgba(80,160,255,'];
  for (let i = 0; i < 35; i++) {
    const d = document.createElement('div');
    d.className = 'bokeh-dot';
    const isW = Math.random() > 0.5;
    const col = (isW ? warm : cool)[Math.floor(Math.random() * (isW ? warm.length : cool.length))];
    const sz  = Math.random() * 9 + 3;
    const op  = Math.random() * 0.4 + 0.07;
    const dur = Math.random() * 12 + 7;
    const del = Math.random() * 15;
    d.style.cssText = `width:${sz}px;height:${sz}px;left:${Math.random()*100}%;top:${Math.random()*100}%;
      background:radial-gradient(circle,${col}${op}) 0%,${col}0) 100%);
      animation-duration:${dur}s;animation-delay:${del}s;filter:blur(${Math.random()*3+1}px);`;
    c.appendChild(d);
  }
})();

// ── VENUE DATA ────────────────────────────────
const INITIAL_VENUES = [
  {
    id: 1,
    name: 'Main Auditorium',
    location: 'Main Campus',
    capacity: 500,
    area: '8,000 sq.ft',
    type: 'Conference',
    category: 'Indoor',
    status: 'Available',
    img: 'assets/venues/auditorium.jpg',
    fav: false
  },
  {
    id: 2,
    name: 'Seminar Hall',
    location: 'Academic Block',
    capacity: 200,
    area: '3,000 sq.ft',
    type: 'Seminar',
    category: 'Indoor',
    status: 'Booked',
    img: 'assets/venues/seminar.jpg',
    fav: false
  },
  {
    id: 3,
    name: 'Open Ground',
    location: 'Main Campus',
    capacity: 1000,
    area: '2 Acres',
    type: 'Cultural',
    category: 'Outdoor',
    status: 'Available',
    img: 'assets/venues/openground.jpg',
    fav: false
  },
  {
    id: 4,
    name: 'Conference Room',
    location: 'Admin Block',
    capacity: 100,
    area: '1,200 sq.ft',
    type: 'Meeting',
    category: 'Indoor',
    status: 'Available',
    img: 'assets/venues/conferenceroom.jpg',
    fav: false
  },
  {
    id: 5,
    name: 'Convention Center',
    location: 'City Center',
    capacity: 800,
    area: '12,000 sq.ft',
    type: 'Exhibition',
    category: 'Indoor',
    status: 'Maintenance',
    img: 'assets/venues/conventioncenter.jpg',
    fav: false
  },
  {
    id: 6,
    name: 'Innovation Lab',
    location: 'Research Block',
    capacity: 150,
    area: '2,000 sq.ft',
    type: 'Workshop',
    category: 'Indoor',
    status: 'Available',
    img: 'assets/venues/innovationlab.jpg',
    fav: false
  },
  {
    id: 7,
    name: 'Executive Boardroom',
    location: 'Corporate Tower',
    capacity: 50,
    area: '800 sq.ft',
    type: 'Meeting',
    category: 'Indoor',
    status: 'Available',
    img: 'assets/venues/conferenceroom.jpg',
    fav: false
  },
  {
    id: 8,
    name: 'Amphitheatre',
    location: 'North Campus',
    capacity: 650,
    area: '1.5 Acres',
    type: 'Cultural',
    category: 'Outdoor',
    status: 'Booked',
    img: 'assets/venues/openground.jpg',
    fav: false
  }
];

let venues = [];
let currentPage = 1;
let perPage = 6;
let editingVenueId = null;

// ── DOM ELEMENTS ─────────────────────────────
const venuesGrid = document.getElementById('venuesGrid');
const searchInput = document.getElementById('venueSearch');
const typeFilter = document.getElementById('typeFilter');
const statusFilter = document.getElementById('statusFilter');
const capacityFilter = document.getElementById('capacityFilter');
const perPageSelect = document.getElementById('perPageSelect');
const paginationInfo = document.getElementById('paginationInfo');
const paginationPages = document.getElementById('paginationPages');
const prevPageBtn = document.getElementById('prevPageBtn');
const nextPageBtn = document.getElementById('nextPageBtn');
const descTextarea = document.getElementById('venueDescription');
const descCounter = document.getElementById('descCounter');
const addVenueForm = document.getElementById('addVenueForm');
const venueSidePanel = document.getElementById('venueSidePanel');
const openAddVenueBtn = document.getElementById('openAddVenueBtn');
const closePanelBtn = document.getElementById('closePanelBtn');
const cancelPanelBtn = document.getElementById('cancelPanelBtn');
const formHeaderTitle = document.querySelector('.v-form-header h2');
const formSaveBtn = document.querySelector('.btn-form-save');

// ── FETCH VENUES FROM BACKEND ────────────────
async function loadVenuesFromBackend() {
  try {
    const res = await fetch('/api/venues');
    if (!res.ok) throw new Error('Failed to fetch venues');
    const data = await res.json();
    venues = data.map(v => ({
      id: v.id,
      name: v.name,
      location: v.location,
      capacity: v.capacity,
      area: v.area_sqft || '2,000 sq.ft',
      type: v.venue_type,
      category: v.category || (v.venue_type === 'Cultural' ? 'Outdoor' : 'Indoor'),
      status: v.status,
      img: v.image_url || 'assets/venues/auditorium.jpg',
      fav: Boolean(v.is_favorite),
      description: v.description || ''
    }));
    updateStats();
    renderVenues();
  } catch (err) {
    console.warn('Backend venue load fallback to local data:', err);
    updateStats();
    renderVenues();
  }
}

// ── STATS COUNTERS ───────────────────────────
function updateStats() {
  const total = venues.length;
  const available = venues.filter(v => v.status === 'Available').length;
  const booked = venues.filter(v => v.status === 'Booked').length;
  const maintenance = venues.filter(v => v.status === 'Maintenance').length;

  const totalEl = document.getElementById('statTotalVenues');
  const availEl = document.getElementById('statAvailableVenues');
  const bookedEl = document.getElementById('statBookedVenues');
  const maintEl = document.getElementById('statMaintVenues');

  if (totalEl) totalEl.textContent = total;
  if (availEl) availEl.textContent = available;
  if (bookedEl) bookedEl.textContent = booked;
  if (maintEl) maintEl.textContent = maintenance;
}

// ── FILTERING & PAGINATION ───────────────────
function getFilteredVenues() {
  const query = (searchInput?.value || '').toLowerCase().trim();
  const type = typeFilter?.value || 'all';
  const status = statusFilter?.value || 'all';
  const cap = capacityFilter?.value || 'all';

  return venues.filter(v => {
    const matchQuery = !query || v.name.toLowerCase().includes(query) || v.location.toLowerCase().includes(query);
    const matchType = type === 'all' || v.type.toLowerCase() === type.toLowerCase();
    const matchStatus = status === 'all' || v.status.toLowerCase() === status.toLowerCase();

    let matchCap = true;
    if (cap === 'small') matchCap = v.capacity <= 100;
    else if (cap === 'medium') matchCap = v.capacity > 100 && v.capacity <= 300;
    else if (cap === 'large') matchCap = v.capacity > 300;

    return matchQuery && matchType && matchStatus && matchCap;
  });
}

function renderVenues() {
  const filtered = getFilteredVenues();
  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / perPage));

  if (currentPage > totalPages) currentPage = totalPages;

  const startIndex = (currentPage - 1) * perPage;
  const endIndex = Math.min(startIndex + perPage, totalItems);
  const currentVenues = filtered.slice(startIndex, endIndex);

  // Render Grid
  if (venuesGrid) {
    if (currentVenues.length === 0) {
      venuesGrid.innerHTML = `
        <div style="grid-column: 1 / -1; padding: 48px; text-align: center; color: rgba(180, 200, 240, 0.6); background: rgba(12,18,34,0.4); border-radius: 12px; border: 1px dashed rgba(255,255,255,0.1);">
          <p style="font-size: 15px; margin-bottom: 6px; color: #fff;">No venues match your criteria</p>
          <span style="font-size: 12px;">Try adjusting search terms or filters</span>
        </div>
      `;
    } else {
      venuesGrid.innerHTML = currentVenues.map(v => {
        let statusClass = 'available';
        let actionBtnText = 'Book Venue';
        let actionBtnClass = '';

        if (v.status === 'Booked') {
          statusClass = 'booked';
          actionBtnText = 'Check Slots';
          actionBtnClass = 'check-slots';
        } else if (v.status === 'Maintenance') {
          statusClass = 'maintenance';
          actionBtnText = 'Notify Me';
          actionBtnClass = 'notify-me';
        }

        return `
          <div class="venue-card" data-id="${v.id}">
            <div class="venue-card-img-wrap">
              <img src="${v.img}" alt="${v.name}" class="venue-card-img" onerror="this.src='assets/venues/auditorium.jpg'"/>
              <button class="venue-fav-btn ${v.fav ? 'active' : ''}" onclick="toggleFav(${v.id}, this)" title="Add to favorites">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="${v.fav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
              </button>
            </div>
            <div class="venue-card-body">
              <div class="venue-header-line">
                <h3 class="venue-card-name">${v.name}</h3>
                <div style="display: flex; gap: 4px;">
                  <button class="venue-menu-btn" title="Edit Venue" onclick="startEditVenue(${v.id})">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                  </button>
                  <button class="venue-menu-btn" title="Delete Venue" onclick="deleteVenue(${v.id}, '${v.name}')" style="color: rgba(248,113,113,0.7);">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                  </button>
                </div>
              </div>

              <div class="venue-card-location">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                <span>${v.location}</span>
              </div>

              <div class="venue-specs-row">
                <div class="venue-spec-item">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
                  <span>${v.capacity}</span>
                </div>
                <div class="venue-spec-item">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>
                  <span>${v.area}</span>
                </div>
              </div>

              <div class="venue-badges-row">
                <div class="venue-tag-group">
                  <span class="venue-type-tag">${v.type}</span>
                  <span class="venue-type-tag">${v.category}</span>
                </div>
                <span class="venue-status-pill ${statusClass}">${v.status}</span>
              </div>

              <div class="venue-actions-row">
                <button class="btn-v-details" onclick="openVenueDetails(${v.id})">View Details</button>
                <button class="btn-v-action ${actionBtnClass}" onclick="handleVenueAction('${v.status}', '${v.name}')">${actionBtnText}</button>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  // Update Pagination Info
  if (paginationInfo) {
    paginationInfo.textContent = totalItems === 0
      ? 'Showing 0 venues'
      : `Showing ${startIndex + 1}-${endIndex} of ${totalItems} venues`;
  }

  // Update Pagination Buttons
  if (paginationPages) {
    let pagesHtml = '';
    for (let i = 1; i <= totalPages; i++) {
      pagesHtml += `<button class="v-pag-btn ${i === currentPage ? 'active' : ''}" onclick="goToPage(${i})">${i}</button>`;
    }
    paginationPages.innerHTML = pagesHtml;
  }

  if (prevPageBtn) prevPageBtn.disabled = currentPage <= 1;
  if (nextPageBtn) nextPageBtn.disabled = currentPage >= totalPages;
}

window.goToPage = function(page) {
  currentPage = page;
  renderVenues();
};

window.toggleFav = async function(id, btn) {
  const item = venues.find(v => v.id === id);
  if (!item) return;
  const newFav = !item.fav;
  item.fav = newFav;
  btn.classList.toggle('active', newFav);
  const svg = btn.querySelector('svg');
  if (svg) svg.setAttribute('fill', newFav ? 'currentColor' : 'none');

  try {
    await fetch(`/api/venues/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_favorite: newFav ? 1 : 0 })
    });
  } catch (e) {
    console.error('Failed to update favorite status:', e);
  }
};

window.openVenueDetails = function(id) {
  const v = venues.find(x => x.id === id);
  if (!v) return;
  alert(`Venue Details:\n\nName: ${v.name}\nLocation: ${v.location}\nCapacity: ${v.capacity} persons\nArea: ${v.area}\nType: ${v.type} (${v.category})\nStatus: ${v.status}\nDescription: ${v.description || 'None'}`);
};

window.startEditVenue = function(id) {
  const v = venues.find(x => x.id === id);
  if (!v) return;
  editingVenueId = id;
  if (formHeaderTitle) formHeaderTitle.textContent = 'Edit Venue';
  if (formSaveBtn) formSaveBtn.textContent = 'Update Venue';

  document.getElementById('venueName').value = v.name;
  document.getElementById('venueLocation').value = v.location;
  document.getElementById('venueType').value = v.type;
  document.getElementById('venueCapacity').value = v.capacity;
  document.getElementById('venueArea').value = v.area;
  document.getElementById('venueStatus').value = v.status;
  document.getElementById('venueDescription').value = v.description || '';
  if (descCounter) descCounter.textContent = `${(v.description || '').length}/500`;

  venueSidePanel?.scrollIntoView({ behavior: 'smooth' });
};

window.deleteVenue = async function(id, name) {
  if (!confirm(`Are you sure you want to delete venue "${name}"?`)) return;
  try {
    const res = await fetch(`/api/venues/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (res.ok && data.success) {
      await loadVenuesFromBackend();
    } else {
      alert(data.error || 'Failed to delete venue');
    }
  } catch (err) {
    alert('Error connecting to backend: ' + err.message);
  }
};

window.handleVenueAction = function(status, name) {
  if (status === 'Available') {
    alert(`Booking initiated for "${name}". Please choose the event and dates.`);
  } else if (status === 'Booked') {
    alert(`Checking upcoming free time slots for "${name}"...`);
  } else {
    alert(`You will be notified once "${name}" completes scheduled maintenance!`);
  }
};

// ── EVENT LISTENERS ──────────────────────────
if (searchInput) searchInput.addEventListener('input', () => { currentPage = 1; renderVenues(); });
if (typeFilter) typeFilter.addEventListener('change', () => { currentPage = 1; renderVenues(); });
if (statusFilter) statusFilter.addEventListener('change', () => { currentPage = 1; renderVenues(); });
if (capacityFilter) capacityFilter.addEventListener('change', () => { currentPage = 1; renderVenues(); });
if (perPageSelect) perPageSelect.addEventListener('change', (e) => {
  perPage = parseInt(e.target.value, 10);
  currentPage = 1;
  renderVenues();
});

if (prevPageBtn) {
  prevPageBtn.addEventListener('click', () => {
    if (currentPage > 1) {
      currentPage--;
      renderVenues();
    }
  });
}

if (nextPageBtn) {
  nextPageBtn.addEventListener('click', () => {
    const totalPages = Math.ceil(getFilteredVenues().length / perPage);
    if (currentPage < totalPages) {
      currentPage++;
      renderVenues();
    }
  });
}

// Description counter
if (descTextarea && descCounter) {
  descTextarea.addEventListener('input', () => {
    descCounter.textContent = `${descTextarea.value.length}/500`;
  });
}

// Image file upload handling
let currentUploadedImageData = null;

const venueUploadZone = document.getElementById('venueUploadZone');
const venueImageInput = document.getElementById('venueImageInput');
const imagePreviewContainer = document.getElementById('imagePreviewContainer');
const imagePreview = document.getElementById('imagePreview');
const removeImageBtn = document.getElementById('removeImageBtn');

if (venueUploadZone && venueImageInput) {
  venueUploadZone.addEventListener('click', () => {
    venueImageInput.click();
  });

  venueImageInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        alert('File size exceeds 5MB limit. Please choose a smaller image.');
        venueImageInput.value = '';
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        currentUploadedImageData = event.target.result;
        if (imagePreview) imagePreview.src = currentUploadedImageData;
        if (imagePreviewContainer) imagePreviewContainer.style.display = 'block';
        if (venueUploadZone) venueUploadZone.style.display = 'none';
      };
      reader.readAsDataURL(file);
    }
  });
}

if (removeImageBtn) {
  removeImageBtn.addEventListener('click', () => {
    currentUploadedImageData = null;
    if (venueImageInput) venueImageInput.value = '';
    if (imagePreview) imagePreview.src = '';
    if (imagePreviewContainer) imagePreviewContainer.style.display = 'none';
    if (venueUploadZone) venueUploadZone.style.display = 'flex';
  });
}

function resetVenueForm() {
  editingVenueId = null;
  currentUploadedImageData = null;
  addVenueForm?.reset();
  if (venueImageInput) venueImageInput.value = '';
  if (imagePreview) imagePreview.src = '';
  if (imagePreviewContainer) imagePreviewContainer.style.display = 'none';
  if (venueUploadZone) venueUploadZone.style.display = 'flex';
  if (formHeaderTitle) formHeaderTitle.textContent = 'Add New Venue';
  if (formSaveBtn) formSaveBtn.textContent = 'Save Venue';
  if (descCounter) descCounter.textContent = '0/500';
}

if (openAddVenueBtn) {
  openAddVenueBtn.addEventListener('click', () => {
    resetVenueForm();
    venueSidePanel?.scrollIntoView({ behavior: 'smooth' });
    document.getElementById('venueName')?.focus();
  });
}

if (closePanelBtn) {
  closePanelBtn.addEventListener('click', () => {
    if (confirm('Discard changes and close form?')) {
      resetVenueForm();
    }
  });
}

if (cancelPanelBtn) {
  cancelPanelBtn.addEventListener('click', () => {
    resetVenueForm();
  });
}

// Add/Edit Venue Form submission to Backend
if (addVenueForm) {
  addVenueForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('venueName')?.value.trim();
    const location = document.getElementById('venueLocation')?.value.trim();
    const type = document.getElementById('venueType')?.value;
    const capacity = parseInt(document.getElementById('venueCapacity')?.value, 10) || 100;
    const area = document.getElementById('venueArea')?.value.trim() || '1,500 sq.ft';
    const status = document.getElementById('venueStatus')?.value || 'Available';
    const description = document.getElementById('venueDescription')?.value.trim();

    if (!name || !location) {
      alert('Please fill out the required venue fields.');
      return;
    }

    const imageMap = {
      'Conference': 'assets/venues/auditorium.jpg',
      'Seminar': 'assets/venues/seminar.jpg',
      'Meeting': 'assets/venues/conferenceroom.jpg',
      'Workshop': 'assets/venues/innovationlab.jpg',
      'Exhibition': 'assets/venues/conventioncenter.jpg',
      'Cultural': 'assets/venues/openground.jpg',
      'Sports': 'assets/venues/openground.jpg'
    };

    const finalImage = currentUploadedImageData || imageMap[type] || 'assets/venues/auditorium.jpg';

    const payload = {
      name,
      location,
      capacity,
      area_sqft: area.includes('sq.ft') || area.includes('Acres') ? area : `${area} sq.ft`,
      venue_type: type || 'Conference',
      category: type === 'Cultural' || type === 'Sports' ? 'Outdoor' : 'Indoor',
      status,
      description,
      image_url: finalImage
    };

    try {
      let res;
      if (editingVenueId) {
        res = await fetch(`/api/venues/${editingVenueId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      } else {
        res = await fetch('/api/venues', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      }

      const result = await res.json();
      if (res.ok && result.success) {
        resetVenueForm();
        await loadVenuesFromBackend();
        alert(editingVenueId ? `Venue updated successfully!` : `Venue "${name}" added successfully!`);
      } else {
        alert(result.error || 'Failed to save venue');
      }
    } catch (err) {
      alert('Error saving venue to SQLite database: ' + err.message);
    }
  });
}

// Initial Load from Backend
loadVenuesFromBackend().then(() => {
  const params = new URLSearchParams(window.location.search);
  const vid = params.get('id');
  if (vid && window.openVenueDetails) {
    setTimeout(() => window.openVenueDetails(parseInt(vid, 10)), 350);
  }
});
