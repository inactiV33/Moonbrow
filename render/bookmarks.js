import { adressInput, normalizeUrl } from "./navigation.js";
import { tabs, activeTabId } from "./tabs.js";

const bookmarkStarButton = document.getElementById("bookmarkStarButton");
const bookmarksBar = document.getElementById("bookmarksBar");

let bookmarks = [];

function updateBookmarkStar() {
    let currentUrl;

    try {
        currentUrl = normalizeUrl(adressInput.value);
    } catch (error) {
        bookmarkStarButton.textContent = "☆";
        bookmarkStarButton.classList.remove("bookmarked");
        return;
    }
    const isBookmarked = bookmarks.some(bookmark => {
        return bookmark.url === currentUrl;
    });

    bookmarkStarButton.textContent = isBookmarked ? "★" : "☆";
    bookmarkStarButton.classList.toggle(
        "bookmarked",
        isBookmarked
    );
}

// ======================================
// Загрузка закладок из файла
// ======================================
async function loadBookmarks() {
    try 
    {

        bookmarks = await window.moonbrow.loadBookmarks();
        renderBookmarksBar();
        updateBookmarkStar();

    } catch (error) {
        console.error("Не удалось загрузить закладки: ", error);
        alert(error.message);
    }
}

bookmarkStarButton.addEventListener("click", async () => {
    try {

        const url = normalizeUrl(adressInput.value);

        // Ищем активную вкладку
        const activeTab = tabs.find(tab => tab.id === activeTabId);

        // Получаем название страницы
        const title = activeTab?.title || new URL(url).hostname;

        // Проверяем, есть ли уже такая закладка
        const existingBookmark = bookmarks.find(bookmark => 
        {
            return bookmark.url === url;
        });

        const rect = bookmarkStarButton.getBoundingClientRect();

        // Получаем координаты звёздочки
        await window.moonbrow.openBookmarkEditor({
            url: url,
            title: existingBookmark ? existingBookmark.title : title,
            x: rect.right,
            y: rect.bottom
        });
        
    } catch (error) {
        console.error("Ошибка открытии редактора: ", error);
    }
})

function renderBookmarksBar() {
    bookmarksBar.replaceChildren();

    for (const bookmark of bookmarks) {

        const bookmarkButton = document.createElement("button");
        const bookmarkIcon = document.createElement("img");

        bookmarkIcon.src = new URL("/favicon.ico", bookmark.url).href;
        bookmarkIcon.alt = "";

        const bookmarkName = document.createElement("span");
        bookmarkName.textContent = bookmark.title;

        bookmarkButton.addEventListener("contextmenu", async (event) => {
            event.preventDefault();
            
            await window.moonbrow.openBookmarkContextMenu({
                title: bookmark.title,
                url: bookmark.url,
                x: event.screenX,
                y: event.screenY
            });
        });

        bookmarkButton.addEventListener("click", async () => {
            try {
                const finalUrl = await window.moonbrow.navigate(bookmark.url);
                adressInput.value = finalUrl;
            } catch (error) {
                console.error("Ошибка открытия закладки:", error);
            }
        });

        bookmarkButton.appendChild(bookmarkIcon);
        bookmarkButton.appendChild(bookmarkName);

        bookmarksBar.appendChild(bookmarkButton);
    }
}

window.addEventListener("page-url-updated", () => {
    updateBookmarkStar();
})
// Обновление закладок [NEW]:
window.moonbrow.onBookmarksUpdated((updatedBookmarks) => {
    bookmarks = updatedBookmarks;

    renderBookmarksBar();
    updateBookmarkStar();
})

loadBookmarks();