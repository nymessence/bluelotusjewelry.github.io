// Input.js - Final Corrected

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
        
        // Property to store the hex that received the mousedown event
        this.clickTargetElement = null; 
        
        // Define a threshold for what constitutes a drag vs a click
        this.PAN_THRESHOLD = 5; 
    }

    setup() {
        document.addEventListener('mousedown', (e) => this.handleMouseDown(e));
        document.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        // Ensure the event object 'e' is correctly passed to handleMouseUp
        document.addEventListener('mouseup', (e) => this.handleMouseUp(e)); 
        document.addEventListener('wheel', (e) => this.handleWheel(e), { passive: false });
    }

    handleMouseDown(e) {
        if (e.target.closest('#debug-panel')) return;

        if (e.button === 0) { // Left mouse button
            this.isPanning = true;
            this.startMouseX = e.clientX;
            this.startMouseY = e.clientY;
            this.startPanX = this.renderer.panX;
            this.startPanY = this.renderer.panY;
            this.gridContainer.style.cursor = 'grabbing';
            
            // Record the hex element on mousedown.
            this.clickTargetElement = e.target.closest('.hex'); 
            
            // Add a class to the container to disable visual hover via CSS
            this.gridContainer.classList.add('is-dragging'); 
            
            // Signal hover handler to clear rotation state
            this.hoverHandler.setPanning(true);
        }
    }

    handleMouseMove(e) {
        this.hoverHandler.updateMousePosition(e); 

        if (this.isPanning) {
            const dx = e.clientX - this.startMouseX;
            const dy = e.clientY - this.startMouseY;
            
            this.renderer.panX = this.startPanX + dx;
            this.renderer.panY = this.startPanY + dy;
            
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

    handleMouseUp(e) {
        // Check if a pan was initiated
        if (!this.isPanning) return; 

        // Calculate distance moved
        const dx = e.clientX - this.startMouseX;
        const dy = e.clientY - this.startMouseY;
        const distance = Math.sqrt(dx * dx + dy * dy); 

        this.isPanning = false;
        this.gridContainer.style.cursor = 'grab';
        this.renderer.updateVisibleHexes();
        
        // Remove the dragging class immediately
        this.gridContainer.classList.remove('is-dragging'); 
        
        this.hoverHandler.setPanning(false);
        // FIX: Removed the conflicting call to forceCheckHover()
        
        // If movement was below threshold, treat it as a click
        if (distance < this.PAN_THRESHOLD) {
            const clickedHex = this.clickTargetElement; 
            
            if (clickedHex) {
                // 1. Reset the transform (flattens hex)
                this.renderer.resetHexTransform(clickedHex); 
                
                // 2. Explicitly remove the rotation class to clear hidden states
                clickedHex.classList.remove('rotating-hex'); 
                
                // 3. Open the modal
                this.renderer.modalHandler.openModal(clickedHex); 
            }
        }
        
        // IMPORTANT: Clear the click target after processing
        this.clickTargetElement = null;
    }

    /**
     * Handles centered zoom using the mouse position as the pivot point.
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
        
        const gridX_under_mouse = (mouseX - this.renderer.panX) / this.renderer.zoomLevel;
        const gridY_under_mouse = (mouseY - this.renderer.panY) / this.renderer.zoomLevel;

        this.renderer.panX = mouseX - gridX_under_mouse * newZoom;
        this.renderer.panY = mouseY - gridY_under_mouse * newZoom;

        this.renderer.zoomLevel = newZoom;
        this.renderer.updateGridTransform();
        this.renderer.updateVisibleHexes();
    }
}
