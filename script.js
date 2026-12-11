
import { auth, db } from "./firebase.js";

import {
    collection,
    addDoc,
    updateDoc,
    deleteDoc,
    doc,
    onSnapshot,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js";

import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js";

// ========================================
// GLOBAL VARIABLES
// ========================================

let editingProductId = null;
let allProducts = [];
let currentFilter = "all";
let searchText = "";
let selectedCategory = "all";
let selectedSort = "default";

// BARCODE SCANNER VARIABLES
let html5QrCode = null;
let scannerRunning = false;
let scannedBarcode = "";

// ========================================
// OPEN ADD PRODUCT MODAL
// ========================================

function openAddProduct() {
    const modal = document.getElementById("addProductModal");

    if (!modal) return;

    if (!editingProductId) {
        const modalTitle = document.querySelector("#addProductModal h2");
        const modalDescription = document.querySelector("#addProductModal .modal-header p");
        const saveButton = document.querySelector("#addProductModal .save-btn");

        if (modalTitle) modalTitle.textContent = "Add New Product";

        if (modalDescription) {
            modalDescription.textContent = "Track a product before it expires.";
        }

        if (saveButton) {
            saveButton.textContent = "Add Product";
            saveButton.onclick = addProduct;
        }
    }

    modal.style.display = "flex";
}

// ========================================
// CLOSE ADD PRODUCT MODAL
// ========================================

function closeAddProduct() {
    const modal = document.getElementById("addProductModal");

    if (scannerRunning) {
        stopBarcodeScanner();
    }

    if (modal) modal.style.display = "none";

    editingProductId = null;
    resetProductModal();
}

// ========================================
// PRODUCT STATUS
// ========================================

function getProductStatus(expiryDate) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const expiry = new Date(expiryDate + "T00:00:00");
    expiry.setHours(0, 0, 0, 0);

    const difference = expiry - today;
    const daysRemaining = Math.ceil(
        difference / (1000 * 60 * 60 * 24)
    );

    let status = "Safe";

    if (daysRemaining < 0) {
        status = "Expired";
    } else if (daysRemaining <= 7) {
        status = "Expiring Soon";
    }

    return { daysRemaining, status };
}

// ========================================
// PRODUCT ICON
// ========================================

function getProductIcon(category) {
    if (category === "Food") return "🥛";
    if (category === "Medicine") return "💊";
    if (category === "Cosmetics") return "🧴";
    if (category === "Household") return "🧹";

    return "📦";
}

// ========================================
// FORMAT DATE
// ========================================

function formatDate(date) {
    return new Date(date + "T00:00:00").toLocaleDateString(
        "en-GB",
        {
            day: "2-digit",
            month: "short",
            year: "numeric"
        }
    );
}

// ========================================
// ADD PRODUCT
// ========================================

async function addProduct() {
    const productName = document.getElementById("productName").value.trim();
    const category = document.getElementById("category").value;
    const expiryDate = document.getElementById("expiryDate").value;

    if (!productName || !category || !expiryDate) {
        alert("Please fill all the fields.");
        return;
    }

    if (!auth.currentUser) {
        alert("Please log in first.");
        return;
    }

    try {
        await addDoc(
            collection(db, "users", auth.currentUser.uid, "products"),
            {
                name: productName,
                category: category,
                expiryDate: expiryDate,
                barcode: scannedBarcode || window.scannedBarcode || "",
                createdAt: serverTimestamp()
            }
        );

        document.getElementById("productName").value = "";
        document.getElementById("category").value = "";
        document.getElementById("expiryDate").value = "";

        scannedBarcode = "";
        window.scannedBarcode = "";

        closeAddProduct();

        alert(productName + " added successfully!");

    } catch (error) {
        console.error("Error adding product:", error);
        alert("Could not save the product. Check the browser console.");
    }
}

// ========================================
// LOAD PRODUCTS IN REAL TIME
// ========================================

function loadProducts() {
    if (!auth.currentUser) return;

    const productsCollection = collection(
        db,
        "users",
        auth.currentUser.uid,
        "products"
    );

    onSnapshot(
        productsCollection,
        (snapshot) => {
            allProducts = [];

            snapshot.forEach((document) => {
                allProducts.push({
                    id: document.id,
                    ...document.data()
                });
            });

            allProducts.sort((a, b) => {
                const timeA = a.createdAt ? a.createdAt.seconds : 0;
                const timeB = b.createdAt ? b.createdAt.seconds : 0;

                return timeB - timeA;
            });

            updateDashboard();
            renderExpiryCalendar();
        },
        (error) => {
            console.error("Firestore error:", error);
        }
    );
}

// ========================================
// UPDATE DASHBOARD
// ========================================

function updateDashboard() {
    updateStatistics();
    updateUseFirst();
    displayProducts();
    updateNotifications();
    updateAnalytics();
}

// ========================================
// UPDATE STATISTICS
// ========================================

function updateStatistics() {
    let expiringSoon = 0;
    let expired = 0;

    allProducts.forEach((product) => {
        const result = getProductStatus(product.expiryDate);

        if (result.status === "Expiring Soon") expiringSoon++;
        if (result.status === "Expired") expired++;
    });

    const totalProducts = document.getElementById("totalProducts");
    const expiringElement = document.getElementById("expiringSoon");
    const expiredElement = document.getElementById("expiredProducts");

    if (totalProducts) totalProducts.textContent = allProducts.length;
    if (expiringElement) expiringElement.textContent = expiringSoon;
    if (expiredElement) expiredElement.textContent = expired;
}

// ========================================
// UPDATE USE THESE FIRST
// ========================================

function updateUseFirst() {
    const container = document.getElementById("useFirstProducts");

    if (!container) return;

    container.innerHTML = "";

    const sortedProducts = [...allProducts].sort(
        (a, b) => new Date(a.expiryDate) - new Date(b.expiryDate)
    );

    const productsToShow = sortedProducts.slice(0, 5);

    if (productsToShow.length === 0) {
        container.innerHTML = `
            <p class="empty-message">No products added yet.</p>
        `;
        return;
    }

    productsToShow.forEach((product) => {
        const result = getProductStatus(product.expiryDate);
        const icon = getProductIcon(product.category);

        let expiryText;
        let expiryClass;

        if (result.status === "Expired") {
            expiryText = "Expired";
            expiryClass = "expired";
        } else {
            expiryText =
                result.daysRemaining +
                " day" +
                (result.daysRemaining !== 1 ? "s" : "");

            expiryClass =
                result.status === "Expiring Soon" ? "warning" : "safe";
        }

        const productItem = document.createElement("div");
        productItem.className = "product-item";

        productItem.innerHTML = `
            <div class="product-image">${icon}</div>

            <div class="product-info">
                <h3>${product.name}</h3>
                <p>${product.category}</p>
            </div>

            <div class="expiry ${expiryClass}">
                <strong>${expiryText}</strong>
                <span>${result.status === "Expired" ? "" : "left"}</span>
            </div>
        `;

        container.appendChild(productItem);
    });
}

// ========================================
// DISPLAY PRODUCTS
// ========================================

function displayProducts() {
    const container = document.getElementById("recentProducts");

    if (!container) return;

    container.innerHTML = "";

    let filteredProducts = [...allProducts];

    // STATUS FILTER
    if (currentFilter !== "all") {
        filteredProducts = filteredProducts.filter((product) => {
            const result = getProductStatus(product.expiryDate);

            if (currentFilter === "expiring") {
                return result.status === "Expiring Soon";
            }

            if (currentFilter === "expired") {
                return result.status === "Expired";
            }

            if (currentFilter === "safe") {
                return result.status === "Safe";
            }

            return true;
        });
    }

    // SEARCH
    if (searchText !== "") {
        filteredProducts = filteredProducts.filter((product) =>
            product.name.toLowerCase().includes(searchText.toLowerCase())
        );
    }

    // CATEGORY FILTER
    if (selectedCategory !== "all") {
        filteredProducts = filteredProducts.filter(
            (product) => product.category === selectedCategory
        );
    }

    // SORT
    if (selectedSort === "expiryAsc") {
        filteredProducts.sort(
            (a, b) => new Date(a.expiryDate) - new Date(b.expiryDate)
        );
    } else if (selectedSort === "expiryDesc") {
        filteredProducts.sort(
            (a, b) => new Date(b.expiryDate) - new Date(a.expiryDate)
        );
    } else if (selectedSort === "newest") {
        filteredProducts.sort((a, b) => {
            if (!a.createdAt || !b.createdAt) return 0;

            return b.createdAt.toDate() - a.createdAt.toDate();
        });
    }

    if (filteredProducts.length === 0) {
        container.innerHTML = `
            <p class="empty-message">No products found.</p>
        `;
        return;
    }

    filteredProducts.forEach((product) => {
        const result = getProductStatus(product.expiryDate);
        const icon = getProductIcon(product.category);

        let statusClass;

        if (result.status === "Expired") {
            statusClass = "expired-status";
        } else if (result.status === "Expiring Soon") {
            statusClass = "warning-status";
        } else {
            statusClass = "safe-status";
        }

        const row = document.createElement("div");
        row.className = "table-row";

        row.innerHTML = `
            <span class="product-name">
                ${icon} ${product.name}
            </span>

            <span>${product.category}</span>

            <span>${formatDate(product.expiryDate)}</span>

            <span class="status ${statusClass}">
                ${result.status}
            </span>

            <div style="
                display: flex;
                gap: 8px;
                justify-content: center;
                align-items: center;
            ">
                <button
                    class="edit-btn"
                    data-id="${product.id}"
                    style="
                        padding: 7px 12px;
                        border: none;
                        border-radius: 6px;
                        background: #2563eb;
                        color: white;
                        cursor: pointer;
                        font-size: 13px;
                    "
                >Edit</button>

                <button
                    class="delete-btn"
                    data-id="${product.id}"
                    style="
                        padding: 7px 12px;
                        border: none;
                        border-radius: 6px;
                        background: #dc2626;
                        color: white;
                        cursor: pointer;
                        font-size: 13px;
                    "
                >Delete</button>
            </div>
        `;

        container.appendChild(row);
    });

    addDeleteEvents();
    addEditEvents();
}

// ========================================
// EDIT PRODUCT
// ========================================

function editProduct(productId) {
    const product = allProducts.find((item) => item.id === productId);

    if (!product) {
        alert("Product not found.");
        return;
    }

    editingProductId = productId;

    document.getElementById("productName").value = product.name || "";
    document.getElementById("category").value = product.category || "";
    document.getElementById("expiryDate").value = product.expiryDate || "";

    const modalTitle = document.querySelector("#addProductModal h2");
    const modalDescription = document.querySelector("#addProductModal .modal-header p");
    const saveButton = document.querySelector("#addProductModal .save-btn");

    if (modalTitle) modalTitle.textContent = "Edit Product";

    if (modalDescription) {
        modalDescription.textContent = "Update your product details.";
    }

    if (saveButton) {
        saveButton.textContent = "Update Product";
        saveButton.onclick = updateProduct;
    }

    openAddProduct();
}

// ========================================
// UPDATE PRODUCT
// ========================================

async function updateProduct() {
    const productName = document.getElementById("productName").value.trim();
    const category = document.getElementById("category").value;
    const expiryDate = document.getElementById("expiryDate").value;

    if (!productName || !category || !expiryDate) {
        alert("Please fill all the fields.");
        return;
    }

    if (!editingProductId || !auth.currentUser) {
        alert("No product selected or you are not logged in.");
        return;
    }

    try {
        const productRef = doc(
            db,
            "users",
            auth.currentUser.uid,
            "products",
            editingProductId
        );

        await updateDoc(productRef, {
            name: productName,
            category: category,
            expiryDate: expiryDate
        });

        const updatedName = productName;

        editingProductId = null;
        resetProductModal();
        closeAddProduct();

        alert(updatedName + " updated successfully!");

    } catch (error) {
        console.error("Error updating product:", error);
        alert("Could not update the product.");
    }
}

// ========================================
// RESET PRODUCT MODAL
// ========================================

function resetProductModal() {
    const productName = document.getElementById("productName");
    const category = document.getElementById("category");
    const expiryDate = document.getElementById("expiryDate");

    if (productName) productName.value = "";
    if (category) category.value = "";
    if (expiryDate) expiryDate.value = "";

    const modalTitle = document.querySelector("#addProductModal h2");
    const modalDescription = document.querySelector("#addProductModal .modal-header p");
    const saveButton = document.querySelector("#addProductModal .save-btn");

    if (modalTitle) modalTitle.textContent = "Add New Product";

    if (modalDescription) {
        modalDescription.textContent = "Track a product before it expires.";
    }

    if (saveButton) {
        saveButton.textContent = "Add Product";
        saveButton.onclick = addProduct;
    }
}

// ========================================
// DELETE PRODUCT
// ========================================

function addDeleteEvents() {
    const deleteButtons = document.querySelectorAll(".delete-btn");

    deleteButtons.forEach((button) => {
        button.addEventListener("click", async () => {
            const productId = button.dataset.id;

            const confirmDelete = confirm(
                "Do you want to delete this product?"
            );

            if (!confirmDelete) return;

            if (!auth.currentUser) {
                alert("Please log in first.");
                return;
            }

            try {
                await deleteDoc(
                    doc(
                        db,
                        "users",
                        auth.currentUser.uid,
                        "products",
                        productId
                    )
                );
            } catch (error) {
                console.error("Delete error:", error);
                alert("Could not delete product.");
            }
        });
    });
}

// ========================================
// EDIT PRODUCT EVENTS
// ========================================

function addEditEvents() {
    const editButtons = document.querySelectorAll(".edit-btn");

    editButtons.forEach((button) => {
        button.addEventListener("click", () => {
            editProduct(button.dataset.id);
        });
    });
}

// ========================================
// BARCODE SCANNER
// Existing scanner logic retained
// ========================================

async function startBarcodeScanner() {
    const scannerContainer = document.getElementById("barcodeScanner");
    const reader = document.getElementById("reader");

    if (!scannerContainer || !reader) {
        alert("Barcode scanner area is missing from index.html.");
        return;
    }

    if (scannerRunning) return;

    scannerContainer.style.display = "block";
    reader.innerHTML = "";

    try {
        if (typeof Html5Qrcode === "undefined") {
            alert(
                "Barcode scanner library is not loaded.\n\n" +
                "Please check the html5-qrcode script in index.html."
            );

            scannerContainer.style.display = "none";
            return;
        }

        const formatsToSupport = [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.ITF
        ];

        html5QrCode = new Html5Qrcode(
            "reader",
            {
                formatsToSupport: formatsToSupport,
                useBarCodeDetectorIfSupported: true,
                verbose: false
            }
        );

        const config = {
            fps: 10,
            qrbox: {
                width: 450,
                height: 200
            },
            aspectRatio: 1.777,
            disableFlip: false,
            videoConstraints: {
                width: { ideal: 1920 },
                height: { ideal: 1080 },
                facingMode: { ideal: "environment" }
            }
        };

        const onScanSuccess = async (decodedText) => {
            console.log("================================");
            console.log("BARCODE DETECTED:", decodedText);
            console.log("================================");

            scannedBarcode = decodedText;
            window.scannedBarcode = decodedText;

            await stopBarcodeScanner();

            const barcodeInput = document.getElementById("barcode");

            if (barcodeInput) {
                barcodeInput.value = decodedText;
            }

            alert(
                "✅ Barcode scanned successfully!\n\n" +
                "Barcode: " +
                decodedText
            );

            const modal = document.getElementById("addProductModal");

            if (modal) {
                modal.style.display = "flex";
            }
        };

        await html5QrCode.start(
            {
                facingMode: { ideal: "environment" }
            },
            config,
            onScanSuccess,
            (errorMessage) => {
                // Normal unsuccessful frame checks are ignored.
            }
        );

        scannerRunning = true;

        console.log("✅ Barcode scanner started successfully.");
        console.log("Camera resolution requested: 1920x1080");
        console.log("Supported barcode formats:", formatsToSupport);

    } catch (error) {
        console.error("❌ Barcode scanner error:", error);

        scannerRunning = false;

        try {
            if (html5QrCode) {
                await html5QrCode.clear();
            }
        } catch (clearError) {
            console.error("Scanner clear error:", clearError);
        }

        html5QrCode = null;
        scannerContainer.style.display = "none";

        alert(
            "Could not start the barcode scanner.\n\n" +
            "Please check camera permission and try again."
        );
    }
}

// ========================================
// STOP BARCODE SCANNER
// ========================================

async function stopBarcodeScanner() {
    const scannerContainer = document.getElementById("barcodeScanner");

    if (!html5QrCode) {
        scannerRunning = false;

        if (scannerContainer) {
            scannerContainer.style.display = "none";
        }

        return;
    }

    try {
        if (scannerRunning || html5QrCode.isScanning) {
            await html5QrCode.stop();
        }
    } catch (error) {
        console.error("Error stopping barcode scanner:", error);
    } finally {
        try {
            await html5QrCode.clear();
        } catch (clearError) {
            console.error("Error clearing scanner:", clearError);
        }

        html5QrCode = null;
        scannerRunning = false;

        if (scannerContainer) {
            scannerContainer.style.display = "none";
        }
    }
}

// ========================================
// SIDEBAR FILTERS
// ========================================

document.querySelectorAll(".nav-link[data-filter]").forEach((button) => {
    button.addEventListener("click", () => {
        document.querySelectorAll(".nav-link[data-filter]").forEach(
            (navButton) => navButton.classList.remove("active")
        );

        button.classList.add("active");

        currentFilter = button.dataset.filter;

        const title = document.getElementById("productsTitle");
        const subtitle = document.getElementById("productsSubtitle");

        if (currentFilter === "all") {
            if (title) title.textContent = "Recent Products";
            if (subtitle) {
                subtitle.textContent =
                    "Products stored in your SmartExpiry account";
            }
        } else if (currentFilter === "expiring") {
            if (title) title.textContent = "Expiring Soon";
            if (subtitle) {
                subtitle.textContent = "Products expiring within 7 days";
            }
        } else if (currentFilter === "expired") {
            if (title) title.textContent = "Expired Products";
        } else {
            if (title) title.textContent = "Safe Products";
        }

        displayProducts();

        const recentProducts = document.querySelector(".recent-products");

        if (recentProducts) {
            recentProducts.scrollIntoView({ behavior: "smooth" });
        }
    });
});

// ========================================
// SHOW DASHBOARD AGAIN
// ========================================

document.querySelectorAll(".nav-link[data-filter]").forEach((button) => {
    button.addEventListener("click", () => {
        const topbar = document.querySelector(".topbar");
        const stats = document.querySelector(".stats");
        const dashboardGrid = document.querySelector(".dashboard-grid");
        const recentProducts = document.querySelector(".recent-products");
        const analyticsSection = document.getElementById("analyticsSection");
        const calendarSection = document.getElementById("calendarSection");

        if (topbar) topbar.style.display = "flex";
        if (stats) stats.style.display = "grid";
        if (dashboardGrid) dashboardGrid.style.display = "grid";
        if (recentProducts) recentProducts.style.display = "block";
        if (analyticsSection) analyticsSection.style.display = "none";
        if (calendarSection) calendarSection.style.display = "none";
    });
});

// ========================================
// VIEW EXPIRING BUTTON
// ========================================

const viewExpiringBtn = document.getElementById("viewExpiringBtn");

if (viewExpiringBtn) {
    viewExpiringBtn.addEventListener("click", () => {
        currentFilter = "expiring";
        displayProducts();

        const recentProducts = document.querySelector(".recent-products");

        if (recentProducts) {
            recentProducts.scrollIntoView({ behavior: "smooth" });
        }
    });
}

// ========================================
// SHOW ALL BUTTON
// ========================================

const showAllBtn = document.getElementById("showAllBtn");

if (showAllBtn) {
    showAllBtn.addEventListener("click", () => {
        currentFilter = "all";
        displayProducts();
    });
}

// ========================================
// SMART NOTIFICATIONS
// ========================================

const notificationBtn = document.getElementById("notificationBtn");
const notificationPanel = document.getElementById("notificationPanel");
const notificationList = document.getElementById("notificationList");
const notificationBadge = document.getElementById("notificationBadge");

// ========================================
// UPDATE NOTIFICATIONS
// ========================================

function updateNotifications() {
    if (!notificationList) return;

    const notifications = [];

    allProducts.forEach((product) => {
        const result = getProductStatus(product.expiryDate);

        if (result.status === "Expired") {
            const days = Math.abs(result.daysRemaining);

            notifications.push({
                type: "expired",
                icon: "🔴",
                title: "Expired",
                product: product.name,
                message: days === 1
                    ? "Expired 1 day ago"
                    : `Expired ${days} days ago`
            });
        } else if (result.daysRemaining === 0) {
            notifications.push({
                type: "urgent",
                icon: "🚨",
                title: "Expires Today",
                product: product.name,
                message: "This product expires today."
            });
        } else if (result.daysRemaining <= 7) {
            notifications.push({
                type: "warning",
                icon: "🟠",
                title: "Expiring Soon",
                product: product.name,
                message: result.daysRemaining === 1
                    ? "Expires in 1 day"
                    : `Expires in ${result.daysRemaining} days`
            });
        }
    });

    notifications.sort((a, b) => {
        const priority = {
            expired: 1,
            urgent: 2,
            warning: 3
        };

        return priority[a.type] - priority[b.type];
    });

    if (notificationBadge) {
        if (notifications.length > 0) {
            notificationBadge.textContent = notifications.length;
            notificationBadge.style.display = "flex";
        } else {
            notificationBadge.style.display = "none";
        }
    }

    if (notifications.length === 0) {
        notificationList.innerHTML = `
            <div class="notification-empty">
                <div class="notification-empty-icon">✅</div>
                <p>No notifications</p>
                <small>You're all caught up!</small>
            </div>
        `;
        return;
    }

    notificationList.innerHTML = "";

    notifications.forEach((notification) => {
        const item = document.createElement("div");
        item.className = `notification-item ${notification.type}`;

        item.innerHTML = `
            <div class="notification-icon">${notification.icon}</div>

            <div class="notification-content">
                <strong>${notification.title}</strong>
                <h4>${notification.product}</h4>
                <p>${notification.message}</p>
            </div>
        `;

        notificationList.appendChild(item);
    });
}

// ========================================
// OPEN / CLOSE NOTIFICATION PANEL
// ========================================

if (notificationBtn) {
    notificationBtn.addEventListener("click", (event) => {
        event.stopPropagation();

        if (!notificationPanel) return;

        if (
            notificationPanel.style.display === "none" ||
            notificationPanel.style.display === ""
        ) {
            notificationPanel.style.display = "block";
        } else {
            notificationPanel.style.display = "none";
        }
    });
}

// ========================================
// CLOSE NOTIFICATIONS WHEN CLICKING OUTSIDE
// ========================================

document.addEventListener("click", (event) => {
    if (
        notificationPanel &&
        notificationBtn &&
        !notificationPanel.contains(event.target) &&
        !notificationBtn.contains(event.target)
    ) {
        notificationPanel.style.display = "none";
    }
});

// ========================================
// SETTINGS
// ========================================

const settingsBtn = document.getElementById("settingsBtn");

if (settingsBtn) {
    settingsBtn.addEventListener("click", () => {
        alert("Settings page will be added in the next version.");
    });
}

// ========================================
// SEARCH PRODUCTS
// ========================================

const searchProduct = document.getElementById("searchProduct");

if (searchProduct) {
    searchProduct.addEventListener("input", (event) => {
        searchText = event.target.value;
        displayProducts();
    });
}

// ========================================
// CATEGORY FILTER
// ========================================

const categoryFilter = document.getElementById("categoryFilter");

if (categoryFilter) {
    categoryFilter.addEventListener("change", (event) => {
        selectedCategory = event.target.value;
        displayProducts();
    });
}

// ========================================
// SORT PRODUCTS
// ========================================

const sortProducts = document.getElementById("sortProducts");

if (sortProducts) {
    sortProducts.addEventListener("change", (event) => {
        selectedSort = event.target.value;
        displayProducts();
    });
}

// ========================================
// MAKE FUNCTIONS AVAILABLE TO HTML
// ========================================

window.openAddProduct = openAddProduct;
window.closeAddProduct = closeAddProduct;
window.addProduct = addProduct;
window.editProduct = editProduct;
window.updateProduct = updateProduct;
window.startBarcodeScanner = startBarcodeScanner;
window.stopBarcodeScanner = stopBarcodeScanner;

// ========================================
// ANALYTICS
// ========================================

function updateAnalytics() {
    const total = allProducts.length;

    let safe = 0;
    let expiring = 0;
    let expired = 0;

    const categories = {};

    allProducts.forEach((product) => {
        const result = getProductStatus(product.expiryDate);

        if (result.status === "Safe") safe++;
        else if (result.status === "Expiring Soon") expiring++;
        else if (result.status === "Expired") expired++;

        if (!categories[product.category]) {
            categories[product.category] = 0;
        }

        categories[product.category]++;
    });

    const analyticsTotal = document.getElementById("analyticsTotal");
    const analyticsSafe = document.getElementById("analyticsSafe");
    const analyticsExpiring = document.getElementById("analyticsExpiring");
    const analyticsExpired = document.getElementById("analyticsExpired");

    if (analyticsTotal) analyticsTotal.textContent = total;
    if (analyticsSafe) analyticsSafe.textContent = safe;
    if (analyticsExpiring) analyticsExpiring.textContent = expiring;
    if (analyticsExpired) analyticsExpired.textContent = expired;

    const safePercentage = total > 0 ? Math.round((safe / total) * 100) : 0;
    const expiringPercentage = total > 0 ? Math.round((expiring / total) * 100) : 0;
    const expiredPercentage = total > 0 ? Math.round((expired / total) * 100) : 0;

    const safePercentageElement = document.getElementById("safePercentage");
    const expiringPercentageElement = document.getElementById("expiringPercentage");
    const expiredPercentageElement = document.getElementById("expiredPercentage");

    if (safePercentageElement) safePercentageElement.textContent = safePercentage + "%";
    if (expiringPercentageElement) expiringPercentageElement.textContent = expiringPercentage + "%";
    if (expiredPercentageElement) expiredPercentageElement.textContent = expiredPercentage + "%";

    const safeBar = document.getElementById("safeBar");
    const expiringBar = document.getElementById("expiringBar");
    const expiredBar = document.getElementById("expiredBar");

    if (safeBar) safeBar.style.width = safePercentage + "%";
    if (expiringBar) expiringBar.style.width = expiringPercentage + "%";
    if (expiredBar) expiredBar.style.width = expiredPercentage + "%";

    const categoryChart = document.getElementById("categoryChart");

    if (!categoryChart) return;

    categoryChart.innerHTML = "";

    const categoryEntries = Object.entries(categories);

    if (categoryEntries.length === 0) {
        categoryChart.innerHTML = `
            <p class="analytics-empty">No products available.</p>
        `;
        return;
    }

    const maxCategoryCount = Math.max(
        ...categoryEntries.map(([category, count]) => count)
    );

    categoryEntries.forEach(([category, count]) => {
        const percentage = Math.round((count / maxCategoryCount) * 100);

        const row = document.createElement("div");
        row.className = "category-row";

        row.innerHTML = `
            <div class="category-label">
                <span>${category}</span>
                <strong>${count}</strong>
            </div>

            <div class="category-bar">
                <div class="category-fill" style="width: ${percentage}%"></div>
            </div>
        `;

        categoryChart.appendChild(row);
    });
}

// ========================================
// ANALYTICS BUTTON
// ========================================

const analyticsBtn = document.getElementById("analyticsBtn");

if (analyticsBtn) {
    analyticsBtn.addEventListener("click", () => {
        document.querySelectorAll(".nav-link").forEach((button) => {
            button.classList.remove("active");
        });

        analyticsBtn.classList.add("active");

        const topbar = document.querySelector(".topbar");
        const stats = document.querySelector(".stats");
        const dashboardGrid = document.querySelector(".dashboard-grid");
        const recentProducts = document.querySelector(".recent-products");
        const analyticsSection = document.getElementById("analyticsSection");
        const calendarSection = document.getElementById("calendarSection");

        if (topbar) topbar.style.display = "none";
        if (stats) stats.style.display = "none";
        if (dashboardGrid) dashboardGrid.style.display = "none";
        if (recentProducts) recentProducts.style.display = "none";
        if (calendarSection) calendarSection.style.display = "none";

        if (analyticsSection) {
            analyticsSection.style.display = "block";
            updateAnalytics();
            analyticsSection.scrollIntoView({ behavior: "smooth" });
        }
    });
}

// ========================================
// EXPIRY CALENDAR
// ========================================

let calendarMonthDate = new Date();
calendarMonthDate.setDate(1);

let selectedCalendarDate = getCalendarDateKey(new Date());

function getCalendarDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function renderExpiryCalendar() {
    const calendarDays = document.getElementById("calendarDays");
    const monthTitle = document.getElementById("calendarMonth");

    if (!calendarDays || !monthTitle) return;

    const year = calendarMonthDate.getFullYear();
    const month = calendarMonthDate.getMonth();

    monthTitle.textContent = calendarMonthDate.toLocaleDateString(
        "en-US",
        { month: "long", year: "numeric" }
    );

    calendarDays.innerHTML = "";

    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();

    for (let i = 0; i < firstDay; i++) {
        const empty = document.createElement("div");
        empty.className = "calendar-day blank";
        calendarDays.appendChild(empty);
    }

    for (let day = 1; day <= totalDays; day++) {
        const dateKey =
            `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

        const dayProducts = allProducts.filter(
            (product) => product.expiryDate === dateKey
        );

        const dayButton = document.createElement("button");
        dayButton.type = "button";
        dayButton.className = "calendar-day";

        if (dateKey === selectedCalendarDate) {
            dayButton.classList.add("selected");
        }

        if (dayProducts.length > 0) {
            const statuses = dayProducts.map(
                (product) => getProductStatus(product.expiryDate).status
            );

            if (statuses.includes("Expired")) {
                dayButton.classList.add("has-expired");
            } else if (statuses.includes("Expiring Soon")) {
                dayButton.classList.add("has-warning");
            } else {
                dayButton.classList.add("has-safe");
            }
        }

        const number = document.createElement("span");
        number.className = "day-number";
        number.textContent = day;
        dayButton.appendChild(number);

        if (dayProducts.length > 0) {
            const count = document.createElement("span");
            count.className = "day-count";
            count.textContent = dayProducts.length;
            dayButton.appendChild(count);
        }

        dayButton.addEventListener("click", () => {
            selectedCalendarDate = dateKey;
            renderExpiryCalendar();
            renderCalendarProducts();
        });

        calendarDays.appendChild(dayButton);
    }

    renderCalendarProducts();
}

// ========================================
// SHOW PRODUCTS FOR SELECTED DATE
// ========================================

function renderCalendarProducts() {
    const container = document.getElementById("calendarProducts");
    const title = document.getElementById("selectedDateTitle");

    if (!container || !title) return;

    title.textContent = "Products on " + formatDate(selectedCalendarDate);
    container.innerHTML = "";

    const selectedProducts = allProducts.filter(
        (product) => product.expiryDate === selectedCalendarDate
    );

    if (selectedProducts.length === 0) {
        container.innerHTML = `
            <p class="calendar-empty">No products expire on this date.</p>
        `;
        return;
    }

    selectedProducts.forEach((product) => {
        const result = getProductStatus(product.expiryDate);

        const item = document.createElement("div");
        item.className = "calendar-product-item";

        const name = document.createElement("strong");
        name.textContent = getProductIcon(product.category) + " " + product.name;

        const category = document.createElement("span");
        category.textContent = product.category;

        const status = document.createElement("span");
        status.className = "calendar-status";
        status.textContent = result.status;

        if (result.status === "Expired") {
            status.classList.add("expired");
        } else if (result.status === "Expiring Soon") {
            status.classList.add("warning");
        } else {
            status.classList.add("safe");
        }

        item.appendChild(name);
        item.appendChild(category);
        item.appendChild(status);

        container.appendChild(item);
    });
}

// ========================================
// PREVIOUS AND NEXT MONTH
// ========================================

const previousMonthBtn = document.getElementById("previousMonth");
const nextMonthBtn = document.getElementById("nextMonth");

if (previousMonthBtn) {
    previousMonthBtn.addEventListener("click", () => {
        calendarMonthDate.setMonth(calendarMonthDate.getMonth() - 1);
        renderExpiryCalendar();
    });
}

if (nextMonthBtn) {
    nextMonthBtn.addEventListener("click", () => {
        calendarMonthDate.setMonth(calendarMonthDate.getMonth() + 1);
        renderExpiryCalendar();
    });
}

// ========================================
// OPEN CALENDAR PAGE
// ========================================

const calendarBtn = document.getElementById("calendarBtn");

if (calendarBtn) {
    calendarBtn.addEventListener("click", () => {
        document.querySelectorAll(".nav-link").forEach((button) => {
            button.classList.remove("active");
        });

        calendarBtn.classList.add("active");

        const topbar = document.querySelector(".topbar");
        const stats = document.querySelector(".stats");
        const dashboardGrid = document.querySelector(".dashboard-grid");
        const recentProducts = document.querySelector(".recent-products");
        const analyticsSection = document.getElementById("analyticsSection");
        const calendarSection = document.getElementById("calendarSection");

        if (topbar) topbar.style.display = "none";
        if (stats) stats.style.display = "none";
        if (dashboardGrid) dashboardGrid.style.display = "none";
        if (recentProducts) recentProducts.style.display = "none";
        if (analyticsSection) analyticsSection.style.display = "none";

        if (calendarSection) {
            calendarSection.style.display = "block";
            renderExpiryCalendar();
            calendarSection.scrollIntoView({ behavior: "smooth" });
        }
    });
}

// ========================================
// LOGOUT BUTTON
// Add a button with id="logoutBtn" in index.html
// ========================================

const logoutBtn = document.getElementById("logoutBtn");

if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
        try {
            await signOut(auth);
            window.location.replace("login.html");
        } catch (error) {
            console.error("Logout error:", error);
            alert("Could not log out. Please try again.");
        }
    });
}

// ========================================
// AUTHENTICATION CHECK
// ========================================

onAuthStateChanged(auth, (user) => {
    if (!user) {
        window.location.replace("login.html");
        return;
    }

    loadProducts();
});
