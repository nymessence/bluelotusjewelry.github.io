document.addEventListener('DOMContentLoaded', () => {
    const gridContainer = document.getElementById('grid-container');

    // --- Configuration Variables (Mirroring CSS :root) ---
    // These values should ideally be fetched from the CSS or centralized
    const hexConfig = {
        radius: 80, // hexRadius (px)
        gapRatio: 0.05, // hexGapSize (ratio relative to hexRadius)
        zoomMin: 0.25,
        zoomMax: 4.0,
        colorMap: ['color-1', 'color-2', 'color-3'], // Array of CSS classes
    };

    // Derived geometric constants for a flat-top hexagon
    // Sqrt(3) ≈ 1.732
    const HEX_W = Math.sqrt(3) * hexConfig.radius; // Width of the hexagon bounding box
    const HEX_H = 2 * hexConfig.radius;           // Height of the hexagon bounding box
    const HORIZONTAL_STEP = HEX_W;                // Distance between centers of side-by-side hexes
    const VERTICAL_STEP = 1.5 * hexConfig.radius; // Distance between centers of stacked hexes

    // --- State Variables ---
    let panX = 0; // Current horizontal pan offset (px)
    let panY = 0; // Current vertical pan offset (px)
    let zoomLevel = 1.0; // Current zoom factor
    const renderedHexes = new Map(); // Map to track currently rendered hexes: 'q,r' -> HTMLElement
    const BUFFER = 2; // Extra hexes to render outside the viewport for smooth scrolling

    // --- Helper Functions ---

    /**
     * Converts axial coordinates (q, r) to pixel coordinates (x, y).
     * @param {number} q - The 'q' axial coordinate.
     * @param {number} r - The 'r' axial coordinate.
     * @returns {{x: number, y: number}} Pixel coordinates of the hex center.
     */
    function hexToPixel(q, r) {
        const x = HORIZONTAL_STEP * (q + r / 2);
        const y = VERTICAL_STEP * r;
        return { x, y };
    }

    /**
     * Determines the color class for a hex based on its axial coordinates.
     * The pattern is based on (q mod 3 + 3) mod 3, shifted by r.
     * Ensures (0, 0) is the central cyan hex (color-2).
     * @param {number} q - The 'q' axial coordinate.
     * @param {number} r - The 'r' axial coordinate.
     * @returns {string} The CSS class name (e.g., 'color-1').
     */
    function getColorClass(q, r) {
        // Simple 3-color pattern based on (q+r) mod 3.
        // We ensure that (0, 0) maps to the second color (index 1, 'color-2' / cyan).
        const index = ( (q + r) % 3 + 3) % 3; // Modulo operation that handles negative numbers
        return hexConfig.colorMap[index];
    }

    /**
     * Applies the current pan and zoom state to the grid container.
     */
    function updateGridTransform() {
        // The transform applies zoom relative to the center, then applies the pan.
        gridContainer.style.transform = `translate(${panX}px, ${panY}px) scale(${zoomLevel})`;
    }

    // --- Rendering and Culling ---

    /**
     * Manages rendering and culling of hexagons based on the current view.
     */
    function updateVisibleHexes() {
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;

        // Effective dimensions of a hex accounting for zoom
        const effectiveHexW = HEX_W * zoomLevel;
        const effectiveHexH = HEX_H * zoomLevel;

        // Determine the range of q and r coordinates visible
        // We use the inverse pan and zoom to calculate the pixel range visible in the un-transformed space
        const centerQ = Math.round((-panX + viewportWidth / 2) / effectiveHexW);
        const centerR = Math.round((-panY + viewportHeight / 2) / effectiveHexH);

        // Approximate boundaries for efficiency (this is a simplified check)
        const qRange = Math.ceil((viewportWidth / effectiveHexW) / 2) + BUFFER;
        const rRange = Math.ceil((viewportHeight / effectiveHexH) / 2) + BUFFER;

        const hexesToKeep = new Set();

        for (let r = centerR - rRange; r <= centerR + rRange; r++) {
            // q is dependent on r in axial coordinates
            const qStart = centerQ - qRange - Math.floor(r / 2);
            const qEnd = centerQ + qRange - Math.floor(r / 2);

            for (let q = qStart; q <= qEnd; q++) {
                const key = `${q},${r}`;
                hexesToKeep.add(key);

                if (!renderedHexes.has(key)) {
                    // Create and append the new hexagon
                    const hexElement = document.createElement('div');
                    hexElement.className = 'hexagon';

                    // Inner colored element
                    const inner = document.createElement('div');
                    inner.className = `hex-inner ${getColorClass(q, r)}`;
                    hexElement.appendChild(inner);

                    // Position the hex
                    const { x, y } = hexToPixel(q, r);
                    
                    // We must offset by half the hex size to position relative to its center, 
                    // and then center the entire grid.
                    // The CSS for .hexagon has 0,0 at its top-left corner.
                    const offsetX = viewportWidth / 2 - HEX_W / 2;
                    const offsetY = viewportHeight / 2 - HEX_H / 2;

                    hexElement.style.left = `${x + offsetX}px`;
                    hexElement.style.top = `${y + offsetY}px`;

                    gridContainer.appendChild(hexElement);
                    renderedHexes.set(key, hexElement);
                }
            }
        }

        // Culling: Remove hexes that are no longer visible
        renderedHexes.forEach((element, key) => {
            if (!hexesToKeep.has(key)) {
                element.remove();
                renderedHexes.delete(key);
            }
        });
    }

    // --- Input Handlers (Pan and Zoom) ---

    // 1. Panning Logic
    let isPanning = false;
    let startPanX = 0;
    let startPanY = 0;
    let startMouseX = 0;
    let startMouseY = 0;

    function handleMouseDown(e) {
        if (e.button === 0) { // Left mouse button
            isPanning = true;
            startMouseX = e.clientX;
            startMouseY = e.clientY;
            startPanX = panX;
            startPanY = panY;
            gridContainer.style.cursor = 'grabbing';
        }
    }

    function handleMouseMove(e) {
        if (!isPanning) return;
        
        // Calculate the difference between the starting mouse position and the current one
        const dx = e.clientX - startMouseX;
        const dy = e.clientY - startMouseY;

        // Update pan offsets (scale the movement by 1/zoomLevel to make it feel natural)
        panX = startPanX + dx / zoomLevel;
        panY = startPanY + dy / zoomLevel;

        updateGridTransform();
        // Request animation frame for smooth updates (optimization)
        requestAnimationFrame(updateVisibleHexes); 
    }

    function handleMouseUp() {
        if (isPanning) {
            isPanning = false;
            gridContainer.style.cursor = 'grab';
            // Final render/cull check after panning stops
            updateVisibleHexes(); 
        }
    }
    
    // 2. Zooming Logic
    function handleWheel(e) {
        e.preventDefault(); // Stop default scrolling behavior

        // Determine zoom direction and factor (e.g., 10% per scroll step)
        const zoomDelta = e.deltaY * -0.001; // Scale factor for delta

        // Update zoom level, clamping it between min and max
        const newZoom = Math.min(
            hexConfig.zoomMax, 
            Math.max(hexConfig.zoomMin, zoomLevel * (1 + zoomDelta))
        );

        // Calculate a slight pan adjustment to zoom towards the mouse cursor (pinching effect)
        const mouseX = e.clientX;
        const mouseY = e.clientY;

        // Position of mouse relative to the center of the grid container
        const relX = mouseX - window.innerWidth / 2;
        const relY = mouseY - window.innerHeight / 2;
        
        // Adjust pan to keep the point under the cursor stable during zoom
        panX -= relX * (1/newZoom - 1/zoomLevel);
        panY -= relY * (1/newZoom - 1/zoomLevel);

        zoomLevel = newZoom;

        updateGridTransform();
        requestAnimationFrame(updateVisibleHexes);
    }
    
    // --- Initialization ---

    function init() {
        // Set initial pan to center the (0,0) hex
        // Since we already calculated the offset in updateVisibleHexes, we start at 0,0 pan
        panX = 0;
        panY = 0;
        zoomLevel = 1.0;

        // Set up event listeners
        document.addEventListener('mousedown', handleMouseDown);
        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);
        document.addEventListener('wheel', handleWheel, { passive: false });
        window.addEventListener('resize', updateVisibleHexes); // Handle window resize

        // Initial render
        updateGridTransform();
        updateVisibleHexes();
    }

    // Start the application
    init();
});
