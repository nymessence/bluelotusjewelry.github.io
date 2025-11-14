// debug.js

export class DebugPanel {
    constructor(geometry, renderer, config, modalHandler) {
        this.geometry = geometry;
        this.renderer = renderer;
        this.config = config;
        this.modalHandler = modalHandler;
        this.root = document.documentElement;
    }

    setup(rootStyles) {
        const debugPanel = document.getElementById('debug-panel');

        if (!this.config.isDebugMode) {
            if (debugPanel) debugPanel.style.display = 'none';
            return;
        }

        if (debugPanel) debugPanel.style.display = 'block';

        this._setupThumbnailToggle();
        this._setupNumberToggle();
        this._setupGapRatio(rootStyles); 
        this._setupHexRadius(rootStyles); 
        this._setupColorControls(rootStyles);
        this._setupModalControls();
        
        // CRITICAL: Ensure initial CSS variables are set
        this.renderer.updateCSSVariables(); 
    }
    
    /**
     * Setup thumbnail enable/disable toggle
     */
    _setupThumbnailToggle() {
        const container = document.getElementById('dbg-thumbnail-toggle-container');
        if (!container) return;

        const label = document.createElement('label');
        label.textContent = 'Show Thumbnails:';
        label.classList.add('debug-control-label');
    
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.id = 'dbg-thumbnail-toggle';
        checkbox.checked = this.config.showThumbnails;
    
        checkbox.addEventListener('change', (e) => {
            this.config.showThumbnails = e.target.checked;
            
            if (e.target.checked) {
                // Show existing thumbnails
                document.querySelectorAll('.hex-thumbnail-container').forEach(container => {
                    container.style.display = 'block';
                });
                // Load thumbnails for visible hexes
                this.renderer.updateVisibleHexes(true);
            } else {
                // Hide thumbnails
                document.querySelectorAll('.hex-thumbnail-container').forEach(container => {
                    container.style.display = 'none';
                });
            }
        });
        
        container.appendChild(label);
        label.appendChild(checkbox);
    }

    /**
     * Correctly toggles the 'show-numbers' class on the grid container.
     */
    _setupNumberToggle() {
        const container = document.getElementById('dbg-number-toggle-container');
        if (!container) return;

        const label = document.createElement('label');
        label.textContent = 'Show Numbers:';
        label.classList.add('debug-control-label');
    
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.id = 'dbg-number-toggle';
        checkbox.checked = this.config.isNumberOverlayVisible;

        // Get the grid container reference
        const gridContainer = this.renderer.gridContainer; 
        
        // Set initial state
        if (this.config.isNumberOverlayVisible) {
            gridContainer.classList.add('show-numbers');
        } else {
            gridContainer.classList.remove('show-numbers');
        }
    
        checkbox.addEventListener('change', (e) => {
            this.config.isNumberOverlayVisible = e.target.checked;
            
            if (e.target.checked) {
                gridContainer.classList.add('show-numbers');
            } else {
                gridContainer.classList.remove('show-numbers');
            }
        });
        
        container.appendChild(label);
        label.appendChild(checkbox);
    }
    
    _setupHexRadius(rootStyles) {
        const element = document.getElementById('dbg-radius-slider');
        if (!element) return;
    
        element.value = this.config.hexRadius;
        document.getElementById('dbg-radius-output').textContent = this.config.hexRadius;
        
        element.addEventListener('input', (e) => {
            const newRadius = parseInt(e.target.value, 10);
            document.getElementById('dbg-radius-output').textContent = newRadius;
            
            // 1. Update config and geometry
            this.config.hexRadius = newRadius;
            this.geometry.recalculateGeometry(); 
            
            // 2. Update CSS variables (for scale, gap, etc.)
            this.renderer.updateCSSVariables(); 

            // 3. Re-render hexes
            this.renderer.updateVisibleHexes(true);
        });
    }

    /**
     * Fixes the debug mode hang by correctly recalculating geometry and updating CSS variables.
     */
    _setupGapRatio(rootStyles) {
        const element = document.getElementById('dbg-gap-slider');
        if (!element) return;
    
        const currentRatio = this.config.gapRatio;
        element.value = currentRatio;
        document.getElementById('dbg-gap-output').textContent = currentRatio.toFixed(3);
    
        element.addEventListener('input', (e) => {
            const newRatio = parseFloat(e.target.value);
            document.getElementById('dbg-gap-output').textContent = newRatio.toFixed(3);

            // 1. Update config
            this.config.gapRatio = newRatio;
            
            // 2. Recalculate geometry
            this.geometry.recalculateGeometry(); 
            
            // 3. Update CSS variables (for scale and gap)
            this.renderer.updateCSSVariables(); 
            
            // 4. Re-render hexes
            this.renderer.updateVisibleHexes(true);
        });
    }

    _setupColorControls(rootStyles) {
        this._setupColorInput('dbg-bg-color', '--bg-color', rootStyles, (value) => {
            this.root.style.setProperty('--bg-color', value);
            document.body.style.backgroundColor = value;
        });

        this._setupColorInput('dbg-color-1', '--color-1', rootStyles, (value) => {
            this.root.style.setProperty('--color-1', value);
            this.renderer.updateVisibleHexes(true);
        });

        this._setupColorInput('dbg-color-2', '--color-2', rootStyles, (value) => {
            this.root.style.setProperty('--color-2', value);
            this.renderer.updateVisibleHexes(true);
        });

        this._setupColorInput('dbg-color-3', '--color-3', rootStyles, (value) => {
            this.root.style.setProperty('--color-3', value);
            this.renderer.updateVisibleHexes(true);
        });
    }
    
    /**
     * Setup modal-specific styling controls
     */
    _setupModalControls() {
        if (!this.modalHandler) return;
        
        // Overlay color
        this._setupColorInputRaw('dbg-modal-overlay', this.modalHandler.modalConfig.overlayColor, (value) => {
            // Convert hex to rgba
            const r = parseInt(value.slice(1, 3), 16);
            const g = parseInt(value.slice(3, 5), 16);
            const b = parseInt(value.slice(5, 7), 16);
            this.modalHandler.modalConfig.overlayColor = `rgba(${r}, ${g}, ${b}, 0.7)`;
            this.modalHandler.updateModalStyles();
        });
        
        // Corner radius
        const radiusSlider = document.getElementById('dbg-modal-radius');
        if (radiusSlider) {
            radiusSlider.value = this.modalHandler.modalConfig.cornerRadius;
            document.getElementById('dbg-modal-radius-value').textContent = 
                this.modalHandler.modalConfig.cornerRadius;
                
            radiusSlider.addEventListener('input', (e) => {
                const value = parseInt(e.target.value);
                document.getElementById('dbg-modal-radius-value').textContent = value;
                this.modalHandler.modalConfig.cornerRadius = value;
                this.modalHandler.updateModalStyles();
            });
        }
        
        // Border width
        const borderSlider = document.getElementById('dbg-modal-border');
        if (borderSlider) {
            borderSlider.value = this.modalHandler.modalConfig.borderWidth;
            document.getElementById('dbg-modal-border-value').textContent = 
                this.modalHandler.modalConfig.borderWidth;
                
            borderSlider.addEventListener('input', (e) => {
                const value = parseInt(e.target.value);
                document.getElementById('dbg-modal-border-value').textContent = value;
                this.modalHandler.modalConfig.borderWidth = value;
                this.modalHandler.updateModalStyles();
            });
        }
        
        // Border color
        this._setupColorInputRaw('dbg-modal-border-color', this.modalHandler.modalConfig.borderColor, (value) => {
            this.modalHandler.modalConfig.borderColor = value;
            this.modalHandler.updateModalStyles();
        });
        
        // Title color
        this._setupColorInputRaw('dbg-modal-title-color', this.modalHandler.modalConfig.titleColor, (value) => {
            this.modalHandler.modalConfig.titleColor = value;
            this.modalHandler.updateModalStyles();
        });
    }

    _setupColorInput(id, cssVar, rootStyles, handler) {
        const element = document.getElementById(id);
        if (!element) return;

        const value = this._getCssVar(rootStyles, cssVar);
        element.value = value;
        
        element.addEventListener('input', (e) => handler(e.target.value));
    }
    
    _setupColorInputRaw(id, initialValue, handler) {
        const element = document.getElementById(id);
        if (!element) return;

        // Convert rgba to hex for color input
        if (initialValue.startsWith('rgba')) {
            const match = initialValue.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
            if (match) {
                const r = parseInt(match[1]).toString(16).padStart(2, '0');
                const g = parseInt(match[2]).toString(16).padStart(2, '0');
                const b = parseInt(match[3]).toString(16).padStart(2, '0');
                element.value = `#${r}${g}${b}`;
            }
        } else {
            element.value = initialValue;
        }
        
        element.addEventListener('input', (e) => handler(e.target.value));
    }

    _getCssVar(rootStyles, cssVar) {
        return rootStyles.getPropertyValue(cssVar).trim();
    }
}
