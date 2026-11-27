// UI interactions and settings management
function initializeUIController() {
    // Settings modal
    const formatBtn = document.getElementById('format-btn');
    const explainBtn = document.getElementById('explain-btn');
    const improveBtn = document.getElementById('improve-btn');
    const analyzeBtn = document.getElementById('analyze-btn');
    const testBtn = document.getElementById('test-btn');
    const docBtn = document.getElementById('doc-btn');
    const resultsPanel = document.getElementById('results-panel');
    const closeResultsBtn = document.getElementById('close-results');
    const resultsResizer = document.getElementById('results-resizer');
    const codeModal = document.getElementById('code-modal');
    const closeCodeModalBtn = document.getElementById('close-code-modal');
    const applyChangesBtn = document.getElementById('apply-changes');
    const settingsBtn = document.getElementById('settings-btn');
    const settingsModal = document.getElementById('settings-modal');
    const closeBtn = document.querySelector('.close');
    const saveSettingsBtn = document.getElementById('save-settings');

    const minimizeResultsBtn = document.getElementById('minimize-results');
    let resultsMinimized = false;
    let previousResultsHeight = 220;
    // Font size slider
    const fontSizeSlider = document.getElementById('font-size');
    const fontSizeValue = document.getElementById('font-size-value');
    
    // Assistant panel collapse button
    const collapseAssistantBtn = document.getElementById('collapse-assistant');
    
    // Open settings modal
    settingsBtn.addEventListener('click', () => {
        settingsModal.style.display = 'block';
        loadSettingsToUI();
    });
    formatBtn.addEventListener('click', () => {
        showLoading('Formatting code...');
        formatCode();
    });
    
    explainBtn.addEventListener('click', () => {
        showLoading('Generating explanation...');
        explainCode();
    });
    
    improveBtn.addEventListener('click', () => {
        showLoading('Improving code...');
        improveCode();
    });
    
    analyzeBtn.addEventListener('click', () => {
        showLoading('Analyzing code...');
        analyzeCode();
    });
    
    testBtn.addEventListener('click', () => {
        showLoading('Generating tests...');
        generateTests();
    });
    
    docBtn.addEventListener('click', () => {
        showLoading('Generating documentation...');
        generateDocs();
    });
    
    closeResultsBtn.addEventListener('click', () => {
        resultsPanel.style.display = 'none';
        if (resultsResizer) resultsResizer.classList.remove('is-visible');
        // Resize editor to fill space
        editor.refresh();
    });
    
    // Minimize / Restore Results panel
    minimizeResultsBtn.addEventListener('click', () => {

        const resultsContent = document.getElementById('results-content');

        // Check the panel's actual state
        const isMinimized = resultsPanel.classList.contains('minimized');

        if (!isMinimized) {

            // Save the current panel height
            previousResultsHeight = resultsPanel.getBoundingClientRect().height;

            // Collapse the panel while keeping its header visible
            resultsPanel.classList.add('minimized');

            resultsPanel.style.flex = '0 0 36px';
            resultsPanel.style.height = '36px';
            resultsPanel.style.minHeight = '36px';
            resultsPanel.style.maxHeight = '36px';

            // Hide content and resize handle
            resultsContent.style.display = 'none';
            resultsResizer.style.display = 'none';

            minimizeResultsBtn.textContent = '+';
            minimizeResultsBtn.title = 'Restore Results';

        } else {

            // Restore the panel
            resultsPanel.classList.remove('minimized');

            resultsPanel.style.flex = `0 0 ${previousResultsHeight}px`;
            resultsPanel.style.height = '';
            resultsPanel.style.minHeight = '100px';
            resultsPanel.style.maxHeight = '65%';

            // Restore content and resize handle
            resultsContent.style.display = '';
            resultsResizer.style.display = '';
            resultsResizer.classList.add('is-visible');

            minimizeResultsBtn.textContent = '−';
            minimizeResultsBtn.title = 'Minimize Results';
        }

        requestAnimationFrame(() => {
            if (typeof editor !== 'undefined' && editor) {
                editor.refresh();
            }
        });
    });


    // Drag the Results panel resizer vertically.
    if (resultsResizer) {
        let resizingResults = false;
        let startY = 0;
        let startHeight = 0;

        resultsResizer.addEventListener('pointerdown', (event) => {
            if (resultsPanel.classList.contains('minimized')) return;
            if (resultsPanel.style.display === 'none') return;

            resizingResults = true;
            startY = event.clientY;
            startHeight = resultsPanel.getBoundingClientRect().height;

            resultsResizer.setPointerCapture(event.pointerId);
            document.body.classList.add('results-resizing');

            event.preventDefault();
        });

        resultsResizer.addEventListener('pointermove', (event) => {
            if (!resizingResults) return;

            const container = document.querySelector('.editor-container');
            const maxHeight = Math.floor(container.clientHeight * 0.65);
            const minHeight = 100;

            // Moving the resizer upward increases the Results panel height.
            const deltaY = event.clientY - startY;
            const newHeight = Math.max(
                minHeight,
                Math.min(maxHeight, startHeight - deltaY)
            );

            resultsPanel.style.flex = `0 0 ${newHeight}px`;

            if (typeof editor !== 'undefined' && editor) {
                editor.refresh();
            }
        });

        const stopResultsResize = () => {
            if (!resizingResults) return;

            resizingResults = false;
            document.body.classList.remove('results-resizing');

            if (typeof editor !== 'undefined' && editor) {
                editor.refresh();
            }
        };

        resultsResizer.addEventListener('pointerup', stopResultsResize);
        resultsResizer.addEventListener('pointercancel', stopResultsResize);
        resultsResizer.addEventListener('lostpointercapture', stopResultsResize);
    }


    closeCodeModalBtn.addEventListener('click', () => {
        codeModal.style.display = 'none';
    });
    
    applyChangesBtn.addEventListener('click', () => {
        const improvedCode = document.getElementById('improved-code-content').textContent;
        editor.setValue(improvedCode);
        codeModal.style.display = 'none';
    });
    // Close settings modal
    closeBtn.addEventListener('click', () => {
        settingsModal.style.display = 'none';
    });
    
    // Close modal when clicking outside
    window.addEventListener('click', (event) => {
        if (event.target === settingsModal) {
            settingsModal.style.display = 'none';
        }
    });
    
    // Save settings
    saveSettingsBtn.addEventListener('click', () => {
        saveSettingsFromUI();
        settingsModal.style.display = 'none';
    });
    
    // Update font size display
    fontSizeSlider.addEventListener('input', () => {
        const size = fontSizeSlider.value;
        fontSizeValue.textContent = `${size}px`;
        
        // Update editor font size in real-time
        document.querySelector('.CodeMirror').style.fontSize = `${size}px`;
    });
    
    // Collapse / expand the right-hand AI Assistant panel.
    const assistantPanel = document.querySelector('.assistant-panel');
    const assistantResizer = document.getElementById('assistant-resizer');
    const savedAssistantWidth = Number(localStorage.getItem('assistant_panel_width'));
    if (savedAssistantWidth >= 260 && savedAssistantWidth <= 650) {
        assistantPanel.style.flexBasis = `${savedAssistantWidth}px`;
    }

    let assistantExpanded = true;
    collapseAssistantBtn.addEventListener('click', () => {
        assistantExpanded = !assistantExpanded;
        assistantPanel.classList.toggle('is-collapsed', !assistantExpanded);
        collapseAssistantBtn.textContent = assistantExpanded ? '−' : '+';
        collapseAssistantBtn.title = assistantExpanded ? 'Collapse AI Assistant' : 'Expand AI Assistant';
        if (assistantExpanded) {
            const width = Number(localStorage.getItem('assistant_panel_width')) || 350;
            assistantPanel.style.flexBasis = `${width}px`;
        }
        requestAnimationFrame(() => { if (typeof editor !== 'undefined' && editor) editor.refresh(); });
    });

    // Drag the vertical divider to resize the assistant independently.
    if (assistantResizer) {
        let resizingAssistant = false;
        let startX = 0;
        let startWidth = 0;

        assistantResizer.addEventListener('pointerdown', (event) => {
            if (!assistantExpanded) return;
            resizingAssistant = true;
            startX = event.clientX;
            startWidth = assistantPanel.getBoundingClientRect().width;
            assistantResizer.setPointerCapture(event.pointerId);
            document.body.classList.add('assistant-resizing');
            event.preventDefault();
        });

        assistantResizer.addEventListener('pointermove', (event) => {
            if (!resizingAssistant) return;
            const mainWidth = document.querySelector('main').getBoundingClientRect().width;
            const sidebarWidth = document.querySelector('.sidebar').getBoundingClientRect().width;
            const minEditorWidth = 300;
            const maxWidth = Math.max(260, Math.min(650, mainWidth - sidebarWidth - minEditorWidth - 6));
            const nextWidth = Math.max(260, Math.min(maxWidth, startWidth - (event.clientX - startX)));
            assistantPanel.style.flexBasis = `${nextWidth}px`;
            assistantPanel.style.width = `${nextWidth}px`;
            localStorage.setItem('assistant_panel_width', String(Math.round(nextWidth)));
            if (typeof editor !== 'undefined' && editor) editor.refresh();
        });

        const stopAssistantResize = () => {
            if (!resizingAssistant) return;
            resizingAssistant = false;
            document.body.classList.remove('assistant-resizing');
            if (typeof editor !== 'undefined' && editor) editor.refresh();
        };
        assistantResizer.addEventListener('pointerup', stopAssistantResize);
        assistantResizer.addEventListener('pointercancel', stopAssistantResize);
        assistantResizer.addEventListener('lostpointercapture', stopAssistantResize);

        assistantResizer.addEventListener('keydown', (event) => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            event.preventDefault();
            const current = assistantPanel.getBoundingClientRect().width;
            const next = Math.max(260, Math.min(650, current + (event.key === 'ArrowLeft' ? 20 : -20)));
            assistantPanel.style.flexBasis = `${next}px`;
            assistantPanel.style.width = `${next}px`;
            localStorage.setItem('assistant_panel_width', String(Math.round(next)));
            if (typeof editor !== 'undefined' && editor) editor.refresh();
        });
    }
    
    // Apply initial theme
    applyTheme(localStorage.getItem('theme') || 'dark');
}

function loadSettingsToUI() {
    // Load preferences from localStorage
    const languageSelect = document.getElementById('language-select');
    const skillLevel = document.getElementById('skill-level');
    const themeSelect = document.getElementById('theme-select');
    const fontSizeSlider = document.getElementById('font-size');
    const fontSizeValue = document.getElementById('font-size-value');
    
    // Set values from localStorage or use defaults
    languageSelect.value = localStorage.getItem('preferred_language') || 'python';
    skillLevel.value = localStorage.getItem('skill_level') || 'intermediate';
    themeSelect.value = localStorage.getItem('theme') || 'dark';
    
    const fontSize = localStorage.getItem('font_size') || '14';
    fontSizeSlider.value = fontSize;
    fontSizeValue.textContent = `${fontSize}px`;
}

function saveSettingsFromUI() {
    // Get values from UI
    const languageSelect = document.getElementById('language-select');
    const skillLevel = document.getElementById('skill-level');
    const themeSelect = document.getElementById('theme-select');
    const fontSizeSlider = document.getElementById('font-size');
    
    // Save to localStorage
    localStorage.setItem('preferred_language', languageSelect.value);
    localStorage.setItem('skill_level', skillLevel.value);
    localStorage.setItem('theme', themeSelect.value);
    localStorage.setItem('font_size', fontSizeSlider.value);
    
    // Apply theme
    applyTheme(themeSelect.value);
    
    // Apply font size
    document.querySelector('.CodeMirror').style.fontSize = `${fontSizeSlider.value}px`;
    
    // Save to server
    const userId = localStorage.getItem('user_id');
    const preferences = {
        preferred_language: languageSelect.value,
        skill_level: skillLevel.value,
        theme: themeSelect.value,
        font_size: parseInt(fontSizeSlider.value)
    };
    
    fetch('/api/save_preferences', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            user_id: userId,
            preferences: preferences
        })
    })
    .then(response => response.json())
    .then(data => {
        console.log('Preferences saved:', data);
    })
    .catch(error => {
        console.error('Error saving preferences:', error);
    });
}

function applyTheme(theme) {
    if (theme === 'dark') {
        document.body.classList.add('dark-theme');
        editor.setOption('theme', 'dracula');
    } else {
        document.body.classList.remove('dark-theme');
        editor.setOption('theme', 'default');
    }
}
function showLoading(message) {
    document.getElementById('results-title').textContent = message;
    document.getElementById('results-content').innerHTML =
        '<div class="loading"><div class="spinner"></div></div>';
    document.getElementById('results-panel').style.display = 'flex';
    document.getElementById('results-resizer')?.classList.add('is-visible');
}

function showResults(title, content) {
    document.getElementById('results-title').textContent = title;
    document.getElementById('results-content').innerHTML = content;
    document.getElementById('results-panel').style.display = 'flex';
    document.getElementById('results-resizer')?.classList.add('is-visible');
}
function showCodeModal(title, improvedCode, explanation) {
    document.getElementById('modal-title').textContent = title;
    const content = `
        <h3>Improved Code</h3>
        <pre><code id="improved-code-content">${improvedCode}</code></pre>
        <h3>Explanation</h3>
        <div>${explanation}</div>
    `;
    document.getElementById('modal-content').innerHTML = content;
    // Highlight code using highlight.js if it's loaded
    if (window.hljs) {
        document.querySelectorAll('#modal-content pre code').forEach((block) => {
            hljs.highlightElement(block);
        });
    }
    codeModal.style.display = 'block';
}
