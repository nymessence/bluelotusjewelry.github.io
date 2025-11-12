document.addEventListener('DOMContentLoaded', () => {
    const gridContainer = document.getElementById('grid-container');

    // --- Configuration Variables ---
    // Core config remains here, but radius and gapRatio are read from CSS in init()
    const hexConfig = {
        zoomMin: 0.25,
        zoomMax: 4.0,
        colorMap: ['color-3', 'color-2', 'color-1'], 
    };

    // --- Dynamic Geometric Constants ---
    let GAP_RATIO = 0.05; // Will be read from CSS
    let R = 200;          // Will be read from CSS
    const SQRT3 = Math.sqrt(3);

    let TILE_W = SQRT3 * R;   
    let TILE_H = 1.5 * R;     
    let HEX_BOUNDING_W = SQRT3 * R; 
    let HEX_BOUNDING_H = 2 * R;     
    let GAP_SIZE = R * GAP_RATIO; 

    // --- State Variables ---
    let panX = 0;       
    let panY = 0;       
    let zoomLevel = 1.0;
    const renderedHexes = new Map();
    const BUFFER = 6; // Ensures full screen coverage
    
    let activeHex = null; // Stores the currently hovered hex element

    // --- Helper Functions ---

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

    // --- Dynamic Rotation Logic ---

    /**
     * Calculates the center of a hexagon element relative to the viewport.
     */
    function getHexCenter(hexElement) {
        const rect = hexElement.getBoundingClientRect();
        // Uses the current position and dimensions, accounting for scale/pan
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        return { x: centerX, y: centerY };
    }

    /**
     * Handles the rotation and visual feedback based on mouse position.
     */
    function handleHexHover(e) {
        // Find the hexagon element under the cursor
        const targetElement = document.elementFromPoint(e.clientX, e.clientY);
        let newActiveHex = null;

        if (targetElement && targetElement.classList.contains('hexagon')) {
            newActiveHex = targetElement;
        }

        // 1. Handle Hexagon Change (Mouse entered new hex or left previous)
        if (newActiveHex !== activeHex) {
            if (activeHex) {
                // Reset old hex
                activeHex.classList.remove('rotating-hex');
                // Ensure reset uses the transition set in CSS
                activeHex.style.transform = `translateZ(0) scale(1)`; 
            }
            if (newActiveHex) {
                // Activate new hex
                newActiveHex.classList.add('rotating-hex');
                // Initial lift/scale is set here
            }
            activeHex = newActiveHex;
        }

        // 2. Calculate and Apply Dynamic Rotation
        if (activeHex) {
            const center = getHexCenter(activeHex);
            
            // Calculate mouse position relative to the hex center (-1 to 1 range)
            const offsetX = (e.clientX - center.x) / (activeHex.clientWidth / 2) * zoomLevel;
            const offsetY = (e.clientY - center.y) / (activeHex.clientHeight / 2) * zoomLevel;

            // Define max rotation degrees
            const maxRotation = 15; 
            
            // Rotation calculation: 
            // - offsetX (moving right) -> rotates left (negative Y-axis rotation)
            // - offsetY (moving down) -> rotates up (positive X-axis rotation)
            const rotateY = -offsetX * maxRotation; 
            const rotateX = offsetY * maxRotation;  
            
            // Apply all transforms together, including the static lift and scale
            activeHex.style.transform = `
                translateZ(20px) 
                scale(1.02)
                rotateX(${rotateX}deg) 
                rotateY(${rotateY}deg)
            `;
        }
    }


    // --- Rendering and Culling ---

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

    // --- Input Handlers (Pan and Zoom) ---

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
            
            // Prevent dynamic hover during drag
            document.removeEventListener('mousemove', handleHexHover); 
        }
    }

    function handleMouseMove(e) {
        if (isPanning) {
            const dx = e.clientX - startMouseX;
            const dy = e.clientY - startMouseY;

            panX = startPanX + dx * (1 / zoomLevel);
            panY = startPanY + dy * (1 / zoomLevel);

            updateGridTransform();
            requestAnimationFrame(updateVisibleHexes); 
        }
    }

    function handleMouseUp() {
        if (isPanning) {
            isPanning = false;
            gridContainer.style.cursor = 'grab';
            updateVisibleHexes();
            
            // Re-enable dynamic hover after drag
            document.addEventListener('mousemove', handleHexHover); 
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
        
        const cssGapRatio = rootStyles.getPropertyValue('--hex-gap-ratio').trim();
        GAP_RATIO = parseFloat(cssGapRatio) || 0.05;

        const cssRadius = rootStyles.getPropertyValue('--hex-radius').trim();
        R = parseInt(cssRadius, 10) || 80;

        // 2. RECALCULATE DEPENDENT GEOMETRIC CONSTANTS
        TILE_W = SQRT3 * R;   
        TILE_H = 1.5 * R;     
        HEX_BOUNDING_W = SQRT3 * R; 
        HEX_BOUNDING_H = 2 * R; 
        GAP_SIZE = R * GAP_RATIO;

        // 3. SET INITIAL STATE AND LISTENERS
        panX = 0;
        panY = 0;
        zoomLevel = 1.0;

        document.addEventListener('mousedown', handleMouseDown);
        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);
        document.addEventListener('wheel', handleWheel, { passive: false });
        window.addEventListener('resize', updateVisibleHexes); 
        
        // Dynamic hover listener (initially active)
        document.addEventListener('mousemove', handleHexHover);

        updateGridTransform();
        updateVisibleHexes();
    }

    // Start the application
    init();
});
