let editor;
let currentProject = null;
let currentFileId = null;
let projects = [];
let expandedFolders = new Set();

require.config({ paths: { vs: 'https://cdn.jsdelivr.net/npm/monaco-editor@0.45.0/min/vs' } });

require(['vs/editor/editor.main'], function () {
    editor = monaco.editor.create(document.getElementById('editor'), {
        value: '',
        language: 'javascript',
        theme: 'vs-dark',
        automaticLayout: true,
        fontSize: 14,
        fontFamily: 'JetBrains Mono, Fira Code, monospace',
        minimap: { enabled: false },
        scrollbar: {
            verticalScrollbarSize: 8,
            horizontalScrollbarSize: 8
        }
    });

    editor.onDidChangeModelContent(() => {
        if (currentFileId) {
            updateFile(currentFileId, editor.getValue());
        }
    });

    loadProjects();
});

async function loadProjects() {
    try {
        const response = await fetch('/api/projects');
        projects = await response.json();
        renderProjects();
    } catch (error) {
        console.error('Failed to load projects:', error);
        addLog('Failed to load projects', 'error');
    }
}

function renderProjects() {
    const projectsList = document.getElementById('projectsList');
    
    if (projects.length === 0) {
        projectsList.innerHTML = '<div class="loading">No projects yet. Create one to get started!</div>';
        return;
    }
    
    projectsList.innerHTML = projects.map(project => `
        <div class="project-item ${currentProject && currentProject.id === project.id ? 'active' : ''}" 
             onclick="loadProject(${project.id})">
            <div class="project-item-name">${project.name}</div>
            <div class="project-item-desc">${project.description || 'No description'}</div>
        </div>
    `).join('');
}

async function loadProject(projectId) {
    try {
        const response = await fetch(`/api/projects/${projectId}`);
        currentProject = await response.json();
        
        expandedFolders.clear();
        
        document.getElementById('welcomeScreen').style.display = 'none';
        document.getElementById('workspace').style.display = 'flex';
        document.getElementById('projectName').textContent = currentProject.name;
        document.getElementById('llmProvider').value = currentProject.llm_provider;
        updateModelOptions(currentProject.llm_provider);
        document.getElementById('llmModel').value = currentProject.llm_model;
        
        if (currentProject.files && currentProject.files.length > 0) {
            document.getElementById('refineBtn').style.display = 'block';
        }
        
        renderFileTree();
        renderProjects();
        addLog(`Loaded project: ${currentProject.name}`, 'info');
    } catch (error) {
        console.error('Failed to load project:', error);
        addLog('Failed to load project', 'error');
    }
}

function buildFileTree(files) {
    const tree = {};
    
    files.forEach(file => {
        const parts = file.path.split('/');
        let current = tree;
        
        parts.forEach((part, index) => {
            if (index === parts.length - 1) {
                if (!current._files) current._files = [];
                current._files.push(file);
            } else {
                if (!current[part]) current[part] = {};
                current = current[part];
            }
        });
    });
    
    return tree;
}

function renderTreeNode(node, path = '', level = 0) {
    let html = '';
    
    const folders = Object.keys(node).filter(key => key !== '_files').sort();
    
    folders.forEach(folder => {
        const folderPath = path ? `${path}/${folder}` : folder;
        const folderId = `folder-${folderPath.replace(/[^a-zA-Z0-9]/g, '-')}`;
        const isExpanded = expandedFolders.has(folderPath);
        
        html += `
            <div class="tree-folder" style="padding-left: ${level * 12}px">
                <div class="folder-header" onclick="toggleFolder('${folderId}', '${folderPath}')">
                    <span class="folder-icon" id="${folderId}-icon">${isExpanded ? '▼' : '▶'}</span>
                    <span class="folder-name">📁 ${folder}</span>
                </div>
                <div class="folder-content" id="${folderId}" style="display: ${isExpanded ? 'block' : 'none'};">
                    ${renderTreeNode(node[folder], folderPath, level + 1)}
                </div>
            </div>
        `;
    });
    
    if (node._files) {
        node._files.sort((a, b) => a.path.localeCompare(b.path)).forEach(file => {
            const fileName = file.path.split('/').pop();
            const icon = getFileIcon(fileName);
            html += `
                <div class="tree-file ${currentFileId === file.id ? 'active' : ''}" 
                     style="padding-left: ${level * 12 + 20}px"
                     onclick="openFile(${file.id})">
                    <span class="file-icon">${icon}</span>
                    <span class="file-name">${fileName}</span>
                </div>
            `;
        });
    }
    
    return html;
}

function getFileIcon(fileName) {
    const ext = fileName.split('.').pop().toLowerCase();
    const iconMap = {
        'js': '📜',
        'jsx': '⚛️',
        'ts': '📘',
        'tsx': '⚛️',
        'py': '🐍',
        'html': '🌐',
        'css': '🎨',
        'json': '📋',
        'md': '📝',
        'yaml': '⚙️',
        'yml': '⚙️',
        'txt': '📄',
        'sql': '🗄️',
        'sh': '⚡',
        'env': '🔒'
    };
    return iconMap[ext] || '📄';
}

function toggleFolder(folderId, folderPath) {
    const folder = document.getElementById(folderId);
    const icon = document.getElementById(`${folderId}-icon`);
    
    if (folder.style.display === 'none') {
        folder.style.display = 'block';
        icon.textContent = '▼';
        expandedFolders.add(folderPath);
    } else {
        folder.style.display = 'none';
        icon.textContent = '▶';
        expandedFolders.delete(folderPath);
    }
}

function renderFileTree() {
    const fileTree = document.getElementById('fileTree');
    
    if (!currentProject.files || currentProject.files.length === 0) {
        fileTree.innerHTML = '<div class="loading">No files yet. Generate code to see files here.</div>';
        return;
    }
    
    const tree = buildFileTree(currentProject.files);
    fileTree.innerHTML = renderTreeNode(tree);
}

function openFile(fileId) {
    const file = currentProject.files.find(f => f.id === fileId);
    if (!file) return;
    
    currentFileId = fileId;
    editor.setValue(file.content);
    
    const language = getLanguageFromPath(file.path);
    monaco.editor.setModelLanguage(editor.getModel(), language);
    
    document.getElementById('currentFile').textContent = file.path;
    renderFileTree();
}

function getLanguageFromPath(path) {
    const ext = path.split('.').pop().toLowerCase();
    const languageMap = {
        'js': 'javascript',
        'jsx': 'javascript',
        'ts': 'typescript',
        'tsx': 'typescript',
        'py': 'python',
        'html': 'html',
        'css': 'css',
        'json': 'json',
        'md': 'markdown',
        'yaml': 'yaml',
        'yml': 'yaml',
        'sql': 'sql',
        'sh': 'shell',
        'rs': 'rust',
        'go': 'go',
        'java': 'java',
        'c': 'c',
        'cpp': 'cpp',
        'h': 'c',
        'hpp': 'cpp'
    };
    return languageMap[ext] || 'plaintext';
}

async function updateFile(fileId, content) {
    try {
        await fetch(`/api/files/${fileId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content })
        });
    } catch (error) {
        console.error('Failed to update file:', error);
    }
}

async function generateCode() {
    const prompt = document.getElementById('promptInput').value.trim();
    if (!prompt) {
        addLog('Please enter a prompt', 'error');
        return;
    }
    
    if (!currentProject) {
        addLog('No project selected', 'error');
        return;
    }
    
    const generateBtn = document.getElementById('generateBtn');
    generateBtn.disabled = true;
    generateBtn.textContent = 'Generating...';
    
    addLog('Starting code generation...', 'info');
    
    try {
        const provider = document.getElementById('llmProvider').value;
        const model = document.getElementById('llmModel').value;
        
        const response = await fetch('/api/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                prompt,
                project_id: currentProject.id,
                provider,
                model
            })
        });
        
        const result = await response.json();
        
        if (response.ok) {
            addLog('Code generation completed successfully!', 'success');
            if (result.structure) {
                addLog(`Structure: ${result.structure}`, 'info');
            }
            if (result.instructions) {
                addLog(`Instructions: ${result.instructions}`, 'info');
            }
            
            await loadProject(currentProject.id);
            document.getElementById('promptInput').value = '';
        } else {
            addLog(`Error: ${result.error}`, 'error');
        }
    } catch (error) {
        console.error('Generation failed:', error);
        addLog(`Generation failed: ${error.message}`, 'error');
    } finally {
        generateBtn.disabled = false;
        generateBtn.textContent = 'Generate';
    }
}

async function refineCode() {
    const prompt = document.getElementById('promptInput').value.trim();
    if (!prompt) {
        addLog('Please enter a refinement prompt', 'error');
        return;
    }
    
    if (!currentProject) {
        addLog('No project selected', 'error');
        return;
    }
    
    const refineBtn = document.getElementById('refineBtn');
    refineBtn.disabled = true;
    refineBtn.textContent = 'Refining...';
    
    addLog('Starting code refinement...', 'info');
    
    try {
        const provider = document.getElementById('llmProvider').value;
        const model = document.getElementById('llmModel').value;
        
        const response = await fetch('/api/refine', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                project_id: currentProject.id,
                prompt,
                provider,
                model
            })
        });
        
        const result = await response.json();
        
        if (response.ok) {
            addLog('Code refinement completed!', 'success');
            if (result.changes) {
                addLog(`Changes: ${result.changes}`, 'info');
            }
            
            await loadProject(currentProject.id);
            document.getElementById('promptInput').value = '';
        } else {
            addLog(`Error: ${result.error}`, 'error');
        }
    } catch (error) {
        console.error('Refinement failed:', error);
        addLog(`Refinement failed: ${error.message}`, 'error');
    } finally {
        refineBtn.disabled = false;
        refineBtn.textContent = 'Refine';
    }
}

async function downloadProject() {
    if (!currentProject) return;
    
    try {
        addLog('Preparing download...', 'info');
        const response = await fetch(`/api/projects/${currentProject.id}/download`);
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${currentProject.name}.zip`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        addLog('Download complete!', 'success');
    } catch (error) {
        console.error('Download failed:', error);
        addLog('Download failed', 'error');
    }
}

async function deleteProject() {
    if (!currentProject) return;
    
    if (!confirm(`Are you sure you want to delete "${currentProject.name}"?`)) {
        return;
    }
    
    try {
        await fetch(`/api/projects/${currentProject.id}`, { method: 'DELETE' });
        addLog(`Deleted project: ${currentProject.name}`, 'success');
        currentProject = null;
        document.getElementById('workspace').style.display = 'none';
        document.getElementById('welcomeScreen').style.display = 'flex';
        loadProjects();
    } catch (error) {
        console.error('Delete failed:', error);
        addLog('Failed to delete project', 'error');
    }
}

function addLog(message, type = 'info') {
    const logs = document.getElementById('logs');
    const time = new Date().toLocaleTimeString();
    const logClass = `log-${type}`;
    
    const logEntry = document.createElement('div');
    logEntry.className = 'log-entry';
    logEntry.innerHTML = `<span class="log-time">[${time}]</span><span class="${logClass}">${message}</span>`;
    
    logs.appendChild(logEntry);
    logs.scrollTop = logs.scrollHeight;
}

function updateModelOptions(provider) {
    const modelSelect = document.getElementById('llmModel');
    
    if (provider === 'gemini') {
        modelSelect.innerHTML = `
            <option value="gemini-2.5-flash">Gemini 2.5 Flash</option>
            <option value="gemini-2.5-pro">Gemini 2.5 Pro</option>
        `;
    } else if (provider === 'bedrock') {
        modelSelect.innerHTML = `
            <option value="anthropic.claude-3-5-sonnet-20241022-v2:0">Claude 3.5 Sonnet</option>
            <option value="anthropic.claude-3-5-haiku-20241022-v1:0">Claude 3.5 Haiku</option>
        `;
    }
}

document.getElementById('newProjectBtn').addEventListener('click', () => {
    document.getElementById('newProjectModal').classList.add('active');
});

document.getElementById('getStartedBtn').addEventListener('click', () => {
    document.getElementById('newProjectModal').classList.add('active');
});

document.getElementById('cancelModalBtn').addEventListener('click', () => {
    document.getElementById('newProjectModal').classList.remove('active');
    document.getElementById('projectNameInput').value = '';
    document.getElementById('projectDescInput').value = '';
});

document.getElementById('createProjectBtn').addEventListener('click', async () => {
    const name = document.getElementById('projectNameInput').value.trim();
    const description = document.getElementById('projectDescInput').value.trim();
    
    if (!name) {
        alert('Please enter a project name');
        return;
    }
    
    try {
        const response = await fetch('/api/projects', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, description })
        });
        
        const project = await response.json();
        
        document.getElementById('newProjectModal').classList.remove('active');
        document.getElementById('projectNameInput').value = '';
        document.getElementById('projectDescInput').value = '';
        
        await loadProjects();
        loadProject(project.id);
    } catch (error) {
        console.error('Failed to create project:', error);
        alert('Failed to create project');
    }
});

document.getElementById('generateBtn').addEventListener('click', generateCode);
document.getElementById('refineBtn').addEventListener('click', refineCode);
document.getElementById('downloadBtn').addEventListener('click', downloadProject);
document.getElementById('deleteProjectBtn').addEventListener('click', deleteProject);

document.getElementById('backBtn').addEventListener('click', () => {
    document.getElementById('workspace').style.display = 'none';
    document.getElementById('welcomeScreen').style.display = 'flex';
    currentProject = null;
    currentFileId = null;
    editor.setValue('');
    document.getElementById('promptInput').value = '';
});

document.getElementById('llmProvider').addEventListener('change', (e) => {
    updateModelOptions(e.target.value);
});

document.getElementById('clearLogsBtn').addEventListener('click', () => {
    document.getElementById('logs').innerHTML = '';
});

document.getElementById('promptInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        if (currentProject && currentProject.files && currentProject.files.length > 0) {
            refineCode();
        } else {
            generateCode();
        }
    }
});

function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const toggle = document.getElementById('sidebarToggle');
    const icon = document.getElementById('toggleIcon');
    
    sidebar.classList.toggle('collapsed');
    
    if (sidebar.classList.contains('collapsed')) {
        icon.textContent = '▶';
    } else {
        icon.textContent = '◀';
    }
}
