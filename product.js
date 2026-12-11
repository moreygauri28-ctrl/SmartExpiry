// ======================================================
// FIREBASE IMPORTS
// ======================================================

import {
    initializeApp
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js";


import {
    getFirestore,
    collection,
    getDocs,
    deleteDoc,
    doc
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js";



// ======================================================
// FIREBASE CONFIGURATION
// ======================================================

const firebaseConfig = {

    apiKey: "AIzaSyAEhZo966seRpe15F6qlKCtlO0w6-xTW7M",

    authDomain:
        "smartexpiry-1ae24.firebaseapp.com",

    projectId:
        "smartexpiry-1ae24",

    storageBucket:
        "smartexpiry-1ae24.firebasestorage.app",

    messagingSenderId:
        "1035471124550",

    appId:
        "1:1035471124550:web:837796e8904cbeb0beb247",

    measurementId:
        "G-NBDLLGPPLG"
};



// ======================================================
// INITIALIZE FIREBASE
// ======================================================

const app =
    initializeApp(firebaseConfig);


const db =
    getFirestore(app);



// ======================================================
// STORE PRODUCTS
// ======================================================

let allProducts = [];



// ======================================================
// GET TODAY'S DATE
// ======================================================

function getToday() {

    const today = new Date();

    today.setHours(0, 0, 0, 0);

    return today;

}



// ======================================================
// CALCULATE PRODUCT STATUS
// ======================================================

function getProductStatus(expiryDate) {

    const today =
        getToday();


    const expiry =
        new Date(expiryDate);


    expiry.setHours(0, 0, 0, 0);


    const difference =
        expiry - today;


    const daysRemaining =
        Math.ceil(
            difference /
            (1000 * 60 * 60 * 24)
        );


    if (daysRemaining < 0) {

        return {

            status: "Expired",

            daysRemaining: daysRemaining,

            statusClass: "expired-status"

        };

    }


    if (daysRemaining <= 7) {

        return {

            status: "Expiring Soon",

            daysRemaining: daysRemaining,

            statusClass: "warning-status"

        };

    }


    return {

        status: "Safe",

        daysRemaining: daysRemaining,

        statusClass: "safe-status"

    };

}



// ======================================================
// PRODUCT ICON
// ======================================================

function getProductIcon(category) {

    if (category === "Food") {

        return "🥛";

    }


    if (category === "Medicine") {

        return "💊";

    }


    if (category === "Cosmetics") {

        return "🧴";

    }


    if (category === "Household") {

        return "🧹";

    }


    return "📦";

}



// ======================================================
// FORMAT DATE
// ======================================================

function formatDate(dateString) {

    const date =
        new Date(dateString);


    return date.toLocaleDateString(
        "en-GB",
        {
            day: "2-digit",
            month: "short",
            year: "numeric"
        }
    );

}



// ======================================================
// LOAD PRODUCTS FROM FIRESTORE
// ======================================================

async function loadProducts() {

    const productsList =
        document.getElementById("productsList");


    try {

        const snapshot =
            await getDocs(
                collection(db, "products")
            );


        allProducts = [];


        snapshot.forEach(
            (documentSnapshot) => {

                const product =
                    documentSnapshot.data();


                const statusInfo =
                    getProductStatus(
                        product.expiryDate
                    );


                allProducts.push({

                    id:
                        documentSnapshot.id,

                    name:
                        product.name || "Unnamed Product",

                    category:
                        product.category || "Other",

                    expiryDate:
                        product.expiryDate,

                    status:
                        statusInfo.status,

                    daysRemaining:
                        statusInfo.daysRemaining,

                    statusClass:
                        statusInfo.statusClass

                });

            }
        );


        updateSummary();


        displayProducts(allProducts);

    }

    catch (error) {

        console.error(
            "Error loading products:",
            error
        );


        productsList.innerHTML = `

            <div class="empty">

                <div class="empty-icon">
                    ⚠️
                </div>

                <h3>
                    Could not load products
                </h3>

                <p>
                    Please check your Firebase connection.
                </p>

            </div>

        `;

    }

}



// ======================================================
// UPDATE SUMMARY COUNTS
// ======================================================

function updateSummary() {

    const total =
        allProducts.length;


    const expiringSoon =
        allProducts.filter(
            product =>
                product.status ===
                "Expiring Soon"
        ).length;


    const expired =
        allProducts.filter(
            product =>
                product.status ===
                "Expired"
        ).length;


    document.getElementById(
        "totalProducts"
    ).textContent = total;


    document.getElementById(
        "expiringSoon"
    ).textContent = expiringSoon;


    document.getElementById(
        "expiredProducts"
    ).textContent = expired;

}



// ======================================================
// DISPLAY PRODUCTS
// ======================================================

function displayProducts(products) {

    const productsList =
        document.getElementById(
            "productsList"
        );


    productsList.innerHTML = "";


    if (products.length === 0) {

        productsList.innerHTML = `

            <div class="empty">

                <div class="empty-icon">
                    📦
                </div>

                <h3>
                    No products found
                </h3>

                <p>
                    Add a product or change your search/filter.
                </p>

            </div>

        `;

        return;

    }



    products.forEach(
        product => {

            const row =
                document.createElement(
                    "div"
                );


            row.className =
                "product-row";


            const icon =
                getProductIcon(
                    product.category
                );


            let remainingText;


            if (
                product.status ===
                "Expired"
            ) {

                remainingText =
                    "Expired";

            }

            else if (
                product.daysRemaining === 0
            ) {

                remainingText =
                    "Expires today";

            }

            else {

                remainingText =
                    `${product.daysRemaining} day${
                        product.daysRemaining === 1
                        ? ""
                        : "s"
                    } left`;

            }



            row.innerHTML = `

                <div class="product-name">

                    <div class="product-icon">
                        ${icon}
                    </div>

                    <span>
                        ${escapeHTML(product.name)}
                    </span>

                </div>


                <div class="category">
                    ${escapeHTML(product.category)}
                </div>


                <div class="expiry-date">

                    ${formatDate(
                        product.expiryDate
                    )}

                    <br>

                    <small>
                        ${remainingText}
                    </small>

                </div>


                <div>

                    <span
                        class="status ${product.statusClass}"
                    >
                        ${product.status}
                    </span>

                </div>


                <div>

                    <button
                        class="delete-btn"
                        onclick="deleteProduct('${product.id}')"
                    >
                        Delete
                    </button>

                </div>

            `;


            productsList.appendChild(row);

        }
    );

}



// ======================================================
// SEARCH PRODUCTS
// ======================================================

function searchProducts() {

    const searchValue =
        document
            .getElementById("searchInput")
            .value
            .toLowerCase()
            .trim();


    const filterValue =
        document
            .getElementById("statusFilter")
            .value;


    let filteredProducts =
        allProducts.filter(
            product => {

                const matchesSearch =
                    product.name
                        .toLowerCase()
                        .includes(searchValue);


                const matchesFilter =
                    filterValue === "All" ||
                    product.status ===
                    filterValue;


                return (
                    matchesSearch &&
                    matchesFilter
                );

            }
        );


    displayProducts(
        filteredProducts
    );

}



// ======================================================
// DELETE PRODUCT
// ======================================================

async function deleteProduct(productId) {

    const product =
        allProducts.find(
            item =>
                item.id === productId
        );


    if (!product) {

        return;

    }


    const confirmDelete =
        confirm(
            `Are you sure you want to delete "${product.name}"?`
        );


    if (!confirmDelete) {

        return;

    }


    try {

        await deleteDoc(
            doc(
                db,
                "products",
                productId
            )
        );


        alert(
            "Product deleted successfully."
        );


        await loadProducts();

    }

    catch (error) {

        console.error(
            "Error deleting product:",
            error
        );


        alert(
            "Could not delete the product."
        );

    }

}



// ======================================================
// ESCAPE HTML
// ======================================================

function escapeHTML(value) {

    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");

}



// ======================================================
// GO TO DASHBOARD
// ======================================================

function goToDashboard() {

    window.location.href =
        "index.html";

}



// ======================================================
// SEARCH EVENT
// ======================================================

document
    .getElementById("searchInput")
    .addEventListener(
        "input",
        searchProducts
    );



// ======================================================
// FILTER EVENT
// ======================================================

document
    .getElementById("statusFilter")
    .addEventListener(
        "change",
        searchProducts
    );



// ======================================================
// MAKE DELETE AVAILABLE TO HTML
// ======================================================

window.deleteProduct =
    deleteProduct;


window.goToDashboard =
    goToDashboard;



// ======================================================
// START APPLICATION
// ======================================================

loadProducts();