export class InputHandler {
    constructor(gridContainer, renderer, hoverHandler, config) {
        this.gridContainer = gridContainer;
        this.renderer = renderer;
        this.hoverHandler = hoverHandler;
        this.config = config;
        
        this.isPanning = false;
        this.startPanX = 0;
        this.startPanY = 0;
        this.startMouseX = 0;
        this.startMouseY = 0;
        this.panUpdateScheduled = false;
    }

    setup() {
        document.addEventListener('mousedown', (e) => this.handleMouseDown(e));
        document.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        document.addEventListener('mouseup', () => this.handleMouseUp());
        document.addEventListener('wheel', (e) => this.handleWheel(e), { passive: false });
    }

    handleMouseDown(e) {
        // Prevent interaction if clicking on the debug panel
        if (e.target.closest('#debug-panel')) return;

        if (e.button === 0) { // Left mouse button
            this.isPanning = true;
            this.startMouseX = e.clientX;
            this.startMouseY = e.clientY;
            this.startPanX = this.renderer.panX;
            this.startPanY = this.renderer.panY;
            this.gridContainer.style.cursor = 'grabbing';
            
            this.hoverHandler.setPanning(true);
        }
    }

    handleMouseMove(e) {
        if (this.isPanning) {
            const dx = e.clientX - this.startMouseX;
            const dy = e.clientY - this.startMouseY;
            
            // Update pan coordinates directly
            this.renderer.panX = this.startPanX + dx;
            this.renderer.panY = this.startPanY + dy;
            
            // Schedule transform update using requestAnimationFrame for performance
            if (!this.panUpdateScheduled) {
                this.panUpdateScheduled = true;
                requestAnimationFrame(() => {
                    this.renderer.updateGridTransform();
                    this.renderer.updateVisibleHexes();
                    this.panUpdateScheduled = false;
                });
            }
        }
    }

    handleMouseUp() {
        if (this.isPanning) {
            this.isPanning = false;
            this.gridContainer.style.cursor = 'grab';
            this.renderer.updateVisibleHexes();
            
            this.hoverHandler.setPanning(false);
        }
    }

    /**
     * ⚠️ CRITICAL FIX: Handles centered zoom using the mouse position as the pivot point.
     */
    handleWheel(e) {
        e.preventDefault();

        const zoomDirection = e.deltaY > 0 ? -1 : 1;
        const zoomAmount = 0.1;
        const rawNewZoom = this.renderer.zoomLevel * (1 + zoomDirection * zoomAmount);

        const newZoom = Math.min(
            this.config.zoomMax,
            Math.max(this.config.zoomMin, rawNewZoom)
        );

        if (newZoom === this.renderer.zoomLevel) return;

        const mouseX = e.clientX;
        const mouseY = e.clientY;
        
        // 1. Calculate the Global Grid Coordinate (G_x, G_y) under the mouse
        // G_x = (M_x - P_x) / Z_old
        const gridX_under_mouse = (mouseX - this.renderer.panX) / this.renderer.zoomLevel;
        const gridY_under_mouse = (mouseY - this.renderer.panY) / this.renderer.zoomLevel;

        // 2. Calculate the New Pan (P_x_new) to keep G_x, G_y fixed under M_x, M_y at Z_new
        // P_x_new = M_x - G_x * Z_new
        this.renderer.panX = mouseX - gridX_under_mouse * newZoom;
        this.renderer.panY = mouseY - gridY_under_mouse * newZoom;

        // 3. Apply the new zoom level
        this.renderer.zoomLevel = newZoom;
        this.renderer.updateGridTransform();
        this.renderer.updateVisibleHexes();
    }
}
