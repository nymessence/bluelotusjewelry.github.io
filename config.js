// config.js

export class HexConfig {
    constructor() {
        this.zoomMin = 0.25;
        this.zoomMax = 4.0;
        this.colorMap = ['color-3', 'color-2', 'color-1'];
        this.buffer = 12; // Extra tiles outside viewport
        this.epsilon = 1; // Hit testing buffer
        this.hexRadius = 200; // Default radius for the hex grid
        this.gapRatio = 0.05; // Default gap ratio
        this.showThumbnails = true; // Show thumbnails by default
        
        // Debug mode
        const urlParams = new URLSearchParams(window.location.search);
        this.isDebugMode = urlParams.get('debug') !== null;
        this.isNumberOverlayVisible = this.isDebugMode;
    }
}
