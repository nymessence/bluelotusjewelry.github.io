// main.js

import { CSV_FILE_PATH, DEFAULT_PAGE_FILENAME } from './constants.js';
import { 
    throttle, 
    parseCSV, 
    updateNavbarActiveState, 
    loadContent 
} from './utils.js';

document.addEventListener('DOMContentLoaded', () => {
    
    const navbar = document.getElementById('navbar');
    const navLinksWrapper = document.querySelector('.nav-links-wrapper');

    // ELEMENTS
    const hamburgerIcon = document.getElementById('hamburger-icon');

    const defaultPageFilename = DEFAULT_PAGE_FILENAME;
    let currentPageFilename = defaultPageFilename;

    // Get the main content area where Markdown will be rendered
    const contentArea = document.getElementById('main-content');

    let lastScrollY = window.scrollY; // Variable for mobile collapse check

    // Store the initial offset position of the navbar
    let navbarInitialOffsetTop = 0;
    let navbarActualHeight = 0; // Store the actual height of the navbar

    // Load initial content
    loadContent(defaultPageFilename, contentArea);

    // Fetch the CSV file to build the navigation
    fetch(CSV_FILE_PATH)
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
    // --- MANUAL STICKY & MOBILE COLLAPSE LOGIC ---
    // -----------------------------------------------------------------
    function handleScrollEffects() {

        // Recalculate navbar position if not yet set or if it's still 0
        if (navbarInitialOffsetTop === 0) {
            navbarInitialOffsetTop = navbar.offsetTop;
            navbarActualHeight = navbar.offsetHeight; // Capture the actual height
        }

        // --- 1. Manual Sticky Logic (Desktop and Mobile) ---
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

    // Attach the throttled scroll listener
    window.addEventListener('scroll', throttle(handleScrollEffects, 10), true);
    document.addEventListener('scroll', throttle(handleScrollEffects, 10), true);

    // Initial check on load
    handleScrollEffects();
});
