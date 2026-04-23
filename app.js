// --- 1. CONFIG & DATA ---
const BATCH_SIZE = 20; // Number of items to render per chunk
const STORAGE_KEY = 'driver_app_data_v2';

function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.customers));
}

// Store state in memory
let state = {
    customers: [],
    filteredCustomers: [],
    currentFilter: 'pending', // 'pending' | 'completed'
    searchQuery: '',
    renderCount: 0 // How many have been rendered so far
};

// Generates 2000 random customers to simulate large database
// Removed mock data at user request

// --- 2. DOM ELEMENTS ---
const elements = {
    list: document.getElementById('customer-list'),
    searchInput: document.getElementById('search-input'),
    clearSearch: document.getElementById('clear-search'),
    tabs: document.querySelectorAll('.tab'),
    statsCounter: document.getElementById('stats-counter'),
    loader: document.getElementById('loader')
};

// --- 3. RENDERING ENGINE (Chunked for Performance) ---

// Create a single card DOM element
function createCard(customer) {
    const div = document.createElement('div');
    div.className = `card ${customer.status === 'completed' ? 'completed' : ''}`;
    div.dataset.id = customer.id;

    // Status icon toggle
    const statusIcon = customer.status === 'completed' ? 'check_circle' : 'radio_button_unchecked';
    const statusText = customer.status === 'completed' ? 'Done' : 'Pending';

    div.innerHTML = `
        <div class="card-header">
            <div class="shop-info" onclick="openNav('${customer.postalCode}')" title="Click to Navigate">
                <h2 class="shop-name">${customer.name}</h2>
                <div class="postal-code">
                    <span class="material-icons-round postal-icon">location_on</span>
                    Singapore ${customer.postalCode}
                </div>
            </div>
            <div class="status-badge" onclick="toggleStatus(${customer.id})">
                <span class="material-icons-round">${statusIcon}</span>
                ${statusText}
            </div>
        </div>
        <div class="actions">
            <button class="btn btn-nav" onclick="openNav('${customer.postalCode}')">
                <span class="material-icons-round">navigation</span> Navigate
            </button>
            <button class="btn btn-call" onclick="openCall('${customer.phone}')">
                <span class="material-icons-round">call</span> Call
            </button>
            <button class="btn btn-whatsapp" onclick="openWhatsApp('${customer.phone}')">
                <span class="material-icons-round">chat</span> Chat
            </button>
        </div>
    `;
    return div;
}

// Function to render the next batch of items
function renderMore() {
    const toRender = state.filteredCustomers.slice(state.renderCount, state.renderCount + BATCH_SIZE);
    
    // Document fragment for better DOM insertion performance
    const fragment = document.createDocumentFragment();
    toRender.forEach(customer => {
        fragment.appendChild(createCard(customer));
    });
    
    elements.list.appendChild(fragment);
    state.renderCount += toRender.length;

    // Toggle loader visibility or empty states
    if (state.renderCount >= state.filteredCustomers.length) {
        elements.loader.classList.add('hidden');
        if (state.filteredCustomers.length === 0) {
            elements.list.innerHTML = `
                <div class="empty-state">
                    <span class="material-icons-round">inbox</span>
                    <p>No customers found.</p>
                </div>
            `;
        }
    } else {
        elements.loader.classList.remove('hidden');
    }
}

// Reset rendering fully (used when filtering or searching)
function renderList() {
    elements.list.innerHTML = '';
    state.renderCount = 0;
    
    // Update stats
    const pendingCount = state.customers.filter(c => c.status === 'pending').length;
    elements.statsCounter.textContent = `${pendingCount} pending`;
    
    window.scrollTo(0, 0); // Scroll to top instantly
    renderMore();
}

// Apply current filters to data array
function applyFilters() {
    const query = state.searchQuery.toLowerCase().trim();
    
    state.filteredCustomers = state.customers.filter(c => {
        const matchesStatus = c.status === state.currentFilter;
        let matchesSearch = true;
        if (query) {
            matchesSearch = c.name.toLowerCase().includes(query) || c.postalCode.includes(query);
        }
        return matchesStatus && matchesSearch;
    });
    
    renderList();
}

// --- 4. INTERSECTION OBSERVER FOR INFINITE SCROLL ---
const observer = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting && state.renderCount < state.filteredCustomers.length) {
        // Render more items seamlessly when loader becomes visible
        renderMore();
    }
}, { rootMargin: '200px' }); // Trigger 200px before the loader appears

observer.observe(elements.loader);


// --- 5. GLOBAL ACTION HANDLERS ---
window.toggleStatus = (id) => {
    const customer = state.customers.find(c => c.id === id);
    if (!customer) return;

    if (customer.status === 'pending') {
        // Confirmation sweet alert for smooth native feel
        Swal.fire({
            title: 'Mark completed?',
            text: `Have you finished delivery for ${customer.name}?`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#23B574',
            cancelButtonColor: '#333',
            confirmButtonText: 'Yes, mark done',
            background: '#1F1F1F',
            color: '#FFF'
        }).then((result) => {
            if (result.isConfirmed) {
                customer.status = 'completed';
                saveData();
                applyFilters(); // Re-render visually moves it to the other tab
                Swal.fire({
                    title: 'Completed!',
                    text: 'Customer has been marked as visited.',
                    icon: 'success',
                    timer: 1500,
                    showConfirmButton: false,
                    background: '#1F1F1F',
                    color: '#FFF'
                });
            }
        });
    } else {
        customer.status = 'pending';
        saveData();
        applyFilters();
    }
};

window.openNav = (postal) => {
    // Navigates directly to Google Maps
    window.open(`https://www.google.com/maps/dir/?api=1&destination=Singapore+${postal}`, '_blank');
};

window.openCall = (phone) => {
    window.location.href = `tel:+65${phone}`;
};

window.openWhatsApp = (phone) => {
    window.open(`https://wa.me/65${phone}`, '_blank');
};


// --- 6. EVENT LISTENERS ---

// Import CSV
const uploadBtn = document.getElementById('upload-csv-btn');
const fileInput = document.getElementById('csv-file-input');

uploadBtn.addEventListener('click', () => {
    fileInput.click();
});

fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    Swal.fire({
        title: 'Importing Database...',
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading(),
        background: '#1F1F1F',
        color: '#FFF'
    });

    const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');

    if (isExcel) {
        const reader = new FileReader();
        reader.onload = function(evt) {
            try {
                const data = evt.target.result;
                const workbook = XLSX.read(data, { type: 'binary' });
                
                // Get first sheet
                const firstSheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[firstSheetName];
                
                // Convert to JSON
                const jsonData = XLSX.utils.sheet_to_json(worksheet);
                processImportedData(jsonData);
            } catch (err) {
                showImportError(err);
            }
        };
        reader.onerror = function(err) { showImportError(err); };
        reader.readAsBinaryString(file);
    } else {
        // Use PapaParse for CSV
        Papa.parse(file, {
            header: true,
            skipEmptyLines: true,
            complete: (results) => {
                processImportedData(results.data);
            },
            error: (err) => {
                showImportError(err);
            }
        });
    }
});

function processImportedData(data) {
    if (!data || data.length === 0) {
        Swal.fire({ title: 'Empty File', text: 'No rows were found.', icon: 'error', background: '#1F1F1F', color: '#FFF' });
        fileInput.value = '';
        return;
    }

    const newCustomers = data.map((row, index) => {
        const rowKeys = Object.keys(row);
        
        const findVal = (possibleMatches) => {
            const key = rowKeys.find(k => {
                const normalized = k.toLowerCase().replace(/[^a-z0-9]/g, '');
                return possibleMatches.includes(normalized);
            });
            return key ? row[key] : undefined;
        };

        // 1. Try to find by Header Names
        let name = findVal(['name', 'customername', 'customer', 'shop', 'shopname', 'company', 'merchant', 'title', 'description', 'desc', 'desctiption']);
        let postal = findVal(['postalcode', 'postal', 'zip', 'zipcode', 'postcode']);
        let phone = findVal(['phone', 'contact', 'phonenumber', 'mobile', 'tel', 'whatsapp']);
        let address = findVal(['address', 'location', 'delivery', 'destination']);

        const rowValues = Object.values(row).map(v => String(v).trim());

        // 2. Deep Value Sniffing (If headers were totally unreadable)
        
        // Extract 6-digit Singapore Postal Code
        if (!postal) {
            if (address) {
                // If they have an 'Address' column, extract the 6 digit postal from it
                const match = String(address).match(/\b\d{6}\b/);
                if (match) postal = match[0];
            } else {
                // Otherwise, scan ALL columns for a 6 digit number
                const scanMatch = rowValues.find(v => /\b\d{6}\b/.test(v));
                if (scanMatch) postal = scanMatch.match(/\b\d{6}\b/)[0];
            }
        }

        // Extract 8-digit Singapore Phone
        if (!phone) {
            const scanMatch = rowValues.find(v => /\b[689]\d{7}\b/.test(v));
            if (scanMatch) phone = scanMatch.match(/\b[689]\d{7}\b/)[0];
        }

        // Guess Name
        if (!name) {
            // Find the LONGEST text column that isn't the address/phone/postal and isn't a number.
            // This prevents it from accidentally selecting short IDs like "C016".
            let longest = "";
            rowValues.forEach(v => {
                const strVal = String(v).trim();
                // If it's not a number and it's longer than what we currently have
                if (strVal !== postal && strVal !== phone && strVal !== address && isNaN(strVal)) {
                    if (strVal.length > longest.length) {
                        longest = strVal;
                    }
                }
            });
            if (longest.length >= 3) {
                name = longest;
            }
        }

        name = name || `Imported Shop ${index+1}`;
        postal = postal || '';
        phone = phone || '';

        return {
            id: Date.now() + index,
            name: String(name).trim(),
            postalCode: String(postal).trim(),
            phone: String(phone).trim(),
            status: 'pending'
        };
    });
    
    state.customers = newCustomers;
    saveData();
    
    // Reset filters to show the new pending items
    elements.tabs.forEach(t => t.classList.remove('active'));
    elements.tabs[0].classList.add('active');
    state.currentFilter = 'pending';
    elements.searchInput.value = '';
    state.searchQuery = '';
    elements.clearSearch.classList.add('hidden');
    
    applyFilters();
    
    Swal.fire({
        title: 'Data Imported!',
        text: `Successfully imported ${newCustomers.length} customers.`,
        icon: 'success',
        timer: 2000,
        showConfirmButton: false,
        background: '#1F1F1F',
        color: '#FFF'
    });
    
    fileInput.value = ''; // reset 
}

function showImportError(err) {
    Swal.fire({
        title: 'Import Failed',
        text: 'Could not read the file. Please ensure it is a valid Excel or CSV file.',
        icon: 'error',
        background: '#1F1F1F',
        color: '#FFF'
    });
    fileInput.value = '';
}

// Search
elements.searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    
    if (state.searchQuery) {
        elements.clearSearch.classList.remove('hidden');
    } else {
        elements.clearSearch.classList.add('hidden');
    }
    
    applyFilters();
});

elements.clearSearch.addEventListener('click', () => {
    elements.searchInput.value = '';
    state.searchQuery = '';
    elements.clearSearch.classList.add('hidden');
    applyFilters();
});

// Tabs
elements.tabs.forEach(tab => {
    tab.addEventListener('click', (e) => {
        elements.tabs.forEach(t => t.classList.remove('active'));
        e.target.classList.add('active');
        
        state.currentFilter = e.target.dataset.filter;
        applyFilters();
    });
});


// --- 7. INITIALIZE ---
function init() {
    const savedData = localStorage.getItem(STORAGE_KEY);
    
    if (savedData) {
        // Load the actual user's database from the device
        state.customers = JSON.parse(savedData);
        console.log("Loaded actual database from device local storage.");
    } else {
        // Start completely empty so user can insert their own data
        console.log("No data found. Starting fresh.");
        state.customers = [];
    }
    
    // 2. Render initial list
    applyFilters();
}

// Boot up
init();
