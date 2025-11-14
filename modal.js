// modal.js

export class ModalHandler {
    constructor(renderer, geometry, config) {
        this.renderer = renderer;
        this.geometry = geometry;
        this.config = config;
        this.assetMap = new Map();
        this.currentModalHex = null;
        
        // Modal styling config (with defaults)
        this.modalConfig = {
            overlayColor: 'rgba(0, 0, 0, 0.7)',
            cornerRadius: 16,
            borderWidth: 3,
            borderColor: '#333',
            gradientOverlay: 'linear-gradient(135deg, rgba(255,255,255,0.1) 0%, rgba(255,255,255,0) 100%)',
            titleColor: '#f0f2f5'
        };
    }

    async initialize() {
        await this.loadAssetMap();
        this.createModalElement();
        this.setupEventListeners();
    }

    /**
     * Loads the asset map CSV file
     */
    async loadAssetMap() {
        try {
            const response = await fetch('AssetMap/map.csv');
            const text = await response.text();
            
            const lines = text.trim().split('\n');
            // Skip header row
            for (let i = 1; i < lines.length; i++) {
                const line = lines[i].trim();
                if (!line) continue;
                
                const [hexIndex, file] = line.split(',').map(s => s.trim());
                if (hexIndex && file) {
                    this.assetMap.set(parseInt(hexIndex), file);
                }
            }
            
            console.log('Asset map loaded:', this.assetMap.size, 'entries');
        } catch (error) {
            console.warn('Could not load asset map:', error);
        }
    }

    /**
     * Creates the modal DOM structure
     */
    createModalElement() {
        const modal = document.createElement('div');
        modal.id = 'hex-modal';
        modal.className = 'hex-modal';
        
        modal.innerHTML = `
            <div class="hex-modal-overlay"></div>
            <div class="hex-modal-content">
                <button class="hex-modal-close">×</button>
                <div class="hex-modal-image-container">
                    <img class="hex-modal-image" alt="Content" />
                </div>
                <div class="hex-modal-text">
                    <h2 class="hex-modal-title"></h2>
                    <div class="hex-modal-description"></div>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        this.modalElement = modal;
        this.updateModalStyles();
    }

    /**
     * Updates modal styles based on config
     */
    updateModalStyles() {
        const content = this.modalElement.querySelector('.hex-modal-content');
        const overlay = this.modalElement.querySelector('.hex-modal-overlay');
        const imageContainer = this.modalElement.querySelector('.hex-modal-image-container');
        const title = this.modalElement.querySelector('.hex-modal-title');
        
        if (overlay) {
            overlay.style.backgroundColor = this.modalConfig.overlayColor;
        }
        
        if (content) {
            content.style.borderRadius = `${this.modalConfig.cornerRadius}px`;
            content.style.border = `${this.modalConfig.borderWidth}px solid ${this.modalConfig.borderColor}`;
        }
        
        if (imageContainer) {
            imageContainer.style.borderRadius = `${this.modalConfig.cornerRadius}px`;
            imageContainer.style.background = this.modalConfig.gradientOverlay;
        }
        
        if (title) {
            title.style.color = this.modalConfig.titleColor;
        }
    }

    /**
     * Sets up event listeners for modal interactions
     */
    setupEventListeners() {
        const closeBtn = this.modalElement.querySelector('.hex-modal-close');
        const overlay = this.modalElement.querySelector('.hex-modal-overlay');
        
        closeBtn.addEventListener('click', () => this.closeModal());
        overlay.addEventListener('click', () => this.closeModal());
        
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.modalElement.classList.contains('active')) {
                this.closeModal();
            }
        });
    }

    /**
     * Opens modal for a specific hex element
     */
    async openModal(hexElement) {
        const q = parseInt(hexElement.dataset.q);
        const r = parseInt(hexElement.dataset.r);
        const spiralNum = this.geometry.generateSpiralNumber(q, r);
        
        const mdFile = this.assetMap.get(spiralNum);
        
        // Default content in case asset is missing or fails
        let thumb = null;
        let main = null;
        let title = `Hex ${spiralNum} - No Content Mapped`;
        let description = 'This hexagon does not have a mapped asset file in AssetMap/map.csv.';
        
        if (mdFile) {
            try {
                const response = await fetch(`AssetMap/${mdFile}`);
                const text = await response.text();
                
                const parsedContent = this.parseMdFile(text);
                thumb = parsedContent.thumb;
                main = parsedContent.main;
                title = parsedContent.title;
                description = parsedContent.description;
                
            } catch (error) {
                console.error('Error loading content:', error);
                title = `Hex ${spiralNum} - Loading Error`;
                description = `Failed to load asset file: ${mdFile}. Check the console for network errors.`;
            }
        } else {
            console.log('No content mapped for hex', spiralNum);
        }

        const modal = this.modalElement;
        const imageElement = modal.querySelector('.hex-modal-image');
        const titleElement = modal.querySelector('.hex-modal-title');
        const descElement = modal.querySelector('.hex-modal-description');
        
        // Use main image for modal, fallback to thumb, or set empty
        imageElement.src = main ? `AssetMap/${main}` : (thumb ? `AssetMap/${thumb}` : '');
        imageElement.alt = imageElement.src ? "Content Image" : ""; 
        
        titleElement.textContent = title;
        descElement.innerHTML = description;
        
        this.currentModalHex = spiralNum;
        
        // Ensure modal is visible before triggering animation
        modal.style.visibility = 'visible';

        // Trigger animation
        requestAnimationFrame(() => {
            modal.classList.add('active');
        });
    }

    /**
     * Closes the modal
     */
    closeModal() {
        this.modalElement.classList.remove('active');
        // Hide modal after transition
        setTimeout(() => {
            this.modalElement.style.visibility = 'hidden'; 
            this.currentModalHex = null;
        }, 300);
    }

    /**
     * Parses markdown file to extract metadata and content
     */
    parseMdFile(text) {
        const lines = text.split('\n');
        let thumb = null;
        let main = null;
        let title = '';
        let description = '';
        let inContent = false;
        
        for (const line of lines) {
            if (line.startsWith('<link rel="thumb"')) {
                const match = line.match(/href="([^"]+)"/);
                if (match) thumb = match[1];
            } else if (line.startsWith('<link rel="main"')) {
                const match = line.match(/href="([^"]+)"/);
                if (match) main = match[1];
            } else if (line.startsWith('# ')) {
                title = line.substring(2).trim();
                inContent = true;
            } else if (inContent && line.trim()) {
                description += line + '\n';
            }
        }
        
        return { thumb, main, title, description: description.trim() };
    }

    /**
     * FIXED: Gets thumbnail URL AND title for a hex spiral number
     * Returns an object with both thumbUrl and title
     */
    async getThumbnailForHex(spiralNum) {
        const mdFile = this.assetMap.get(spiralNum);
        if (!mdFile) return null;
        
        try {
            const response = await fetch(`AssetMap/${mdFile}`);
            const text = await response.text();
            const { thumb, title } = this.parseMdFile(text);
            
            // Return both thumbnail URL and title
            return thumb ? { 
                thumbUrl: `AssetMap/${thumb}`,
                title: title || `Hex ${spiralNum}`
            } : null;
        } catch (error) {
            console.warn('Error loading thumbnail:', error);
            return null;
        }
    }
}
