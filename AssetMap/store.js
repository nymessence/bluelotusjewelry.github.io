// Store data
let items = [];
let selectedItem = null;
let currentImageIndex = 0;

// DOM elements
const itemsGrid = document.getElementById('itemsGrid');
const categorySelect = document.getElementById('categorySelect');
const modalOverlay = document.getElementById('modalOverlay');
const modalContent = document.getElementById('modalContent');
const closeBtn = document.getElementById('closeBtn');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');

// Function to add items
function addItem(imageLinks, itemName, itemDescription, itemCategory, itemPrice) {
    const newItem = {
        id: Date.now() + Math.random(),
        imageLinks,
        itemName,
        itemDescription,
        itemCategory,
        itemPrice
    };
    items.push(newItem);
    updateCategories();
    renderItems();
}

// Update categories dropdown
function updateCategories() {
    const categories = ['All Items', ...new Set(items.map(item => item.itemCategory))];
    categorySelect.innerHTML = categories.map(cat => 
        `<option value="${cat}">${cat}</option>`
    ).join('');
}

// Render items grid
function renderItems() {
    const selectedCategory = categorySelect.value;
    const filteredItems = selectedCategory === 'All Items' 
        ? items 
        : items.filter(item => item.itemCategory === selectedCategory);
    
    itemsGrid.innerHTML = filteredItems.map(item => `
        <div class="item-card" onclick="openModal(${item.id})">
            <div class="item-image">
                <img src="${item.imageLinks[0]}" alt="${item.itemName}">
            </div>
            <div class="item-info">
                <div class="item-name">${item.itemName}</div>
                <div class="item-price">$${item.itemPrice.toFixed(2)}</div>
            </div>
        </div>
    `).join('');
}

// Open modal
function openModal(itemId) {
    selectedItem = items.find(item => item.id === itemId);
    currentImageIndex = 0;
    
    document.getElementById('modalTitle').textContent = selectedItem.itemName;
    document.getElementById('modalCategory').textContent = selectedItem.itemCategory;
    document.getElementById('modalDescription').textContent = selectedItem.itemDescription;
    document.getElementById('modalPrice').textContent = `$${selectedItem.itemPrice.toFixed(2)}`;
    
    updateModalImage();
    modalOverlay.classList.add('active');
    document.body.style.overflow = 'hidden';
}

// Close modal
function closeModal() {
    modalOverlay.classList.remove('active');
    document.body.style.overflow = '';
    selectedItem = null;
}

// Update modal image
function updateModalImage() {
    if (!selectedItem) return;
    
    const modalImage = document.getElementById('modalImage');
    const imageCounter = document.getElementById('imageCounter');
    
    modalImage.src = selectedItem.imageLinks[currentImageIndex];
    
    if (selectedItem.imageLinks.length > 1) {
        imageCounter.textContent = `${currentImageIndex + 1} / ${selectedItem.imageLinks.length}`;
        imageCounter.style.display = 'block';
        prevBtn.style.display = 'flex';
        nextBtn.style.display = 'flex';
        
        prevBtn.disabled = currentImageIndex === 0;
        nextBtn.disabled = currentImageIndex === selectedItem.imageLinks.length - 1;
    } else {
        imageCounter.style.display = 'none';
        prevBtn.style.display = 'none';
        nextBtn.style.display = 'none';
    }
}

// Navigation functions
function nextImage() {
    if (selectedItem && currentImageIndex < selectedItem.imageLinks.length - 1) {
        currentImageIndex++;
        updateModalImage();
    }
}

function prevImage() {
    if (currentImageIndex > 0) {
        currentImageIndex--;
        updateModalImage();
    }
}

// Event listeners
closeBtn.addEventListener('click', closeModal);
modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) {
        closeModal();
    }
});
modalContent.addEventListener('click', (e) => {
    e.stopPropagation();
});
prevBtn.addEventListener('click', prevImage);
nextBtn.addEventListener('click', nextImage);
categorySelect.addEventListener('change', renderItems);

// Initialize with test items
const testImage = "https://avatars.charhub.io/avatars/nymya_field/shira-aea70d60ed25/chara_card_v2.png";

for (let i = 1; i <= 8; i++) {
    addItem(
        [testImage, testImage, testImage],
        `Item ${i}`,
        `This is the listing description for item ${i}`,
        i % 2 === 0 ? "Main Category" : "Secondary Category",
        99.99
    );
}
