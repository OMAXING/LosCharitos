const PRICE_LIST = [
  { name: "Vacio", price: 11200 },
  { name: "Chorizo", price: 6400 },
  { name: "Morcilla", price: 5200 },
  { name: "Mar del Plata", price: 8600 },
  { name: "Churrasquito de cerdo", price: 7900 },
  { name: "Asado", price: 9800 },
  { name: "Nalga", price: 11800 },
];

const STORAGE_KEY = "carniceria-los-charitos-sales";
const LEGACY_STORAGE_KEY = "carniceria-los-chiaritos-sales";

const state = {
  currentSale: [],
  sales: loadSales(),
  filteredCuts: [...PRICE_LIST],
  activeCutIndex: 0,
};

const elements = {
  todayDate: document.querySelector("#today-date"),
  saleDate: document.querySelector("#sale-date"),
  cutCombo: document.querySelector("#cut-combo"),
  cutInput: document.querySelector("#cut-input"),
  cutToggle: document.querySelector("#cut-toggle"),
  cutMenu: document.querySelector("#cut-menu"),
  priceInput: document.querySelector("#price-input"),
  quantityInput: document.querySelector("#quantity-input"),
  itemSubtotal: document.querySelector("#item-subtotal"),
  itemForm: document.querySelector("#item-form"),
  resetItemForm: document.querySelector("#reset-item-form"),
  saleLines: document.querySelector("#sale-lines"),
  saleTotal: document.querySelector("#sale-total"),
  paymentMethod: document.querySelector("#payment-method"),
  paymentOptions: document.querySelectorAll(".payment-option"),
  completeSale: document.querySelector("#complete-sale"),
  salesList: document.querySelector("#sales-list"),
  clearSales: document.querySelector("#clear-sales"),
  salesCount: document.querySelector("#sales-count"),
  salesTotal: document.querySelector("#sales-total"),
  navTabs: document.querySelectorAll(".nav-tab"),
  views: document.querySelectorAll(".view"),
  lineItemTemplate: document.querySelector("#line-item-template"),
  saleCardTemplate: document.querySelector("#sale-card-template"),
};

init();

function init() {
  const today = getTodayISO();
  elements.saleDate.value = today;
  elements.todayDate.textContent = formatDate(today);

  renderCutOptions();
  syncPriceWithCut();
  updateItemSubtotal();
  renderCurrentSale();
  renderSalesHistory();
  renderDashboard();
  bindEvents();
}

function bindEvents() {
  elements.cutInput.addEventListener("focus", openCutMenu);
  elements.cutInput.addEventListener("input", handleCutTyping);
  elements.cutInput.addEventListener("keydown", handleCutKeydown);
  elements.cutToggle.addEventListener("click", toggleCutMenu);

  elements.priceInput.addEventListener("input", updateItemSubtotal);
  elements.quantityInput.addEventListener("input", updateItemSubtotal);

  elements.itemForm.addEventListener("submit", (event) => {
    event.preventDefault();
    addItemToCurrentSale();
  });

  elements.resetItemForm.addEventListener("click", resetItemForm);

  elements.completeSale.addEventListener("click", completeCurrentSale);
  elements.clearSales.addEventListener("click", clearAllSales);

  elements.paymentOptions.forEach((button) => {
    button.addEventListener("click", () => setPaymentMethod(button.dataset.payment));
  });

  elements.navTabs.forEach((button) => {
    button.addEventListener("click", () => setActiveView(button.dataset.view));
  });

  document.addEventListener("click", handleDocumentClick);
}

function renderCutOptions() {
  elements.cutInput.value = PRICE_LIST[0].name;
  state.filteredCuts = [...PRICE_LIST];
  state.activeCutIndex = 0;
  renderCutMenu();
}

function syncPriceWithCut() {
  const selectedCut = findCutByName(elements.cutInput.value);

  if (!selectedCut) {
    return;
  }

  elements.cutInput.value = selectedCut.name;
  elements.priceInput.value = selectedCut.price;
}

function updateItemSubtotal() {
  const subtotal = getItemSubtotal();
  elements.itemSubtotal.textContent = formatCurrency(subtotal);
}

function getItemSubtotal() {
  const price = Number(elements.priceInput.value) || 0;
  const quantity = Number(elements.quantityInput.value) || 0;
  return price * quantity;
}

function addItemToCurrentSale() {
  const matchedCut = findCutByName(elements.cutInput.value);
  const cut = matchedCut?.name ?? elements.cutInput.value.trim();
  const price = Number(elements.priceInput.value);
  const quantity = Number(elements.quantityInput.value);

  if (!cut || price <= 0 || quantity <= 0) {
    return;
  }

  state.currentSale.push({
    id: crypto.randomUUID(),
    cut,
    price,
    quantity,
    subtotal: price * quantity,
  });

  renderCurrentSale();
  resetItemForm();
}

function resetItemForm() {
  elements.cutInput.value = PRICE_LIST[0].name;
  syncPriceWithCut();
  elements.quantityInput.value = 1;
  updateItemSubtotal();
  closeCutMenu();
}

function renderCurrentSale() {
  const total = state.currentSale.reduce((sum, item) => sum + item.subtotal, 0);
  elements.saleTotal.textContent = formatCurrency(total);

  if (!state.currentSale.length) {
    elements.saleLines.innerHTML =
      '<div class="line-item empty">Todavia no hay cortes cargados en esta venta.</div>';
    return;
  }

  const fragment = document.createDocumentFragment();

  state.currentSale.forEach((item) => {
    const node = elements.lineItemTemplate.content.cloneNode(true);
    node.querySelector(".line-cut").textContent = item.cut;
    node.querySelector(".line-meta").textContent =
      `${formatNumber(item.quantity)} kg x ${formatCurrency(item.price)}`;
    node.querySelector(".line-price").textContent = formatCurrency(item.subtotal);
    fragment.appendChild(node);
  });

  elements.saleLines.innerHTML = "";
  elements.saleLines.appendChild(fragment);
}

function completeCurrentSale() {
  if (!state.currentSale.length) {
    return;
  }

  const sale = {
    id: crypto.randomUUID(),
    date: elements.saleDate.value,
    paymentMethod: getSelectedPaymentMethod(),
    items: [...state.currentSale],
    total: state.currentSale.reduce((sum, item) => sum + item.subtotal, 0),
  };

  state.sales.unshift(sale);
  state.currentSale = [];
  saveSales();
  renderCurrentSale();
  renderSalesHistory();
  renderDashboard();
  elements.saleDate.value = getTodayISO();
  resetItemForm();
  setPaymentMethod("Efectivo");
  setActiveView("nueva-venta");
  elements.cutInput.focus();
}

function renderSalesHistory() {
  if (!state.sales.length) {
    elements.salesList.innerHTML =
      '<div class="line-item empty-state">No hay ventas registradas todavia en esta demo.</div>';
    return;
  }

  const fragment = document.createDocumentFragment();

  state.sales.forEach((sale) => {
    const card = elements.saleCardTemplate.content.cloneNode(true);
    card.querySelector(".history-date").textContent = formatDate(sale.date);
    card.querySelector(".history-total").textContent = formatCurrency(sale.total);
    card.querySelector(".history-payment").textContent = sale.paymentMethod;

    const itemsContainer = card.querySelector(".history-items");

    sale.items.forEach((item) => {
      const row = document.createElement("div");
      row.className = "history-item";
      row.innerHTML = `
        <div>
          <strong>${item.cut}</strong>
          <p class="line-meta">${formatNumber(item.quantity)} kg x ${formatCurrency(item.price)}</p>
        </div>
        <div class="line-price">${formatCurrency(item.subtotal)}</div>
      `;
      itemsContainer.appendChild(row);
    });

    fragment.appendChild(card);
  });

  elements.salesList.innerHTML = "";
  elements.salesList.appendChild(fragment);
}

function renderDashboard() {
  const count = state.sales.length;
  const total = state.sales.reduce((sum, sale) => sum + sale.total, 0);

  elements.salesCount.textContent = String(count);
  elements.salesTotal.textContent = formatCurrency(total);
}

function clearAllSales() {
  state.sales = [];
  state.currentSale = [];
  saveSales();
  renderCurrentSale();
  renderSalesHistory();
  renderDashboard();
  setActiveView("nueva-venta");
}

function setActiveView(viewName) {
  elements.navTabs.forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.view === viewName);
  });

  elements.views.forEach((view) => {
    view.classList.toggle("active", view.id === `view-${viewName}`);
  });
}

function setPaymentMethod(paymentName) {
  elements.paymentOptions.forEach((button) => {
    button.classList.toggle("active", button.dataset.payment === paymentName);
  });
}

function getSelectedPaymentMethod() {
  const activeButton = Array.from(elements.paymentOptions).find((button) =>
    button.classList.contains("active"),
  );

  return activeButton?.dataset.payment ?? "Efectivo";
}

function loadSales() {
  const raw =
    window.localStorage.getItem(STORAGE_KEY) ??
    window.localStorage.getItem(LEGACY_STORAGE_KEY);

  if (!raw) {
    return [];
  }

  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function saveSales() {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.sales));
}

function getTodayISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatCurrency(value) {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(value) {
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
}

function formatNumber(value) {
  return new Intl.NumberFormat("es-AR", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 1,
  }).format(value);
}

function handleCutTyping() {
  const query = elements.cutInput.value.trim().toLocaleLowerCase("es-AR");
  state.filteredCuts = PRICE_LIST.filter((cut) =>
    cut.name.toLocaleLowerCase("es-AR").includes(query),
  );
  state.activeCutIndex = 0;
  renderCutMenu();
  openCutMenu();

  const matchedCut = findCutByName(elements.cutInput.value);

  if (matchedCut) {
    elements.priceInput.value = matchedCut.price;
  }

  updateItemSubtotal();
}

function findCutByName(value) {
  const normalizedValue = value.trim().toLocaleLowerCase("es-AR");

  return PRICE_LIST.find(
    (cut) => cut.name.toLocaleLowerCase("es-AR") === normalizedValue,
  );
}

function renderCutMenu() {
  if (!state.filteredCuts.length) {
    elements.cutMenu.innerHTML = '<div class="combo-empty">No hay cortes con ese nombre.</div>';
    return;
  }

  elements.cutMenu.innerHTML = state.filteredCuts
    .map(
      (cut, index) => `
        <button class="combo-option${index === state.activeCutIndex ? " active" : ""}" type="button" data-cut="${cut.name}">
          ${cut.name}
        </button>
      `,
    )
    .join("");

  elements.cutMenu.querySelectorAll(".combo-option").forEach((button) => {
    button.addEventListener("click", () => selectCut(button.dataset.cut));
  });
}

function selectCut(cutName) {
  elements.cutInput.value = cutName;
  syncPriceWithCut();
  updateItemSubtotal();
  closeCutMenu();
  elements.quantityInput.focus();
  elements.quantityInput.select();
}

function openCutMenu() {
  elements.cutCombo.classList.add("open");
}

function closeCutMenu() {
  elements.cutCombo.classList.remove("open");
}

function toggleCutMenu() {
  if (elements.cutCombo.classList.contains("open")) {
    closeCutMenu();
    return;
  }

  state.filteredCuts = [...PRICE_LIST];
  state.activeCutIndex = 0;
  renderCutMenu();
  openCutMenu();
  elements.cutInput.focus();
}

function handleDocumentClick(event) {
  if (!elements.cutCombo.contains(event.target)) {
    closeCutMenu();
  }
}

function handleCutKeydown(event) {
  if (event.key === "Escape") {
    closeCutMenu();
    return;
  }

  if (!elements.cutCombo.classList.contains("open") && event.key === "ArrowDown") {
    event.preventDefault();
    openCutMenu();
    return;
  }

  if (!state.filteredCuts.length) {
    return;
  }

  if (event.key === "ArrowDown") {
    event.preventDefault();
    state.activeCutIndex = Math.min(state.activeCutIndex + 1, state.filteredCuts.length - 1);
    renderCutMenu();
  }

  if (event.key === "ArrowUp") {
    event.preventDefault();
    state.activeCutIndex = Math.max(state.activeCutIndex - 1, 0);
    renderCutMenu();
  }

  if (event.key === "Enter" && elements.cutCombo.classList.contains("open")) {
    event.preventDefault();
    selectCut(state.filteredCuts[state.activeCutIndex].name);
  }
}
