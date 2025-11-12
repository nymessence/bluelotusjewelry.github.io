document.addEventListener('DOMContentLoaded', () => {
    const gridContainer = document.getElementById('grid-container');

    // --- Configuration Variables ---
    const hexConfig = {
        zoomMin: 0.25,
        zoomMax: 4.0,
        colorMap: ['color-3', 'color-2', 'color-1'], 
    };

    // --- Dynamic Geometric Constants ---
    let GAP_RATIO = 0.05; 
    let R = 200;         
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
    const BUFFER = 6; 
    
    let activeHex = null; 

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
     * Calculates the center of a hexagon element relative to the viewport
     * using stable grid math and current transform state. (Fix for glitching)
     */
    function getHexViewportCenter(hexElement) {
        // 1. Get the hex's fixed position relative to the grid origin (0,0) from CSS style
        const style = getComputedStyle(hexElement);
        const left = parseFloat(style.left);
        const top = parseFloat(style.top);
        
        // Center of the hex element *in grid coordinates*
        // left/top refer to the element's top-left corner. We add half the bounding box size.
        const hexCenterXInGrid = left + HEX_BOUNDING_W / 2;
        const hexCenterYInGrid = top + HEX_BOUNDING_H / 2;

        // 2. Apply the grid container's transform (pan, center offset, and zoom)
        
        // Grid center offset (from updateGridTransform):
        const centerPanX = panX + window.innerWidth / 2;
        const centerPanY = panY + window.innerHeight / 2;

        // Viewport position calculation:
        const viewportX = centerPanX + hexCenterXInGrid * zoomLevel;
        const viewportY = centerPanY + hexCenterYInGrid * zoomLevel;

        return { x: viewportX, y: viewportY };
    }


    /**
     * Handles the rotation and visual feedback based on mouse position.
     */
    function handleHexHover(e) {
        const targetElement = document.elementFromPoint(e.clientX, e.clientY);
        let newActiveHex = null;

        if (targetElement && targetElement.classList.contains('hexagon')) {
            newActiveHex = targetElement;
        }

        // 1. Handle Hexagon Change
        if (newActiveHex !== activeHex) {
            if (activeHex) {
                // Reset old hex
                activeHex.classList.remove('rotating-hex');
                activeHex.style.transform = `translateZ(0) scale(1)`; 
            }
            if (newActiveHex) {
                // Activate new hex
                newActiveHex.classList.add('rotating-hex');
                newActiveHex.style.transform = `translateZ(20px) scale(1.02) rotateX(0deg) rotateY(0deg)`; 
            }
            activeHex = newActiveHex;
        }

        // 2. Calculate and Apply Dynamic Rotation
        if (activeHex) {
            // FIX: Use stable grid math
            const center = getHexViewportCenter(activeHex); 
            
            // Calculate mouse position relative to the hex center (-1 to 1 range)
            const halfWidth = activeHex.clientWidth / 2;
            const halfHeight = activeHex.clientHeight / 2;
            
            // Normalize offset by current scale
            const offsetX = (e.clientX - center.x) / (halfWidth * zoomLevel);
            const offsetY = (e.clientY - center.y) / (halfHeight * zoomLevel);

            const maxRotation = 15; 
            
            const rotateY = -offsetX * maxRotation; 
            const rotateX = offsetY * maxRotation;  
            
            // Reapply static lift/scale along with dynamic rotation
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
        
        document.addEventListener('mousemove', handleHexHover);

        updateGridTransform();
        updateVisibleHexes();
    }

    // Start the application
    init();
});
