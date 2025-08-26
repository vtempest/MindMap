"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.FileListPanel = void 0;
const vscode = __importStar(require("vscode"));
const path = __importStar(require("path"));
class FileListPanel {
    static currentPanel;
    _panel;
    _disposables = [];
    constructor(panel, extensionUri) {
        this._panel = panel;
        this._panel.onDidDispose(() => this.dispose(), null, this._disposables);
        this._panel.webview.html = this._getWebviewContent();
        // Handle messages from the webview
        this._panel.webview.onDidReceiveMessage(async (message) => {
            switch (message.command) {
                case 'openFile':
                    if (message.file) {
                        const workspaceFolders = vscode.workspace.workspaceFolders;
                        if (workspaceFolders) {
                            const fileUri = vscode.Uri.file(path.join(workspaceFolders[0].uri.fsPath, message.file));
                            try {
                                const doc = await vscode.workspace.openTextDocument(fileUri);
                                await vscode.window.showTextDocument(doc);
                            }
                            catch (err) {
                                vscode.window.showErrorMessage(`Failed to open file: ${message.file}`);
                            }
                        }
                    }
                    break;
            }
        }, null, this._disposables);
        this.updateFileList();
    }
    static createOrShow(extensionUri) {
        const column = vscode.window.activeTextEditor
            ? vscode.window.activeTextEditor.viewColumn
            : undefined;
        if (FileListPanel.currentPanel) {
            FileListPanel.currentPanel._panel.reveal(column);
            return;
        }
        // Check if we have an active workspace
        if (!vscode.workspace.workspaceFolders || vscode.workspace.workspaceFolders.length === 0) {
            vscode.window.showErrorMessage('Please open a workspace folder first.');
            return;
        }
        const panel = vscode.window.createWebviewPanel('fileList', 'Code Mind Map - File List', column || vscode.ViewColumn.One, {
            enableScripts: true,
            retainContextWhenHidden: true,
        });
        FileListPanel.currentPanel = new FileListPanel(panel, extensionUri);
    }
    async updateFileList() {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders) {
            this._panel.webview.postMessage({
                command: 'updateFiles',
                files: [],
                error: 'No workspace folder is open'
            });
            return;
        }
        try {
            const files = [];
            for (const folder of workspaceFolders) {
                const pattern = new vscode.RelativePattern(folder, '**/*');
                const fileUris = await vscode.workspace.findFiles(pattern, '**/node_modules/**');
                for (const uri of fileUris) {
                    const relativePath = path.relative(folder.uri.fsPath, uri.fsPath);
                    files.push(relativePath);
                }
            }
            this._panel.webview.postMessage({
                command: 'updateFiles',
                files: files.sort()
            });
        }
        catch (error) {
            this._panel.webview.postMessage({
                command: 'updateFiles',
                files: [],
                error: 'Failed to list workspace files'
            });
            vscode.window.showErrorMessage('Failed to list workspace files');
        }
    }
    _getWebviewContent() {
        return `<!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>File List</title>
            <style>
                body {
                    padding: 20px;
                    font-family: var(--vscode-font-family);
                    color: var(--vscode-foreground);
                }
                .file-list {
                    list-style: none;
                    padding: 0;
                }
                .file-item {
                    padding: 5px 0;
                    cursor: pointer;
                }
                .file-item:hover {
                    background-color: var(--vscode-list-hoverBackground);
                }
                .error-message {
                    color: var(--vscode-errorForeground);
                    margin: 20px 0;
                }
            </style>
        </head>
        <body>
            <h2>Project Files</h2>
            <div id="errorContainer" class="error-message"></div>
            <ul class="file-list" id="fileList"></ul>
            <script>
                const vscode = acquireVsCodeApi();
                const fileList = document.getElementById('fileList');
                const errorContainer = document.getElementById('errorContainer');

                window.addEventListener('message', event => {
                    const message = event.data;
                    switch (message.command) {
                        case 'updateFiles':
                            fileList.innerHTML = '';
                            errorContainer.innerHTML = '';

                            if (message.error) {
                                errorContainer.textContent = message.error;
                                return;
                            }

                            if (message.files.length === 0) {
                                errorContainer.textContent = 'No files found in workspace';
                                return;
                            }

                            message.files.forEach(file => {
                                const li = document.createElement('li');
                                li.className = 'file-item';
                                li.textContent = file;
                                li.onclick = () => {
                                    vscode.postMessage({
                                        command: 'openFile',
                                        file: file
                                    });
                                };
                                fileList.appendChild(li);
                            });
                            break;
                    }
                });
            </script>
        </body>
        </html>`;
    }
    dispose() {
        FileListPanel.currentPanel = undefined;
        this._panel.dispose();
        while (this._disposables.length) {
            const disposable = this._disposables.pop();
            if (disposable) {
                disposable.dispose();
            }
        }
    }
}
exports.FileListPanel = FileListPanel;
//# sourceMappingURL=FileListPanel.js.map