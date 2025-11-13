export class HexGeometry {
    constructor(config) {
        this.config = config;
        this.SQRT3 = Math.sqrt(3);
        
        // Will be initialized from CSS or defaults
        this.gapRatio = 0.05;
        this.R = 200;
        this.baseScale = 1.0;
        
        // Dependent values
        this.tileW = 0;
        this.tileH = 0;
        this.hexBoundingW = 0;
        this.hexBoundingH = 0;
        this.gapSize = 0;
        
        // Cube direction vectors (ordered for spiral traversal)
        this.CUBE_DIRECTIONS = [
            { x: 1, z: 0 },   // E
            { x: 0, z: 1 },   // SE
            { x: -1, z: 1 },  // SW
            { x: -1, z: 0 },  // W
            { x: 0, z: -1 },  // NW
            { x: 1, z: -1 }   // NE
        ];
    }

    initFromCSS(rootStyles) {
        const cssGapRatio = rootStyles.getPropertyValue('--hex-gap-ratio').trim();
        this.gapRatio = parseFloat(cssGapRatio) || 0.05;

        let cssRadiusValue = rootStyles.getPropertyValue('--hex-radius').trim();
        cssRadiusValue = cssRadiusValue.replace('px', '').replace(/[""]/g, ''); 
        this.R = parseInt(cssRadiusValue, 10) || 200;
        
        if (this.R < 10) {
            this.R = 200;
        }

        this.updateConstants();
    }

    updateConstants() {
        this.tileW = this.SQRT3 * this.R;
        this.tileH = 1.5 * this.R;
        this.hexBoundingW = this.SQRT3 * this.R;
        this.hexBoundingH = 2 * this.R;
        this.gapSize = this.R * this.gapRatio;
        this.baseScale = 1.0 - 2 * this.gapRatio;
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
        const y = this.tileH * r + this.R;
        const offset = (r % 2 !== 0) ? this.hexBoundingW / 2 : 0;
        const x = this.hexBoundingW * q + offset;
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
