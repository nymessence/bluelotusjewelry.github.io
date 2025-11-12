document.addEventListener('DOMContentLoaded', () => {
    const gridContainer = document.getElementById('grid-container');

    // --- Configuration Variables ---
    const hexConfig = {
        radius: 200,         // hexRadius (px) - Still defined here for core geometry, but should match CSS
        zoomMin: 0.25,
        zoomMax: 4.0,
        colorMap: ['color-3', 'color-2', 'color-1'], 
    };

    // --- Dynamic Geometric Constants ---
    let GAP_RATIO = 0.05; // Default value, will be updated by CSS
    let R = hexConfig.radius;
    let GAP_SIZE = R * GAP_RATIO;
    
    const SQRT3 = Math.sqrt(3);

    // Tiling constants (Distance between centers of adjacent hexes)
    let TILE_W = SQRT3 * R;   
    let TILE_H = 1.5 * R;     
    
    // Bounding Box Dimensions
    let HEX_BOUNDING_W = SQRT3 * R; 
    let HEX_BOUNDING_H = 2 * R;     
    
    // --- State Variables ---
    let panX = 0;       
    let panY = 0;       
    let zoomLevel = 1.0;
    const renderedHexes = new Map();
    const BUFFER = 6;   

    // --- Helper Functions (No Change) ---

    function hexToPixel(q, r) {
        const x = TILE_W * (q + r / 2);
        const y = TILE_H * r;
        return { x, y };
    }

    function getColorClass(q, r) {
        const index = ( (q - r) % 3 + 3) % 3; 
        return hexConfig.colorMap[index];
    }

    function updateGridTransform() {
        const centerPanX = panX + window.innerWidth / 2;
        const centerPanY = panY + window.innerHeight / 2;
        gridContainer.style.transform = `translate(${centerPanX}px, ${centerPanY}px) scale(${zoomLevel})`;
    }

    // --- Rendering and Culling (GAP_SIZE variable usage remains the same) ---

    function updateVisibleHexes() {
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;

        const invZoom = 1 / zoomLevel;
        const viewCenterPixelX = (-panX) * invZoom;
        const viewCenterPixelY = (-panY) * invZoom;

        const qRange = Math.ceil((viewportWidth * invZoom / TILE_W) / 2) + BUFFER;
        const rRange = Math.ceil((viewportHeight * invZoom / TILE_H) / 2) + BUFFER;

        const approxR = Math.round(viewCenterPixelY / TILE_H);
        const approxQ = Math.round((viewCenterPixelX - TILE_W * (approxR / 2)) / TILE_W);

        const hexesToKeep = new Set();

        for (let r = approxR - rRange; r <= approxR + rRange; r++) {
            const qStart = approxQ - qRange;
            const qEnd = approxQ + qRange;

            for (let q = qStart; q <= qEnd; q++) {
                const key = `${q},${r}`;
                hexesToKeep.add(key);

                if (!renderedHexes.has(key)) {
                    const hexElement = document.createElement('div');
                    hexElement.className = `hexagon ${getColorClass(q, r)}`; 
                    
                    const { x: centerX, y: centerY } = hexToPixel(q, r);
                    
                    // Uses the dynamically calculated GAP_SIZE
                    const finalX = centerX - HEX_BOUNDING_W / 2 + GAP_SIZE;
                    const finalY = centerY - HEX_BOUNDING_H / 2 + GAP_SIZE;

                    hexElement.style.left = `${finalX}px`;
                    hexElement.style.top = `${finalY}px`;

                    gridContainer.appendChild(hexElement);
                    renderedHexes.set(key, hexElement);
                }
            }
        }

        renderedHexes.forEach((element, key) => {
            if (!hexesToKeep.has(key)) {
                element.remove();
                renderedHexes.delete(key);
            }
        });
    }

    // --- Input Handlers (No Change) ---

    // ... (handleMouseDown, handleMouseMove, handleMouseUp, handleWheel functions remain the same) ...
    // Note: They use panX, panY, and zoomLevel, which are not affected by the config reading.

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

        panX = startPanX + dx * (1 / zoomLevel);
        panY = startPanY + dy * (1 / zoomLevel);

        updateGridTransform();
        requestAnimationFrame(updateVisibleHexes); 
    }

    function handleMouseUp() {
        if (isPanning) {
            isPanning = false;
            gridContainer.style.cursor = 'grab';
            updateVisibleHexes(); 
        }
    }
    
    function handleWheel(e) {
        e.preventDefault(); 

        const zoomDelta = e.deltaY * -0.005; 
        const newZoom = Math.min(
            hexConfig.zoomMax, 
            Math.max(hexConfig.zoomMin, zoomLevel + zoomDelta)
        );

        if (newZoom === zoomLevel) return;

        const mouseX = e.clientX;
        const mouseY = e.clientY;
        
        const relX = mouseX - (panX + window.innerWidth / 2);
        const relY = mouseY - (panY + window.innerHeight / 2);
        
        panX -= relX * (1/newZoom - 1/zoomLevel);
        panY -= relY * (1/newZoom - 1/zoomLevel);

        zoomLevel = newZoom;

        updateGridTransform();
        requestAnimationFrame(updateVisibleHexes);
    }

    // --- Initialization ---

    function init() {
        // 1. READ VALUES FROM CSS
        const rootStyles = getComputedStyle(document.documentElement);
        
        // Read the ratio (must be parseFloat)
        const cssGapRatio = rootStyles.getPropertyValue('--hex-gap-ratio').trim();
        GAP_RATIO = parseFloat(cssGapRatio) || 0.05;

        // Read the radius (must be parsed to integer)
        const cssRadius = rootStyles.getPropertyValue('--hex-radius').trim();
        R = parseInt(cssRadius, 10) || 80;

        // 2. RECALCULATE DEPENDENT GEOMETRIC CONSTANTS
        TILE_W = SQRT3 * R;   
        TILE_H = 1.5 * R;     
        HEX_BOUNDING_W = SQRT3 * R; 
        HEX_BOUNDING_H = 2 * R; 
        GAP_SIZE = R * GAP_RATIO; // Recalculate GAP_SIZE based on new R and GAP_RATIO

        // 3. SET INITIAL STATE AND LISTENERS
        panX = 0;
        panY = 0;
        zoomLevel = 1.0;

        document.addEventListener('mousedown', handleMouseDown);
        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);
        document.addEventListener('wheel', handleWheel, { passive: false });
        window.addEventListener('resize', updateVisibleHexes); 

        updateGridTransform();
        updateVisibleHexes();
    }

    // Start the application
    init();
});
