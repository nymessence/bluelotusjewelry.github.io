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
        
        // Calculate the center point of the target hex bounding box
        const hexCenterX = x + this.geometry.hexBoundingW / 2;
        const hexCenterY = y + this.geometry.hexBoundingH / 2;

        // Pan the grid so the hex's center is at the center of the viewport
        this.panX = -hexCenterX * this.zoomLevel + window.innerWidth / 2;
        this.panY = -hexCenterY * this.zoomLevel + window.innerHeight / 2;
        
        this.updateGridTransform();
    }

    //-----------------------------------------------------
    // 2. Rendering Logic (FIXED BOUNDARY CALCULATION)
    //-----------------------------------------------------
    
    getTopLeftCoord() {
        // Calculate the top-left of the viewport in unscaled grid coordinates
        const topLeftX = -this.panX / this.zoomLevel;
        const topLeftY = -this.panY / this.zoomLevel;

        // Estimate the q and r coordinates for the top-left hex to start rendering
        // Use tileW and tileH (center-to-center distances) for the floor estimation
        const q_start = Math.floor(topLeftX / this.geometry.tileW) - this.config.buffer;
        const r_start = Math.floor(topLeftY / this.geometry.tileH) - this.config.buffer;

        return { q: q_start, r: r_start };
    }

    updateVisibleHexes(forceRedraw = false) {
        const { q: q_start, r: r_start } = this.getTopLeftCoord();
        
        const tileW_scaled = this.geometry.tileW * this.zoomLevel;
        const tileH_scaled = this.geometry.tileH * this.zoomLevel;
        
        // Calculate necessary columns/rows based on screen size and scaled tile dimensions. 
        // Adding +2 buffer for maximum safety margin (accounts for half-tiles and buffer).
        const cols = Math.ceil(window.innerWidth / tileW_scaled) + this.config.buffer + 2; 
        const rows = Math.ceil(window.innerHeight / tileH_scaled) + this.config.buffer + 2; 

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
        
        // Position on the grid. y is now the correct top-edge position from geometry.js.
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
        
        // Create the overlay container
        const overlay = document.createElement('div');
        overlay.className = 'hex-content-overlay';
        hex.appendChild(overlay);

        // Create the title element (will be populated on thumbnail load)
        const titleElement = document.createElement('div');
        titleElement.className = 'hex-title';
        overlay.appendChild(titleElement);
        
        // Create number element
        const number = document.createElement('div');
        number.className = 'hex-number';
        number.textContent = this.geometry.generateSpiralNumber(q, r); 
        
        // Center the number text
        number.style.top = '50%';
        number.style.left = '50%';
        number.style.transform = 'translate(-50%, -50%)'; 
        
        hex.appendChild(number);
        
        return hex;
    }
    
    /**
     * Loads thumbnail for a hex asynchronously
     */
    async _loadThumbnailForHex(hexElement, q, r) {
        const spiralNum = this.geometry.generateSpiralNumber(q, r);
        
        // Skip if already loaded
        if (this.loadedThumbnails.has(spiralNum)) return;
        
        // Load thumbnail data from modalHandler
        if (this.config.showThumbnails && this.modalHandler) {
            const data = await this.modalHandler.getThumbnailForHex(spiralNum);
            
            if (data && data.thumbUrl) {
                console.log(`Loading thumbnail for hex ${spiralNum}:`, data.thumbUrl, data.title);
                
                // Cache thumbnail URL to prevent re-fetching
                this.thumbnailCache.set(spiralNum, data.thumbUrl); 
                // Pass the title to _applyThumbnail
                this._applyThumbnail(hexElement, data.thumbUrl, data.title);
                this.loadedThumbnails.add(spiralNum);
            } else {
                console.log(`No thumbnail data for hex ${spiralNum}`);
            }
        }
    }
    
    /**
     * Applies thumbnail image and title to hex element
     */
    _applyThumbnail(hexElement, thumbUrl, titleText) {
        const container = hexElement.querySelector('.hex-thumbnail-container');
        if (!container) {
            console.warn('No thumbnail container found');
            return;
        }
        
        console.log('Applying thumbnail:', thumbUrl, 'Title:', titleText);
        
        // Add a class to make the content visible via CSS
        hexElement.classList.add('has-content');

        // Set Image
        const img = document.createElement('img');
        img.src = thumbUrl;
        img.className = 'hex-thumbnail';
        img.alt = titleText || '';
        
        // Add load and error handlers for debugging
        img.onload = () => {
            console.log('Thumbnail loaded successfully:', thumbUrl);
        };
        img.onerror = () => {
            console.error('Failed to load thumbnail:', thumbUrl);
        };
        
        container.appendChild(img);
        
        // Set Title from AssetMap data
        const titleElement = hexElement.querySelector('.hex-title');
        if (titleElement && titleText) {
            titleElement.textContent = titleText;
            console.log('Title set:', titleText);
        }
    }

    /**
     * Explicitly resets the hex transform to a flat, non-rotated state.
     */
    resetHexTransform(element) {
        // Delegates to HexGeometry, setting rotation to zero and isHovered to false
        this.geometry.setHexTransform(element, false, 0, 0); 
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
