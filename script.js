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
        // Color indices corresponding to classes (assuming classes are .color-1, .color-2, .color-3)
        // This array maps index 0 to .color-1, 1 to .color-2, 2 to .color-3
        // Note: The coloring formula (x-z)%3 naturally produces indices 0, 1, 2.
        colorMap: ['color-3', 'color-2', 'color-1'], 
    };

    // --- Dynamic Geometric Constants (Initialized from CSS or defaults) ---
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
    let baseScale = 1.0; 
    
    // --- Debug State ---
    const urlParams = new URLSearchParams(window.location.search);
    const isDebugMode = urlParams.get('debug') !== null;
    let isNumberOverlayVisible = isDebugMode; 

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
    
    // Direction vectors for CUBE coordinates (x, z) 
    // Sequence for counter-clockwise spiral starting at the NE corner, moving South first.
    const CUBE_DIRECTIONS = [
        { x: 0, z: 1 },   // S
        { x: -1, z: 1 },  // SW
        { x: -1, z: 0 },  // W
        { x: 0, z: -1 },  // N
        { x: 1, z: -1 },  // NE
        { x: 1, z: 0 }    // E 
    ];

    /**
     * Maps Odd-R Offset coordinates (q, r) to Cube coordinates (x, z).
     */
    function offsetToCube(q, r) {
        const x = q - Math.floor(r / 2);
        const z = r;
        return { x, z };
    }
    
    /**
     * Calculates the Manhattan distance in the cube grid (ring distance).
     */
    function cubeDistance(x, z) {
        const y = -x - z;
        return Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
    }

    /**
     * Calculates the stable sequential number based on an outward spiral.
     */
    function generateSpiralNumber(q, r) {
        const { x, z } = offsetToCube(q, r);

        if (x === 0 && z === 0) return 1;

        const distance = cubeDistance(x, z);
        
        // Safety: Limit calculation depth for performance
        if (distance > 50) { 
             return `R${distance}`; 
        }
        
        // 1. Calculate the total number of hexes in all *previous* rings (1 to distance - 1).
        // Total tiles *before* the current ring (R=distance) starts.
        // Total hexes in K rings = 1 + 3 * K * (K + 1)
        const K = distance - 1;
        let hexCount = 1 + 3 * K * (K + 1); 
        
        // 2. Determine the starting point for the trace of the current ring (distance)
        // Start position is the NE corner: (distance, -distance)
        let currentX = distance;
        let currentZ = -distance;
        
        // 3. Trace along the 6 sides of the current ring until the target tile (x, z) is found.
        for (let i = 0; i < 6; i++) {
            const dir = CUBE_DIRECTIONS[i];
            const stepLength = distance; 
            
            for (let step = 0; step < stepLength; step++) {
                
                // Move one step in the current direction
                currentX += dir.x;
                currentZ += dir.z;

                // Increment the count *after* moving to the new tile position
                hexCount++;

                // Check if this new position is the target
                if (currentX === x && currentZ === z) {
                    return hexCount;
                }
            }
        }
        
        // Fallback (should not be reached with correct logic)
        return 0; 
    }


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
        
        // Base scale creates the visual gap (1 - 2 * ratio)
        baseScale = 1.0 - 2 * GAP_RATIO; 
    }
    
    /**
     * Sets the transform property for a hexagon element, applying the scale and rotation.
     */
    function setHexTransform(element, isHovered, rotateX = 0, rotateY = 0) {
        const scale = isHovered ? (baseScale * 1.02) : baseScale;
        const translateZ = isHovered ? 20 : 0;

        // NOTE: The CSS variables --hex-gap-size must be defined in style.css or an inline <style> block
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
     * Ensures no two adjacent hexagons share the same color (3-coloring).
     */
    function getColorClass(q, r) {
        // Map odd-R offset to Cube coordinates (x, z)
        const { x, z } = offsetToCube(q, r);
        
        // Standard 3-coloring formula for cube coordinates: (x - z) % 3
        const index = ((x - z) % 3 + 3) % 3;
        
        return hexConfig.colorMap[index];
    }
    
    /**
     * Updates the CSS transform for the entire grid container based on pan/zoom state.
     */
    function updateGridTransform() {
        // Calculate the translation to keep the center of the grid container at the center of the viewport
        const centerPanX = panX * zoomLevel + window.innerWidth / 2;
        const centerPanY = panY * zoomLevel + window.innerHeight / 2;
        
        gridContainer.style.transform = `translate(${centerPanX}px, ${centerPanY}px) scale(${zoomLevel})`;
    }


    // --- Debug Panel Logic ---
    function setupDebugPanel(rootStyles) {
        const debugPanel = document.getElementById('debug-panel');

        if (!isDebugMode) {
            if (debugPanel) debugPanel.style.display = 'none';
            return;
        }

        if (debugPanel) debugPanel.style.display = 'block';

        const getCssVar = (name) => {
            let value = rootStyles.getPropertyValue(name).trim();
            // Handle quotes if the value is a string, but this is usually for colors/numbers
            return value.replace(/["']/g, ""); 
        };

        const safeInit = (id, property, handler, initialValue) => {
            const element = document.getElementById(id);
            if (element) {
                if (property) {
                     try {
                         const cssValue = getCssVar(property);
                         element.value = cssValue; 
                     } catch(e) {
                          // Fallback to initialValue if CSS read fails
                         element.value = initialValue; 
                     }
                }
                if (handler) {
                     element.addEventListener('input', handler);
                }
                return element;
            }
            return null;
        };

        // --- GAP RATIO ---
        const gapRatioInput = document.getElementById('dbg-gap-ratio');
        const gapRatioValueSpan = document.getElementById('dbg-gap-ratio-value');
        if (gapRatioInput && gapRatioValueSpan) {
            GAP_RATIO = parseFloat(getCssVar('--hex-gap-ratio')) || 0.05;
            gapRatioInput.value = GAP_RATIO.toFixed(3); 
            gapRatioValueSpan.textContent = GAP_RATIO.toFixed(3);
            
            gapRatioInput.addEventListener('input', (e) => {
                const newRatio = parseFloat(e.target.value) || 0;
                gapRatioValueSpan.textContent = newRatio.toFixed(3);
                
                root.style.setProperty('--hex-gap-ratio', newRatio);
                
                GAP_RATIO = newRatio;
                updateGeometricConstants();

                updateVisibleHexes(true); 
            });
        }
        
        // --- BACKGROUND COLOR ---
        safeInit('dbg-bg-color', '--bg-color', (e) => {
            root.style.setProperty('--bg-color', e.target.value);
            document.body.style.backgroundColor = e.target.value;
        });

        // --- TILE COLORS ---
        safeInit('dbg-color-1', '--color-1', (e) => {
            root.style.setProperty('--color-1', e.target.value);
            updateVisibleHexes(true);
        });
        safeInit('dbg-color-2', '--color-2', (e) => {
            root.style.setProperty('--color-2', e.target.value);
            updateVisibleHexes(true);
        });
        safeInit('dbg-color-3', '--color-3', (e) => {
            root.style.setProperty('--color-3', e.target.value);
            updateVisibleHexes(true);
        });
    }

    // --- Hover and 3D Rotation Logic ---

    function getHexViewportCenter(hexElement) {
        // Read the absolute position of the hex center in grid coordinates
        const left = parseFloat(hexElement.style.left);
        const top = parseFloat(hexElement.style.top);
        
        const hexCenterXInGrid = left + HEX_BOUNDING_W / 2;
        const hexCenterYInGrid = top + HEX_BOUNDING_H / 2;

        // Calculate the grid container's center in screen coordinates
        const gridContainerRect = gridContainer.getBoundingClientRect();
        
        // Scale and translate the hex center from grid space to screen space
        const viewportX = gridContainerRect.left + hexCenterXInGrid * zoomLevel;
        const viewportY = gridContainerRect.top + hexCenterYInGrid * zoomLevel;

        return { x: viewportX, y: viewportY };
    }


    function updateHexRotation() {
        if (!activeHex || !lastMouseEvent) {
            isRotating = false;
            return;
        }

        const center = getHexViewportCenter(activeHex);
        const R_scaled = R * zoomLevel * baseScale; 
        
        const offsetX = (lastMouseEvent.clientX - center.x) / R_scaled;
        const offsetY = (lastMouseEvent.clientY - center.y) / R_scaled;

        const maxRotation = 15;
        
        // Rotation is inverted relative to mouse movement on screen
        const rotateY = -offsetX * maxRotation;
        const rotateX = offsetY * maxRotation;

        setHexTransform(activeHex, true, rotateX, rotateY);

        requestAnimationFrame(updateHexRotation);
    }

    function handleHexHover(e) {
        if (isPanning) return;
        
        lastMouseEvent = e;

        // Simplified hit test: Iterate through all rendered hexes (performance intensive for many hexes)
        let newActiveHex = findHexAtMouse(e.clientX, e.clientY);
        
        if (newActiveHex !== activeHex) {
            if (activeHex) {
                activeHex.classList.remove('rotating-hex');
                setHexTransform(activeHex, false);
                isRotating = false;
            }
            if (newActiveHex) {
                activeHex = newActiveHex;
                activeHex.classList.add('rotating-hex');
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

    function findHexAtMouse(mouseX, mouseY) {
        
        for (const hex of renderedHexes.values()) {
            const center = getHexViewportCenter(hex);
            
            // Get the hex dimensions scaled by zoom level and baseScale (for the gap)
            const R_scaled = R * zoomLevel * baseScale; 
            const W_scaled = SQRT3 * R_scaled;

            // Mouse position relative to the hex center in scaled screen space
            const x = mouseX - center.x;
            const y = mouseY - center.y;
            
            // Fast bounding box check
            if (Math.abs(x) > W_scaled / 2 + EPSILON || Math.abs(y) > R_scaled * (SQRT3 / 2) + EPSILON) {
                continue;
            }

            // Hexagonal shape check
            // Check if the point is outside the diagonal top/bottom sides.
            if (Math.abs(y) > R_scaled * (SQRT3 / 2) - Math.abs(x) / SQRT3 + EPSILON) {
                 continue;
            }
            
            return hex;
        }
        return null;
    }


    // --- Core Rendering Logic ---

    function updateVisibleHexes(forceRedraw = false) {
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;

        const invZoom = 1 / zoomLevel;
        // The unscaled grid coordinates of the center of the viewport (relative to grid (0,0))
        const viewCenterPixelX = (-panX) * invZoom;
        const viewCenterPixelY = (-panY) * invZoom;

        if (HEX_BOUNDING_W <= 0 || TILE_H <= 0 || R <= 0) {
            console.error("Rendering skipped: Geometric constants are zero or invalid.");
            return;
        }
        
        // Calculate the range of hex columns/rows needed to cover the scaled viewport
        const qRange = Math.ceil((viewportWidth * invZoom / HEX_BOUNDING_W) / 2) + BUFFER;
        const rRange = Math.ceil((viewportHeight * invZoom / TILE_H) / 2) + BUFFER;

        // Approximate the offset coordinates (q, r) of the center of the viewport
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
                
                const hexNumber = generateSpiralNumber(q, r);

                if (!renderedHexes.has(key)) {
                    const hexElement = document.createElement('div');
                    hexElement.className = `hexagon ${getColorClass(q, r)}`;
                    
                    const { x: centerX, y: centerY } = hexToPixel(q, r);
                    
                    // Set top/left to the top-left of the hex's bounding box
                    const finalX = centerX - HEX_BOUNDING_W / 2;
                    const finalY = centerY - HEX_BOUNDING_H / 2;

                    hexElement.style.left = `${finalX}px`;
                    hexElement.style.top = `${finalY}px`;
                    
                    // Add debug number overlay and styling
                    if (isDebugMode) {
                        const numberSpan = document.createElement('span');
                        numberSpan.className = 'hex-number';
                        numberSpan.textContent = hexNumber;
                        hexElement.appendChild(numberSpan);
                        
                        // Apply basic number styling
                        numberSpan.style.position = 'absolute';
                        numberSpan.style.top = '50%';
                        numberSpan.style.left = '50%';
                        numberSpan.style.transform = 'translate(-50%, -50%)';
                        // NOTE: color and font size rely on CSS variables or classes defined in style.css
                        numberSpan.style.fontSize = `${R * 0.4}px`; 
                        numberSpan.style.fontWeight = 'bold';
                        numberSpan.style.pointerEvents = 'none'; 
                        numberSpan.style.zIndex = 5;

                        // Check initial number visibility state
                        if (!isNumberOverlayVisible) {
                            // This relies on the style.css class .show-numbers
                            hexElement.classList.add('hide-numbers'); 
                        }
                    }

                    setHexTransform(hexElement, false);

                    gridContainer.appendChild(hexElement);
                    renderedHexes.set(key, hexElement);

                } else {
                    const hexElement = renderedHexes.get(key);
                    // Update color class in case colors were changed
                    hexElement.className = `hexagon ${getColorClass(q, r)}`; 
                    
                    // Update/manage number visibility
                    if (isDebugMode) {
                        let numberSpan = hexElement.querySelector('.hex-number');

                        if (isNumberOverlayVisible) {
                            if (!numberSpan) {
                                // Recreate span if it was removed
                                numberSpan = document.createElement('span');
                                numberSpan.className = 'hex-number';
                                hexElement.appendChild(numberSpan);
                                
                                // Re-apply styles
                                numberSpan.style.position = 'absolute';
                                numberSpan.style.top = '50%';
                                numberSpan.style.left = '50%';
                                numberSpan.style.transform = 'translate(-50%, -50%)';
                                numberSpan.style.fontSize = `${R * 0.4}px`;
                                numberSpan.style.fontWeight = 'bold';
                                numberSpan.style.pointerEvents = 'none';
                                numberSpan.style.zIndex = 5;
                            }
                            numberSpan.textContent = hexNumber; // Update number
                        } else if (numberSpan) {
                            numberSpan.remove(); // Remove span if numbers are hidden
                        }
                    }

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
                    activeHex = null;
                    isRotating = false;
                }
                element.remove();
                renderedHexes.delete(key);
            }
        });
    }
    
    /**
     * Centers the viewport on the specified hex coordinate (q, r).
     */
    function centerOnHex(q, r) {
        const { x: targetCenterX, y: targetCenterY } = hexToPixel(q, r);
        
        // Target pixel center should be at the origin (0,0) of the grid container
        panX = -targetCenterX;
        panY = -targetCenterY;
        
        updateGridTransform();
    }


    // --- Input Handlers (Pan and Zoom) ---

    function handleMouseDown(e) {
        if (e.target.closest('#debug-panel')) return;

        if (e.button === 0) {
            isPanning = true;
            startMouseX = e.clientX;
            startMouseY = e.clientY;
            // Store the unscaled pan values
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

            // Pan distance needs to be calculated in grid space (unscaled)
            panX = startPanX + dx / zoomLevel;
            panY = startPanY + dy / zoomLevel;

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

        const zoomDirection = e.deltaY > 0 ? -1 : 1;
        const zoomAmount = 0.1; 
        const rawNewZoom = zoomLevel * (1 + zoomDirection * zoomAmount);

        const newZoom = Math.min(
            hexConfig.zoomMax,
            Math.max(hexConfig.zoomMin, rawNewZoom)
        );

        if (newZoom === zoomLevel) return;

        const mouseX = e.clientX;
        const mouseY = e.clientY;
        
        // Calculate the grid's (0,0) point in screen coordinates using the current pan/zoom
        const gridCenterX = panX * zoomLevel + window.innerWidth / 2;
        const gridCenterY = panY * zoomLevel + window.innerHeight / 2;

        // Calculate mouse position relative to grid center in *screen* space
        const relX = mouseX - gridCenterX;
        const relY = mouseY - gridCenterY;
        
        // Adjust panX and panY to keep the point under the cursor fixed during zoom
        panX -= relX * (1/newZoom - 1/zoomLevel);
        panY -= relY * (1/newZoom - 1/zoomLevel);

        zoomLevel = newZoom;

        updateGridTransform();
        requestAnimationFrame(updateVisibleHexes);
    }

    // --- Initialization ---

    function init() {
        // 1. READ INITIAL VALUES FROM CSS (style.css or <style> block is required for these)
        const rootStyles = getComputedStyle(document.documentElement);
        
        const cssGapRatio = rootStyles.getPropertyValue('--hex-gap-ratio').trim();
        GAP_RATIO = parseFloat(cssGapRatio) || 0.05;

        let cssRadiusValue = rootStyles.getPropertyValue('--hex-radius').trim();
        cssRadiusValue = cssRadiusValue.replace('px', '').replace(/[""]/g, ''); 
        R = parseInt(cssRadiusValue, 10) || 200; 
        
        if (R < 10) {
            R = 200; 
        }

        // 2. RECALCULATE DEPENDENT GEOMETRIC CONSTANTS
        updateGeometricConstants();

        // 3. Setup Debug Panel (relies on the HTML structure provided)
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

        // 5. Center on Hexagon 1 (q=0, r=0)
        centerOnHex(0, 0);

        // 6. Initial render
        updateVisibleHexes();
    }

    // Start the application
    init();
});
