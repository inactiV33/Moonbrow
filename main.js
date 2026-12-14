const { app, BrowserWindow, ipcMain, WebContentsView, screen, protocol, net} = require("electron");
const { autoUpdater } = require("electron-updater");
const path = require("path");
const fs = require("fs").promises;

const bookmarksPath = path.join(app.getPath("userData"), "bookmarks.json");
const updateLogPath = path.join(app.getPath("userData"), "updater.log");

let tabs = [];
let activeTabId = null;
let nextTabId = 1;
let mainWindow = null;  
let bookmarkEditorWindow = null;
let bookmarkContextMenuWindow = null;
let availableUpdate = null;
let updateWindow = null
let isUpdateDownloading = false;
let isUpdateDownloaded = false;
let lastUpdateProgress = null;
let lastUpdateError = null;

autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = false;

ipcMain.handle("install-update", (event) => {

    const senderWindow = BrowserWindow.fromWebContents(event.sender);

    // Проверяем, что запрос пришёл именно из окна обновления
    if (senderWindow !== updateWindow) throw new Error("Недопустимый источник запроса.");

    // Проверяем что обновление действительно загружено
    if (!isUpdateDownloaded) {
        throw new Error("Обновление ещё не загружено.");
    }

    logUpdater("Установка обновления...");
    autoUpdater.quitAndInstall();
    return true;
});

ipcMain.handle("close-update-window", (event) => {
    const senderWindow = BrowserWindow.fromWebContents(event.sender);

        if (senderWindow !== updateWindow) {
            throw new Error("Недопустимый источник запроса.");
        }
        senderWindow.close();
        return true;
});

ipcMain.handle("download-update", async () => {
    if (!availableUpdate) throw new Error("Нет доступного обновления");
    if (isUpdateDownloaded) return true;
    if (isUpdateDownloading) throw new Error("Загрузка уже выполняется");

    isUpdateDownloading = true;
    lastUpdateProgress = null;
    lastUpdateError = null;

    try {
        await autoUpdater.downloadUpdate();
        isUpdateDownloaded = true;
        return true;
    } catch (error) {
        logUpdater(`Ошибка загрузки обновления: ${error.message}`);
        throw error;
    } finally {
        isUpdateDownloading = false;
    }

})

ipcMain.handle("open-update-window", async (event, updateInfo) => {

    if (updateWindow && !updateWindow.isDestroyed()) {
        updateWindow.show();
        updateWindow.focus();
        return true;
    }

    const newUpdateWindow = new BrowserWindow({
        width: 460,
        height: 420,
        parent: mainWindow,

        frame: false,
        resizable: false,
        minimizable: false,
        maximizable: false,

        show: false,
        autoHideMenuBar: true,

        webPreferences: {
            preload: path.join(__dirname, "preload.js"),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true
        }
    });

    updateWindow = newUpdateWindow;

    newUpdateWindow.on("closed", () => {
        if (updateWindow === newUpdateWindow) {
            updateWindow = null;
        }
    });

    try {
        await newUpdateWindow.loadFile(
            path.join(__dirname, "render", "update", "update.html")
        );

        newUpdateWindow.webContents.send("update-window-data", updateInfo);
        newUpdateWindow.webContents.send("update-download-state", {
            isDownloading: isUpdateDownloading,
            isDownloaded: isUpdateDownloaded,
            progress: lastUpdateProgress,
            version: updateInfo.version,
            error: lastUpdateError
        });

        newUpdateWindow.show();

        return true;

    } catch (error) {
        if (!newUpdateWindow.isDestroyed()) {
            newUpdateWindow.destroy();
        }

        if (updateWindow === newUpdateWindow) {
            updateWindow = null;
        }

        throw error;
    }
});

function logUpdater(message) {
    const time = new Date().toLocaleString();

    fs.appendFile(updateLogPath, `[${time}] ${message}\n`, "utf-8").catch(error =>{
        console.error("Не удалось записать лог обновлений: ", error);
    });
}

async function loadChangelog(version) {

    const url = `https://raw.githubusercontent.com/inactiV33/Moonbrow/v${version}/changelogs/changelog_RU.md`;

    try {
        const response = await net.fetch(url);

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const changelog = await response.text();

        if (!changelog.trim()) {
            throw new Error("Файл Changelog пустой.");
        }

        return changelog;
    } catch (error) {
        logUpdater(`Не удалось загрузить Changelog ${version}: ${error.message}`);

        return null;
    }

}

function reportUpdateError(error, stage) {

    const updateError = {
        stage: stage,
        message: error?.message || "Неизвестная ошибка",
        code: error?.code || null
    };

    // Сохраняем информацию об ошибке
    lastUpdateError = updateError;

    logUpdater(`Ошибка обновления [${stage}]: ${updateError.code || "без кода"} - ${updateError.message}`);

    // Передаём ошибку в окно обновления
    if (updateWindow && !updateWindow.isDestroyed()) {
        updateWindow.webContents.send(
            "update-error",
            updateError
        ); 
    }

}

ipcMain.handle("open-bookmark-context-menu", (event, bookmarkData) => {

    const parentWindow = BrowserWindow.fromWebContents(event.sender);

    // Если меню уже существует, закрываем его
    if (bookmarkContextMenuWindow && !bookmarkContextMenuWindow.isDestroyed()) {
        bookmarkContextMenuWindow.destroy();
        bookmarkContextMenuWindow = null;
    }

    const width = 200;
    const height = 130;

    const parentBounds = parentWindow.getBounds();
    const display = screen.getDisplayMatching(parentBounds);
    const workArea = display.workArea;
    
    let x = Math.round(bookmarkData.x);
    let y = Math.round(bookmarkData.y);

    // Не позволяем окну выйти за пределы экрана
    x = Math.max(workArea.x, Math.min(x, workArea.x + workArea.width - width));
    y = Math.max(workArea.y, Math.min(y, workArea.y + workArea.height - height));

    bookmarkContextMenuWindow = new BrowserWindow({
        width,
        height,
        x,
        y,
        parent: parentWindow,
        modal: false,
        frame: false,
        resizable: false,
        show: false,

        webPreferences: {
            preload: path.join(__dirname, "preload.js"),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true
        }

    });

    bookmarkContextMenuWindow.loadFile(
        path.join(__dirname, "render", "bookmarks", "context-menu", "bookmark-context-menu.html")
    );

    bookmarkContextMenuWindow.once("ready-to-show", () => {
        bookmarkContextMenuWindow.webContents.send(
            "bookmark-context-menu-data",
            bookmarkData
        );

        bookmarkContextMenuWindow.show();
    });

    const currentMenuWindow = bookmarkContextMenuWindow;

    bookmarkContextMenuWindow.on("closed", () => {
        if (bookmarkContextMenuWindow === currentMenuWindow) {
            bookmarkContextMenuWindow = null;
        }
    });

    currentMenuWindow.on("blur", () => {
        if (!currentMenuWindow.isDestroyed()) {
            currentMenuWindow.close(); 
        }
    })
})

ipcMain.handle("save-bookmark-from-editor", async (event, bookmarkData) => {
    
    const bookmarks = await fs.readFile(bookmarksPath, "utf-8")
        .then(content => JSON.parse(content))
        .catch(error => {
            if (error.code === "ENOENT") return [];
            throw error;
        });
    
    const existingBookmark = bookmarks.find(bookmark => {
        return bookmark.url === bookmarkData.url;
    });

    let updatedBookmarks;

    if (existingBookmark) {
        updatedBookmarks = bookmarks.map(bookmark => {
            if (bookmark === existingBookmark) {
                return {
                    title: bookmarkData.title,
                    url: bookmarkData.url
                };
            }
            return bookmark;
        });
    } else {
        updatedBookmarks = [...bookmarks, {
            title: bookmarkData.title,
            url: bookmarkData.url
        }];
    }

    await fs.writeFile(bookmarksPath, JSON.stringify(updatedBookmarks, null, 4), "utf-8");

    mainWindow.webContents.send("bookmarks-updated", updatedBookmarks);
    return true;
})

ipcMain.handle("open-bookmark-editor", (event, bookmarkData) => {
    
    // Получаем окно, из которого пришёл запрос
    const parentWindow = mainWindow;

    // Если редактор уже открыт -- просто активируем его
    if (bookmarkEditorWindow && !bookmarkEditorWindow.isDestroyed()) {
        bookmarkEditorWindow.focus();
        return;
    }

    const width = 360;
    const height = 290;
    
    // Получаем координаты экрана
    const display = screen.getDisplayMatching(parentWindow.getBounds());
    const workArea = display.workArea;

    // Расчёт положения редактора:
    let x;
    let y;

    if (bookmarkData.fromContextMenu) {
        x = Math.round(bookmarkData.x) + 10;
        y = Math.round(bookmarkData.y) + 6; 
    } else {

        // Получаем положение основной части окна на экране
        const parentBounds = parentWindow.getContentBounds();

        x = parentBounds.x + Math.round(bookmarkData.x) - width;
        y = parentBounds.y + Math.round(bookmarkData.y) + 6;
    }

    // Не позволяем окну выйти за пределы экрана
    x = Math.max(workArea.x, Math.min(x, workArea.x + workArea.width - width));
    y = Math.max(workArea.y, Math.min(y, workArea.y + workArea.height - height));

    bookmarkEditorWindow = new BrowserWindow({
        width: width,
        height: height,
        x: x,
        y: y,

        parent: parentWindow,
        modal: false,

        frame: false,
        resizable: false,
        show: false,

        webPreferences: {
            preload: path.join(__dirname, "preload.js"),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true
        }
    });

    bookmarkEditorWindow.loadFile(
        path.join(__dirname, "render", "bookmarks", "editor", "bookmark-editor.html")
    );

    bookmarkEditorWindow.once("ready-to-show", () => {
        bookmarkEditorWindow.webContents.send(
            "bookmark-editor-data",
            bookmarkData
        );

        bookmarkEditorWindow.show();

    });

    bookmarkEditorWindow.on("blur", () => {
        if (!bookmarkEditorWindow.isDestroyed()) {
            bookmarkEditorWindow.close(); 
        }
    })

    bookmarkEditorWindow.on("closed", () => {
        bookmarkEditorWindow = null;
    });
});

ipcMain.handle("close-tab", (event, id) => {
    const result = closeTab(id);

    if (activeTabId !== null) {
        const activeTab = getActiveTab();
        mainWindow.webContents.send("page-navigated", activeTab.url);
    }
    return result;
});

function closeTab(id) {
    const tabIndex = tabs.findIndex(tab => tab.id === id);

    if (tabIndex === -1) {
        return false;
    }

    const tab = tabs[tabIndex];
    
    // Удаляем ВЕБ-ОБЛАСТЬ из окна
    mainWindow.contentView.removeChildView(tab.view);
    
    // Закрываем WebContents
    tab.view.webContents.close();

    // Удаляем вкладку из массива
    tabs.splice(tabIndex, 1);
    
    // Если закрыли активную вкладку
    if (activeTabId === id) {
        if (tabs.length > 0) {
            activeTabId = tabs[Math.max(0, tabIndex - 1)].id;
        } else createTab();
    }

    updateActiveTab();

    return true;
}

function updateActiveTab() {
    for (const tab of tabs) {
        if (tab.id === activeTabId) {
            tab.view.setVisible(true);

            const [width, height] = mainWindow.getContentSize();

            tab.view.setBounds({
                x: 0,
                y: 136,
                width: width,
                height: Math.max(0, height - 136)
            });
        } else {
            tab.view.setVisible(false);
        }
    }
}

function getActiveTab() {
    return tabs.find(tab => tab.id === activeTabId);
}

ipcMain.handle("create-tab", () => {
    const tab = createTab();

    return {
        id: tab.id,
        title: tab.title, 
        url: tab.url
    }
});

ipcMain.handle("switch-tab", (event, id) => {

    const tab = tabs.find(tab => tab.id === id);

    if (!tab) throw new Error("Вкладка не найдена");

    activeTabId = id;
    updateActiveTab();

    mainWindow.webContents.send("page-navigated", tab.url);

    return true;
});

function createTab(url = "moonbrow://newtab") 
{

    const id = nextTabId++;
    const view = new WebContentsView(
        {
            webPreferences: {
                contextIsolation: true,
                nodeIntegration: false,
                sandbox: true  
        }
    });

    const tab = {
        id: id,
        title: "Новая вкладка",
        url: url,
        view: view
    };

    tabs.push(tab);

    mainWindow.contentView.addChildView(view);

    view.webContents.on("did-navigate", (event, url) => {
        tab.url = url;
        if (tab.id === activeTabId) {
            mainWindow.webContents.send("page-navigated", url);
        }
    });

    view.webContents.on("did-navigate-in-page", (event, url) => {
        tab.url = url;
        if (tab.id === activeTabId) {
            mainWindow.webContents.send("page-navigated", url);
        }
    })

    view.webContents.on("page-title-updated", (event, title) => {
        tab.title = title;

        if (tab.id === activeTabId) {
            mainWindow.webContents.send("tab-updated", {
                id: tab.id,
                title: tab.title,
                url: tab.url
            });
        }
    });

    view.webContents.loadURL(url);

    activeTabId = id;
    updateActiveTab();
    return tab;

}

ipcMain.handle("go-forward", () => {
    const activeTab = getActiveTab();

    if (activeTab &&
        activeTab.view.webContents.navigationHistory.canGoForward()) 
        {
            activeTab.view.webContents.navigationHistory.goForward();
        }
});

ipcMain.handle("go-back", () => {
    const activeTab = getActiveTab();

    if (activeTab &&
        activeTab.view.webContents.navigationHistory.canGoBack()) 
        {
            activeTab.view.webContents.navigationHistory.goBack();
        }
});

ipcMain.handle("reload-page", () => {
    const activeTab = getActiveTab();

    if (activeTab) {
        activeTab.view.webContents.reload();
    }
});

ipcMain.handle("navigate", async (event, url) => {

    if (typeof url !== "string") throw new Error("Адрес должен быть строкой!");

    let parsedUrl;

    try {
        parsedUrl = new URL(url);
    } catch (error) {
        throw new Error("Некорректный адрес!");
    }

    const isWebUrl = 
        parsedUrl.protocol === "https:" ||
        parsedUrl.protocol === "http:";

    const isHomePage = 
        parsedUrl.protocol === "moonbrow:" &&
        parsedUrl.hostname === "newtab" &&
        (parsedUrl.pathname === "" || parsedUrl.pathname === "/");

    if (!isWebUrl && !isHomePage) {
        throw new Error("Недопустимый адрес!");
    }

    const activeTab = getActiveTab();

    if (!activeTab) throw new Error("Активная вкладка не найдена!");

    const webContents = activeTab.view.webContents;

    try {
        await webContents.loadURL(parsedUrl.href);
    } catch (error) {
        
        const tabStillExists = tabs.some(tab => tab.id === activeTab.id);
        const webContentDestroyed = webContents.isDestroyed();

        // Если вкладку закрыли -- это ожидаемое прерывание
        if (!tabStillExists || webContentDestroyed) {
            return null;
        }

        // Предыдущую загрузку прервала новая навагация
        if (error.errno === -3 || error.code === "ERR_ABORTED") {
            return null;
        }

        throw error;
    }

    if (activeTabId !== activeTab.id) {
        return null;
    }

    activeTab.url = webContents.getURL();

    return activeTab.url;

})

ipcMain.handle("save-bookmarks", async (event, bookmarks) =>
    {
        try 
        {
            if (!Array.isArray(bookmarks)) throw new Error("Некорректный формат закладок"); 

            await fs.writeFile(bookmarksPath, JSON.stringify(bookmarks, null, 4), "utf-8");
            return true;
        } catch (error) {
            console.error("Ошибка сохранения закладок!", error);
            throw error;
        }
    }
);

ipcMain.handle("load-bookmarks", async () => 
    {
        try 
        {
            const content = await fs.readFile(bookmarksPath, "utf-8");
            const bookmarks = JSON.parse(content);

            if (!Array.isArray(bookmarks)) {
                throw new Error("Ошибка! Формат закладок некорректный.");
            }
            return bookmarks;
            
        } catch (error) {

            if (error.code === "ENOENT") {
                return [];
            }

            console.error("Ошибка! Не удалось загрузить закладки.");
            throw error;

        }
    }
);

ipcMain.handle("delete-bookmark", async (event, url) => {
    try {

        // Загружаем существующие закладки
        const content = await fs.readFile(bookmarksPath, "utf-8");
        const bookmarks = JSON.parse(content);

        if (!Array.isArray(bookmarks)) throw new Error("Неверный формат закладок");

        // Создаём новый массив без удаления закладки
        const updateBookmarks = bookmarks.filter(bookmark => bookmark.url !== url);

        // Сохраним обновленный массив
        await fs.writeFile(bookmarksPath, JSON.stringify(updateBookmarks, null, 4), "utf-8");

        // Сообщаем основному окну об обновлении
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send("bookmarks-updated", updateBookmarks);
        }

        return true;

    } catch (error) {
        console.error("Ошибка удаления закладки: ", error);
        throw error;
    }
})

// Функция главного окна
const createWindow = () => {

    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        minWidth: 800,
        minHeight:  500,

        webPreferences: {
            preload: __dirname + "/preload.js",
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true
        }
    });

    // Загружаем HTML-файл
    mainWindow.loadFile("index.html");

    mainWindow.webContents.on("did-finish-load", () => {
        if (availableUpdate) {
            mainWindow.webContents.send("update-available", availableUpdate);
        }
    })
    
    mainWindow.on("resize", () => 
        {
            updateActiveTab();
        });
}

protocol.registerSchemesAsPrivileged([
    {
        scheme: "moonbrow",
        privileges: {
            standard: true,
            secure: true,
            supportFetchAPI: true
        }
    }
]);

// Запускаем создание окна после готовности электрон
app.whenReady().then(() => 
    {
        protocol.handle("moonbrow", (request) => {

            const url = new URL(request.url);

            if (url.hostname !== "newtab") {
                return new Response("Страница не найдена", { status: 404});
            }

            const files = {
                "/": path.join(__dirname, "render", "home", "home.html"),
                "/home.js": path.join(__dirname, "render", "home", "home.js"),
                "/styles/home.css": path.join(__dirname, "styles", "home.css") 
            };

            const filePath = files[url.pathname];

            if (!filePath) return new Response("Файл не найден", { status: 404 });

            return net.fetch("file://" + filePath);

        });

        createWindow();

        if (app.isPackaged) {
            autoUpdater.checkForUpdates();
        }
    }
);

app.on("window-all-closed", () => 
    {
        if (process.platform !== "darwin") app.quit();
    }
)

autoUpdater.on("checking-for-update", () => {
    logUpdater("Проверяем наличие обновлений...");
});

autoUpdater.on("update-available", async (info) => {
    logUpdater(`Доступно обновление: ${info.version}`);

    const changelog = await loadChangelog(info.version);
    lastUpdateError = null;

    availableUpdate = {
        version: info.version,
        releaseNotes: changelog || "Описание изменений недоступно."
    };

    if (mainWindow && !mainWindow.isDestroyed() 
        && !mainWindow.webContents.isLoading()) 
    {
        mainWindow.webContents.send("update-available", availableUpdate);
    }
});

autoUpdater.on("update-not-available", () => {
    logUpdater("Установлена последняя версия Moonbrow.");
});

autoUpdater.on("error", (error) => {

        const stage = isUpdateDownloading
            ? "download"
            : "check";
        
        reportUpdateError(error, stage);
});

autoUpdater.on("update-downloaded", (info) => {
    logUpdater(`Обновление загружено: ${info.version}`);

    isUpdateDownloaded = true;
    isUpdateDownloading = false;

    if (lastUpdateProgress) {
        lastUpdateProgress = {
            ...lastUpdateProgress,
            percent: 100,
            transferred: lastUpdateProgress.total,
            bytesPerSecond: 0
        };
    }

    if (updateWindow && !updateWindow.isDestroyed()) {
        updateWindow.webContents.send("update-downloaded", {
            version: info.version
        });
    }
});

autoUpdater.on("download-progress", (progress) => {

    lastUpdateProgress = {
        percent: progress.percent,
        bytesPerSecond: progress.bytesPerSecond,
        transferred: progress.transferred,
        total: progress.total
    }

    if (updateWindow && !updateWindow.isDestroyed()) {
        updateWindow.webContents.send("update-download-progress", lastUpdateProgress);
    }
});