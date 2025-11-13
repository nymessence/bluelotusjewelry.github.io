// main.js

import { HexConfig } from './config.js';
import { HexGeometry } from './geometry.js';
import { HexRenderer } from './renderer.js';
import { InputHandler } from './input.js';
import { DebugPanel } from './debug.js';
import { HexHoverHandler } from './hover.js';

document.addEventListener('DOMContentLoaded', () => {
    const gridContainer = document.getElementById('grid-container');
    if (!gridContainer) {
        console.error("Error: The HTML element with id 'grid-container' was not found.");
        return;
    }

    // Initialize modules
    const config = new HexConfig();
    const geometry = new HexGeometry(config);
    const renderer = new HexRenderer(gridContainer, geometry, config);
    const hoverHandler = new HexHoverHandler(renderer, geometry, config);
    const inputHandler = new InputHandler(gridContainer, renderer, hoverHandler, config);
    const debugPanel = new DebugPanel(geometry, renderer, config);

    // Initialize the application
    function init() {
        const rootStyles = getComputedStyle(document.documentElement);
        geometry.initFromCSS(rootStyles);
        
        geometry.recalculateGeometry(); 
        renderer.updateCSSVariables(); 
        
        console.log('Initialization complete:', {
            hexRadius: geometry.config.hexRadius,
            hexBoundingW: geometry.hexBoundingW,
            hexBoundingH: geometry.hexBoundingH,
            gapRatio: geometry.config.gapRatio,
            isDebugMode: config.isDebugMode
        });
        
        debugPanel.setup(rootStyles);
        inputHandler.setup();
        hoverHandler.setup();
        renderer.centerOnHex(0, 0); 
        renderer.updateVisibleHexes();
    }

    init();
});
