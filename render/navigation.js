export const adressInput = document.getElementById("adressInput");
const goButton = document.getElementById("goButton");
const backButton = document.getElementById("backButton");
const forwardButton = document.getElementById("forwardButton");
const reloadButton = document.getElementById("reloadButton");

// ======================================
//          Нормализация адреса
// ======================================

function isValidPort(value) {
    const match = value.match(/:(\d+)$/);

    // Если порт не указан, проверять нечего
    if (!match) return true;

    const port = Number(match[1]);

    return port >= 1 && port <= 65535;
}

function isLikelyUrl(value) {

    // Есть явно указанный протокол
    if (/^https?:\/\//i.test(value)) {
        return true;
    }

    // Локальный адрес
    if (/^localhost(:\d+)?$/i.test(value)) {
        return true;
    }
    
    const ipv4Pattern = /^\d{1,3}(\.\d{1,3}){3}(:\d+)?$/;

    // IPv4-адрес, необязательно с портом
    if (ipv4Pattern.test(value)) {
        const ip = value.split(":")[0];
        const octets = ip.split(".");
        return octets.every(octet => {
            const number = Number(octet);
            return number >= 0 && number <= 255;
        });
    }

    // Доменное имя
    if (/^[\w-]+(\.[\w-]+)+(:\d+)?(\/.*)?$/i.test(value)) {
        return true;
    }

    return false;
}

export function normalizeUrl(url) {

    url = url.trim();

    if (url === "") throw new Error("Адрес не может быть пустым!");

    if (!isValidPort(url)) throw new Error("Недопустимый номер порта!");
    if (!isLikelyUrl(url)) {
        return "https://duckduckgo.com/?q=" + encodeURIComponent(url);
    }

    if (!url.includes("://")) {
        const isLocalAddress = 
            url.startsWith("localhost") || /^\d{1,3}(\.\d{1,3}){3}/.test(url);

        url = isLocalAddress ? "http://" + url : "https://" + url;
    }
    
    let parsedUrl;
    
    try 
    {
        parsedUrl = new URL(url);
    } catch (error) {
        throw new Error("Некорректный адрес сайта");
    }
    
    // Проверяем внутренние адреса:
    const isHomePage = 
        parsedUrl.protocol === "moonbrow:" &&
        parsedUrl.hostname === "newtab" &&
        (parsedUrl.pathname === "" || parsedUrl.pathname === "/");

    if (isHomePage) {
        return parsedUrl.href;
    }

    // Проверяем обычные сайты
    const isWebUrl = 
        parsedUrl.protocol === "https:" ||
        parsedUrl.protocol === "http:";

    if (!isWebUrl) throw new Error("Разрешены только HTTP и HTTPS адреса!");

    if (!parsedUrl.hostname.includes(".") 
        && parsedUrl.hostname !== "localhost") throw new Error("Некорректный адрес сайта!");

    return parsedUrl.href;

}

// ======================================
//      Навигация поиска сайтов
// ======================================
export async function navigateToSite() {
    try {
        
        const url = normalizeUrl(adressInput.value);
        const finalUrl = await window.moonbrow.navigate(url);

        if (finalUrl) {
            adressInput.value = finalUrl;
        }
        
    } catch (error) {
        console.error("Ошибка перехода: ", error);
        alert(error.message);
    }
}

// ======================================
//            События - Навигация
// ======================================
backButton.addEventListener("click", () => {
    window.moonbrow.goBack();
});

forwardButton.addEventListener("click", () => {
    window.moonbrow.goForward();
})

reloadButton.addEventListener("click", () => {
    window.moonbrow.reloadPage();
})

window.moonbrow.onPageNavigated((url) => {
    const parsedUrl = new URL(url);

    if (parsedUrl.protocol === "moonbrow:" && parsedUrl.hostname === "newtab") {
        adressInput.value = "";
        window.dispatchEvent(new Event("page-url-updated"));
        return;
    }

    adressInput.value = url;
    window.dispatchEvent(new Event("page-url-updated"));

});

goButton.addEventListener("click", navigateToSite);

adressInput.addEventListener("keydown", (event) => {

    if (event.key === "Enter") {
        navigateToSite();
    }
});