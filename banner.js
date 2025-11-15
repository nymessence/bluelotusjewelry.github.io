document.addEventListener('DOMContentLoaded', () => {
    // Corrected path to the CSV file
    const csvFilePath = 'AssetMap/navbar.csv'; 
    const navbar = document.getElementById('navbar');
    
    // The default starting page is 'Home.md'
    const defaultPageFilename = 'Home.md'; 
    let currentPageFilename = defaultPageFilename; 
    
    // Get the main content area where Markdown will be rendered
    const contentArea = document.getElementById('main-content');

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
            // This is where parseCSV is called, and it must be defined below.
            const navItems = parseCSV(csvText);
            
            navItems.forEach(item => {
                const link = document.createElement('a');
                link.textContent = item.item; 
                
                link.href = "#"; // Prevent page reload/navigation
                link.dataset.filename = item.file; 

                // Event Listener to load new content when clicked
                link.addEventListener('click', (e) => {
                    e.preventDefault();
                    const newFilename = e.currentTarget.dataset.filename;
                    
                    loadContent(newFilename, contentArea);
                    // updateNavbarActiveState is also called here.
                    updateNavbarActiveState(newFilename, navbar);
                });

                // Set initial active state
                if (item.file === currentPageFilename) {
                    link.classList.add('current-page');
                }
                
                navbar.appendChild(link);
            });
        })
        .catch(error => {
            console.error('Error fetching or parsing CSV:', error);
            contentArea.innerHTML = `<p style="color: red;">Failed to load navigation data: ${error.message}</p>`;
        });
});


// --- Helper Functions ---

/**
 * Parses the CSV text content into an array of objects.
 */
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

/**
 * Updates the 'current-page' class on the navigation bar links.
 */
function updateNavbarActiveState(newFilename, navbarElement) {
    const links = navbarElement.querySelectorAll('a');
    links.forEach(link => {
        link.classList.remove('current-page');
        if (link.dataset.filename === newFilename) {
            link.classList.add('current-page');
        }
    });
    // Update the module-level variable to track the current page
    let currentPageFilename = newFilename;
}

/**
 * Fetches the Markdown file, converts it to HTML, and inserts it into the content area.
 */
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


/**
 * Custom function to convert a simple Markdown/HTML mix into displayable HTML.
 * Includes logic to extract the 'main' link image and handle raw HTML.
 */
function convertMarkdownToHTML(markdown) {
    let html = markdown;
    let mainImageTag = '';
    
    // 1. Extract the <link rel="main"> tag and convert it to an <img> tag.
    const mainLinkMatch = html.match(/<link\s+rel="main"\s+href="([^"]+)"/);
    if (mainLinkMatch && mainLinkMatch[1]) {
        // Construct the <img> tag, ensuring it uses the correct AssetMap path
        const imageSrc = `AssetMap/${mainLinkMatch[1]}`;
        mainImageTag = `<img src="${imageSrc}" alt="Main Content Image" class="page-main-image">`;
    }

    // 2. Remove all <link> tags from the main content string (including rel="thumb")
    html = html.replace(/<link[^>]*>/g, ''); 

    // 3. Insert the extracted image tag at the beginning of the content
    html = mainImageTag + html;

    // 4. Handle H1 headers (# Header)
    html = html.replace(/^# (.*$)/gim, '<h1>$1</h1>'); 
    
    // 5. Handle Placeholder text
    html = html.replace(/Placeholder for description \(will be pasted later\)/g, '<p><em>Placeholder content goes here.</em></p>');

    // 6. Preserve any raw HTML content by not wrapping it in <p> tags.
    const lines = html.trim().split('\n').map(line => {
        const trimmedLine = line.trim();
        // Check if the line is empty, starts with a header, or contains an HTML tag
        if (trimmedLine === '' || trimmedLine.startsWith('<h1') || trimmedLine.startsWith('<img') || /<[a-z][\s\S]*>/i.test(trimmedLine)) {
            return line; // Preserve raw HTML or already converted/empty lines
        }
        return `<p>${line}</p>`; // Wrap plain text in a paragraph
    }).join('');

    return lines;
}
