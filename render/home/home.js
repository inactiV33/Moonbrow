const searchInput = document.getElementById("searchInput");
const searchButton = document.getElementById("searchButton");

function search () {
    const query = searchInput.value.trim();

    if (query === "") {
        return;
    }

    const searchUrl = "https://www.google.com/search?q=" + encodeURIComponent(query);

    window.location.href = searchUrl;

}

searchButton.addEventListener("click", search);
searchInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        search();
    }
})

