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

// ── INITIAL RESOURCE DATA (24 Items) ─────────
const INITIAL_RESOURCES = [
  {
    id: 'RES001',
    name: 'Projector - Epson X1',
    category: 'Audio Visual',
    available: 10,
    total: 10,
    status: 'Available',
    assignedEvent: 'Tech Conference 2026',
    assignedDate: 'Oct 18, 2026',
    img: 'assets/resources/projector.jpg'
  },
  {
    id: 'RES002',
    name: 'Sound System - JBL',
    category: 'Audio Visual',
    available: 5,
    total: 6,
    status: 'In Use',
    assignedEvent: 'College Fest',
    assignedDate: 'Oct 25, 2026',
    img: 'assets/resources/soundsystem.jpg'
  },
  {
    id: 'RES003',
    name: 'Microphone - Shure',
    category: 'Audio Visual',
    available: 12,
    total: 15,
    status: 'Available',
    assignedEvent: '',
    assignedDate: '',
    img: 'assets/resources/microphone.jpg'
  },
  {
    id: 'RES004',
    name: 'LED Screen (4K)',
    category: 'Audio Visual',
    available: 2,
    total: 4,
    status: 'Maintenance',
    assignedEvent: '',
    assignedDate: '',
    img: 'assets/resources/ledscreen.jpg'
  },
  {
    id: 'RES005',
    name: 'Chairs (Premium)',
    category: 'Furniture',
    available: 200,
    total: 500,
    status: 'Available',
    assignedEvent: 'Alumni Meet',
    assignedDate: 'Dec 10, 2026',
    img: 'assets/resources/chairs.jpg'
  },
  {
    id: 'RES006',
    name: 'Tables (Round)',
    category: 'Furniture',
    available: 50,
    total: 100,
    status: 'In Use',
    assignedEvent: 'AI Workshop',
    assignedDate: 'Nov 5, 2026',
    img: 'assets/resources/tables.jpg'
  },
  {
    id: 'RES007',
    name: 'Stage Setup',
    category: 'Stage',
    available: 3,
    total: 5,
    status: 'Available',
    assignedEvent: '',
    assignedDate: '',
    img: 'assets/resources/stagesetup.jpg'
  },
  {
    id: 'RES008',
    name: 'Generator (25 kVA)',
    category: 'Electrical',
    available: 2,
    total: 3,
    status: 'In Use',
    assignedEvent: 'Hackathon',
    assignedDate: 'Nov 20, 2026',
    img: 'assets/resources/generator.jpg'
  },
  {
    id: 'RES009',
    name: 'AC Unit (Portable)',
    category: 'Electrical',
    available: 4,
    total: 6,
    status: 'Available',
    assignedEvent: '',
    assignedDate: '',
    img: 'assets/resources/acunit.jpg'
  },
  {
    id: 'RES010',
    name: 'Event Staff',
    category: 'Staff',
    available: 15,
    total: 20,
    status: 'Available',
    assignedEvent: 'Tech Conference 2026',
    assignedDate: 'Oct 18, 2026',
    img: 'assets/resources/eventstaff.jpg'
  },
  {
    id: 'RES011',
    name: 'Wireless Presenter Clickers',
    category: 'Audio Visual',
    available: 8,
    total: 10,
    status: 'Available',
    assignedEvent: 'Tech Conference 2026',
    assignedDate: 'Oct 18, 2026',
    img: 'assets/resources/projector.jpg'
  },
  {
    id: 'RES012',
    name: 'Stage Spotlights & Truss',
    category: 'Stage',
    available: 4,
    total: 6,
    status: 'In Use',
    assignedEvent: 'College Fest',
    assignedDate: 'Oct 25, 2026',
    img: 'assets/resources/stagesetup.jpg'
  },
  {
    id: 'RES013',
    name: 'Podium with Built-in Mic',
    category: 'Audio Visual',
    available: 2,
    total: 3,
    status: 'Available',
    assignedEvent: 'Seminar Hall',
    assignedDate: 'Nov 5, 2026',
    img: 'assets/resources/microphone.jpg'
  },
  {
    id: 'RES014',
    name: 'VIP Banquet Sofas',
    category: 'Furniture',
    available: 12,
    total: 15,
    status: 'Available',
    assignedEvent: 'Alumni Meet',
    assignedDate: 'Dec 10, 2026',
    img: 'assets/resources/chairs.jpg'
  },
  {
    id: 'RES015',
    name: 'High-Power Extension Spools',
    category: 'Electrical',
    available: 18,
    total: 20,
    status: 'Available',
    assignedEvent: 'Hackathon',
    assignedDate: 'Nov 20, 2026',
    img: 'assets/resources/generator.jpg'
  },
  {
    id: 'RES016',
    name: 'High-Lumen Projector (Outdoor)',
    category: 'Audio Visual',
    available: 1,
    total: 2,
    status: 'Maintenance',
    assignedEvent: '',
    assignedDate: '',
    img: 'assets/resources/projector.jpg'
  },
  {
    id: 'RES017',
    name: 'Crowd Control Stanchions',
    category: 'Furniture',
    available: 40,
    total: 50,
    status: 'In Use',
    assignedEvent: 'College Fest',
    assignedDate: 'Oct 25, 2026',
    img: 'assets/resources/tables.jpg'
  },
  {
    id: 'RES018',
    name: 'Security & Ushering Crew',
    category: 'Staff',
    available: 8,
    total: 12,
    status: 'In Use',
    assignedEvent: 'College Fest',
    assignedDate: 'Oct 25, 2026',
    img: 'assets/resources/eventstaff.jpg'
  },
  {
    id: 'RES019',
    name: 'Mobile Sound Mixer Console',
    category: 'Audio Visual',
    available: 2,
    total: 2,
    status: 'Available',
    assignedEvent: 'Design Summit',
    assignedDate: 'Apr 8, 2027',
    img: 'assets/resources/soundsystem.jpg'
  },
  {
    id: 'RES020',
    name: 'Buffet Warming Food Stations',
    category: 'Furniture',
    available: 8,
    total: 10,
    status: 'Available',
    assignedEvent: '',
    assignedDate: '',
    img: 'assets/resources/tables.jpg'
  },
  {
    id: 'RES021',
    name: 'Heavy Duty UPS System',
    category: 'Electrical',
    available: 3,
    total: 4,
    status: 'Available',
    assignedEvent: 'AI Workshop',
    assignedDate: 'Nov 5, 2026',
    img: 'assets/resources/generator.jpg'
  },
  {
    id: 'RES022',
    name: 'Technical AV Operators',
    category: 'Staff',
    available: 5,
    total: 6,
    status: 'Available',
    assignedEvent: 'Tech Conference 2026',
    assignedDate: 'Oct 18, 2026',
    img: 'assets/resources/eventstaff.jpg'
  },
  {
    id: 'RES023',
    name: 'Backdrop Truss & Draping',
    category: 'Stage',
    available: 2,
    total: 4,
    status: 'Maintenance',
    assignedEvent: '',
    assignedDate: '',
    img: 'assets/resources/stagesetup.jpg'
  },
  {
    id: 'RES024',
    name: 'Outdoor Misting Fans',
    category: 'Electrical',
    available: 6,
    total: 8,
    status: 'Available',
    assignedEvent: 'Sports Meet',
    assignedDate: 'Feb 5, 2027',
    img: 'assets/resources/acunit.jpg'
  }
];

let resources = [];
let currentPage = 1;
let perPage = 10;
let editingResourceId = null;

// ── DOM ELEMENTS ─────────────────────────────
const resourcesTableBody = document.getElementById('resourcesTableBody');
const searchInput = document.getElementById('resSearch');
const categoryFilter = document.getElementById('categoryFilter');
const statusFilter = document.getElementById('statusFilter');
const eventsFilter = document.getElementById('eventsFilter');
const perPageSelect = document.getElementById('perPageSelect');
const paginationInfo = document.getElementById('paginationInfo');
const paginationPages = document.getElementById('paginationPages');
const prevPageBtn = document.getElementById('prevPageBtn');
const nextPageBtn = document.getElementById('nextPageBtn');
const selectAllCheckbox = document.getElementById('selectAllCheckbox');
const addResourceForm = document.getElementById('addResourceForm');
const descTextarea = document.getElementById('resDescription');
const descCounter = document.getElementById('resDescCounter');
const openAddResBtn = document.getElementById('openAddResBtn');
const resSidePanel = document.getElementById('resSidePanel');
const closePanelBtn = document.getElementById('closePanelBtn');
const cancelPanelBtn = document.getElementById('cancelPanelBtn');
const resFormHeader = document.querySelector('.res-form-header h2');
const resFormSaveBtn = document.querySelector('.btn-res-save');

// ── LOAD RESOURCES FROM BACKEND ──────────────
async function loadResourcesFromBackend() {
  try {
    const res = await fetch('/api/resources');
    if (!res.ok) throw new Error('Failed to fetch resources');
    const data = await res.json();
    resources = data.map(r => ({
      id: r.id,
      name: r.name,
      category: r.category,
      available: r.available_quantity,
      total: r.total_quantity,
      unit: r.unit,
      status: r.status,
      assignedEvent: r.assigned_event || '',
      assignedDate: r.assigned_date || '',
      description: r.description || '',
      img: r.image_url || 'assets/resources/projector.jpg'
    }));
    updateStats();
    renderTable();
  } catch (err) {
    console.warn('Backend resources load deferred:', err);
    updateStats();
    renderTable();
  }
}

// ── STATS UPDATE ─────────────────────────────
function updateStats() {
  const total = resources.length;
  const available = resources.filter(r => r.status === 'Available').length;
  const inUse = resources.filter(r => r.status === 'In Use').length;
  const maintenance = resources.filter(r => r.status === 'Maintenance').length;

  const totalEl = document.getElementById('statTotalRes');
  const availEl = document.getElementById('statAvailRes');
  const inUseEl = document.getElementById('statInUseRes');
  const maintEl = document.getElementById('statMaintRes');

  if (totalEl) totalEl.textContent = total;
  if (availEl) availEl.textContent = available;
  if (inUseEl) inUseEl.textContent = inUse;
  if (maintEl) maintEl.textContent = maintenance;
}

// ── CATEGORY CLASS HELPER ────────────────────
function getCategoryBadge(cat) {
  const c = cat.toLowerCase().replace(/\s+/g, '');
  let badgeClass = 'cat-audiovisual';
  if (c.includes('furniture')) badgeClass = 'cat-furniture';
  else if (c.includes('stage')) badgeClass = 'cat-stage';
  else if (c.includes('electrical')) badgeClass = 'cat-electrical';
  else if (c.includes('staff')) badgeClass = 'cat-staff';

  return `<span class="res-cat-badge ${badgeClass}">${cat}</span>`;
}

// ── STATUS BADGE HELPER ──────────────────────
function getStatusBadge(status) {
  let sClass = 'status-available';
  if (status === 'In Use') sClass = 'status-inuse';
  else if (status === 'Maintenance') sClass = 'status-maintenance';

  return `<span class="res-status-badge ${sClass}">${status}</span>`;
}

// ── FILTERING & RENDERING ────────────────────
function getFilteredResources() {
  const query = (searchInput?.value || '').toLowerCase().trim();
  const cat = categoryFilter?.value || 'all';
  const status = statusFilter?.value || 'all';
  const ev = eventsFilter?.value || 'all';

  return resources.filter(r => {
    const matchQuery = !query || r.name.toLowerCase().includes(query) || r.id.toLowerCase().includes(query);
    const matchCat = cat === 'all' || r.category.toLowerCase() === cat.toLowerCase();
    const matchStatus = status === 'all' || r.status.toLowerCase() === status.toLowerCase();
    const matchEvent = ev === 'all' || (r.assignedEvent && r.assignedEvent.toLowerCase().includes(ev.toLowerCase()));

    return matchQuery && matchCat && matchStatus && matchEvent;
  });
}

function renderTable() {
  const filtered = getFilteredResources();
  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / perPage));

  if (currentPage > totalPages) currentPage = totalPages;

  const startIndex = (currentPage - 1) * perPage;
  const endIndex = Math.min(startIndex + perPage, totalItems);
  const currentList = filtered.slice(startIndex, endIndex);

  if (resourcesTableBody) {
    if (currentList.length === 0) {
      resourcesTableBody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; padding: 40px; color: rgba(180, 200, 240, 0.6);">
            No resources found matching the criteria.
          </td>
        </tr>
      `;
    } else {
      resourcesTableBody.innerHTML = currentList.map(item => `
        <tr data-id="${item.id}">
          <td>
            <input type="checkbox" class="res-checkbox row-select-checkbox" data-id="${item.id}"/>
          </td>
          <td>
            <div class="td-res-item">
              <div class="res-thumb-box">
                <img src="${item.img}" alt="${item.name}" onerror="this.src='assets/resources/projector.jpg'"/>
              </div>
              <div class="res-name-id">
                <span class="res-name">${item.name}</span>
                <span class="res-id">ID: ${item.id}</span>
              </div>
            </div>
          </td>
          <td>
            ${getCategoryBadge(item.category)}
          </td>
          <td>
            <div class="res-avail-ratio">
              ${item.available} <span class="denom">/ ${item.total}</span>
            </div>
          </td>
          <td>
            ${getStatusBadge(item.status)}
          </td>
          <td>
            ${item.assignedEvent ? `
              <div class="res-assigned-col">
                <span class="res-assigned-event">${item.assignedEvent}</span>
                <span class="res-assigned-date">${item.assignedDate}</span>
              </div>
            ` : `<span class="res-unassigned">–</span>`}
          </td>
          <td>
            <div class="res-row-actions">
              <button class="res-icon-btn" title="View Details" onclick="viewResource('${item.id}')">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
              </button>
              <button class="res-icon-btn" title="Edit Resource" onclick="startEditResource('${item.id}')">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
              </button>
              <button class="res-icon-btn btn-delete" title="Delete Resource" onclick="deleteResource('${item.id}')">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
              </button>
            </div>
          </td>
        </tr>
      `).join('');
    }
  }

  // Update Pagination Info
  if (paginationInfo) {
    paginationInfo.textContent = totalItems === 0
      ? 'Showing 0 resources'
      : `Showing ${startIndex + 1}-${endIndex} of ${totalItems} resources`;
  }

  // Update Pagination Pages
  if (paginationPages) {
    let pagesHtml = '';
    for (let i = 1; i <= totalPages; i++) {
      pagesHtml += `<button class="res-pag-btn ${i === currentPage ? 'active' : ''}" onclick="goToPage(${i})">${i}</button>`;
    }
    paginationPages.innerHTML = pagesHtml;
  }

  if (prevPageBtn) prevPageBtn.disabled = currentPage <= 1;
  if (nextPageBtn) nextPageBtn.disabled = currentPage >= totalPages;
}

window.goToPage = function(page) {
  currentPage = page;
  renderTable();
};

window.viewResource = function(id) {
  const item = resources.find(r => r.id === id);
  if (!item) return;
  alert(`Resource Details:\n\nName: ${item.name} (${item.id})\nCategory: ${item.category}\nAvailability: ${item.available} of ${item.total} ${item.unit || 'Pieces'}\nStatus: ${item.status}\nAssigned Event: ${item.assignedEvent || 'None'}\nDescription: ${item.description || 'None'}`);
};

window.startEditResource = function(id) {
  const item = resources.find(r => r.id === id);
  if (!item) return;
  editingResourceId = id;
  if (resFormHeader) resFormHeader.textContent = `Edit Resource (${id})`;
  if (resFormSaveBtn) resFormSaveBtn.textContent = 'Update Resource';

  document.getElementById('resName').value = item.name;
  document.getElementById('resCategory').value = item.category;
  document.getElementById('resQuantity').value = item.total;
  document.getElementById('resUnit').value = item.unit || 'Pieces';
  document.getElementById('resStatus').value = item.status;
  document.getElementById('resDescription').value = item.description || '';
  if (descCounter) descCounter.textContent = `${(item.description || '').length}/500`;

  resSidePanel?.scrollIntoView({ behavior: 'smooth' });
};

window.deleteResource = async function(id) {
  const item = resources.find(r => r.id === id);
  if (!item) return;
  if (!confirm(`Are you sure you want to delete resource "${item.name}" (${id})?`)) return;

  try {
    const res = await fetch(`/api/resources/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (res.ok && data.success) {
      await loadResourcesFromBackend();
    } else {
      alert(data.error || 'Failed to delete resource');
    }
  } catch (err) {
    alert('Error deleting resource: ' + err.message);
  }
};

// ── EVENT LISTENERS ──────────────────────────
if (searchInput) searchInput.addEventListener('input', () => { currentPage = 1; renderTable(); });
if (categoryFilter) categoryFilter.addEventListener('change', () => { currentPage = 1; renderTable(); });
if (statusFilter) statusFilter.addEventListener('change', () => { currentPage = 1; renderTable(); });
if (eventsFilter) eventsFilter.addEventListener('change', () => { currentPage = 1; renderTable(); });
if (perPageSelect) perPageSelect.addEventListener('change', (e) => {
  perPage = parseInt(e.target.value, 10);
  currentPage = 1;
  renderTable();
});

if (prevPageBtn) {
  prevPageBtn.addEventListener('click', () => {
    if (currentPage > 1) {
      currentPage--;
      renderTable();
    }
  });
}

if (nextPageBtn) {
  nextPageBtn.addEventListener('click', () => {
    const totalPages = Math.ceil(getFilteredResources().length / perPage);
    if (currentPage < totalPages) {
      currentPage++;
      renderTable();
    }
  });
}

if (selectAllCheckbox) {
  selectAllCheckbox.addEventListener('change', (e) => {
    const checked = e.target.checked;
    document.querySelectorAll('.row-select-checkbox').forEach(cb => cb.checked = checked);
  });
}

// Textarea counter
if (descTextarea && descCounter) {
  descTextarea.addEventListener('input', () => {
    descCounter.textContent = `${descTextarea.value.length}/500`;
  });
}

// Image file upload handling
let currentUploadedResImage = null;

const resUploadZone = document.getElementById('resUploadZone');
const resImageInput = document.getElementById('resImageInput');
const resImagePreviewContainer = document.getElementById('resImagePreviewContainer');
const resImagePreview = document.getElementById('resImagePreview');
const removeResImageBtn = document.getElementById('removeResImageBtn');

if (resUploadZone && resImageInput) {
  resUploadZone.addEventListener('click', () => {
    resImageInput.click();
  });

  resImageInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        alert('File size exceeds 5MB limit. Please choose a smaller image.');
        resImageInput.value = '';
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        currentUploadedResImage = event.target.result;
        if (resImagePreview) resImagePreview.src = currentUploadedResImage;
        if (resImagePreviewContainer) resImagePreviewContainer.style.display = 'block';
        if (resUploadZone) resUploadZone.style.display = 'none';
      };
      reader.readAsDataURL(file);
    }
  });
}

if (removeResImageBtn) {
  removeResImageBtn.addEventListener('click', () => {
    currentUploadedResImage = null;
    if (resImageInput) resImageInput.value = '';
    if (resImagePreview) resImagePreview.src = '';
    if (resImagePreviewContainer) resImagePreviewContainer.style.display = 'none';
    if (resUploadZone) resUploadZone.style.display = 'flex';
  });
}

function resetResourceForm() {
  editingResourceId = null;
  currentUploadedResImage = null;
  addResourceForm?.reset();
  if (resImageInput) resImageInput.value = '';
  if (resImagePreview) resImagePreview.src = '';
  if (resImagePreviewContainer) resImagePreviewContainer.style.display = 'none';
  if (resUploadZone) resUploadZone.style.display = 'flex';
  if (resFormHeader) resFormHeader.textContent = 'Add New Resource';
  if (resFormSaveBtn) resFormSaveBtn.textContent = 'Save Resource';
  if (descCounter) descCounter.textContent = '0/500';
}

if (openAddResBtn) {
  openAddResBtn.addEventListener('click', () => {
    resetResourceForm();
    resSidePanel?.scrollIntoView({ behavior: 'smooth' });
    document.getElementById('resName')?.focus();
  });
}

if (closePanelBtn) {
  closePanelBtn.addEventListener('click', () => {
    if (confirm('Discard changes and close form?')) {
      resetResourceForm();
    }
  });
}

if (cancelPanelBtn) {
  cancelPanelBtn.addEventListener('click', () => {
    resetResourceForm();
  });
}

// Add/Edit Resource Form submission
if (addResourceForm) {
  addResourceForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('resName')?.value.trim();
    const category = document.getElementById('resCategory')?.value;
    const quantity = parseInt(document.getElementById('resQuantity')?.value, 10) || 1;
    const unit = document.getElementById('resUnit')?.value || 'Pieces';
    const status = document.getElementById('resStatus')?.value || 'Available';
    const description = document.getElementById('resDescription')?.value.trim();

    if (!name || !category) {
      alert('Please fill out all required fields.');
      return;
    }

    const imageMap = {
      'Audio Visual': 'assets/resources/projector.jpg',
      'Furniture': 'assets/resources/chairs.jpg',
      'Stage': 'assets/resources/stagesetup.jpg',
      'Electrical': 'assets/resources/generator.jpg',
      'Staff': 'assets/resources/eventstaff.jpg'
    };

    const finalImage = currentUploadedResImage || imageMap[category] || 'assets/resources/projector.jpg';

    const payload = {
      name,
      category,
      total_quantity: quantity,
      unit,
      status,
      description,
      image_url: finalImage
    };

    try {
      let res;
      if (editingResourceId) {
        res = await fetch(`/api/resources/${editingResourceId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      } else {
        res = await fetch('/api/resources', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      }

      const result = await res.json();
      if (res.ok && result.success) {
        resetResourceForm();
        await loadResourcesFromBackend();
        alert(editingResourceId ? 'Resource updated successfully!' : `Resource "${name}" added successfully!`);
      } else {
        alert(result.error || 'Failed to save resource');
      }
    } catch (err) {
      alert('Error communicating with backend: ' + err.message);
    }
  });
}

// Initial Load from Backend
loadResourcesFromBackend();
