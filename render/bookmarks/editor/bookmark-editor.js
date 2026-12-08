const bookmarkName = document.getElementById("bookmarkName");
const bookmarkUrl = document.getElementById("bookmarkUrl");

const cancelButton = document.getElementById("cancelBookmarkEditorButton");
const saveButton = document.getElementById("saveBookmarkEditorButton");

// Отмена редактирования
cancelButton.addEventListener("click", () => {
    window.close();
});

// Сохранение закладки
saveButton.addEventListener("click", async () => {
    const title = bookmarkName.value.trim();
    const url = bookmarkUrl.value;

    if (title === "") {
        bookmarkName.focus();
        return;
    }

    try {
        await window.moonbrow.saveBookmarkFromEditor({
            title: title,
            url: url
        })

        window.close();

    } catch (error) {
        console.error("Ошибка сохранения закладки: ", error);
    }
});

window.moonbrow.onBookmarkEditorData((data) => {

    bookmarkName.value = data.title;
    bookmarkUrl.value = data.url;
    bookmarkName.focus();
    bookmarkName.select();
});