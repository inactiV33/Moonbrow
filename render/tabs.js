const tabsList = document.getElementById("tabsList");
const newTabButton = document.getElementById("newTabButton");

export let tabs = [];
export let activeTabId = null;

export function renderTabs() {

    tabsList.replaceChildren();

    for (const tab of tabs) {

        const tabItem = document.createElement("div");
        tabItem.classList.add("tab-item");

        const tabButton = document.createElement("button");
        tabButton.classList.add("tab-button");

        const tabIcon = document.createElement("img");
        tabIcon.src = new URL("/favicon.ico", tab.url).href;

        tabIcon.onerror = () => {
            tabIcon.style.display = "none";
        };

        const tabName = document.createElement("span");
        tabName.textContent = tab.title;

        if (tab.id === activeTabId) {
            tabButton.classList.add("active");
        }

        // Переключение вкладки
        tabButton.addEventListener("click", async () => {
            try 
            {
                await window.moonbrow.switchTab(tab.id);
                activeTabId = tab.id;
                renderTabs();

            } catch (error) {
                console.error("Ошибка переключения вкладки: " + error);
            }
        })

        // Кнопка закрытия вкладки
        const closeTabButton = document.createElement("button");
        closeTabButton.textContent = "×";
        closeTabButton.classList.add("tab-close-button");

        closeTabButton.addEventListener("click", async () => {
            try 
            {
                const tabIndex = tabs.findIndex(item => item.id === tab.id);

                await window.moonbrow.closeTab(tab.id);

                tabs = tabs.filter(item => item.id !== tab.id);
                
                if (activeTabId === tab.id) { 
                    if (tabs.length > 0) {
                        activeTabId = tabs[Math.max(0, tabIndex - 1)].id;
                    } else activeTabId = null;
                }
                renderTabs();
            } catch (error) {
                console.error("Ошибка закрытия вкладки: ", error);
            }
        })

        tabButton.appendChild(tabIcon);
        tabButton.appendChild(tabName);

        tabItem.appendChild(tabButton);
        tabItem.appendChild(closeTabButton);

        tabsList.appendChild(tabItem);
    }
}

export async function createTab() 
{
    try 
    {
        const tab = await window.moonbrow.createTab();
        tabs.push(tab);
        activeTabId = tab.id;
        renderTabs();

        window.dispatchEvent(new Event("page-url-updated"));

    } catch (error) {
        console.error("Ошибка создания новой вкладки: ", error);
    }
}

// =====================================
//              События
// =====================================

window.moonbrow.onTabUpdated((updatedTab) => {
    const tab = tabs.find(tab => tab.id === updatedTab.id);

    if (tab) {
        tab.title = updatedTab.title;   
        tab.url = updatedTab.url;
        renderTabs();
    }
});

newTabButton.addEventListener("click", createTab);