const contextBookmarkName = document.getElementById("contextBookmarkName");

const editButton = document.getElementById("editContextBookmark");
const deleteButton = document.getElementById("deleteContextBookmark");

let currentBookmark = null;

// Получаем информацию о закладке из Main Process
window.moonbrow.onBookmarkContextMenu((bookmark) => {
    currentBookmark = bookmark;
    contextBookmarkName.textContent = bookmark.title;
});

deleteButton.addEventListener("click", async () => {
    if (!currentBookmark) {
        return;
    }

    try {
        await window.moonbrow.deleteBookmark(currentBookmark.url);
        window.close();
    } catch (error) {
        alert("Не удалось удалить закладку: " + error.message);
    }
})

editButton.addEventListener("click", async () => {

    if (!currentBookmark) return;

    try {
        
        await window.moonbrow.openBookmarkEditor({
            title: currentBookmark.title,
            url: currentBookmark.url,
            x: currentBookmark.x,
            y: currentBookmark.y,
            fromContextMenu: true
        });
        window.close();

    } catch (error) {
        alert("Не удалось изменить закладку: " + error.message);
    }
})