export class DebugPanel {
    constructor(geometry, renderer, config) {
        this.geometry = geometry;
        this.renderer = renderer;
        this.config = config;
        this.root = document.documentElement;
    }

    setup(rootStyles) {
        const debugPanel = document.getElementById('debug-panel');

        if (!this.config.isDebugMode) {
            if (debugPanel) debugPanel.style.display = 'none';
            return;
        }

        if (debugPanel) debugPanel.style.display = 'block';

        this._setupNumberToggle();
        this._setupGapRatio(rootStyles); 
        this._setupHexRadius(rootStyles); 
        this._setupColorControls(rootStyles);
        
        // CRITICAL: Ensure initial CSS variables are set
        this.renderer.updateCSSVariables(); 
    }

    /**
     * ⚠️ CRITICAL FIX: Correctly toggles the 'show-numbers' class on the grid container.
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

            // CSS handles visibility, no need to force a re-render.
        });
        
        container.appendChild(label);
        label.appendChild(checkbox);
    }
    
    _setupHexRadius(rootStyles) {
        const element = document.getElementById('dbg-radius-slider');
        if (!element) return;
    
        element.value = this.config.hexRadius;
        
        element.addEventListener('input', (e) => {
            const newRadius = parseInt(e.target.value, 10);
            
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

    _setupColorInput(id, cssVar, rootStyles, handler) {
        const element = document.getElementById(id);
        if (!element) return;

        const value = this._getCssVar(rootStyles, cssVar);
        element.value = value;
        
        element.addEventListener('input', (e) => handler(e.target.value));
    }

    _getCssVar(rootStyles, cssVar) {
        return rootStyles.getPropertyValue(cssVar).trim();
    }
}
