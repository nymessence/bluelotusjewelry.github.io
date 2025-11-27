// utils.js

// --- MACRO CONFIGURATION ---

/**
 * Global object for standard, non-dynamic macros.
 * * HOW TO USE STANDARD MACROS IN MARKDOWN:
 * Use {{macro-key}} in your .md files.
 * Example: The {{project-name}} is awesome!
 */
const STANDARD_MACROS = {
    'project-name': 'Blue Lotus Jewelry',
};

/**
 * Defines various date formats that can be used via macros.
 * * HOW TO USE DATE FORMAT MACROS IN MARKDOWN:
 * Use {{macro-key}} in your .md files.
 * Example: Last updated on {{date-long}}.
 */
const DATE_FORMATS = {
    // Full Date/Time Formats
    'date-full': { dateStyle: 'full' },      // Example: Wednesday, November 26, 2025
    'date-long': { dateStyle: 'long' },      // Example: November 26, 2025
    'date-medium': { dateStyle: 'medium' },  // Example: Nov 26, 2025
    'date-short': { dateStyle: 'short' },    // Example: 11/26/25

    // Individual Date Components
    'month-name': { month: 'long' },         // Example: November
    'month-short': { month: 'short' },       // Example: Nov
    'day-numeric': { day: 'numeric' },       // Example: 26 (no leading zero)
    'day-2-digit': { day: '2-digit' },       // Example: 26 (with leading zero if < 10)
    'year-numeric': { year: 'numeric' },     // Example: 2025
    'year-2-digit': { year: '2-digit' },     // Example: 25
};


/**
 * Dynamically determines the replacement value for a given macro key.
 * * This function supports three types of macros:
 * 1. Standard: Defined in STANDARD_MACROS (e.g., {{project-name}})
 * 2. Dynamic Year Calculation: {{year-YYYY}} -> Calculates years passed since YYYY.
 * 3. Dynamic Date/Time: Defined in DATE_FORMATS (e.g., {{date-long}})
 * * @param {string} key - The macro key (e.g., "year-1987", "date-long").
 * @returns {string} The resolved value, or a fallback if unresolved.
 */
function resolveMacroValue(key) {
    const currentDate = new Date();
    const currentYear = currentDate.getFullYear();
    const locale = 'en-US'; // Use a specific locale for consistent date formatting

    // 1. Check Standard Macros
    if (STANDARD_MACROS[key]) {
        return STANDARD_MACROS[key];
    }
    
    // 2. Dynamic Date/Time Formatting Macros (e.g., {{date-long}})
    if (DATE_FORMATS[key]) {
        return new Intl.DateTimeFormat(locale, DATE_FORMATS[key]).format(currentDate);
    }

    // 3. Dynamic Year Calculation Macro ({{year-YYYY}})
    // HOW TO USE YEAR CALCULATION IN MARKDOWN:
    // Use {{year-YYYY}} where YYYY is the starting year.
    // Example: Celebrating {{year-1990}} years!
    const yearCalcMatch = key.match(/^year-(\d{4})$/);
    if (yearCalcMatch) {
        const startYear = parseInt(yearCalcMatch[1]);
        
        if (!isNaN(startYear)) {
            // Calculate the difference: Current Year - Start Year
            const yearsPassed = currentYear - startYear;
            return String(yearsPassed);
        }
    }

    // 4. Fallback: Return a simple placeholder string
    console.warn(`Unresolved dynamic macro: ${key}`);
    return `[UNRESOLVED:${key}]`;
}


/**
 * Throttles a function call to execute at most once every 'delay' milliseconds.
 */
export function throttle(func, delay) {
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

/**
 * Parses a CSV string into an array of objects.
 */
export function parseCSV(csvText) {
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

/**
 * Updates the 'current-page' class on the navigation links.
 */
export function updateNavbarActiveState(newFilename, navbarElement) {
    const links = navbarElement.querySelectorAll('.nav-links-wrapper a');
    links.forEach(link => {
        link.classList.remove('current-page');
        if (link.dataset.filename === newFilename) {
            link.classList.add('current-page');
        }
    });
}

/**
 * Converts Markdown text into simple HTML and performs dynamic macro replacement.
 */
export function convertMarkdownToHTML(markdown) {
    let html = markdown;
    let mainImageTag = '';

    // 1. --- DYNAMIC MACRO REPLACEMENT ---
    // ... (Macro logic remains the same) ...
    // Regex to find all {{key}} patterns
    html = html.replace(/{{([^}]+)}}/g, (match, key) => {
        const trimmedKey = key.trim();
        return resolveMacroValue(trimmedKey);
    });

    // 2. --- IMAGE LINK EXTRACTION ---
    // ... (Image logic remains the same) ...
    const mainLinkMatch = html.match(/<link\s+rel="main"\s+href="([^"]+)"/);
    if (mainLinkMatch && mainLinkMatch[1]) {
        const imageSrc = `AssetMap/${mainLinkMatch[1]}`;
        mainImageTag = `<img src="${imageSrc}" alt="Main Content Image" class="page-main-image">`;
    }

    html = html.replace(/<link[^>]*>/g, '');
    html = mainImageTag + html;

    // 3. --- SIMPLE MARKDOWN CONVERSION ---
    // Convert H1
    html = html.replace(/^# (.*$)/gim, '<h1>$1</h1>');

    // NEW: Convert BOLD text: **text** -> <strong>text</strong>
    // This must happen BEFORE the paragraph wrapping.
    html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>'); 

    // Replace specific placeholder text
    html = html.replace(/Placeholder for description \(will be pasted later\)/g, '<p><em>Placeholder content goes here.</em></p>');

    // 4. --- PARAGRAPH WRAPPING ---
    const lines = html.trim().split('\n').map(line => {
        const trimmedLine = line.trim();
        // Check if line is empty, starts with <h1>, <img>, or is already HTML (e.g., <strong> from the step above)
        if (trimmedLine === '' || trimmedLine.startsWith('<h1') || trimmedLine.startsWith('<img') || /<[a-z][\s\S]*>/i.test(trimmedLine)) {
            return line;
        }
        return `<p>${line}</p>`;
    }).join('');

    return lines;
}

/**
 * Fetches Markdown content, converts it, and renders it to the content area.
 */
export function loadContent(filename, contentArea) {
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
