document.addEventListener('DOMContentLoaded', () => {
    // Corrected path to the CSV file
    const csvFilePath = 'AssetMap/navbar.csv'; 
    const navbar = document.getElementById('navbar');
    const navLinksWrapper = document.querySelector('.nav-links-wrapper'); 
    
    // ELEMENTS
    const banner = document.querySelector('.banner'); 
    const hamburgerIcon = document.getElementById('hamburger-icon'); 

    // The default starting page is 'Home.md'
    const defaultPageFilename = 'Home.md'; 
    let currentPageFilename = defaultPageFilename; 
    
    // Get the main content area where Markdown will be rendered
    const contentArea = document.getElementById('main-content');
    
    let lastScrollY = window.scrollY; // Variable for mobile collapse check
    
    // Store the initial offset position of the navbar
    let navbarInitialOffsetTop = 0;
    let navbarActualHeight = 0; // Store the actual height of the navbar
    
    // Load initial content (e.g., Home.md)
    loadContent(defaultPageFilename, contentArea);

    // Fetch the CSV file to build the navigation
    fetch(csvFilePath)
        .then(response => {
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            return response.text();
        })
        .then(csvText => {
            const navItems = parseCSV(csvText);
            
            navItems.forEach(item => {
                const link = document.createElement('a');
                link.textContent = item.item; 
                
                link.href = "#"; 
                link.dataset.filename = item.file; 

                // Event Listener to load new content when clicked
                link.addEventListener('click', (e) => {
                    e.preventDefault();
                    const newFilename = e.currentTarget.dataset.filename;
                    
                    loadContent(newFilename, contentArea);
                    updateNavbarActiveState(newFilename, navbar);
                    
                    // Close the mobile menu when a link is clicked
                    navbar.classList.remove('links-active');
                });

                // Set initial active state
                if (item.file === currentPageFilename) {
                    link.classList.add('current-page');
                }
                
                navLinksWrapper.appendChild(link);
            });
        })
        .catch(error => {
            console.error('Error fetching or parsing CSV:', error);
            contentArea.innerHTML = `<p style="color: red;">Failed to load navigation data: ${error.message}</p>`;
        });

    // -----------------------------------------------------------------
    // --- HAMBURGER MENU TOGGLE ---
    // -----------------------------------------------------------------
    hamburgerIcon.addEventListener('click', () => {
        navbar.classList.toggle('links-active');
        navbar.classList.remove('scrolled');
    });

    // -----------------------------------------------------------------
    // --- THROTTLE HELPER FUNCTION ---
    // -----------------------------------------------------------------
    /**
     * Throttles a function call to execute at most once every 'delay' milliseconds.
     */
    function throttle(func, delay) {
        let timeout = null;
        return function() {
            if (!timeout) {
                timeout = setTimeout(() => {
                    func.apply(this, arguments);
                    timeout = null;
                }, delay);
            }
        };
    }

    // -----------------------------------------------------------------
    // --- MANUAL STICKY & MOBILE COLLAPSE LOGIC ---
    // -----------------------------------------------------------------
    function handleScrollEffects() {
        
        // Recalculate navbar position if not yet set or if it's still 0
        if (navbarInitialOffsetTop === 0) {
            navbarInitialOffsetTop = navbar.offsetTop;
            navbarActualHeight = navbar.offsetHeight; // Capture the actual height
        }
        
        // --- 1. Manual Sticky Logic (Desktop and Mobile) ---
        // Check multiple scroll positions since the scrolling element might vary
        const scrollTop = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0;
        
        // Use the stored initial offset position
        if (scrollTop > navbarInitialOffsetTop && navbarInitialOffsetTop > 0) { 
            if (!navbar.classList.contains('navbar-fixed')) {
                navbar.classList.add('navbar-fixed');
                // Add margin to main content to prevent jump
                contentArea.style.marginTop = navbarActualHeight + 'px';
            }
        } else {
            if (navbar.classList.contains('navbar-fixed')) {
                navbar.classList.remove('navbar-fixed');
                // Remove margin when navbar returns to normal flow
                contentArea.style.marginTop = '0';
            }
        }

        // --- 2. Mobile Collapse Logic ---
        if (window.innerWidth <= 600) { 
            
            // Only collapse if menu is closed AND navbar is fixed AND scrolling down
            if (!navbar.classList.contains('links-active') && navbar.classList.contains('navbar-fixed') && window.scrollY > lastScrollY) {
                navbar.classList.add('scrolled');
            } 
            // If scrolled up
            else if (window.scrollY < lastScrollY) {
                navbar.classList.remove('scrolled');
            }
        } else {
            // Ensure no collapse on large screens
            navbar.classList.remove('scrolled');
        }

        lastScrollY = window.scrollY;
    }
    
    // Attach the throttled scroll listener for stable performance
    window.addEventListener('scroll', throttle(handleScrollEffects, 10), true);
    document.addEventListener('scroll', throttle(handleScrollEffects, 10), true);

    // Initial check on load
    handleScrollEffects();
});


// --- Helper Functions (Keep these the same) ---
function parseCSV(csvText) {
    const lines = csvText.trim().split('\n');
    if (lines.length < 2) return [];

    const header = lines[0].split(',').map(h => h.trim().toLowerCase()); 
    const data = [];

    for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',').map(v => v.trim());
        if (values.length === header.length) {
            const row = {};
            row[header[0]] = values[0]; 
            row[header[1]] = values[1]; 
            data.push(row);
        }
    }
    return data;
}

function updateNavbarActiveState(newFilename, navbarElement) {
    const links = navbarElement.querySelectorAll('.nav-links-wrapper a');
    links.forEach(link => {
        link.classList.remove('current-page');
        if (link.dataset.filename === newFilename) {
            link.classList.add('current-page');
        }
    });
}

function loadContent(filename, contentArea) {
    const filePath = `AssetMap/${filename}`;
    
    fetch(filePath)
        .then(response => {
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            return response.text();
        })
        .then(markdownText => {
            const htmlContent = convertMarkdownToHTML(markdownText);
            contentArea.innerHTML = htmlContent;
        })
        .catch(error => {
            contentArea.innerHTML = `<p style="color: red;">Error loading content for ${filename}: ${error.message}</p>`;
            console.error(`Error loading content for ${filename}:`, error);
        });
}

function convertMarkdownToHTML(markdown) {
    let html = markdown;
    let mainImageTag = '';
    
    const mainLinkMatch = html.match(/<link\s+rel="main"\s+href="([^"]+)"/);
    if (mainLinkMatch && mainLinkMatch[1]) {
        const imageSrc = `AssetMap/${mainLinkMatch[1]}`;
        mainImageTag = `<img src="${imageSrc}" alt="Main Content Image" class="page-main-image">`;
    }

    html = html.replace(/<link[^>]*>/g, ''); 

    html = mainImageTag + html;

    html = html.replace(/^# (.*$)/gim, '<h1>$1</h1>'); 
    
    html = html.replace(/Placeholder for description \(will be pasted later\)/g, '<p><em>Placeholder content goes here.</em></p>');

    const lines = html.trim().split('\n').map(line => {
        const trimmedLine = line.trim();
        if (trimmedLine === '' || trimmedLine.startsWith('<h1') || trimmedLine.startsWith('<img') || /<[a-z][\s\S]*>/i.test(trimmedLine)) {
            return line;
        }
        return `<p>${line}</p>`;
    }).join('');

    return lines;
}
