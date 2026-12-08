
/* =========================================================
   TRIPSPLIT
   Expense Management + Smart Settlement + UPI QR Payments
========================================================= */


/* =========================================================
   1. CONFIGURATION
========================================================= */

const MEMBERS = ["Aman", "Riya", "Karan", "Neha"];

const EXPENSE_STORAGE_KEY = "tripsplit_expenses_v2";
const UPI_STORAGE_KEY = "tripsplit_member_upi_v1";

const CURRENCY = "INR";


/* =========================================================
   2. APPLICATION DATA
========================================================= */

let expenses = loadExpenses();

let memberUPI = loadUPIDetails();


/* =========================================================
   3. GENERAL HELPER FUNCTIONS
========================================================= */

// Convert rupees into integer paise.
// Using paise avoids most floating-point money errors.

function toPaise(amount) {
    return Math.round(Number(amount) * 100);
}


// Convert paise into formatted Indian currency.

function formatMoney(amountInPaise) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: CURRENCY,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(amountInPaise / 100);
}


// Generate a unique expense ID.

function generateID() {
    return Date.now().toString(36) +
        Math.random().toString(36).substring(2, 9);
}


// Create an HTML element safely.

function createElement(tag, className = "", text = "") {
    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== "") {
        element.textContent = text;
    }

    return element;
}


// Get today's date in YYYY-MM-DD format.

function getToday() {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


// Format a date for display.

function formatDate(dateString) {
    if (!dateString) {
        return "";
    }

    const date = new Date(dateString + "T00:00:00");

    if (Number.isNaN(date.getTime())) {
        return dateString;
    }

    return date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}


/* =========================================================
   4. LOCAL STORAGE: EXPENSES
========================================================= */

function loadExpenses() {
    try {
        const savedData = localStorage.getItem(EXPENSE_STORAGE_KEY);

        if (!savedData) {
            return [];
        }

        const parsedData = JSON.parse(savedData);

        if (!Array.isArray(parsedData)) {
            return [];
        }

        return parsedData
            .filter(expense =>
                expense &&
                typeof expense === "object" &&
                Number.isInteger(Number(expense.amount)) &&
                Number(expense.amount) > 0 &&
                MEMBERS.includes(expense.payer) &&
                Array.isArray(expense.participants) &&
                expense.participants.length > 0
            )
            .map(expense => ({
                id: String(expense.id || generateID()),
                title: String(expense.title || "Untitled expense"),
                amount: Number(expense.amount),
                date: String(expense.date || getToday()),
                category: String(expense.category || "Other"),
                payer: expense.payer,
                participants: expense.participants.filter(
                    member => MEMBERS.includes(member)
                )
            }))
            .filter(expense => expense.participants.length > 0);

    } catch (error) {
        console.error("Could not load expenses:", error);
        return [];
    }
}


function saveExpenses() {
    localStorage.setItem(
        EXPENSE_STORAGE_KEY,
        JSON.stringify(expenses)
    );
}


/* =========================================================
   5. LOCAL STORAGE: UPI DETAILS
========================================================= */

function loadUPIDetails() {
    try {
        const savedData = localStorage.getItem(UPI_STORAGE_KEY);

        if (!savedData) {
            return {};
        }

        const parsedData = JSON.parse(savedData);

        if (
            !parsedData ||
            typeof parsedData !== "object" ||
            Array.isArray(parsedData)
        ) {
            return {};
        }

        const result = {};

        MEMBERS.forEach(member => {
            const value = parsedData[member];

            if (typeof value === "string") {
                result[member] = value.trim();
            }
        });

        return result;

    } catch (error) {
        console.error("Could not load UPI details:", error);
        return {};
    }
}


function saveUPIDetails() {
    localStorage.setItem(
        UPI_STORAGE_KEY,
        JSON.stringify(memberUPI)
    );
}


// Basic UPI ID format validation.
// This checks format, not whether an ID actually exists.

function isValidUPIID(upiID) {
    const pattern = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9._-]{2,64}$/;

    return pattern.test(upiID);
}


/* =========================================================
   6. UPI SETTINGS FORM
========================================================= */

function initializeUPISettings() {
    const upiForm = document.getElementById("upiForm");

    if (!upiForm) {
        console.error("UPI form not found.");
        return;
    }

    // Load previously saved UPI IDs into the form.

    MEMBERS.forEach(member => {
        const input = document.getElementById(`upi-${member}`);

        if (input) {
            input.value = memberUPI[member] || "";
        }
    });


    upiForm.addEventListener("submit", function(event) {
        event.preventDefault();

        const newUPI = {};
        const message = document.getElementById("upiMessage");

        // Validate all non-empty UPI IDs before saving.

        for (const member of MEMBERS) {
            const input = document.getElementById(`upi-${member}`);

            if (!input) {
                continue;
            }

            const value = input.value.trim();

            if (value !== "" && !isValidUPIID(value)) {
                if (message) {
                    message.textContent =
                        `Please enter a valid UPI ID for ${member}.`;

                    message.style.color = "#ff7777";
                }

                input.focus();
                return;
            }

            newUPI[member] = value;
        }

        memberUPI = newUPI;

        saveUPIDetails();

        if (message) {
            message.textContent = "UPI details saved successfully.";

            message.style.color = "#7ee2a8";
        }

        // Rebuild cards using the newly saved UPI IDs.

        renderSettlement();
    });
}


/* =========================================================
   7. PARTICIPANT SELECTION
========================================================= */

function getSelectedParticipants() {
    const participantContainer =
        document.getElementById("participants");

    if (!participantContainer) {
        return [];
    }

    return Array.from(
        participantContainer.querySelectorAll(
            'input[type="checkbox"]:checked'
        )
    )
        .map(input => input.value)
        .filter(member => MEMBERS.includes(member));
}


/* =========================================================
   8. ADD NEW EXPENSE
========================================================= */

function initializeExpenseForm() {
    const expenseForm = document.getElementById("expenseForm");

    if (!expenseForm) {
        console.error("Expense form not found.");
        return;
    }

    const dateInput = document.getElementById("date");

    if (dateInput && !dateInput.value) {
        dateInput.value = getToday();
    }

    expenseForm.addEventListener("submit", function(event) {
        event.preventDefault();

        const title = document.getElementById("title").value.trim();

        const amountValue =
            document.getElementById("amount").value;

        const date = document.getElementById("date").value;

        const category =
            document.getElementById("category").value;

        const payer =
            document.getElementById("payer").value;

        const amount = toPaise(amountValue);

        const participants = getSelectedParticipants();


        // Validate expense details.

        if (!title) {
            alert("Please enter an expense description.");
            return;
        }

        if (!Number.isFinite(amount) || amount <= 0) {
            alert("Please enter a valid expense amount.");
            return;
        }

        if (!date) {
            alert("Please select an expense date.");
            return;
        }

        if (!MEMBERS.includes(payer)) {
            alert("Please select a valid payer.");
            return;
        }

        if (participants.length === 0) {
            alert("Select at least one participant.");
            return;
        }


        // Create a new expense object.

        const newExpense = {
            id: generateID(),
            title: title,
            amount: amount,
            date: date,
            category: category || "Other",
            payer: payer,
            participants: participants
        };


        // Store the expense.

        expenses.push(newExpense);

        saveExpenses();


        // Reset the form.

        expenseForm.reset();

        if (dateInput) {
            dateInput.value = getToday();
        }

        // Re-render the entire dashboard.

        renderDashboard();
    });
}


/* =========================================================
   9. DELETE EXPENSE
========================================================= */

function initializeDeleteExpense() {
    const expenseList = document.getElementById("expenseList");

    if (!expenseList) {
        return;
    }

    expenseList.addEventListener("click", function(event) {
        const deleteButton = event.target.closest(".delete-btn");

        if (!deleteButton) {
            return;
        }

        const expenseID = deleteButton.dataset.id;

        const confirmed = confirm(
            "Are you sure you want to delete this expense?"
        );

        if (!confirmed) {
            return;
        }

        expenses = expenses.filter(
            expense => expense.id !== expenseID
        );

        saveExpenses();

        renderDashboard();
    });
}


/* =========================================================
   10. CALCULATE TOTAL EXPENSES
========================================================= */

function calculateTotalExpenses() {
    return expenses.reduce(
        (total, expense) => total + expense.amount,
        0
    );
}


/* =========================================================
   11. CALCULATE MEMBER BALANCES
========================================================= */

// Positive balance = member should receive money.
// Negative balance = member needs to pay money.
// Zero balance = member is settled.

function calculateBalances() {
    const balances = {};

    MEMBERS.forEach(member => {
        balances[member] = 0;
    });


    expenses.forEach(expense => {
        const participants = expense.participants;

        if (!participants || participants.length === 0) {
            return;
        }

        const amount = expense.amount;

        const share = Math.floor(amount / participants.length);

        const remainder = amount % participants.length;


        // The person who paid receives credit for the full amount.

        balances[expense.payer] += amount;


        // Each participant owes their share.

        participants.forEach((member, index) => {
            const individualShare =
                share + (index < remainder ? 1 : 0);

            balances[member] -= individualShare;
        });
    });


    return balances;
}


/* =========================================================
   12. SMART SETTLEMENT CALCULATION
========================================================= */

// Match debtors with creditors.
// All calculations are performed in integer paise.

function calculateSettlement() {
    const balances = calculateBalances();

    const debtors = [];
    const creditors = [];

    MEMBERS.forEach(member => {
        const balance = balances[member];

        if (balance < 0) {
            debtors.push({
                name: member,
                amount: -balance
            });
        } else if (balance > 0) {
            creditors.push({
                name: member,
                amount: balance
            });
        }
    });


    // Process larger balances first.

    debtors.sort((a, b) => b.amount - a.amount);
    creditors.sort((a, b) => b.amount - a.amount);


    const settlements = [];

    let debtorIndex = 0;
    let creditorIndex = 0;


    while (
        debtorIndex < debtors.length &&
        creditorIndex < creditors.length
    ) {
        const debtor = debtors[debtorIndex];
        const creditor = creditors[creditorIndex];

        const payment = Math.min(
            debtor.amount,
            creditor.amount
        );


        if (payment > 0) {
            settlements.push({
                from: debtor.name,
                to: creditor.name,
                amount: payment
            });
        }


        debtor.amount -= payment;
        creditor.amount -= payment;


        if (debtor.amount === 0) {
            debtorIndex++;
        }

        if (creditor.amount === 0) {
            creditorIndex++;
        }
    }


    return settlements;
}


/* =========================================================
   13. RENDER RECENT EXPENSES
========================================================= */

function renderExpenses() {
    const expenseList = document.getElementById("expenseList");

    if (!expenseList) {
        return;
    }

    expenseList.replaceChildren();


    if (expenses.length === 0) {
        expenseList.appendChild(
            createElement(
                "p",
                "empty-message",
                "No expenses added yet."
            )
        );

        return;
    }


    const sortedExpenses = [...expenses].sort(
        (a, b) => b.date.localeCompare(a.date)
    );


    sortedExpenses.forEach(expense => {
        const item = createElement("div", "expense-item");

        const details = createElement(
            "div",
            "expense-details"
        );

        const title = createElement(
            "h3",
            "",
            expense.title
        );

        const description = createElement(
            "p",
            "",
            `${expense.category} • Paid by ${expense.payer}`
        );

        const date = createElement(
            "p",
            "",
            formatDate(expense.date)
        );

        const participants = createElement(
            "p",
            "",
            `Split among: ${expense.participants.join(", ")}`
        );

        details.append(
            title,
            description,
            date,
            participants
        );


        const actions = createElement(
            "div",
            "expense-actions"
        );

        const amount = createElement(
            "span",
            "expense-amount",
            formatMoney(expense.amount)
        );

        const deleteButton = createElement(
            "button",
            "delete-btn",
            "Delete"
        );

        deleteButton.type = "button";
        deleteButton.dataset.id = expense.id;
        deleteButton.setAttribute(
            "aria-label",
            `Delete ${expense.title}`
        );

        actions.append(amount, deleteButton);

        item.append(details, actions);

        expenseList.appendChild(item);
    });
}


/* =========================================================
   14. RENDER MEMBER BALANCES
========================================================= */

function renderBalances() {
    const balanceList = document.getElementById("balanceList");

    if (!balanceList) {
        return;
    }

    balanceList.replaceChildren();

    const balances = calculateBalances();


    MEMBERS.forEach(member => {
        const balance = balances[member];

        const item = createElement(
            "div",
            "balance-item"
        );

        const name = createElement(
            "h3",
            "",
            member
        );

        let status;
        let balanceClass;

        if (balance > 0) {
            status = "Gets back";
            balanceClass = "positive";
        } else if (balance < 0) {
            status = "Owes";
            balanceClass = "negative";
        } else {
            status = "Settled";
            balanceClass = "neutral";
        }

        const details = createElement(
            "div",
            balanceClass
        );

        const statusText = createElement(
            "p",
            "",
            status
        );

        const amountText = createElement(
            "h3",
            "",
            formatMoney(Math.abs(balance))
        );

        details.append(statusText, amountText);

        item.append(name, details);

        balanceList.appendChild(item);
    });
}


/* =========================================================
   15. GENERATE UPI PAYMENT URI
========================================================= */

// UPI URI format:
// upi://pay?pa=receiver@bank&pn=Name&am=100&cu=INR&tn=TripSplit

function generateUPIPaymentURI(receiver, amountRupees, note) {
    const receiverUPI = memberUPI[receiver];

    if (!receiverUPI || !isValidUPIID(receiverUPI)) {
        return null;
    }

    if (
        !Number.isFinite(amountRupees) ||
        amountRupees <= 0
    ) {
        return null;
    }


    const paymentDetails = new URLSearchParams({
        pa: receiverUPI,
        pn: receiver,
        am: amountRupees.toFixed(2),
        cu: CURRENCY,
        tn: note
    });

    return `upi://pay?${paymentDetails.toString()}`;
}


/* =========================================================
   16. GENERATE UPI QR CODE
========================================================= */

function generateUPIQRCode(container, paymentURI) {
    if (!container || !paymentURI) {
        return false;
    }

    container.replaceChildren();


    if (typeof QRCode === "undefined") {
        container.appendChild(
            createElement(
                "p",
                "upi-payment-note",
                "QR library could not load. Check your internet connection and refresh."
            )
        );

        console.error("QRCode library is unavailable.");

        return false;
    }


    try {
        new QRCode(container, {
            text: paymentURI,
            width: 180,
            height: 180,
            colorDark: "#10251d",
            colorLight: "#ffffff",
            correctLevel: QRCode.CorrectLevel.M
        });

        return true;

    } catch (error) {
        console.error("QR generation failed:", error);

        container.appendChild(
            createElement(
                "p",
                "upi-payment-note",
                "Unable to generate this QR code."
            )
        );

        return false;
    }
}


/* =========================================================
   17. CREATE INDIVIDUAL PAYMENT CARD
========================================================= */

function createPaymentCard(transaction, index) {
    const card = createElement(
        "div",
        "upi-payment-card"
    );

    const heading = createElement(
        "h3",
        "",
        `Payment ${index + 1}`
    );


    // Payment route.

    const route = createElement(
        "p",
        "settlement-route",
        `${transaction.from} → ${transaction.to}`
    );


    // Payment amount.

    const amount = createElement(
        "h2",
        "upi-payment-amount",
        formatMoney(transaction.amount)
    );


    // QR code container.

    const qrContainer = createElement(
        "div",
        "upi-qr-container"
    );


    // Recipient information.

    const recipient = createElement(
        "p",
        "upi-payment-note",
        `Pay to: ${transaction.to}`
    );

    const receiverUPI = memberUPI[transaction.to];

    const upiText = createElement(
        "p",
        "upi-payment-note",
        receiverUPI
            ? `UPI ID: ${receiverUPI}`
            : "UPI ID not configured for this member."
    );


    // Generate exact payment amount in rupees.

    const amountRupees = transaction.amount / 100;

    const paymentURI = generateUPIPaymentURI(
        transaction.to,
        amountRupees,
        `TripSplit: ${transaction.from} to ${transaction.to}`
    );


    // Generate QR code when the recipient UPI ID is valid.

    if (paymentURI) {
        generateUPIQRCode(qrContainer, paymentURI);
    } else {
        qrContainer.appendChild(
            createElement(
                "p",
                "upi-payment-note",
                "Save a valid recipient UPI ID to generate the QR code."
            )
        );
    }


    // UPI application payment link.

    if (paymentURI) {
        const payButton = createElement(
            "a",
            "upi-pay-button",
            "Pay with UPI"
        );

        payButton.href = paymentURI;
        payButton.setAttribute(
            "aria-label",
            `Pay ${formatMoney(transaction.amount)} to ${transaction.to}`
        );

        card.append(
            heading,
            route,
            amount,
            recipient,
            upiText,
            qrContainer,
            payButton
        );

    } else {
        const disabledMessage = createElement(
            "p",
            "upi-payment-note",
            "Payment link unavailable until the recipient's UPI ID is saved."
        );

        card.append(
            heading,
            route,
            amount,
            recipient,
            upiText,
            qrContainer,
            disabledMessage
        );
    }


    const securityNote = createElement(
        "p",
        "upi-payment-note",
        "Verify the recipient and amount in your UPI app before confirming payment."
    );

    card.appendChild(securityNote);

    return card;
}


/* =========================================================
   18. RENDER PAYMENT CARDS
========================================================= */

function renderPaymentCards(settlements) {
    const paymentCards = document.getElementById("paymentCards");

    if (!paymentCards) {
        return;
    }

    paymentCards.replaceChildren();


    if (settlements.length === 0) {
        paymentCards.appendChild(
            createElement(
                "p",
                "empty-message",
                "No payments are currently required. Everyone is settled."
            )
        );

        return;
    }


    settlements.forEach((transaction, index) => {
        const card = createPaymentCard(
            transaction,
            index
        );

        paymentCards.appendChild(card);
    });
}


/* =========================================================
   19. RENDER SMART SETTLEMENT
========================================================= */

function renderSettlement() {
    const settlementList =
        document.getElementById("settlementList");

    const settlementTotal =
        document.getElementById("settlementTotal");


    if (!settlementList) {
        return;
    }

    settlementList.replaceChildren();


    const settlements = calculateSettlement();


    if (settlements.length === 0) {
        settlementList.appendChild(
            createElement(
                "p",
                "settlement-empty",
                "No settlements required. Everyone is balanced."
            )
        );

        if (settlementTotal) {
            settlementTotal.textContent = formatMoney(0);
        }

        renderPaymentCards([]);

        return;
    }


    let totalSettlement = 0;


    settlements.forEach(transaction => {
        totalSettlement += transaction.amount;

        const item = createElement(
            "div",
            "settlement-item"
        );

        const route = createElement(
            "div",
            "settlement-route"
        );

        const from = createElement(
            "span",
            "settlement-person",
            transaction.from
        );

        const arrow = createElement(
            "span",
            "settlement-arrow",
            "→"
        );

        const to = createElement(
            "span",
            "settlement-person",
            transaction.to
        );

        route.append(from, arrow, to);


        const amount = createElement(
            "span",
            "settlement-amount",
            formatMoney(transaction.amount)
        );

        item.append(route, amount);

        settlementList.appendChild(item);
    });


    if (settlementTotal) {
        settlementTotal.textContent =
            formatMoney(totalSettlement);
    }


    // Generate a matching payment card for each settlement.

    renderPaymentCards(settlements);
}


/* =========================================================
   20. RENDER DASHBOARD STATISTICS
========================================================= */

function renderStatistics() {
    const totalExpense =
        document.getElementById("totalExpense");

    const memberCount =
        document.getElementById("memberCount");

    const expenseCount =
        document.getElementById("expenseCount");


    if (totalExpense) {
        totalExpense.textContent =
            formatMoney(calculateTotalExpenses());
    }

    if (memberCount) {
        memberCount.textContent = MEMBERS.length;
    }

    if (expenseCount) {
        expenseCount.textContent = expenses.length;
    }
}


/* =========================================================
   21. RENDER ENTIRE DASHBOARD
========================================================= */

function renderDashboard() {
    renderStatistics();

    renderExpenses();

    renderBalances();

    renderSettlement();
}


/* =========================================================
   22. INITIALIZE APPLICATION
========================================================= */

function initializeApp() {
    initializeUPISettings();

    initializeExpenseForm();

    initializeDeleteExpense();

    renderDashboard();

    console.log("TripSplit initialized successfully.");
}


/* =========================================================
   23. START APPLICATION
========================================================= */

document.addEventListener(
    "DOMContentLoaded",
    initializeApp
);
