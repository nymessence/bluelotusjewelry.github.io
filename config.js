export class HexConfig {
    constructor() {
        this.zoomMin = 0.25;
        this.zoomMax = 4.0;
        this.colorMap = ['color-3', 'color-2', 'color-1'];
        this.buffer = 12; // Extra tiles outside viewport
        this.epsilon = 1; // Hit testing buffer
        this.hexRadius = 200; // NEW: Default radius for the hex grid
        
        // Debug mode
        const urlParams = new URLSearchParams(window.location.search);
        this.isDebugMode = urlParams.get('debug') !== null;
        this.isNumberOverlayVisible = this.isDebugMode;
    }
}
