export class HexGeometry {
    constructor(config) {
        this.config = config; 
        this.SQRT3 = Math.sqrt(3);

        this.tileW = 0; 
        this.tileH = 0; 
        this.hexBoundingW = 0; 
        this.hexBoundingH = 0; 
        this.gapSize = 0;
        this.baseScale = 1.0;
        this.actualR = 0; 

        // Standard Pointy-Top Cube Direction Vectors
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
     * Odd-R axial to cube conversion with explicit center offset (0, 8).
     * The axial hex (0, 8) is treated as the center of the spiral (cube 0,0,0).
     */
    offsetToCube(q, r) {
        // We set the cube origin (x=0, z=0) to map to the axial hex (q=0, r=8).
        // CRITICAL FIX: To center spiral number 1 at the visual center (q=0, r=0), 
        // we must set both offsets to 0.
        const Q_CENTER_OFFSET = 0; 
        const R_CENTER_OFFSET = 0; // Changed from 8 to 0

        // Apply visual offset - convert from our grid's axial to the "logical" axial with (0,0) as center
        const logicalQ = q - Q_CENTER_OFFSET;
        const logicalR = r - R_CENTER_OFFSET;

        // Standard Pointy-Top Odd-R to Cube conversion for the logical coordinates
        const x = logicalQ - (logicalR - (logicalR & 1)) / 2;
        const z = logicalR;
        const y = -x - z;
        return { x, z, y };
    }

    /**
     * Calculates Manhattan distance in cube grid using integer coordinates
     */
    cubeDistance(x, z) {
        const y = -x - z;
        // ROUND ALL COORDINATES BEFORE CALCULATING DISTANCE
        const intX = Math.round(x);
        const intY = Math.round(y);
        const intZ = Math.round(z);
        return Math.max(Math.abs(intX), Math.abs(intY), Math.abs(intZ));
    }

    /**
     * Calculates spiral number using proper hexagonal spiral.
     * References: https://www.redblobgames.com/grids/hexagons/
     */
    generateSpiralNumber(q, r) {
        // Center is always 1
        if (q === 0 && r === 0) return 1;

        const target = this.offsetToCube(q, r);
        const N = this.cubeDistance(target.x, target.z);
        
        // Count hexes in rings 0 through N-1
        const prevRingsCount = 1 + 3 * N * (N - 1);
        
        // The 6 cube direction vectors
        const directions = [
            {x: 1, y: -1, z: 0},
            {x: 1, y: 0, z: -1},
            {x: 0, y: 1, z: -1},
            {x: -1, y: 1, z: 0},
            {x: -1, y: 0, z: 1},
            {x: 0, y: -1, z: 1}
        ];
        
        // Start at a corner of ring N
        // Convention: start by going N steps in direction 4 (which is -x, +z)
        let hex = {x: 0, y: 0, z: 0};
        for (let i = 0; i < N; i++) {
            hex.x += directions[4].x;
            hex.y += directions[4].y;
            hex.z += directions[4].z;
        }
        
        // Now hex is at (-N, 0, N), which is one corner of the ring
        // Walk around the ring in the spiral order
        let num = prevRingsCount + 1;
        
        if (hex.x === target.x && hex.y === target.y && hex.z === target.z) {
            return num;
        }
        
        // Walk around the 6 sides of the hexagon
        for (let i = 0; i < 6; i++) {
            const dir = directions[i];
            for (let j = 0; j < N; j++) {
                hex.x += dir.x;
                hex.y += dir.y;
                hex.z += dir.z;
                num++;
                
                if (hex.x === target.x && hex.y === target.y && hex.z === target.z) {
                    return num;
                }
            }
        }
        
        console.error('Failed to find hex:', {q, r, target, N});
        return prevRingsCount + 1;
    }

    /**
     * Converts hex coordinates to pixel coordinates (Pointy-Top Odd-R)
     */
    hexToPixel(q, r) {
        // Horizontal offset for odd rows
        const offset = (r % 2 !== 0) ? this.tileW / 2 : 0; 
        
        const x = this.tileW * q + offset;
        
        // Y-coordinate: row step (r * tileH)
        const y = this.tileH * r + this.config.hexRadius;
        return { x, y };
    }

    /**
     * Gets color class for 3-coloring
     */
    getColorClass(q, r) {
        const { x, z } = this.offsetToCube(q, r);
        const intX = Math.round(x);
        const intZ = Math.round(z);

        const index = ((intX - intZ) % 3 + 3) % 3;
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
