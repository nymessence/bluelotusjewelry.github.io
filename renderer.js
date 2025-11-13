export class HexRenderer {
    constructor(gridContainer, geometry, config) {
        this.gridContainer = gridContainer;
        this.geometry = geometry;
        this.config = config;
        
        this.panX = 0;
        this.panY = 0;
        this.zoomLevel = 1.0;
        this.renderedHexes = new Map();
        
        // Listen for window resize
        window.addEventListener('resize', () => this.updateVisibleHexes());
    }

    /**
     * CRITICAL: Updates CSS variables based on HexGeometry calculations to resize the hexes visually.
     * This method is called whenever the hexRadius or gapRatio changes.
     */
    updateCSSVariables() {
        const root = document.documentElement; 
        
        // 1. Update the base radius
        root.style.setProperty('--hex-radius', `${this.geometry.config.hexRadius}px`);
        // 2. Update the hex container dimensions (used by the .hexagon class in CSS)
        root.style.setProperty('--hex-bounding-w', `${this.geometry.hexBoundingW}px`);
        root.style.setProperty('--hex-bounding-h', `${this.geometry.hexBoundingH}px`);
        // 3. Update spacing variables (used for positioning/translation)
        root.style.setProperty('--hex-gap-size', `${this.geometry.gapSize}px`);
        root.style.setProperty('--hex-scale-factor', `${this.geometry.baseScale}`);
    }

    updateGridTransform() {
        const centerPanX = this.panX * this.zoomLevel + window.innerWidth / 2;
        const centerPanY = this.panY * this.zoomLevel + window.innerHeight / 2;
        
        this.gridContainer.style.transform = 
            `translate(${centerPanX}px, ${centerPanY}px) scale(${this.zoomLevel})`;
    }

    centerOnHex(q, r) {
        const { x: targetCenterX, y: targetCenterY } = this.geometry.hexToPixel(q, r);
        this.panX = -targetCenterX;
        this.panY = -targetCenterY;
        this.updateGridTransform();
    }

    updateVisibleHexes(forceRedraw = false) {
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;

        const invZoom = 1 / this.zoomLevel;
        const viewCenterPixelX = (-this.panX) * invZoom;
        const viewCenterPixelY = (-this.panY) * invZoom;

        // Ensure geometry is valid before proceeding
        if (this.geometry.hexBoundingW <= 0 || this.geometry.tileH <= 0 || this.geometry.config.hexRadius <= 0) {
            console.error("Rendering skipped: Invalid geometric constants.");
            return;
        }
        
        // --- ADDED TEMPORARY DEBUG LOG ---
        console.log(`Renderer Check: Radius=${this.geometry.config.hexRadius}, BoundingW=${this.geometry.hexBoundingW}`);
        // --- END TEMPORARY DEBUG LOG ---
        
        const qRange = Math.ceil((viewportWidth * invZoom / this.geometry.hexBoundingW) / 2) + this.config.buffer;
        const rRange = Math.ceil((viewportHeight * invZoom / this.geometry.tileH) / 2) + this.config.buffer;

        // Use config.hexRadius for consistency
        const approxR_center_offset = (viewCenterPixelY - this.geometry.config.hexRadius) / this.geometry.tileH;
        const approxR = Math.floor(approxR_center_offset);

        const offset = (approxR % 2 !== 0) ? this.geometry.hexBoundingW / 2 : 0;
        const approxQ = Math.floor((viewCenterPixelX - offset) / this.geometry.hexBoundingW);

        const hexesToKeep = new Set();

        for (let r = approxR - rRange; r <= approxR + rRange; r++) {
            const qStart = approxQ - qRange;
            const qEnd = approxQ + qRange;

            for (let q = qStart; q <= qEnd; q++) {
                const key = `${q},${r}`;
                hexesToKeep.add(key);
                
                const hexNumber = this.geometry.generateSpiralNumber(q, r);

                if (!this.renderedHexes.has(key)) {
                    this._createHex(q, r, hexNumber);
                } else {
                    this._updateHex(q, r, hexNumber, forceRedraw);
                }
            }
        }

        // Remove out-of-viewport hexes
        this.renderedHexes.forEach((element, key) => {
            if (!hexesToKeep.has(key)) {
                element.remove();
                this.renderedHexes.delete(key);
            }
        });
    }

    _createHex(q, r, hexNumber) {
        const key = `${q},${r}`;
        const hexElement = document.createElement('div');
        hexElement.className = `hexagon ${this.geometry.getColorClass(q, r)}`;
        
        const { x: centerX, y: centerY } = this.geometry.hexToPixel(q, r);
        
        // --- FIX: Recalculate position based on NEW bounding box size ---
        const finalX = centerX - this.geometry.hexBoundingW / 2;
        const finalY = centerY - this.geometry.hexBoundingH / 2;

        hexElement.style.left = `${finalX}px`;
        hexElement.style.top = `${finalY}px`;
        // --- END FIX ---
        
        if (this.config.isDebugMode) {
            this._addNumberOverlay(hexElement, hexNumber);
        }

        this.geometry.setHexTransform(hexElement, false);
        this.gridContainer.appendChild(hexElement);
        this.renderedHexes.set(key, hexElement);
    }

    _updateHex(q, r, hexNumber, forceRedraw) {
        const key = `${q},${r}`;
        const hexElement = this.renderedHexes.get(key);
        hexElement.className = `hexagon ${this.geometry.getColorClass(q, r)}`;
        
        // --- FIX: Recalculate position based on NEW bounding box size if redrawing ---
        if (forceRedraw) {
            const { x: centerX, y: centerY } = this.geometry.hexToPixel(q, r);
            const finalX = centerX - this.geometry.hexBoundingW / 2;
            const finalY = centerY - this.geometry.hexBoundingH / 2;

            hexElement.style.left = `${finalX}px`;
            hexElement.style.top = `${finalY}px`;
            
            this.geometry.setHexTransform(hexElement, false);
        }
        // --- END FIX ---

        if (this.config.isDebugMode) {
            let numberSpan = hexElement.querySelector('.hex-number');

            if (numberSpan) {
                // Update font size based on new radius
                numberSpan.textContent = hexNumber;
                numberSpan.style.fontSize = `${this.geometry.config.hexRadius * 0.4}px`;
            } else if (this.config.isNumberOverlayVisible) {
                this._addNumberOverlay(hexElement, hexNumber);
            }
        }
    }

    _addNumberOverlay(hexElement, hexNumber) {
        const numberSpan = document.createElement('span');
        numberSpan.className = 'hex-number';
        numberSpan.textContent = hexNumber;
        hexElement.appendChild(numberSpan);
        
        numberSpan.style.position = 'absolute';
        numberSpan.style.top = '50%';
        numberSpan.style.left = '50%';
        numberSpan.style.transform = 'translate(-50%, -50%)';
        // Use config.hexRadius to correctly size the text
        numberSpan.style.fontSize = `${this.geometry.config.hexRadius * 0.4}px`; 
        numberSpan.style.fontWeight = 'bold';
        numberSpan.style.pointerEvents = 'none';
        numberSpan.style.zIndex = 5;
    }

    getHexViewportCenter(hexElement) {
        const left = parseFloat(hexElement.style.left);
        const top = parseFloat(hexElement.style.top);
        
        const hexCenterXInGrid = left + this.geometry.hexBoundingW / 2;
        const hexCenterYInGrid = top + this.geometry.hexBoundingH / 2;

        const gridContainerRect = this.gridContainer.getBoundingClientRect();
        
        const viewportX = gridContainerRect.left + hexCenterXInGrid * this.zoomLevel;
        const viewportY = gridContainerRect.top + hexCenterYInGrid * this.zoomLevel;

        return { x: viewportX, y: viewportY };
    }
}
