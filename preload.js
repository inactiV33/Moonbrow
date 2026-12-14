const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("moonbrow", {

    name: "Moonbrow",
    loadBookmarks: () => ipcRenderer.invoke("load-bookmarks"),
    navigate: (url) => ipcRenderer.invoke("navigate", url),
    goBack: () => ipcRenderer.invoke("go-back"),
    goForward: () => ipcRenderer.invoke("go-forward"),
    reloadPage: () => ipcRenderer.invoke("reload-page"),
    createTab: () => ipcRenderer.invoke("create-tab"),
    switchTab: (id) => ipcRenderer.invoke("switch-tab", id),
    closeTab: (id) => ipcRenderer.invoke("close-tab", id),
    openBookmarkEditor: (data) => ipcRenderer.invoke("open-bookmark-editor", data),
    saveBookmarkFromEditor: (data) => ipcRenderer.invoke("save-bookmark-from-editor", data),
    deleteBookmark: (url) => ipcRenderer.invoke("delete-bookmark", url),
    openUpdateWindow: (info) => ipcRenderer.invoke("open-update-window", info),
    downloadUpdate: () => ipcRenderer.invoke("download-update"),
    installUpdate: () => ipcRenderer.invoke("install-update"),
    closeUpdateWindow: () => ipcRenderer.invoke("close-update-window"),

    onBookmarksUpdated: (callback) => {
        ipcRenderer.on("bookmarks-updated", (event, bookmarks) => {
            callback(bookmarks);
        });
    },

    onBookmarkEditorData: (callback) => {
        ipcRenderer.on("bookmark-editor-data", (event, data) => {
            callback(data);
        });
    },
    
    onPageNavigated: (callback) => {
        ipcRenderer.on("page-navigated", (event, url) => {
            callback(url);
        })
    },
    onTabUpdated: (callback) => {
        ipcRenderer.on("tab-updated", (event, tab) => {
            callback(tab);
        });
    },

    onBookmarkContextMenu: (callback) => {
        ipcRenderer.on("bookmark-context-menu-data", (event, bookmark) => {
            callback(bookmark);
        });
    },

    openBookmarkContextMenu: (data) => {
        ipcRenderer.invoke("open-bookmark-context-menu", data)
    },

    onUpdateAvailable: (callback) => {
        ipcRenderer.on("update-available", (event, info) => {
            callback(info);
        });
    },

    onUpdateWindowData: (callback) => {
        ipcRenderer.on("update-window-data", (event, info) => {
            callback(info);
        });
    },

    onUpdateDownloadProgress: (callback) => {
        ipcRenderer.on("update-download-progress", (event, progress) => {
            callback(progress);
        });
    },
    onUpdateDownloaded: (callback) => {
        ipcRenderer.on("update-downloaded", (event, info) => {
            callback(info);
        });
    },
    onUpdateDownloadState: (callback) => {
        ipcRenderer.on("update-download-state", (event, state) => {
            callback(state);
        });
    },
    onUpdateError: (callback) => {
        ipcRenderer.on("update-error", (event, error) => {
            callback(error);
        })
    }
});
    