const updateVersion = document.getElementById("newVersion");
const releaseNotesText = document.getElementById("releaseNotesText");
const downloadUpdateButton = document.getElementById("downloadUpdateButton");
const downloadProgress = document.getElementById("downloadProgress");
const downloadProgressBar = document.getElementById("downloadProgressBar");
const downloadPercent = document.getElementById("downloadPercent");
const downloadStatus = document.getElementById("downloadStatus");
const downloadDetails = document.getElementById("downloadDetails");
const installUpdateButton = document.getElementById("installUpdateButton");
const cancelUpdateButton = document.getElementById("cancelUpdateButton");

function formatBytes(bytes) {
    const units = ["Б", "КБ", "МБ", "ГБ"];

    let unitIndex = 0;

    while (bytes >= 1024 && unitIndex < units.length - 1) {
        bytes /= 1024;
        unitIndex++;
    }

    return `${bytes.toFixed(1)} ${units[unitIndex]}`;
}

function renderChangelog(markdown) {

    // Очищаем предыдущий текст
    releaseNotesText.replaceChildren();

    const lines = markdown.replace("\r\n", "\n").split("\n");

    let paragraphLines = [];
    let currentList = null;

    function flushParagraph() {
        
        if (paragraphLines.length === 0) return;
        
        const paragraph = document.createElement("p");

        paragraph.textContent = paragraphLines.join(" ");

        releaseNotesText.append(paragraph);
        paragraphLines = [];
    }

    // Обработка каждой строки
    for (const rawLine of lines) {

        const line = rawLine.trim();

        // Пустая строка
        if (!line) {
            flushParagraph();
            currentList = null;
            continue;
        }

        // Загаловки markdown

        const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);

        if (headingMatch) {
            flushParagraph();
            currentList = null;

            const level = headingMatch[1].length;
            const headingTag = ["h3", "h4", "h5"][level - 1];
            const heading = document.createElement(headingTag);
            heading.textContent = headingMatch[2];
            releaseNotesText.append(heading);
            continue;
        }

        // Элементы списка

        const listMatch = line.match(/^[-*]\s+(.+)$/);
        if (listMatch) {
            flushParagraph();

            if (!currentList) {
                currentList = document.createElement("ul");
                releaseNotesText.append(currentList);
            }

            const item = document.createElement("li");
            item.textContent = listMatch[1];
            currentList.append(item);
            continue;
        }

        // Обычный текст
        currentList = null;
        paragraphLines.push(line);
    }
    flushParagraph();
}

window.moonbrow.onUpdateDownloaded((info) => {
    showUpdateDownloaded(info);
})

function showDownloadProgress(progress) {

    downloadProgress.hidden = false;

    const percent = Math.min(100, Math.max(0, progress.percent));
    downloadProgressBar.style.width = `${percent}%`;
    downloadPercent.textContent = `${percent.toFixed(0)}%`;
    downloadStatus.textContent = "Скачивание обновления...";
    downloadDetails.textContent = 
        `${formatBytes(progress.transferred)} 
        из ${formatBytes(progress.total)} 
        · ${formatBytes(progress.bytesPerSecond)}/c`;
    downloadUpdateButton.disabled = true;
    downloadUpdateButton.textContent = "Скачивание...";

}

function showUpdateDownloaded(info) {

    downloadProgress.hidden = false;

    downloadProgressBar.style.width = "100%";
    downloadPercent.textContent = "100%";

    downloadStatus.textContent = "Обновление загружено";

    downloadDetails.textContent =
        `Версия ${info.version} готова к установке.`;

    downloadUpdateButton.hidden = true;
    installUpdateButton.hidden = false;
}

function showUpdateError(error) {

    downloadProgress.hidden = false;
    downloadStatus.textContent = "Ошибка обновления";
    downloadDetails.textContent = error.code ? `${error.message} (${error.code})` : error.message;

    if (error.stage === "download") {

        downloadUpdateButton.hidden = false;
        downloadUpdateButton.disabled = false;
        downloadUpdateButton.textContent = "Повторить скачивание";

    }
}

window.moonbrow.onUpdateError((error) => {
    console.error("Ошибка обновления: ", error);

    showUpdateError(error);
})

window.moonbrow.onUpdateDownloadProgress((progress) => {
    showDownloadProgress(progress);
});

window.moonbrow.onUpdateWindowData((info) => {

    updateVersion.textContent = info.version;

    let notes = info.releaseNotes;

    if (Array.isArray(notes)) {

        notes = notes.map(item => {
            if (typeof item === "string") return item;
            if (item && typeof item.note === "string") return item.note;

            return "";
        }).filter(Boolean).join("\n\n");
    }

    if (typeof notes !== "string" || notes.trim() === "") {
        notes = "Описание изменений отсутствует."
    }

    renderChangelog(notes);
});

downloadUpdateButton.addEventListener("click", async () => {

    downloadUpdateButton.disabled = true;
    downloadUpdateButton.textContent = "Скачивание...";

    try {
        await window.moonbrow.downloadUpdate();
    } catch (error) {
        console.error(" Ошибка скачивания:", error);
        
        showUpdateError({
            stage: "download",
            message: error.message,
            code: error.code
        })
    }
});

installUpdateButton.addEventListener("click", async () => {

    installUpdateButton.disabled = true;
    installUpdateButton.textContent = "Подготовка установки...";

    try {
        await window.moonbrow.installUpdate();
    } catch (error) {
        console.error("Ошибка установки: ", error);

        installUpdateButton.disabled = false;
        installUpdateButton.textContent = "Установить обновление"

        downloadStatus.textContent = "Ошибка установки";
        downloadDetails.textContent = error.message;
    }
});

cancelUpdateButton.addEventListener("click", () => {
    window.moonbrow.closeUpdateWindow();
});

window.moonbrow.onUpdateDownloadState((state) => {

    // Если обнова уже скачана
    if (state.isDownloaded) {
        showUpdateDownloaded({
            version: state.version
        })

        return;
    }

    if (state.error) {
        showUpdateError(state.error);
    }

    // Если скачивание продолжается
    if (state.isDownloading) {
        if (state.progress) {
            showDownloadProgress(state.progress);
        } else {

            downloadProgress.hidden = false;

            downloadStatus.textContent = "Подготовка загрузки...";

            downloadUpdateButton.disabled = true;
            downloadUpdateButton.textContent = "Скачивание...";
        }
    }
});