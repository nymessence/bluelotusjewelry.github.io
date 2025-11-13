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
        // Read CSS values (e.g., to override radius/gap ratio)
        const rootStyles = getComputedStyle(document.documentElement);
        geometry.initFromCSS(rootStyles);
        
        // CRITICAL: Recalculate dimensions based on the final config values
        geometry.recalculateGeometry(); 
        
        // CRITICAL: Set CSS variables BEFORE any rendering
        // This must happen whether or not we're in debug mode
        renderer.updateCSSVariables(); 
        
        console.log('Initialization complete:', {
            hexRadius: geometry.config.hexRadius,
            hexBoundingW: geometry.hexBoundingW,
            hexBoundingH: geometry.hexBoundingH,
            gapRatio: geometry.config.gapRatio,
            isDebugMode: config.isDebugMode
        });
        
        // Setup debug panel (handles debug-specific controls only)
        debugPanel.setup(rootStyles);
        
        // Setup input handlers
        inputHandler.setup();
        hoverHandler.setup();
        
        // Center on origin and render
        renderer.centerOnHex(0, 0);
        renderer.updateVisibleHexes();
    }

    init();
});
