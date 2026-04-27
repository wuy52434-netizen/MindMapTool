class MindMapApp {
    constructor() {
        this.canvas = document.getElementById('canvas');
        this.nodesGroup = document.getElementById('nodes-group');
        this.connectionsGroup = document.getElementById('connections-group');
        
        this.nodes = new Map();
        this.connections = [];
        this.selectedNode = null;
        this.nextNodeId = 1;
        
        this.scale = 1;
        this.offsetX = 0;
        this.offsetY = 0;
        
        this.isPanning = false;
        this.panStartX = 0;
        this.panStartY = 0;
        
        this.isDraggingNode = false;
        this.dragStartX = 0;
        this.dragStartY = 0;
        
        this.history = [];
        this.historyIndex = -1;
        this.maxHistory = 50;
        
        this.init();
    }
    
    init() {
        this.createRootNode();
        this.setupEventListeners();
        this.updateUI();
        this.saveState();
    }
    
    createRootNode() {
        const centerX = 1000;
        const centerY = 1000;
        
        const rootNode = this.createNode(centerX, centerY, '中心主题');
        this.selectNode(rootNode.id);
        
        this.createNode(centerX - 200, centerY - 100, '分支主题 1', rootNode.id);
        this.createNode(centerX - 200, centerY + 100, '分支主题 2', rootNode.id);
        this.createNode(centerX + 200, centerY, '分支主题 3', rootNode.id);
    }
    
    createNode(x, y, text, parentId = null) {
        const id = `node-${this.nextNodeId++}`;
        
        const node = {
            id: id,
            x: x,
            y: y,
            text: text,
            width: Math.max(100, text.length * 14 + 20),
            height: 40,
            parentId: parentId,
            children: [],
            style: {
                bgColor: '#ffffff',
                borderColor: '#333333',
                borderWidth: 2,
                borderRadius: 5,
                textColor: '#000000',
                fontSize: 14,
                fontWeight: 'normal',
                fontStyle: 'normal'
            }
        };
        
        this.nodes.set(id, node);
        
        if (parentId) {
            const parentNode = this.nodes.get(parentId);
            if (parentNode) {
                parentNode.children.push(id);
                this.createConnection(parentId, id);
            }
        }
        
        this.renderNode(node);
        this.renderConnections();
        this.updateUI();
        
        return node;
    }
    
    renderNode(node) {
        let g = document.getElementById(node.id);
        if (g) {
            g.remove();
        }
        
        g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        g.setAttribute('id', node.id);
        g.setAttribute('class', 'node');
        g.setAttribute('transform', `translate(${node.x}, ${node.y})`);
        
        const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        rect.setAttribute('class', 'node-rect');
        rect.setAttribute('x', -node.width / 2);
        rect.setAttribute('y', -node.height / 2);
        rect.setAttribute('width', node.width);
        rect.setAttribute('height', node.height);
        rect.setAttribute('fill', node.style.bgColor);
        rect.setAttribute('stroke', node.style.borderColor);
        rect.setAttribute('stroke-width', node.style.borderWidth);
        rect.setAttribute('rx', node.style.borderRadius);
        rect.setAttribute('ry', node.style.borderRadius);
        
        const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        text.setAttribute('class', 'node-text');
        text.setAttribute('text-anchor', 'middle');
        text.setAttribute('dominant-baseline', 'middle');
        text.setAttribute('fill', node.style.textColor);
        text.setAttribute('font-size', node.style.fontSize);
        text.setAttribute('font-weight', node.style.fontWeight);
        text.setAttribute('font-style', node.style.fontStyle);
        text.textContent = node.text;
        
        g.appendChild(rect);
        g.appendChild(text);
        
        this.nodesGroup.appendChild(g);
        
        this.setupNodeEvents(g, node);
    }
    
    setupNodeEvents(g, node) {
        g.addEventListener('mousedown', (e) => {
            if (e.button === 0) {
                e.stopPropagation();
                this.selectNode(node.id);
                
                this.isDraggingNode = true;
                this.dragStartX = e.clientX;
                this.dragStartY = e.clientY;
                
                g.style.cursor = 'grabbing';
            }
        });
        
        g.addEventListener('dblclick', (e) => {
            e.stopPropagation();
            this.editNodeContent(node.id);
        });
    }
    
    selectNode(nodeId) {
        if (this.selectedNode) {
            const prevNode = document.getElementById(this.selectedNode);
            if (prevNode) {
                prevNode.classList.remove('selected');
            }
        }
        
        this.selectedNode = nodeId;
        const nodeElement = document.getElementById(nodeId);
        if (nodeElement) {
            nodeElement.classList.add('selected');
        }
        
        this.updateStylePanel();
        this.updatePropertyPanel();
        this.updateUI();
    }
    
    editNodeContent(nodeId) {
        const node = this.nodes.get(nodeId);
        if (!node) return;
        
        const newText = prompt('编辑节点内容:', node.text);
        if (newText !== null && newText.trim() !== '') {
            this.saveState();
            node.text = newText;
            node.width = Math.max(100, newText.length * 14 + 20);
            this.renderNode(node);
            this.renderConnections();
            this.updatePropertyPanel();
        }
    }
    
    deleteNode(nodeId) {
        const node = this.nodes.get(nodeId);
        if (!node) return;
        
        this.saveState();
        
        const deleteNodeAndChildren = (id) => {
            const n = this.nodes.get(id);
            if (!n) return;
            
            n.children.forEach(childId => deleteNodeAndChildren(childId));
            
            if (n.parentId) {
                const parent = this.nodes.get(n.parentId);
                if (parent) {
                    parent.children = parent.children.filter(c => c !== id);
                }
            }
            
            this.connections = this.connections.filter(c => 
                c.from !== id && c.to !== id
            );
            
            const element = document.getElementById(id);
            if (element) {
                element.remove();
            }
            
            this.nodes.delete(id);
        };
        
        deleteNodeAndChildren(nodeId);
        
        if (this.selectedNode === nodeId) {
            this.selectedNode = null;
        }
        
        this.renderConnections();
        this.updateUI();
    }
    
    addChildNode() {
        if (!this.selectedNode) return;
        
        const parentNode = this.nodes.get(this.selectedNode);
        if (!parentNode) return;
        
        this.saveState();
        
        const childX = parentNode.x + (parentNode.x > 1000 ? 200 : -200);
        const childY = parentNode.y + (parentNode.children.length * 60);
        
        const newNode = this.createNode(childX, childY, '新节点', this.selectedNode);
        this.selectNode(newNode.id);
        
        this.renderConnections();
    }
    
    createConnection(fromId, toId) {
        const connection = {
            from: fromId,
            to: toId,
            style: {
                color: '#666666',
                width: 2,
                style: 'solid'
            }
        };
        
        this.connections.push(connection);
        return connection;
    }
    
    renderConnections() {
        while (this.connectionsGroup.firstChild) {
            this.connectionsGroup.removeChild(this.connectionsGroup.firstChild);
        }
        
        this.connections.forEach(conn => {
            const fromNode = this.nodes.get(conn.from);
            const toNode = this.nodes.get(conn.to);
            
            if (!fromNode || !toNode) return;
            
            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            
            const startX = fromNode.x;
            const startY = fromNode.y;
            const endX = toNode.x;
            const endY = toNode.y;
            
            const midX = (startX + endX) / 2;
            
            let d;
            if (Math.abs(startX - endX) > Math.abs(startY - endY)) {
                d = `M ${startX} ${startY} C ${midX} ${startY}, ${midX} ${endY}, ${endX} ${endY}`;
            } else {
                d = `M ${startX} ${startY} C ${startX} ${midX}, ${endX} ${midX}, ${endX} ${endY}`;
            }
            
            path.setAttribute('d', d);
            path.setAttribute('fill', 'none');
            path.setAttribute('stroke', conn.style.color);
            path.setAttribute('stroke-width', conn.style.width);
            path.setAttribute('marker-end', 'url(#arrowhead)');
            
            if (conn.style.style === 'dashed') {
                path.setAttribute('stroke-dasharray', '5,5');
            } else if (conn.style.style === 'dotted') {
                path.setAttribute('stroke-dasharray', '2,2');
            }
            
            this.connectionsGroup.appendChild(path);
        });
    }
    
    updateStylePanel() {
        const node = this.nodes.get(this.selectedNode);
        if (!node) return;
        
        document.getElementById('node-bg-color').value = node.style.bgColor;
        document.getElementById('node-border-color').value = node.style.borderColor;
        document.getElementById('node-border-width').value = node.style.borderWidth;
        document.getElementById('node-border-radius').value = node.style.borderRadius;
        document.getElementById('text-color').value = node.style.textColor;
        document.getElementById('text-size').value = node.style.fontSize;
        document.getElementById('text-bold').checked = node.style.fontWeight === 'bold';
        document.getElementById('text-italic').checked = node.style.fontStyle === 'italic';
    }
    
    updatePropertyPanel() {
        const node = this.nodes.get(this.selectedNode);
        const contentTextarea = document.getElementById('node-content');
        
        if (node) {
            contentTextarea.value = node.text;
            contentTextarea.disabled = false;
        } else {
            contentTextarea.value = '';
            contentTextarea.disabled = true;
        }
    }
    
    updateUI() {
        document.getElementById('node-count').textContent = `节点: ${this.nodes.size}`;
        
        if (this.selectedNode) {
            const node = this.nodes.get(this.selectedNode);
            document.getElementById('selection-info').textContent = `选中: ${node ? node.text : '未知'}`;
        } else {
            document.getElementById('selection-info').textContent = '未选择节点';
        }
        
        document.getElementById('zoom-level').textContent = `${Math.round(this.scale * 100)}%`;
        
        document.getElementById('undo').disabled = this.historyIndex <= 0;
        document.getElementById('redo').disabled = this.historyIndex >= this.history.length - 1;
    }
    
    setupEventListeners() {
        const canvasWrapper = document.getElementById('canvas-wrapper');
        
        canvasWrapper.addEventListener('mousedown', (e) => {
            if (e.target === this.canvas || e.target === canvasWrapper) {
                this.isPanning = true;
                this.panStartX = e.clientX - this.offsetX;
                this.panStartY = e.clientY - this.offsetY;
                this.canvas.style.cursor = 'grabbing';
                
                if (this.selectedNode) {
                    const nodeElement = document.getElementById(this.selectedNode);
                    if (nodeElement) {
                        nodeElement.classList.remove('selected');
                    }
                    this.selectedNode = null;
                    this.updateStylePanel();
                    this.updatePropertyPanel();
                    this.updateUI();
                }
            }
        });
        
        document.addEventListener('mousemove', (e) => {
            if (this.isPanning) {
                this.offsetX = e.clientX - this.panStartX;
                this.offsetY = e.clientY - this.panStartY;
                this.updateCanvasTransform();
            }
            
            if (this.isDraggingNode && this.selectedNode) {
                const dx = (e.clientX - this.dragStartX) / this.scale;
                const dy = (e.clientY - this.dragStartY) / this.scale;
                
                const node = this.nodes.get(this.selectedNode);
                if (node) {
                    node.x += dx;
                    node.y += dy;
                    
                    this.renderNode(node);
                    this.renderConnections();
                }
                
                this.dragStartX = e.clientX;
                this.dragStartY = e.clientY;
            }
        });
        
        document.addEventListener('mouseup', () => {
            if (this.isPanning) {
                this.isPanning = false;
                this.canvas.style.cursor = 'grab';
            }
            
            if (this.isDraggingNode) {
                this.isDraggingNode = false;
                if (this.selectedNode) {
                    const nodeElement = document.getElementById(this.selectedNode);
                    if (nodeElement) {
                        nodeElement.style.cursor = 'pointer';
                    }
                }
                this.saveState();
            }
        });
        
        canvasWrapper.addEventListener('wheel', (e) => {
            e.preventDefault();
            
            const delta = e.deltaY > 0 ? 0.9 : 1.1;
            const newScale = Math.max(0.1, Math.min(3, this.scale * delta));
            
            const rect = canvasWrapper.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;
            
            this.offsetX = mouseX - (mouseX - this.offsetX) * (newScale / this.scale);
            this.offsetY = mouseY - (mouseY - this.offsetY) * (newScale / this.scale);
            
            this.scale = newScale;
            this.updateCanvasTransform();
            this.updateUI();
        });
        
        document.getElementById('new-file').addEventListener('click', () => this.newFile());
        document.getElementById('open-file').addEventListener('click', () => this.openFile());
        document.getElementById('save-file').addEventListener('click', () => this.saveFile());
        document.getElementById('undo').addEventListener('click', () => this.undo());
        document.getElementById('redo').addEventListener('click', () => this.redo());
        document.getElementById('add-node').addEventListener('click', () => this.addChildNode());
        document.getElementById('delete-node').addEventListener('click', () => {
            if (this.selectedNode) {
                this.deleteNode(this.selectedNode);
            }
        });
        document.getElementById('auto-layout').addEventListener('click', () => this.autoLayout());
        
        document.getElementById('zoom-in').addEventListener('click', () => {
            this.scale = Math.min(3, this.scale * 1.1);
            this.updateCanvasTransform();
            this.updateUI();
        });
        
        document.getElementById('zoom-out').addEventListener('click', () => {
            this.scale = Math.max(0.1, this.scale * 0.9);
            this.updateCanvasTransform();
            this.updateUI();
        });
        
        document.getElementById('search-btn').addEventListener('click', () => this.searchNodes());
        document.getElementById('search-input').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.searchNodes();
            }
        });
        
        document.getElementById('node-content').addEventListener('input', (e) => {
            if (this.selectedNode) {
                const node = this.nodes.get(this.selectedNode);
                if (node) {
                    node.text = e.target.value;
                    node.width = Math.max(100, e.target.value.length * 14 + 20);
                    this.renderNode(node);
                    this.renderConnections();
                }
            }
        });
        
        document.getElementById('node-bg-color').addEventListener('input', (e) => {
            this.updateNodeStyle('bgColor', e.target.value);
        });
        
        document.getElementById('node-border-color').addEventListener('input', (e) => {
            this.updateNodeStyle('borderColor', e.target.value);
        });
        
        document.getElementById('node-border-width').addEventListener('input', (e) => {
            this.updateNodeStyle('borderWidth', parseInt(e.target.value));
        });
        
        document.getElementById('node-border-radius').addEventListener('input', (e) => {
            this.updateNodeStyle('borderRadius', parseInt(e.target.value));
        });
        
        document.getElementById('text-color').addEventListener('input', (e) => {
            this.updateNodeStyle('textColor', e.target.value);
        });
        
        document.getElementById('text-size').addEventListener('input', (e) => {
            this.updateNodeStyle('fontSize', parseInt(e.target.value));
        });
        
        document.getElementById('text-bold').addEventListener('change', (e) => {
            this.updateNodeStyle('fontWeight', e.target.checked ? 'bold' : 'normal');
        });
        
        document.getElementById('text-italic').addEventListener('change', (e) => {
            this.updateNodeStyle('fontStyle', e.target.checked ? 'italic' : 'normal');
        });
        
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.key === 'n') {
                e.preventDefault();
                this.newFile();
            } else if (e.ctrlKey && e.key === 'o') {
                e.preventDefault();
                this.openFile();
            } else if (e.ctrlKey && e.key === 's') {
                e.preventDefault();
                this.saveFile();
            } else if (e.ctrlKey && e.key === 'z') {
                e.preventDefault();
                this.undo();
            } else if (e.ctrlKey && e.key === 'y') {
                e.preventDefault();
                this.redo();
            } else if (e.ctrlKey && e.key === 'f') {
                e.preventDefault();
                document.getElementById('search-input').focus();
            } else if (e.ctrlKey && (e.key === '=' || e.key === '+')) {
                e.preventDefault();
                this.scale = Math.min(3, this.scale * 1.1);
                this.updateCanvasTransform();
                this.updateUI();
            } else if (e.ctrlKey && e.key === '-') {
                e.preventDefault();
                this.scale = Math.max(0.1, this.scale * 0.9);
                this.updateCanvasTransform();
                this.updateUI();
            } else if (e.key === 'Tab') {
                e.preventDefault();
                this.addChildNode();
            } else if (e.key === 'Delete' || e.key === 'Backspace') {
                if (this.selectedNode && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
                    e.preventDefault();
                    this.deleteNode(this.selectedNode);
                }
            } else if (e.key === 'Escape') {
                if (this.selectedNode) {
                    const nodeElement = document.getElementById(this.selectedNode);
                    if (nodeElement) {
                        nodeElement.classList.remove('selected');
                    }
                    this.selectedNode = null;
                    this.updateStylePanel();
                    this.updatePropertyPanel();
                    this.updateUI();
                }
            }
        });
        
        document.getElementById('file-input').addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (event) => {
                    try {
                        const data = JSON.parse(event.target.result);
                        this.loadFromJSON(data);
                    } catch (error) {
                        alert('无法解析文件: ' + error.message);
                    }
                };
                reader.readAsText(file);
            }
        });
    }
    
    updateNodeStyle(property, value) {
        if (!this.selectedNode) return;
        
        this.saveState();
        
        const node = this.nodes.get(this.selectedNode);
        if (node) {
            node.style[property] = value;
            this.renderNode(node);
            this.renderConnections();
        }
    }
    
    updateCanvasTransform() {
        this.canvas.style.transform = `translate(${this.offsetX}px, ${this.offsetY}px) scale(${this.scale})`;
        this.canvas.style.transformOrigin = '0 0';
    }
    
    saveState() {
        const state = {
            nodes: Array.from(this.nodes.entries()).map(([id, node]) => ({
                id: node.id,
                x: node.x,
                y: node.y,
                text: node.text,
                width: node.width,
                height: node.height,
                parentId: node.parentId,
                children: [...node.children],
                style: {...node.style}
            })),
            connections: this.connections.map(conn => ({
                from: conn.from,
                to: conn.to,
                style: {...conn.style}
            })),
            selectedNode: this.selectedNode
        };
        
        if (this.historyIndex < this.history.length - 1) {
            this.history = this.history.slice(0, this.historyIndex + 1);
        }
        
        this.history.push(state);
        
        if (this.history.length > this.maxHistory) {
            this.history.shift();
        } else {
            this.historyIndex++;
        }
        
        this.updateUI();
    }
    
    undo() {
        if (this.historyIndex <= 0) return;
        
        this.historyIndex--;
        this.restoreState(this.history[this.historyIndex]);
    }
    
    redo() {
        if (this.historyIndex >= this.history.length - 1) return;
        
        this.historyIndex++;
        this.restoreState(this.history[this.historyIndex]);
    }
    
    restoreState(state) {
        this.nodes.clear();
        this.connections = [];
        
        state.nodes.forEach(nodeData => {
            const node = {
                id: nodeData.id,
                x: nodeData.x,
                y: nodeData.y,
                text: nodeData.text,
                width: nodeData.width,
                height: nodeData.height,
                parentId: nodeData.parentId,
                children: nodeData.children,
                style: nodeData.style
            };
            this.nodes.set(node.id, node);
        });
        
        this.connections = state.connections.map(conn => ({
            from: conn.from,
            to: conn.to,
            style: conn.style
        }));
        
        const maxId = Math.max(...Array.from(this.nodes.keys()).map(id => 
            parseInt(id.split('-')[1]) || 0
        ));
        this.nextNodeId = maxId + 1;
        
        this.selectedNode = state.selectedNode;
        
        while (this.nodesGroup.firstChild) {
            this.nodesGroup.removeChild(this.nodesGroup.firstChild);
        }
        
        this.nodes.forEach(node => this.renderNode(node));
        this.renderConnections();
        
        if (this.selectedNode) {
            const nodeElement = document.getElementById(this.selectedNode);
            if (nodeElement) {
                nodeElement.classList.add('selected');
            }
        }
        
        this.updateStylePanel();
        this.updatePropertyPanel();
        this.updateUI();
    }
    
    newFile() {
        if (confirm('确定要新建文件吗？当前未保存的更改将丢失。')) {
            this.nodes.clear();
            this.connections = [];
            this.selectedNode = null;
            this.nextNodeId = 1;
            this.history = [];
            this.historyIndex = -1;
            
            while (this.nodesGroup.firstChild) {
                this.nodesGroup.removeChild(this.nodesGroup.firstChild);
            }
            
            while (this.connectionsGroup.firstChild) {
                this.connectionsGroup.removeChild(this.connectionsGroup.firstChild);
            }
            
            this.scale = 1;
            this.offsetX = 0;
            this.offsetY = 0;
            this.updateCanvasTransform();
            
            this.createRootNode();
            this.saveState();
        }
    }
    
    openFile() {
        document.getElementById('file-input').click();
    }
    
    loadFromJSON(data) {
        this.nodes.clear();
        this.connections = [];
        this.selectedNode = null;
        
        while (this.nodesGroup.firstChild) {
            this.nodesGroup.removeChild(this.nodesGroup.firstChild);
        }
        
        while (this.connectionsGroup.firstChild) {
            this.connectionsGroup.removeChild(this.connectionsGroup.firstChild);
        }
        
        data.nodes.forEach(nodeData => {
            const node = {
                id: nodeData.id,
                x: nodeData.x,
                y: nodeData.y,
                text: nodeData.text,
                width: nodeData.width,
                height: nodeData.height,
                parentId: nodeData.parentId,
                children: nodeData.children,
                style: nodeData.style
            };
            this.nodes.set(node.id, node);
        });
        
        this.connections = data.connections.map(conn => ({
            from: conn.from,
            to: conn.to,
            style: conn.style
        }));
        
        const maxId = Math.max(...Array.from(this.nodes.keys()).map(id => 
            parseInt(id.split('-')[1]) || 0
        ));
        this.nextNodeId = maxId + 1;
        
        this.nodes.forEach(node => this.renderNode(node));
        this.renderConnections();
        
        this.history = [];
        this.historyIndex = -1;
        this.saveState();
        
        this.scale = 1;
        this.offsetX = 0;
        this.offsetY = 0;
        this.updateCanvasTransform();
        
        this.updateUI();
    }
    
    saveFile() {
        const data = {
            nodes: Array.from(this.nodes.entries()).map(([id, node]) => ({
                id: node.id,
                x: node.x,
                y: node.y,
                text: node.text,
                width: node.width,
                height: node.height,
                parentId: node.parentId,
                children: node.children,
                style: node.style
            })),
            connections: this.connections.map(conn => ({
                from: conn.from,
                to: conn.to,
                style: conn.style
            }))
        };
        
        const jsonString = JSON.stringify(data, null, 2);
        const blob = new Blob([jsonString], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = 'mindmap.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        alert('文件已保存！');
    }
    
    searchNodes() {
        const searchTerm = document.getElementById('search-input').value.toLowerCase().trim();
        
        document.querySelectorAll('.node').forEach(node => {
            node.classList.remove('highlighted');
        });
        
        if (!searchTerm) {
            return;
        }
        
        let foundCount = 0;
        this.nodes.forEach((node, id) => {
            if (node.text.toLowerCase().includes(searchTerm)) {
                const nodeElement = document.getElementById(id);
                if (nodeElement) {
                    nodeElement.classList.add('highlighted');
                    foundCount++;
                    
                    this.offsetX = (window.innerWidth / 2 - node.x * this.scale);
                    this.offsetY = (window.innerHeight / 2 - node.y * this.scale);
                    this.updateCanvasTransform();
                }
            }
        });
        
        if (foundCount === 0) {
            alert('未找到匹配的节点');
        } else {
            alert(`找到 ${foundCount} 个匹配的节点`);
        }
    }
    
    autoLayout() {
        if (this.nodes.size === 0) return;
        
        this.saveState();
        
        let rootNode = null;
        this.nodes.forEach(node => {
            if (!node.parentId) {
                rootNode = node;
            }
        });
        
        if (!rootNode) {
            alert('未找到根节点');
            return;
        }
        
        const centerX = 1000;
        const centerY = 1000;
        
        rootNode.x = centerX;
        rootNode.y = centerY;
        
        const layoutChildren = (parentNode, level) => {
            const children = parentNode.children.map(id => this.nodes.get(id)).filter(Boolean);
            
            if (children.length === 0) return;
            
            const spacing = 80;
            const totalHeight = (children.length - 1) * spacing;
            const startY = parentNode.y - totalHeight / 2;
            
            const direction = level % 2 === 1 ? 1 : -1;
            const xOffset = 250 * direction;
            
            children.forEach((child, index) => {
                child.x = parentNode.x + xOffset;
                child.y = startY + index * spacing;
                
                this.renderNode(child);
                
                layoutChildren(child, level + 1);
            });
        };
        
        layoutChildren(rootNode, 1);
        
        this.renderNode(rootNode);
        this.renderConnections();
        
        this.scale = 1;
        this.offsetX = window.innerWidth / 2 - centerX;
        this.offsetY = window.innerHeight / 2 - centerY;
        this.updateCanvasTransform();
        
        this.updateUI();
        
        alert('排版完成！');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.mindMapApp = new MindMapApp();
});
