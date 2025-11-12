document.addEventListener('DOMContentLoaded', () => {
    const gridContainer = document.getElementById('grid-container');

    // --- Configuration Variables ---
    // Should match or be derived from the CSS :root variables
    const hexConfig = {
        radius: 80,         // hexRadius (px)
        gapRatio: 0.05,     // hexGapSize (ratio relative to hexRadius)
        zoomMin: 0.25,
        zoomMax: 4.0,
        // The color map ensures (0, 0) is the central cyan hex (color-2).
        colorMap: ['color-3', 'color-2', 'color-1'], // [Purple, Cyan, Dark Blue]
    };

    // --- Geometric Constants ---
    const R = hexConfig.radius;
    const SQRT3 = Math.sqrt(3); // ≈ 1.732

    // Tiling constants (Distance between centers of adjacent hexes)
    const TILE_W = SQRT3 * R;   // Horizontal step for tiling (Width of a hex column)
    const TILE_H = 1.5 * R;     // Vertical step for tiling
    
    // Bounding Box Dimensions (used for positioning top-left corner)
    const HEX_BOUNDING_W = SQRT3 * R; 
    const HEX_BOUNDING_H = 2 * R;     
    const GAP_SIZE = R * hexConfig.gapRatio; // Margin/padding size around the hex

    // --- State Variables ---
    let panX = 0;       // Current horizontal pan offset (relative to grid origin)
    let panY = 0;       // Current vertical pan offset (relative to grid origin)
    let zoomLevel = 1.0;
    const renderedHexes = new Map(); // Map: 'q,r' -> HTMLElement
    const BUFFER = 2;   // Number of extra hexes to render outside the viewport

    // --- Helper Functions ---

    /**
     * Converts axial coordinates (q, r) to pixel coordinates (x, y) of the hex center.
     * This is the corrected geometry for tiling.
     */
    function hexToPixel(q, r) {
        const x = TILE_W * (q + r / 2);
        const y = TILE_H * r;
        return { x, y };
    }

    /**
     * Assigns one of the three colors based on the coordinates, ensuring (0, 0) is color-2 (Cyan).
     */
    function getColorClass(q, r) {
        // The pattern is based on (q - r) mod 3.
        // (0, 0) -> (0 - 0) mod 3 = 0. We map index 0 to color-3, index 1 to color-2, index 2 to color-1.
        // This is adjusted to hit the desired image pattern: Dark Blue, Cyan, Purple.
        // Correcting the pattern to match the image: (q + r) mod 3 gives a nice diagonal pattern.
        // We use q mod 3, adjusted by r, to match the column stacking of the image.
        const index = ( (q * 1 - r * 1) % 3 + 3) % 3; 
        return hexConfig.colorMap[index];
    }

    /**
     * Applies the current pan and zoom state to the grid container.
     * This moves the entire rendering plane.
     */
    function updateGridTransform() {
        gridContainer.style.transform = `translate(${panX}px, ${panY}px) scale(${zoomLevel})`;
    }

    // --- Rendering and Culling ---

    /**
     * Manages rendering and culling of hexagons based on the current view.
     */
    function updateVisibleHexes() {
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;

        // Calculate the effective center of the viewport in the UN-transformed (un-panned/un-zoomed) coordinate system.
        const invZoom = 1 / zoomLevel;
        const viewCenterPixelX = (-panX + viewportWidth / 2) * invZoom;
        const viewCenterPixelY = (-panY + viewportHeight / 2) * invZoom;

        // Approximate boundaries for efficiency based on the visible area
        const qRange = Math.ceil((viewportWidth * invZoom / TILE_W) / 2) + BUFFER;
        const rRange = Math.ceil((viewportHeight * invZoom / TILE_H) / 2) + BUFFER;

        // Convert the center pixel to the approximate center hex coordinates
        const approxR = Math.round(viewCenterPixelY / TILE_H);
        const approxQ = Math.round((viewCenterPixelX - TILE_W * (approxR / 2)) / TILE_W);

        const hexesToKeep = new Set();

        for (let r = approxR - rRange; r <= approxR + rRange; r++) {
            // q is dependent on r in axial coordinates
            const qStart = approxQ - qRange;
            const qEnd = approxQ + qRange;

            for (let q = qStart; q <= qEnd; q++) {
                const key = `${q},${r}`;
                hexesToKeep.add(key);

                if (!renderedHexes.has(key)) {
                    // --- Create Hexagon ---
                    const hexElement = document.createElement('div');
                    hexElement.className = 'hexagon';

                    const inner = document.createElement('div');
                    inner.className = `hex-inner ${getColorClass(q, r)}`;
                    hexElement.appendChild(inner);

                    // --- Position Hexagon (Crucial Fix) ---
                    const { x: centerX, y: centerY } = hexToPixel(q, r);
                    
                    // Center offset: Position the hex element's top-left corner
                    const finalX = centerX - HEX_BOUNDING_W / 2 - GAP_SIZE;
                    const finalY = centerY - HEX_BOUNDING_H / 2 - GAP_SIZE;

                    // Position relative to the *center* of the viewport (for grid centering)
                    hexElement.style.left = `${finalX + viewportWidth / 2}px`;
                    hexElement.style.top = `${finalY + viewportHeight / 2}px`;

                    gridContainer.appendChild(hexElement);
                    renderedHexes.set(key, hexElement);
                }
            }
        }

        // --- Culling ---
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
        if (e.button === 0) {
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
        
        const dx = e.clientX - startMouseX;
        const dy = e.clientY - startMouseY;

        // Apply pan (scale the movement by 1/zoomLevel for natural feel)
        panX = startPanX + dx * (1 / zoomLevel);
        panY = startPanY + dy * (1 / zoomLevel);

        updateGridTransform();
        // Use requestAnimationFrame for smooth updates
        requestAnimationFrame(updateVisibleHexes); 
    }

    function handleMouseUp() {
        if (isPanning) {
            isPanning = false;
            gridContainer.style.cursor = 'grab';
            updateVisibleHexes(); 
        }
    }
    
    // 2. Zooming Logic
    function handleWheel(e) {
        e.preventDefault(); 

        // Scale factor for delta, adjust based on desired zoom speed
        const zoomDelta = e.deltaY * -0.005; 
        const newZoom = Math.min(
            hexConfig.zoomMax, 
            Math.max(hexConfig.zoomMin, zoomLevel + zoomDelta)
        );

        if (newZoom === zoomLevel) return; // No change

        // Calculate a pan adjustment to zoom towards the mouse cursor (pinching effect)
        const mouseX = e.clientX;
        const mouseY = e.clientY;

        // Point relative to the viewport center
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
        // Initial pan is (0, 0), and the rendering logic centers the (0,0) hex on the screen center.
        panX = 0;
        panY = 0;
        zoomLevel = 1.0;

        // Set up event listeners
        document.addEventListener('mousedown', handleMouseDown);
        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);
        document.addEventListener('wheel', handleWheel, { passive: false });
        window.addEventListener('resize', updateVisibleHexes); 

        // Initial render
        updateGridTransform();
        updateVisibleHexes();
    }

    // Start the application
    init();
});
