// main.js

import { HexConfig } from './config.js';
import { HexGeometry } from './geometry.js';
import { HexRenderer } from './renderer.js';
import { InputHandler } from './input.js';
import { DebugPanel } from './debug.js';
import { HexHoverHandler } from './hover.js';
import { ModalHandler } from './modal.js';

document.addEventListener('DOMContentLoaded', async () => {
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
    const modalHandler = new ModalHandler(renderer, geometry, config);
    const debugPanel = new DebugPanel(geometry, renderer, config, modalHandler);

    // Link modal handler to renderer
    renderer.setModalHandler(modalHandler);
    
    // Initialize modal
    await modalHandler.initialize();

    // Initialize the application
    function init() {
        const rootStyles = getComputedStyle(document.documentElement);
        
        // 1. Read config from CSS and calculate geometry (first meaningful run)
        geometry.initFromCSS(rootStyles);
        
        // REMOVED: geometry.recalculateGeometry(); // This call is now redundant
        
        // 2. Apply calculated geometry variables back to CSS
        renderer.updateCSSVariables(); 
        
        console.log('Initialization complete:', {
            hexRadius: geometry.config.hexRadius,
            hexBoundingW: geometry.hexBoundingW,
            hexBoundingH: geometry.hexBoundingH,
            gapRatio: geometry.config.gapRatio,
            isDebugMode: config.isDebugMode,
            showThumbnails: config.showThumbnails
        });
        
        debugPanel.setup(rootStyles);
        inputHandler.setup();
        hoverHandler.setup();
        
        // 3. Center and draw the grid based on the newly calculated geometry
        renderer.centerOnHex(0, 0); 
        renderer.updateVisibleHexes();
    }

    init();
});
