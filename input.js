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
        if (e.target.closest('#debug-panel')) return;

        if (e.button === 0) {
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

            this.renderer.panX = this.startPanX + dx / this.renderer.zoomLevel;
            this.renderer.panY = this.startPanY + dy / this.renderer.zoomLevel;

            this.renderer.updateGridTransform();
            
            if (!this.panUpdateScheduled) {
                this.panUpdateScheduled = true;
                requestAnimationFrame(() => {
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
        
        const gridCenterX = this.renderer.panX * this.renderer.zoomLevel + window.innerWidth / 2;
        const gridCenterY = this.renderer.panY * this.renderer.zoomLevel + window.innerHeight / 2;

        const relX = mouseX - gridCenterX;
        const relY = mouseY - gridCenterY;
        
        this.renderer.panX -= relX * (1/newZoom - 1/this.renderer.zoomLevel);
        this.renderer.panY -= relY * (1/newZoom - 1/this.renderer.zoomLevel);

        this.renderer.zoomLevel = newZoom;

        this.renderer.updateGridTransform();
        requestAnimationFrame(() => this.renderer.updateVisibleHexes());
    }
}
