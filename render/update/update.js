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

    releaseNotesText.textContent = notes;
});

downloadUpdateButton.addEventListener("click", async () => {

    downloadUpdateButton.disabled = true;
    downloadUpdateButton.textContent = "Скачивание...";

    try {
        await window.moonbrow.downloadUpdate();
    } catch (error) {
        console.error(" Ошибка скачивания:", error);

        downloadUpdateButton.disabled = false;
        downloadUpdateButton.textContent = "Повторить скачивание";
        downloadStatus.textContent = "Ошибка загрузки";
        downloadDetails.textContent = error.message;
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