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

        if (this.geometry.hexBoundingW <= 0 || this.geometry.tileH <= 0 || this.geometry.R <= 0) {
            console.error("Rendering skipped: Invalid geometric constants.");
            return;
        }
        
        const qRange = Math.ceil((viewportWidth * invZoom / this.geometry.hexBoundingW) / 2) + this.config.buffer;
        const rRange = Math.ceil((viewportHeight * invZoom / this.geometry.tileH) / 2) + this.config.buffer;

        const approxR_center_offset = (viewCenterPixelY - this.geometry.R) / this.geometry.tileH;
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
        const finalX = centerX - this.geometry.hexBoundingW / 2;
        const finalY = centerY - this.geometry.hexBoundingH / 2;

        hexElement.style.left = `${finalX}px`;
        hexElement.style.top = `${finalY}px`;
        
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
        
        if (this.config.isDebugMode) {
            let numberSpan = hexElement.querySelector('.hex-number');

            if (numberSpan) {
                numberSpan.textContent = hexNumber;
                numberSpan.style.fontSize = `${this.geometry.R * 0.4}px`;
            } else if (this.config.isNumberOverlayVisible) {
                this._addNumberOverlay(hexElement, hexNumber);
            }
        }

        if (forceRedraw) {
            this.geometry.setHexTransform(hexElement, false);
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
        numberSpan.style.fontSize = `${this.geometry.R * 0.4}px`;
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
