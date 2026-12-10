import "./tabs.js"
import "./navigation.js"
import "./bookmarks.js";

import { createTab } from "./tabs.js"

createTab();

const updateNotice = document.getElementById("updateNotice");

let availableUpdate = null;

// Для тестов
//updateNotice.hidden = false;

window.moonbrow.onUpdateAvailable((info) => {
    availableUpdate = info;
    updateNotice.hidden = false;
})

updateNotice.addEventListener("click", async () => {

    if (!availableUpdate) return;

    try {
        await window.moonbrow.openUpdateWindow(availableUpdate);
    } catch (error) {
        console.error("Ошибка открытия Update Window:", error);
    }

});