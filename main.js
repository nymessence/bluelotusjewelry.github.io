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
        // Read CSS values
        const rootStyles = getComputedStyle(document.documentElement);
        geometry.initFromCSS(rootStyles);
        
        // Setup debug panel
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
