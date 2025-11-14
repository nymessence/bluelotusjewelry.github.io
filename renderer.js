// renderer.js

export class HexRenderer {
    constructor(gridContainer, geometry, config) {
        this.gridContainer = gridContainer;
        this.geometry = geometry;
        this.config = config;
        
        this.panX = 0;
        this.panY = 0;
        this.zoomLevel = 1.0;
        this.renderedHexes = new Map();
        this.modalHandler = null;
        this.thumbnailCache = new Map();
        this.loadedThumbnails = new Set();
    }
    
    setModalHandler(handler) {
        this.modalHandler = handler;
    }

    //-----------------------------------------------------
    // 1. Initialization and CSS Variable Management
    //-----------------------------------------------------

    /**
     * Updates critical CSS variables on the document root.
     */
    updateCSSVariables() {
        const root = document.documentElement; 
        
        root.style.setProperty('--hex-radius', `${this.geometry.config.hexRadius}px`);
        root.style.setProperty('--hex-gap-size', `${this.geometry.gapSize}px`);
        root.style.setProperty('--scale', this.geometry.baseScale);
        
        // Set bounding box variables (mainly for fallback/reference)
        root.style.setProperty('--hex-bounding-w', `${this.geometry.hexBoundingW}px`);
        root.style.setProperty('--hex-bounding-h', `${this.geometry.hexBoundingH}px`);
    }

    /**
     * Updates the CSS transform for the entire grid container.
     */
    updateGridTransform() {
        this.gridContainer.style.transform = `
            translate(${this.panX}px, ${this.panY}px) 
            scale(${this.zoomLevel})
        `;
    }

    /**
     * Centers the view on a specific hex coordinate.
     */
    centerOnHex(q, r) {
        const { x, y } = this.geometry.hexToPixel(q, r);
        
        this.panX = -x * this.zoomLevel + window.innerWidth / 2;
        this.panY = -y * this.zoomLevel + window.innerHeight / 2;
        
        this.updateGridTransform();
    }

    //-----------------------------------------------------
    // 2. Rendering Logic
    //-----------------------------------------------------
    
    getTopLeftCoord() {
        // Find the grid coordinate corresponding to the top-left of the viewport.
        const viewCenterX = -this.panX / this.zoomLevel;
        const viewCenterY = -this.panY / this.zoomLevel;

        const halfWidth = window.innerWidth / (2 * this.zoomLevel);
        const halfHeight = window.innerHeight / (2 * this.zoomLevel);
        
        // Calculate the starting hex coordinates with buffer
        const q_start = Math.floor((viewCenterX - halfWidth) / this.geometry.tileW - this.config.buffer / 2);
        const r_start = Math.floor((viewCenterY - halfHeight) / this.geometry.tileH - this.config.buffer / 2);

        return { q: q_start, r: r_start };
    }

    updateVisibleHexes(forceRedraw = false) {
        const { q: q_start, r: r_start } = this.getTopLeftCoord();
        
        const tileW_scaled = this.geometry.tileW * this.zoomLevel;
        const tileH_scaled = this.geometry.tileH * this.zoomLevel;
        
        const cols = Math.ceil(window.innerWidth / tileW_scaled) + this.config.buffer;
        const rows = Math.ceil(window.innerHeight / tileH_scaled) + this.config.buffer;

        const hexesToKeep = new Set();
        const newHexes = [];

        // 1. Determine which hexes should be visible
        for (let r = r_start; r < r_start + rows; r++) {
            for (let q = q_start; q < q_start + cols; q++) {
                const key = `${q},${r}`;
                hexesToKeep.add(key);

                if (!this.renderedHexes.has(key) || forceRedraw) {
                    newHexes.push({ q, r, key });
                }
            }
        }

        // 2. Cleanup: Remove hexes that are no longer visible
        for (const [key, element] of this.renderedHexes.entries()) {
            if (!hexesToKeep.has(key)) {
                this.gridContainer.removeChild(element);
                this.renderedHexes.delete(key);
                
                // Clean up thumbnail if it exists
                const spiralNum = this.geometry.generateSpiralNumber(
                    parseInt(element.dataset.q), 
                    parseInt(element.dataset.r)
                );
                this.loadedThumbnails.delete(spiralNum);
            }
        }
        
        // 3. Render new hexes
        for (const hex of newHexes) {
            // Remove and re-create if forcing a redraw
            if (this.renderedHexes.has(hex.key)) {
                this.gridContainer.removeChild(this.renderedHexes.get(hex.key));
                this.renderedHexes.delete(hex.key);
            }

            const element = this._createHexElement(hex.q, hex.r);
            this.gridContainer.appendChild(element);
            this.renderedHexes.set(hex.key, element);
            
            // Load thumbnail asynchronously if enabled
            if (this.config.showThumbnails && this.modalHandler) {
                this._loadThumbnailForHex(element, hex.q, hex.r);
            }
        }
    }
    
    /**
     * Internal method to create a single hex DOM element.
     */
    _createHexElement(q, r) {
        const { x, y } = this.geometry.hexToPixel(q, r);
        
        const hex = document.createElement('div');
        hex.className = 'hex ' + this.geometry.getColorClass(q, r); 
        hex.dataset.q = q;
        hex.dataset.r = r;
        
        // Position on the grid
        hex.style.left = `${x}px`;
        hex.style.top = `${y}px`;
        
        // Set Bounding Box Dimensions INLINE (fixes 0x0 size)
        hex.style.width = `${this.geometry.hexBoundingW}px`;
        hex.style.height = `${this.geometry.hexBoundingH}px`;
        
        // Apply initial transform (sets scale and gap)
        this.geometry.setHexTransform(hex, false); 
        
        // Create thumbnail container
        const thumbContainer = document.createElement('div');
        thumbContainer.className = 'hex-thumbnail-container';
        hex.appendChild(thumbContainer);
        
        // Create number element
        const number = document.createElement('div');
        number.className = 'hex-number';
        number.textContent = this.geometry.generateSpiralNumber(q, r); 
        
        // Center the number text
        number.style.top = '50%';
        number.style.left = '50%';
        number.style.transform = 'translate(-50%, -50%)'; 
        
        hex.appendChild(number);
        
        // Add click handler for modal
        hex.addEventListener('click', (e) => {
            if (this.modalHandler && !e.target.closest('#debug-panel')) {
                this.modalHandler.openModal(hex);
            }
        });
        
        return hex;
    }
    
    /**
     * Loads thumbnail for a hex asynchronously
     */
    async _loadThumbnailForHex(hexElement, q, r) {
        const spiralNum = this.geometry.generateSpiralNumber(q, r);
        
        // Skip if already loaded
        if (this.loadedThumbnails.has(spiralNum)) return;
        
        // Check cache first
        if (this.thumbnailCache.has(spiralNum)) {
            this._applyThumbnail(hexElement, this.thumbnailCache.get(spiralNum));
            this.loadedThumbnails.add(spiralNum);
            return;
        }
        
        // Load thumbnail
        if (this.modalHandler) {
            const thumbUrl = await this.modalHandler.getThumbnailForHex(spiralNum);
            if (thumbUrl) {
                this.thumbnailCache.set(spiralNum, thumbUrl);
                this._applyThumbnail(hexElement, thumbUrl);
                this.loadedThumbnails.add(spiralNum);
            }
        }
    }
    
    /**
     * Applies thumbnail image to hex element
     */
    _applyThumbnail(hexElement, thumbUrl) {
        const container = hexElement.querySelector('.hex-thumbnail-container');
        if (!container) return;
        
        const img = document.createElement('img');
        img.src = thumbUrl;
        img.className = 'hex-thumbnail';
        img.alt = '';
        
        container.appendChild(img);
    }

    //-----------------------------------------------------
    // 3. Hover Interaction Support
    //-----------------------------------------------------

    /**
     * Gets the viewport position of a hex element's center. Used by hover.js.
     */
    getHexViewportCenter(element) {
        const rect = element.getBoundingClientRect();
        return {
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2
        };
    }
}
