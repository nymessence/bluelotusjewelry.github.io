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
        this._setupColorControls(rootStyles);
    }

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
    
        checkbox.addEventListener('change', (e) => {
            this.config.isNumberOverlayVisible = e.target.checked;
            
            if (this.config.isNumberOverlayVisible) {
                this.renderer.gridContainer.classList.add('show-numbers');
            } else {
                this.renderer.gridContainer.classList.remove('show-numbers');
            }

            this.renderer.updateVisibleHexes(true);
        });

        label.appendChild(checkbox);
        container.appendChild(label);

        if (this.config.isNumberOverlayVisible) {
            this.renderer.gridContainer.classList.add('show-numbers');
        }
    }

    _setupGapRatio(rootStyles) {
        const input = document.getElementById('dbg-gap-ratio');
        const valueSpan = document.getElementById('dbg-gap-ratio-value');
        
        if (!input || !valueSpan) return;

        const cssValue = this._getCssVar(rootStyles, '--hex-gap-ratio');
        this.geometry.gapRatio = parseFloat(cssValue) || 0.05;
        input.value = this.geometry.gapRatio.toFixed(3);
        valueSpan.textContent = this.geometry.gapRatio.toFixed(3);
        
        input.addEventListener('input', (e) => {
            const newRatio = parseFloat(e.target.value) || 0;
            valueSpan.textContent = newRatio.toFixed(3);
            
            this.root.style.setProperty('--hex-gap-ratio', newRatio);
            this.geometry.gapRatio = newRatio;
            this.geometry.updateConstants();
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

    _getCssVar(rootStyles, name) {
        let value = rootStyles.getPropertyValue(name).trim();
        return value.replace(/["']/g, "");
    }
}
