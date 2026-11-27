// Terminal panel: runs the active Python editor buffer through Flask.
function initializeTerminal() {
    const panel = document.getElementById('terminal-panel');
    const resizer = document.getElementById('terminal-resizer');
    const output = document.getElementById('terminal-output');
    const runButton = document.getElementById('run-code-btn');
    const clearButton = document.getElementById('terminal-clear-btn');
    const collapseButton = document.getElementById('terminal-collapse-btn');
    const stdinInput = document.getElementById('terminal-stdin');
    const status = document.getElementById('terminal-status');
    if (!panel || !resizer || !output || !runButton) return;

    let previousHeight = 190;
    let isRunning = false;

    function appendLine(className, text) {
        const line = document.createElement('div');
        line.className = className;
        line.textContent = text;
        output.appendChild(line);
        output.scrollTop = output.scrollHeight;
    }

    function setStatus(text, state = '') {
        status.textContent = text;
        status.classList.remove('is-running', 'is-error');
        if (state) status.classList.add(state);
    }

    async function runCurrentFile() {
        if (isRunning) return;
        const language = getCurrentLanguage();
        const activeTab = document.querySelector('.tab.active');
        const filename = activeTab ? activeTab.textContent.replace('×', '').trim() : 'untitled.py';

        panel.classList.remove('is-collapsed');
        resizer.style.display = '';

        if (language !== 'python') {
            appendLine('terminal-stderr', `This first version runs Python files only. Selected file: ${filename}`);
            setStatus('Unsupported language', 'is-error');
            return;
        }

        const code = editor ? editor.getValue() : '';
        if (!code.trim()) {
            appendLine('terminal-stderr', 'There is no code to run.');
            setStatus('Nothing to run', 'is-error');
            return;
        }

        appendLine('terminal-command', `$ python ${filename}`);
        setStatus('Running…', 'is-running');
        isRunning = true;
        runButton.disabled = true;

        try {
            const response = await fetch('/api/run_code', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    code,
                    stdin: stdinInput.value.replace(/\\n/g, '\n')
                })
            });
            const data = await response.json();
            if (!response.ok || data.status !== 'success') {
                throw new Error(data.error || `Server error (${response.status})`);
            }

            if (data.stdout) appendLine('terminal-stdout', data.stdout.replace(/\n$/, ''));
            if (data.stderr) appendLine('terminal-stderr', data.stderr.replace(/\n$/, ''));
            if (!data.stdout && !data.stderr) {
                appendLine('terminal-stdout', '(Program finished without producing output.)');
            }

            if (data.timed_out) {
                setStatus('Timed out', 'is-error');
                appendLine('terminal-exit', 'Process stopped after the 10-second execution limit.');
            } else if (data.return_code === 0) {
                setStatus('Finished');
                appendLine('terminal-exit', 'Process finished with exit code 0.');
            } else {
                setStatus(`Exited (${data.return_code})`, 'is-error');
                appendLine('terminal-exit', `Process finished with exit code ${data.return_code}.`);
            }
        } catch (error) {
            appendLine('terminal-stderr', `Execution error: ${error.message}`);
            setStatus('Execution failed', 'is-error');
        } finally {
            isRunning = false;
            runButton.disabled = false;
            output.scrollTop = output.scrollHeight;
            if (typeof editor !== 'undefined' && editor) editor.refresh();
        }
    }

    runButton.addEventListener('click', runCurrentFile);
    clearButton.addEventListener('click', () => {
        output.replaceChildren();
        setStatus('Ready');
    });

    collapseButton.addEventListener('click', () => {
        const collapsed = panel.classList.toggle('is-collapsed');
        if (collapsed) {
            previousHeight = panel.getBoundingClientRect().height;
            panel.style.flexBasis = '36px';
            resizer.style.display = 'none';
            collapseButton.innerHTML = '<i class="fas fa-plus"></i>';
        } else {
            panel.style.flexBasis = `${previousHeight}px`;
            resizer.style.display = '';
            collapseButton.innerHTML = '<i class="fas fa-minus"></i>';
            if (typeof editor !== 'undefined' && editor) editor.refresh();
        }
    });

    let startY = 0;
    let startHeight = 0;
    let resizing = false;

    resizer.addEventListener('pointerdown', (event) => {
        if (panel.classList.contains('is-collapsed')) return;
        resizing = true;
        startY = event.clientY;
        startHeight = panel.getBoundingClientRect().height;
        document.body.classList.add('terminal-resizing');
        resizer.setPointerCapture(event.pointerId);
        event.preventDefault();
    });

    resizer.addEventListener('pointermove', (event) => {
        if (!resizing) return;
        const containerHeight = panel.parentElement.clientHeight;
        const maxHeight = Math.max(140, containerHeight - 180);
        const nextHeight = Math.min(maxHeight, Math.max(115, startHeight - (event.clientY - startY)));
        panel.style.flexBasis = `${nextHeight}px`;
        if (typeof editor !== 'undefined' && editor) editor.refresh();
    });

    function stopResize() {
        if (!resizing) return;
        resizing = false;
        document.body.classList.remove('terminal-resizing');
        if (typeof editor !== 'undefined' && editor) editor.refresh();
    }
    resizer.addEventListener('pointerup', stopResize);
    resizer.addEventListener('pointercancel', stopResize);

    document.addEventListener('keydown', (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            const target = event.target;
            if (target?.closest?.('.CodeMirror')) {
                event.preventDefault();
                runCurrentFile();
            }
        }
    });
}
