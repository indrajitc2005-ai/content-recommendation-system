// ========================================
// Content Recommendation System - Main App
// ========================================

// ========================================
// State Management
// ========================================
const state = {
    selectedCategories: [],
    selectedType: 'all',
    selectedMood: 'all',
    likedContent: [],
    dislikedContent: [],
    viewHistory: [],
    currentSort: 'relevance'
};

// Available categories extracted from content
const categories = [
    'Technology', 'Science', 'Business', 'Health',
    'Entertainment', 'Finance', 'Lifestyle', 'Productivity',
    'Food', 'Travel', 'Environment', 'Education'
];

// ========================================
// DOM Elements
// ========================================
const elements = {
    categoryGrid: document.getElementById('categoryGrid'),
    typeFilters: document.getElementById('typeFilters'),
    moodSelector: document.getElementById('moodSelector'),
    recommendationsGrid: document.getElementById('recommendationsGrid'),
    historyList: document.getElementById('historyList'),
    likedGrid: document.getElementById('likedGrid'),
    likedSection: document.getElementById('likedSection'),
    loadingState: document.getElementById('loadingState'),
    emptyState: document.getElementById('emptyState'),
    matchCount: document.getElementById('matchCount'),
    sortSelect: document.getElementById('sortSelect'),
    clearHistory: document.getElementById('clearHistory'),
    modalOverlay: document.getElementById('modalOverlay'),
    modalClose: document.getElementById('modalClose'),
    toast: document.getElementById('toast')
};

// ========================================
// Initialize App
// ========================================
function init() {
    loadFromLocalStorage();
    renderCategories();
    setupEventListeners();
    updateRecommendations();
    updateHistory();
    updateLikedSection();
}

// ========================================
// Local Storage
// ========================================
function loadFromLocalStorage() {
    try {
        const saved = localStorage.getItem('smartRecommenderState');
        if (saved) {
            const parsed = JSON.parse(saved);
            state.selectedCategories = parsed.selectedCategories || [];
            state.likedContent = parsed.likedContent || [];
            state.dislikedContent = parsed.dislikedContent || [];
            state.viewHistory = parsed.viewHistory || [];
        }
    } catch (e) {
        console.log('Could not load from localStorage');
    }
}

function saveToLocalStorage() {
    try {
        localStorage.setItem('smartRecommenderState', JSON.stringify({
            selectedCategories: state.selectedCategories,
            likedContent: state.likedContent,
            dislikedContent: state.dislikedContent,
            viewHistory: state.viewHistory
        }));
    } catch (e) {
        console.log('Could not save to localStorage');
    }
}

// ========================================
// Render Categories
// ========================================
function renderCategories() {
    elements.categoryGrid.innerHTML = categories.map(category => `
    <button class="category-btn ${state.selectedCategories.includes(category) ? 'active' : ''}" 
            data-category="${category}">
      ${category}
    </button>
  `).join('');

    // Add click listeners
    elements.categoryGrid.querySelectorAll('.category-btn').forEach(btn => {
        btn.addEventListener('click', () => toggleCategory(btn.dataset.category));
    });
}

// ========================================
// Toggle Category Selection
// ========================================
function toggleCategory(category) {
    const index = state.selectedCategories.indexOf(category);
    if (index > -1) {
        state.selectedCategories.splice(index, 1);
    } else {
        state.selectedCategories.push(category);
    }

    renderCategories();
    updateRecommendations();
    saveToLocalStorage();
}

// ========================================
// Setup Event Listeners
// ========================================
function setupEventListeners() {
    // Type filter buttons
    elements.typeFilters.querySelectorAll('.type-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            elements.typeFilters.querySelectorAll('.type-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            state.selectedType = btn.dataset.type;
            updateRecommendations();
        });
    });

    // Mood selector buttons
    elements.moodSelector.querySelectorAll('.mood-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            elements.moodSelector.querySelectorAll('.mood-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            state.selectedMood = btn.dataset.mood;
            updateRecommendations();
        });
    });

    // Sort select
    elements.sortSelect.addEventListener('change', (e) => {
        state.currentSort = e.target.value;
        updateRecommendations();
    });

    // Clear history button
    elements.clearHistory.addEventListener('click', () => {
        state.viewHistory = [];
        updateHistory();
        saveToLocalStorage();
        showToast('History cleared', 'success');
    });

    // Modal close
    elements.modalClose.addEventListener('click', closeModal);
    elements.modalOverlay.addEventListener('click', (e) => {
        if (e.target === elements.modalOverlay) closeModal();
    });

    // Keyboard escape to close modal
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeModal();
    });
}

// ========================================
// Recommendation Algorithm
// ========================================
function calculateSimilarityScore(content) {
    let score = 0;

    // Category match (weight: 4)
    if (state.selectedCategories.includes(content.category)) {
        score += 4;
    }

    // Build user tag profile from selected categories and liked content
    const userTags = new Set();
    state.likedContent.forEach(id => {
        const likedItem = contentDatabase.find(c => c.id === id);
        if (likedItem) {
            likedItem.tags.forEach(tag => userTags.add(tag.toLowerCase()));
        }
    });

    // Tag overlap (weight: 2 per tag)
    const tagOverlap = content.tags.filter(t =>
        userTags.has(t.toLowerCase())
    ).length;
    score += tagOverlap * 2;

    // Mood match (weight: 3)
    if (state.selectedMood !== 'all' && content.mood === state.selectedMood) {
        score += 3;
    }

    // Type preference boost (weight: 1)
    if (state.selectedType !== 'all' && content.type === state.selectedType) {
        score += 1;
    }

    // Rating boost (weight: 0.5 per rating point)
    score += content.rating * 0.5;

    // Liked content category boost
    state.likedContent.forEach(id => {
        const likedItem = contentDatabase.find(c => c.id === id);
        if (likedItem && likedItem.category === content.category) {
            score += 1.5;
        }
    });

    // Penalty for disliked content's category
    state.dislikedContent.forEach(id => {
        const dislikedItem = contentDatabase.find(c => c.id === id);
        if (dislikedItem && dislikedItem.category === content.category) {
            score -= 2;
        }
    });

    return Math.max(0, score);
}

function getRecommendations() {
    // Filter out disliked content
    let filtered = contentDatabase.filter(c => !state.dislikedContent.includes(c.id));

    // Apply type filter
    if (state.selectedType !== 'all') {
        filtered = filtered.filter(c => c.type === state.selectedType);
    }

    // Apply mood filter
    if (state.selectedMood !== 'all') {
        filtered = filtered.filter(c => c.mood === state.selectedMood);
    }

    // Calculate scores
    const scored = filtered.map(content => ({
        ...content,
        score: calculateSimilarityScore(content)
    }));

    // Sort based on current sort option
    switch (state.currentSort) {
        case 'rating':
            scored.sort((a, b) => b.rating - a.rating);
            break;
        case 'duration':
            scored.sort((a, b) => {
                const getDuration = (d) => {
                    const num = parseFloat(d);
                    return isNaN(num) ? 0 : num;
                };
                return getDuration(a.duration) - getDuration(b.duration);
            });
            break;
        case 'relevance':
        default:
            scored.sort((a, b) => b.score - a.score);
    }

    return scored;
}

// ========================================
// Update Recommendations Display
// ========================================
function updateRecommendations() {
    const recommendations = getRecommendations();

    // Update match count
    elements.matchCount.textContent = recommendations.length;

    // Show/hide empty state
    if (state.selectedCategories.length === 0 && state.selectedMood === 'all' && state.selectedType === 'all') {
        elements.emptyState.classList.remove('hidden');
        elements.recommendationsGrid.innerHTML = '';
        return;
    }

    elements.emptyState.classList.add('hidden');

    // Render content cards
    elements.recommendationsGrid.innerHTML = recommendations.map((content, index) => `
    <div class="content-card" data-id="${content.id}" style="animation-delay: ${index * 0.05}s">
      <div class="card-thumbnail">
        <img src="${content.thumbnail}" alt="${content.title}" loading="lazy" onerror="this.src='https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=400'">
        <span class="card-type-badge ${content.type}">${content.type}</span>
        ${content.score > 0 ? `<span class="card-score">${Math.round(content.score * 10)}% Match</span>` : ''}
        <div class="card-actions">
          <button class="card-action-btn like-btn ${state.likedContent.includes(content.id) ? 'liked' : ''}" data-id="${content.id}" title="Like">
            <svg viewBox="0 0 24 24" fill="${state.likedContent.includes(content.id) ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
            </svg>
          </button>
          <button class="card-action-btn dislike-btn" data-id="${content.id}" title="Not Interested">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"/>
              <line x1="15" y1="9" x2="9" y2="15"/>
              <line x1="9" y1="9" x2="15" y2="15"/>
            </svg>
          </button>
        </div>
      </div>
      <div class="card-body">
        <span class="card-category">${content.category}</span>
        <h4 class="card-title">${content.title}</h4>
        <p class="card-description">${content.description}</p>
        <div class="card-meta">
          <span class="card-duration">${content.duration}</span>
          <span class="card-rating">
            <svg viewBox="0 0 24 24">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
            </svg>
            ${content.rating}
          </span>
        </div>
      </div>
    </div>
  `).join('');

    // Add click listeners to cards
    elements.recommendationsGrid.querySelectorAll('.content-card').forEach(card => {
        card.addEventListener('click', (e) => {
            if (!e.target.closest('.card-action-btn')) {
                openModal(parseInt(card.dataset.id));
            }
        });
    });

    // Add like button listeners
    elements.recommendationsGrid.querySelectorAll('.like-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleLike(parseInt(btn.dataset.id));
        });
    });

    // Add dislike button listeners
    elements.recommendationsGrid.querySelectorAll('.dislike-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            dislikeContent(parseInt(btn.dataset.id));
        });
    });
}

// ========================================
// Like/Dislike Functions
// ========================================
function toggleLike(contentId) {
    const index = state.likedContent.indexOf(contentId);
    if (index > -1) {
        state.likedContent.splice(index, 1);
        showToast('Removed from favorites', 'success');
    } else {
        state.likedContent.push(contentId);
        // Remove from disliked if it was there
        const dislikedIndex = state.dislikedContent.indexOf(contentId);
        if (dislikedIndex > -1) {
            state.dislikedContent.splice(dislikedIndex, 1);
        }
        showToast('Added to favorites ❤️', 'success');
    }

    saveToLocalStorage();
    updateRecommendations();
    updateLikedSection();
}

function dislikeContent(contentId) {
    if (!state.dislikedContent.includes(contentId)) {
        state.dislikedContent.push(contentId);
        // Remove from liked if it was there
        const likedIndex = state.likedContent.indexOf(contentId);
        if (likedIndex > -1) {
            state.likedContent.splice(likedIndex, 1);
        }
        showToast('Removed from recommendations', 'success');
    }

    saveToLocalStorage();
    updateRecommendations();
    updateLikedSection();
}

// ========================================
// History Functions
// ========================================
function addToHistory(contentId) {
    // Remove if already exists to put at the front
    const index = state.viewHistory.indexOf(contentId);
    if (index > -1) {
        state.viewHistory.splice(index, 1);
    }

    // Add to front
    state.viewHistory.unshift(contentId);

    // Keep only last 10 items
    if (state.viewHistory.length > 10) {
        state.viewHistory = state.viewHistory.slice(0, 10);
    }

    saveToLocalStorage();
    updateHistory();
}

function updateHistory() {
    if (state.viewHistory.length === 0) {
        elements.historyList.innerHTML = '<p class="empty-state">No items viewed yet</p>';
        return;
    }

    elements.historyList.innerHTML = state.viewHistory.map(id => {
        const content = contentDatabase.find(c => c.id === id);
        if (!content) return '';

        return `
      <div class="history-item" data-id="${content.id}">
        <img src="${content.thumbnail}" alt="${content.title}" onerror="this.src='https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=400'">
        <div class="history-item-info">
          <span class="history-item-title">${content.title}</span>
          <span class="history-item-type">${content.type}</span>
        </div>
      </div>
    `;
    }).join('');

    // Add click listeners
    elements.historyList.querySelectorAll('.history-item').forEach(item => {
        item.addEventListener('click', () => openModal(parseInt(item.dataset.id)));
    });
}

// ========================================
// Liked Section
// ========================================
function updateLikedSection() {
    if (state.likedContent.length === 0) {
        elements.likedGrid.innerHTML = '<p class="empty-state">Like content to save it here ❤️</p>';
        return;
    }

    elements.likedGrid.innerHTML = state.likedContent.map(id => {
        const content = contentDatabase.find(c => c.id === id);
        if (!content) return '';

        return `
      <div class="liked-item" data-id="${content.id}">
        <img src="${content.thumbnail}" alt="${content.title}" onerror="this.src='https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=400'">
        <div class="liked-item-info">
          <span class="liked-item-title">${content.title}</span>
          <span class="liked-item-type">${content.type}</span>
        </div>
        <button class="liked-item-remove" data-id="${content.id}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18"/>
            <line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
      </div>
    `;
    }).join('');

    // Add click listeners
    elements.likedGrid.querySelectorAll('.liked-item').forEach(item => {
        item.addEventListener('click', (e) => {
            if (!e.target.closest('.liked-item-remove')) {
                openModal(parseInt(item.dataset.id));
            }
        });
    });

    // Remove button listeners
    elements.likedGrid.querySelectorAll('.liked-item-remove').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleLike(parseInt(btn.dataset.id));
        });
    });
}

// ========================================
// Modal Functions
// ========================================
function openModal(contentId) {
    const content = contentDatabase.find(c => c.id === contentId);
    if (!content) return;

    // Add to history
    addToHistory(contentId);

    // Populate modal
    document.getElementById('modalThumbnail').src = content.thumbnail;
    document.getElementById('modalType').textContent = content.type;
    document.getElementById('modalTitle').textContent = content.title;
    document.getElementById('modalDescription').textContent = content.description;
    document.getElementById('modalAuthor').innerHTML = `👤 ${content.author}`;
    document.getElementById('modalDuration').innerHTML = `⏱️ ${content.duration}`;
    document.getElementById('modalRating').innerHTML = `⭐ ${content.rating}`;

    // Tags
    document.getElementById('modalTags').innerHTML = content.tags.map(tag =>
        `<span class="modal-tag">#${tag}</span>`
    ).join('');

    // Like button state
    const likeBtn = document.getElementById('modalLikeBtn');
    const isLiked = state.likedContent.includes(contentId);
    likeBtn.classList.toggle('liked', isLiked);
    likeBtn.innerHTML = `
    <svg viewBox="0 0 24 24" fill="${isLiked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
    </svg>
    <span>${isLiked ? 'Liked' : 'Like'}</span>
  `;

    // Set up button handlers
    likeBtn.onclick = () => {
        toggleLike(contentId);
        openModal(contentId); // Refresh modal state
    };

    document.getElementById('modalDislikeBtn').onclick = () => {
        dislikeContent(contentId);
        closeModal();
    };

    // Show modal
    elements.modalOverlay.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeModal() {
    elements.modalOverlay.classList.remove('active');
    document.body.style.overflow = '';
}

// ========================================
// Toast Notification
// ========================================
function showToast(message, type = 'success') {
    const toast = elements.toast;
    toast.querySelector('.toast-message').textContent = message;
    toast.className = 'toast active ' + type;

    setTimeout(() => {
        toast.classList.remove('active');
    }, 3000);
}

// ========================================
// Start the App
// ========================================
document.addEventListener('DOMContentLoaded', init);
