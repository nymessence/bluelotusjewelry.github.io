document.addEventListener('DOMContentLoaded', () => {
    // CRITICAL CHECK: Ensure grid-container exists.
    const gridContainer = document.getElementById('grid-container');
    if (!gridContainer) {
        console.error("Error: The HTML element with id 'grid-container' was not found. Cannot initialize grid.");
        return;
    }

    const root = document.documentElement;

    // --- Configuration Variables ---
    const hexConfig = {
        zoomMin: 0.25,
        zoomMax: 4.0,
        // Color indices corresponding to CSS classes: color-3, color-2, color-1
        colorMap: ['color-3', 'color-2', 'color-1'], 
    };

    // --- Dynamic Geometric Constants (Declared at top scope) ---
    let GAP_RATIO = 0.05;
    let R = 200; 
    const SQRT3 = Math.sqrt(3);
    const EPSILON = 1; // Small buffer for hit testing
    const BUFFER = 12; // Extra tiles to render outside the viewport

    let TILE_W; 
    let TILE_H; 
    let HEX_BOUNDING_W; 
    let HEX_BOUNDING_H; 
    let GAP_SIZE;
    let baseScale = 1.0; // CRITICAL: Scale factor to create the visual gap

    // --- State Variables ---
    let panX = 0;
    let panY = 0;
    let zoomLevel = 1.0;
    const renderedHexes = new Map();

    let activeHex = null;

    // --- rAF Optimization States ---
    let isRotating = false;
    let lastMouseEvent = null;
    
    // --- Pan State ---
    let isPanning = false;
    let startPanX = 0;
    let startPanY = 0;
    let startMouseX = 0;
    let startMouseY = 0;

    // --- Helper Functions ---

    /**
     * Updates geometric constants based on R and GAP_RATIO.
     */
    function updateGeometricConstants() {
        TILE_W = SQRT3 * R;     
        TILE_H = 1.5 * R;       
        HEX_BOUNDING_W = SQRT3 * R; 
        HEX_BOUNDING_H = 2 * R;     
        GAP_SIZE = R * GAP_RATIO;
        
        // CRITICAL FIX: Base scale creates the visual gap (1 - 2 * ratio)
        baseScale = 1.0 - 2 * GAP_RATIO; 
    }
    
    /**
     * Sets the transform property for a hexagon element, applying the scale and rotation.
     */
    function setHexTransform(element, isHovered, rotateX = 0, rotateY = 0) {
        const scale = isHovered ? (baseScale * 1.02) : baseScale;
        const translateZ = isHovered ? 20 : 0;

        element.style.transform = `
            translate(var(--hex-gap-size), var(--hex-gap-size)) 
            translateZ(${translateZ}px) 
            scale(${scale}) 
            rotateX(${rotateX}deg) 
            rotateY(${rotateY}deg)
        `;
    }

    /**
     * Calculates the center pixel coordinates for a given offset coordinate (q, r).
     */
    function hexToPixel(q, r) {
        const y = TILE_H * r + R;
        const offset = (r % 2 !== 0) ? HEX_BOUNDING_W / 2 : 0;
        const x = HEX_BOUNDING_W * q + offset;
        
        return { x, y };
    }

    /**
     * CRITICAL FIX: Ensures no two adjacent hexagons share the same color (3-coloring).
     * This robust method maps the offset coordinates (q, r) back to an equivalent
     * cube coordinate system (x, z) for correct 3-coloring.
     */
    function getColorClass(q, r) {
        // Map odd-R offset to Cube coordinates (x, z)
        const x = q - Math.floor(r / 2);
        const z = r;
        
        // Standard 3-coloring formula for cube coordinates: (x - z) % 3
        // The + 3 and % 3 ensures the result is always 0, 1, or 2, even for negative coordinates.
        const index = ((x - z) % 3 + 3) % 3;
        
        return hexConfig.colorMap[index];
    }

    function updateGridTransform() {
        const centerPanX = panX + window.innerWidth / 2;
        const centerPanY = panY + window.innerHeight / 2;
        gridContainer.style.transform = `translate(${centerPanX}px, ${centerPanY}px) scale(${zoomLevel})`;
    }

    // --- Debug Panel Logic ---
    function setupDebugPanel(rootStyles) {
        const urlParams = new URLSearchParams(window.location.search);
        const debugPanel = document.getElementById('debug-panel');

        if (!urlParams.get('debug')) {
            if (debugPanel) debugPanel.remove();
            return;
        }

        if (debugPanel) debugPanel.style.display = 'block';

        const getCssVar = (name) => {
            let value = rootStyles.getPropertyValue(name).trim();
            if (value.startsWith('"') && value.endsWith('"')) {
                value = value.substring(1, value.length - 1);
            }
            return value;
        };

        const safeInit = (id, property, handler) => {
            const element = document.getElementById(id);
            if (element) {
                if (property && 'value' in element) {
                     try {
                         const cssValue = getCssVar(property);
                         element.value = cssValue.replace(/["']/g, ""); 
                     } catch(e) {
                         console.warn(`Could not initialize debug property ${property} for element ${id}:`, e);
                     }
                }
                if (handler) {
                     element.addEventListener('input', handler);
                }
                return element;
            }
            return null;
        };

        // Initialize and bind color pickers
        safeInit('dbg-bg-color', '--bg-color', (e) => {
            root.style.setProperty('--bg-color', e.target.value);
            document.body.style.backgroundColor = e.target.value;
        });
        safeInit('dbg-color-1', '--color-1', (e) => {
            root.style.setProperty('--color-1', e.target.value);
            updateVisibleHexes();
        });
        safeInit('dbg-color-2', '--color-2', (e) => {
            root.style.setProperty('--color-2', e.target.value);
            updateVisibleHexes();
        });
        safeInit('dbg-color-3', '--color-3', (e) => {
            root.style.setProperty('--color-3', e.target.value);
            updateVisibleHexes();
        });

        // Special handling for gap ratio
        const gapRatioInput = safeInit('dbg-gap-ratio', null, (e) => {
            const newRatio = parseFloat(e.target.value) || 0;
            const span = document.getElementById('dbg-gap-ratio-value');
            if (span) span.textContent = newRatio.toFixed(3);
            
            root.style.setProperty('--hex-gap-ratio', newRatio);
            
            GAP_RATIO = newRatio;
            updateGeometricConstants();

            updateVisibleHexes(true); 
        });
        
        const gapRatioValueSpan = document.getElementById('dbg-gap-ratio-value');
        if (gapRatioInput && gapRatioValueSpan) {
            gapRatioInput.value = GAP_RATIO; 
            gapRatioValueSpan.textContent = GAP_RATIO.toFixed(3);
        }
    }


    function getHexViewportCenter(hexElement) {
        const style = getComputedStyle(hexElement);
        const left = parseFloat(style.left);
        const top = parseFloat(style.top);
        
        const hexCenterXInGrid = left + HEX_BOUNDING_W / 2;
        const hexCenterYInGrid = top + HEX_BOUNDING_H / 2;

        const centerPanX = panX + window.innerWidth / 2;
        const centerPanY = panY + window.innerHeight / 2;

        const viewportX = centerPanX + hexCenterXInGrid * zoomLevel;
        const viewportY = centerPanY + hexCenterYInGrid * zoomLevel;

        return { x: viewportX, y: viewportY };
    }

    /**
     * Performs hit test to find which hex the mouse is over.
     */
    function findHexAtMouse(mouseX, mouseY) {
        
        for (const hex of renderedHexes.values()) {
            const center = getHexViewportCenter(hex);
            
            // Use R * baseScale for accurate collision detection
            const R_scaled = R * zoomLevel * baseScale; 
            const R_inner_scaled = R_scaled; 
            const W_inner_scaled = SQRT3 * R_inner_scaled;

            const x = mouseX - center.x;
            const y = mouseY - center.y;
            
            // Check bounding box
            if (x < -W_inner_scaled / 2 - EPSILON || x > W_inner_scaled / 2 + EPSILON ||
                y < -R_inner_scaled || y > R_inner_scaled) {
                continue;
            }

            // Check hexagonal shape (using diamond clipping)
            if (Math.abs(y) > R_inner_scaled - Math.abs(x) / SQRT3 + EPSILON) {
                 continue;
            }
            
            return hex;
        }
        return null;
    }


    function updateHexRotation() {
        if (!activeHex || !lastMouseEvent) {
            isRotating = false;
            return;
        }

        const center = getHexViewportCenter(activeHex);
        const R_scaled = R * zoomLevel; 
        
        const offsetX = (lastMouseEvent.clientX - center.x) / R_scaled;
        const offsetY = (lastMouseEvent.clientY - center.y) / R_scaled;

        const maxRotation = 15;
        
        const rotateY = -offsetX * maxRotation;
        const rotateX = offsetY * maxRotation;

        activeHex.style.transform = `
            translate(var(--hex-gap-size), var(--hex-gap-size))
            translateZ(20px)
            scale(${baseScale * 1.02}) 
            rotateX(${rotateX}deg)
            rotateY(${rotateY}deg)
        `;

        requestAnimationFrame(updateHexRotation);
    }


    function handleHexHover(e) {
        if (isPanning) return;
        
        lastMouseEvent = e;

        let newActiveHex = findHexAtMouse(e.clientX, e.clientY);
        
        if (newActiveHex !== activeHex) {
            if (activeHex) {
                activeHex.classList.remove('rotating-hex');
                // Set back to base scale
                setHexTransform(activeHex, false);
                isRotating = false;
            }
            if (newActiveHex) {
                activeHex = newActiveHex;
                activeHex.classList.add('rotating-hex');
                // Set to hover scale (initial 0 rotation)
                setHexTransform(activeHex, true);
                
                if (!isRotating) {
                    isRotating = true;
                    requestAnimationFrame(updateHexRotation);
                }
            } else {
                activeHex = null;
                isRotating = false;
                lastMouseEvent = null;
            }
        }
    }


    function updateVisibleHexes(forceRedraw = false) {
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;

        const invZoom = 1 / zoomLevel;
        const viewCenterPixelX = (-panX) * invZoom;
        const viewCenterPixelY = (-panY) * invZoom;

        if (HEX_BOUNDING_W <= 0 || TILE_H <= 0 || R <= 0) {
            console.error("Rendering skipped: Geometric constants are zero or invalid.");
            return;
        }
        
        const qRange = Math.ceil((viewportWidth * invZoom / HEX_BOUNDING_W) / 2) + BUFFER;
        const rRange = Math.ceil((viewportHeight * invZoom / TILE_H) / 2) + BUFFER;

        const approxR_center_offset = (viewCenterPixelY - R) / TILE_H;
        const approxR = Math.floor(approxR_center_offset);

        const offset = (approxR % 2 !== 0) ? HEX_BOUNDING_W / 2 : 0;
        const approxQ = Math.floor((viewCenterPixelX - offset) / HEX_BOUNDING_W);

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
                    
                    const finalX = centerX - HEX_BOUNDING_W / 2;
                    const finalY = centerY - HEX_BOUNDING_H / 2;

                    hexElement.style.left = `${finalX}px`;
                    hexElement.style.top = `${finalY}px`;
                    
                    setHexTransform(hexElement, false);

                    gridContainer.appendChild(hexElement);
                    renderedHexes.set(key, hexElement);
                } else {
                    const hexElement = renderedHexes.get(key);
                    // Always update color class (important if colors are changed via debug)
                    hexElement.className = `hexagon ${getColorClass(q, r)}`; 
                    
                    if (forceRedraw) {
                        setHexTransform(hexElement, false);
                    }
                }
            }
        }

        // Remove hexes that are out of the viewport bounds
        renderedHexes.forEach((element, key) => {
            if (!hexesToKeep.has(key)) {
                if (element === activeHex) {
                    activeHex.classList.remove('rotating-hex');
                    setHexTransform(activeHex, false);
                    activeHex = null;
                    isRotating = false;
                }
                element.remove();
                renderedHexes.delete(key);
            }
        });
    }

    // --- Input Handlers (Pan and Zoom) ---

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

    let panUpdateScheduled = false;

    function handleMouseMove(e) {
        if (isPanning) {
            const dx = e.clientX - startMouseX;
            const dy = e.clientY - startMouseY;

            panX = startPanX + dx * (1 / zoomLevel);
            panY = startPanY + dy * (1 / zoomLevel);

            updateGridTransform();
            
            if (!panUpdateScheduled) {
                panUpdateScheduled = true;
                requestAnimationFrame(() => {
                    updateVisibleHexes();
                    panUpdateScheduled = false;
                });
            }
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
        
        const gridCenterX = panX * zoomLevel + window.innerWidth / 2;
        const gridCenterY = panY * zoomLevel + window.innerHeight / 2;

        const relX = mouseX - gridCenterX;
        const relY = mouseY - gridCenterY;
        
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

        let cssRadiusValue = rootStyles.getPropertyValue('--hex-radius').trim();
        cssRadiusValue = cssRadiusValue.replace('px', '').replace(/[""]/g, ''); 
        
        R = parseInt(cssRadiusValue, 10) || 200; 
        
        if (R < 10) {
            console.warn(`CRITICAL: Hex Radius (R) is ${R}. Using fallback R=200.`);
            R = 200; 
        }

        // 2. RECALCULATE DEPENDENT GEOMETRIC CONSTANTS AND BASE SCALE
        updateGeometricConstants();

        // 3. Setup Debug Panel 
        setupDebugPanel(rootStyles);

        // 4. SET INITIAL STATE AND LISTENERS
        panX = 0;
        panY = 0;
        zoomLevel = 1.0;

        document.addEventListener('mousedown', handleMouseDown);
        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);
        document.addEventListener('wheel', handleWheel, { passive: false });
        window.addEventListener('resize', updateVisibleHexes);
        
        document.addEventListener('mousemove', handleHexHover);
        gridContainer.style.cursor = 'grab';

        updateGridTransform();
        updateVisibleHexes();
    }

    // Start the application
    init();
});
