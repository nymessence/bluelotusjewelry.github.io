export class HexGeometry {
    constructor(config) {
        this.config = config; // Now directly referencing config for hexRadius
        this.SQRT3 = Math.sqrt(3);

        // Properties derived from config (will be set in recalculateGeometry)
        this.tileW = 0; // Horizontal distance between hex centers (x-step)
        this.tileH = 0; // Vertical distance between hex centers (y-step)
        this.hexBoundingW = 0; // 2 * R * cos(30)
        this.hexBoundingH = 0; // 2 * R
        this.gapSize = 0;
        this.baseScale = 1.0;
        this.actualR = 0; // The radius of the visible hexagon part

        // Cube direction vectors (ordered for spiral traversal)
        this.CUBE_DIRECTIONS = [
            { x: 1, z: 0 },   // E
            { x: 0, z: 1 },   // SE
            { x: -1, z: 1 },  // SW
            { x: -1, z: 0 },  // W
            { x: 0, z: -1 },  // NW
            { x: 1, z: -1 }   // NE
        ];

        // Ensure geometry is calculated on instantiation using default config values
        this.recalculateGeometry(); 
    }

    initFromCSS(rootStyles) {
        // Read gap ratio from CSS
        const cssGapRatio = rootStyles.getPropertyValue('--hex-gap-ratio').trim();
        this.config.gapRatio = parseFloat(cssGapRatio) || 0.05;

        // Read radius from CSS and update config
        let cssRadiusValue = rootStyles.getPropertyValue('--hex-radius').trim();
        cssRadiusValue = cssRadiusValue.replace('px', '').replace(/[""]/g, ''); 
        const parsedR = parseInt(cssRadiusValue, 10);
        
        // Use parsed value if valid, otherwise use the config default (which is 200)
        if (!isNaN(parsedR) && parsedR >= 10) {
            this.config.hexRadius = parsedR;
        }

        // Call the central recalculation method
        this.recalculateGeometry();
    }

    /**
     * Recalculates all internal geometry parameters based on this.config.hexRadius and this.config.gapRatio.
     * This is the single source of truth for geometry constants.
     */
    recalculateGeometry() {
        const R = this.config.hexRadius;
        const gapRatio = this.config.gapRatio;
        
        // Full dimensions of the bounding box for an R-radius hex (Correct)
        this.hexBoundingW = this.SQRT3 * R; // Bounding box width: sqrt(3) * R
        this.hexBoundingH = 2 * R;          // Bounding box height: 2 * R

        // The factor used to scale down the hex for the gap
        this.baseScale = 1.0 - 2 * gapRatio;
        this.actualR = R * (1.0 - gapRatio);
        
        // CRITICAL FIX: Swap tileW and tileH calculations for flat-top hexes
        // X-step (horizontal distance between centers): SQRT3 * actualR
        this.tileW = this.SQRT3 * this.actualR;
        
        // Y-step (vertical distance between centers): 1.5 * actualR
        this.tileH = 1.5 * this.actualR;
        
        // Calculate the actual gap size in pixels (mainly for the CSS variable)
        this.gapSize = R * gapRatio;
    }

    /**
     * Converts Odd-R Offset coordinates to Cube coordinates
     */
    offsetToCube(q, r) {
        const x = q - (r - (r & 1)) / 2;
        const z = r;
        const y = -x - z;
        return { x, z, y };
    }

    /**
     * Calculates Manhattan distance in cube grid
     */
    cubeDistance(x, z) {
        const y = -x - z;
        return Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
    }

    /**
     * Generates spiral number for a hex coordinate
     */
    generateSpiralNumber(q, r) {
        const { x, z } = this.offsetToCube(q, r);

        // Center is always 1
        if (x === 0 && z === 0) return 1;

        const distance = this.cubeDistance(x, z);
        
        if (distance > 50) { 
            return `R${distance}`; 
        }
        
        // Total hexes in all complete inner rings
        let count = 1 + 3 * distance * (distance - 1);
        
        // Start at (distance, -distance) in cube coordinates (NE direction from center)
        let currentX = distance;
        let currentZ = -distance;
        
        // Walk around ring counter-clockwise
        // Directions: E, SE, S, SW, W, NW (then back to start)
        const directions = [
            { x: 0, z: 1 },   // Move towards SE
            { x: -1, z: 1 },  // Move towards S
            { x: -1, z: 0 },  // Move towards SW
            { x: 0, z: -1 },  // Move towards W
            { x: 1, z: -1 },  // Move towards NW
            { x: 1, z: 0 }    // Move towards NE
        ];
        
        for (let side = 0; side < 6; side++) {
            const dir = directions[side];
            
            for (let step = 0; step < distance; step++) {
                count++;
                
                if (currentX === x && currentZ === z) {
                    return count;
                }
                
                currentX += dir.x;
                currentZ += dir.z;
            }
        }
        
        return 0;
    }

    /**
     * Converts hex coordinates to pixel coordinates
     */
    hexToPixel(q, r) {
        // Horizontal offset for odd rows: half of the X-step (tileW)
        const offset = (r % 2 !== 0) ? this.tileW / 2 : 0; 
        
        const x = this.tileW * q + offset;
        
        // Y-coordinate: row step (r * tileH) + initial vertical offset (R).
        const y = this.tileH * r + this.config.hexRadius;
        return { x, y };
    }

    /**
     * Gets color class for 3-coloring
     */
    getColorClass(q, r) {
        const { x, z } = this.offsetToCube(q, r);
        const index = ((x - z) % 3 + 3) % 3;
        return this.config.colorMap[index];
    }

    /**
     * Sets transform for a hex element
     */
    setHexTransform(element, isHovered, rotateX = 0, rotateY = 0) {
        const scale = isHovered ? (this.baseScale * 1.02) : this.baseScale;
        const translateZ = isHovered ? 20 : 0;

        element.style.transform = `
            translate(var(--hex-gap-size), var(--hex-gap-size)) 
            translateZ(${translateZ}px) 
            scale(${scale}) 
            rotateX(${rotateX}deg) 
            rotateY(${rotateY}deg)
        `;
    }
}
