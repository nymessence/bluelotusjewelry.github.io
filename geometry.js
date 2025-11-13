export class HexGeometry {
    constructor(config) {
        this.config = config; 
        this.SQRT3 = Math.sqrt(3);

        // Properties derived from config (will be set in recalculateGeometry)
        this.tileW = 0; 
        this.tileH = 0; 
        this.hexBoundingW = 0; 
        this.hexBoundingH = 0; 
        this.gapSize = 0;
        this.baseScale = 1.0;
        this.actualR = 0; 

        // Cube direction vectors (retained for other functions, not used in generateSpiralNumber)
        this.CUBE_DIRECTIONS = [
            { x: 1, z: 0 },   // 0: E
            { x: 0, z: 1 },   // 1: SE
            { x: -1, z: 1 },  // 2: SW
            { x: -1, z: 0 },  // 3: W
            { x: 0, z: -1 },  // 4: NW
            { x: 1, z: -1 }   // 5: NE
        ];

        this.recalculateGeometry(); 
    }

    initFromCSS(rootStyles) {
        const cssGapRatio = rootStyles.getPropertyValue('--hex-gap-ratio').trim();
        this.config.gapRatio = parseFloat(cssGapRatio) || 0.05;

        let cssRadiusValue = rootStyles.getPropertyValue('--hex-radius').trim();
        cssRadiusValue = cssRadiusValue.replace('px', '').replace(/[""]/g, ''); 
        const parsedR = parseInt(cssRadiusValue, 10);
        
        if (!isNaN(parsedR) && parsedR >= 10) {
            this.config.hexRadius = parsedR;
        }

        this.recalculateGeometry();
    }

    /**
     * Recalculates all internal geometry parameters.
     */
    recalculateGeometry() {
        const R = this.config.hexRadius;
        const gapRatio = this.config.gapRatio;
        
        this.hexBoundingW = this.SQRT3 * R; 
        this.hexBoundingH = 2 * R;          

        this.baseScale = 1.0 - 2 * gapRatio;
        this.actualR = R * (1.0 - gapRatio);
        
        this.tileW = this.SQRT3 * this.actualR;
        this.tileH = 1.5 * this.actualR;
        
        this.gapSize = R * gapRatio;
    }

    /**
     * Converts Odd-R Offset coordinates to Cube coordinates (x + y + z = 0)
     */
    offsetToCube(q, r) {
        // q is x-offset, r is z-offset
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
     * 🧠 FINAL CORRECT FIX: Direct analytical calculation for spiral number.
     * Starts at the East hex (k, 0, -k) and moves clockwise (SE, SW, W, NW, NE, E).
     */
    generateSpiralNumber(q, r) {
        const { x, z, y } = this.offsetToCube(q, r);

        // 1. Center hex is always 1
        if (x === 0 && z === 0) return 1;

        // 2. Ring distance (k)
        const k = this.cubeDistance(x, z); 
        
        // 3. Number of hexes in all *inner* rings (0 to k-1). 
        // This is the number BEFORE the current ring starts.
        let baseCount = 1 + 3 * k * (k - 1); 

        // 4. Calculate position along the current ring (1 to 6k)
        let positionOnRing = 0;
        
        // The standard spiral walk starts at the East corner (k, 0, -k) and moves clockwise.
        // The distance of each side is k.
        
        // Segment 1 (E side, moving to SE corner) Direction: SE (z increases, x is constant)
        if (x === k && z >= 0 && z < k) { 
            positionOnRing = z; // z increases from 0 to k-1
        }
        // Segment 2 (SE corner to SW corner) Direction: SW (x decreases, z is constant)
        else if (z === k && x <= 0 && x > -k) {
            positionOnRing = k + (-x); // x decreases from 0 to -k+1
        }
        // Segment 3 (SW corner to W corner) Direction: W (y decreases, z is constant) -> No, SW direction is -1, +1
        else if (y === k && z <= 0 && z > -k) {
            positionOnRing = 2 * k + (-z); // z decreases from 0 to -k+1
        }
        // Segment 4 (W corner to NW corner) Direction: NW (x decreases, y is constant) -> No, W direction is -1, 0
        else if (x === -k && y >= 0 && y < k) {
            positionOnRing = 3 * k + y; // y increases from 0 to k-1
        }
        // Segment 5 (NW corner to NE corner) Direction: NE (z decreases, x is constant) -> No, NW direction is 0, -1
        else if (z === -k && x >= 0 && x < k) {
            positionOnRing = 4 * k + x; // x increases from 0 to k-1
        }
        // Segment 6 (NE corner back to E corner) Direction: E (y decreases, x is constant) -> No, NE direction is +1, -1
        else if (y === -k && z >= 0 && z < k) {
            positionOnRing = 5 * k + z; // z increases from 0 to k-1
        }
        
        // Final catch for the actual corners (where two coordinates are 0 or k/-k)
        // E (k, 0, -k): positionOnRing = 0 (handled by Seg 1, z=0)
        // SE (0, k, -k): positionOnRing = k (handled by Seg 2, x=0)
        // SW (-k, k, 0): positionOnRing = 2k (handled by Seg 3, z=0)
        // W (-k, 0, k): positionOnRing = 3k (handled by Seg 4, y=0)
        // NW (0, -k, k): positionOnRing = 4k (handled by Seg 5, x=0)
        // NE (k, -k, 0): positionOnRing = 5k (handled by Seg 6, z=0)

        // The number is the base count + the hex's position along the ring + 1 (since baseCount is 0-indexed count of prior hexes).
        // Since positionOnRing is 0-indexed (0 to 6k-1), we add 1.
        return baseCount + positionOnRing + 1;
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
