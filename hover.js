export class HexHoverHandler {
    constructor(renderer, geometry, config) {
        this.renderer = renderer;
        this.geometry = geometry;
        this.config = config;
        
        this.activeHex = null;
        this.isRotating = false;
        this.lastMouseEvent = null;
        this.isPanning = false;
    }

    setup() {
        document.addEventListener('mousemove', (e) => this.handleHover(e));
        this.renderer.gridContainer.style.cursor = 'grab';
    }

    updateMousePosition(e) {
        this.lastMouseEvent = e;
    }

    setPanning(isPanning) {
        this.isPanning = isPanning;
        if (isPanning && this.activeHex) {
            this.clearActiveHex();
        }
    }

    forceCheckHover() {
        if (!this.isPanning && this.lastMouseEvent) {
            this._processHover(this.lastMouseEvent.clientX, this.lastMouseEvent.clientY); 
        }
    }

    handleHover(e) {
        if (this.isPanning || e.target.closest('#debug-panel')) return; 
        
        this.lastMouseEvent = e;
        this._processHover(e.clientX, e.clientY);
    }
    
    _processHover(mouseX, mouseY) {
        const newActiveHex = this.findHexAtMouse(mouseX, mouseY);
        
        if (newActiveHex !== this.activeHex) {
            if (this.activeHex) {
                this.clearActiveHex();
            }
            if (newActiveHex) {
                this.activeHex = newActiveHex;
                this.activeHex.classList.add('rotating-hex');
                
                this.geometry.setHexTransform(this.activeHex, true, 0, 0);
                
                if (!this.isRotating) {
                    this.isRotating = true;
                    requestAnimationFrame(() => this.updateRotation());
                }
            } else {
                this.activeHex = null;
                this.isRotating = false;
                this.lastMouseEvent = null;
            }
        }
    }

    updateRotation() {
        if (!this.activeHex || !this.lastMouseEvent) {
            this.isRotating = false;
            return;
        }

        const center = this.renderer.getHexViewportCenter(this.activeHex);
        const R_scaled = this.geometry.config.hexRadius * this.renderer.zoomLevel * this.geometry.baseScale;
        
        if (!R_scaled || R_scaled === 0 || !isFinite(R_scaled)) {
            console.warn('Invalid R_scaled:', R_scaled);
            this.isRotating = false;
            return;
        }
        
        const offsetX = (this.lastMouseEvent.clientX - center.x) / R_scaled;
        const offsetY = (this.lastMouseEvent.clientY - center.y) / R_scaled;

        if (!isFinite(offsetX) || !isFinite(offsetY)) {
            console.warn('Invalid offsets:', { offsetX, offsetY, center, R_scaled });
            this.isRotating = false;
            return;
        }

        const maxRotation = 15;
        const rotateY = -offsetX * maxRotation;
        const rotateX = offsetY * maxRotation;

        this.geometry.setHexTransform(this.activeHex, true, rotateX, rotateY);

        requestAnimationFrame(() => this.updateRotation());
    }

    findHexAtMouse(mouseX, mouseY) {
        for (const hex of this.renderer.renderedHexes.values()) {
            const center = this.renderer.getHexViewportCenter(hex);
            const R_scaled = this.geometry.config.hexRadius * this.renderer.zoomLevel * this.geometry.baseScale;
            const W_scaled = this.geometry.SQRT3 * R_scaled;

            const x = mouseX - center.x;
            const y = mouseY - center.y;
            
            // Horizontal check (correct): Half of the rhomboid width
            if (Math.abs(x) > W_scaled / 2 + this.config.epsilon || 
                // FIX: Vertical check must be against R_scaled (half of the bounding height)
                Math.abs(y) > R_scaled + this.config.epsilon) { 
                continue;
            }

            return hex;
        }
        return null;
    }

    clearActiveHex() {
        if (this.activeHex) {
            this.activeHex.classList.remove('rotating-hex');
            this.geometry.setHexTransform(this.activeHex, false);
            this.isRotating = false;
        }
    }
}
