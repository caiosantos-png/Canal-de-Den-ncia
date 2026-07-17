/* ===================================================================
   admin.js
   Lógica do painel do RH: login, listagem das denúncias e
   atualização de status. Depende de config.js e supabase-js.
=================================================================== */

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const loginScreen = document.getElementById("login-screen");
const dashboard = document.getElementById("dashboard");

const loginForm = document.getElementById("login-form");
const emailInput = document.getElementById("email");
const senhaInput = document.getElementById("senha");
const loginBtn = document.getElementById("login-btn");
const loginError = document.getElementById("login-error");

const loggedUserEl = document.getElementById("logged-user");
const logoutBtn = document.getElementById("logout-btn");

const filterTabs = document.getElementById("filter-tabs");
const refreshBtn = document.getElementById("refresh-btn");
const loadingNote = document.getElementById("loading-note");
const emptyNote = document.getElementById("empty-note");
const reportList = document.getElementById("report-list");

let currentFilter = "todas";
let allReports = [];

const STATUS_LABELS = {
  recebida: "Recebida",
  em_analise: "Em análise",
  em_investigacao: "Em investigação",
  concluida: "Concluída",
};

// ---------- Sessão / autenticação ----------

async function checkSession() {
  const { data } = await supabaseClient.auth.getSession();
  if (data.session) {
    showDashboard(data.session.user);
  } else {
    showLogin();
  }
}

function showLogin() {
  loginScreen.hidden = false;
  dashboard.hidden = true;
}

function showDashboard(user) {
  loginScreen.hidden = true;
  dashboard.hidden = false;
  loggedUserEl.textContent = user.email;
  loadReports();
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginError.hidden = true;

  loginBtn.disabled = true;
  loginBtn.querySelector(".btn-label").textContent = "Entrando...";

  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email: emailInput.value.trim(),
    password: senhaInput.value,
  });

  loginBtn.disabled = false;
  loginBtn.querySelector(".btn-label").textContent = "Entrar";

  if (error) {
    loginError.textContent = "E-mail ou senha incorretos.";
    loginError.hidden = false;
    return;
  }

  senhaInput.value = "";
  showDashboard(data.user);
});

logoutBtn.addEventListener("click", async () => {
  await supabaseClient.auth.signOut();
  showLogin();
});

// ---------- Carregamento das denúncias ----------

async function loadReports() {
  loadingNote.hidden = false;
  emptyNote.hidden = true;
  reportList.innerHTML = "";

  const { data, error } = await supabaseClient
    .from("denuncias")
    .select("*")
    .order("created_at", { ascending: false });

  loadingNote.hidden = true;

  if (error) {
    console.error(error);
    loadingNote.hidden = false;
    loadingNote.textContent = "Não foi possível carregar as denúncias. Tente atualizar novamente.";
    return;
  }

  allReports = data;
  renderReports();
}

refreshBtn.addEventListener("click", loadReports);

filterTabs.addEventListener("click", (event) => {
  const btn = event.target.closest(".filter-tab");
  if (!btn) return;

  filterTabs.querySelectorAll(".filter-tab").forEach((t) => t.classList.remove("is-active"));
  btn.classList.add("is-active");
  currentFilter = btn.dataset.status;
  renderReports();
});

// ---------- Renderização ----------

function renderReports() {
  const filtered =
    currentFilter === "todas"
      ? allReports
      : allReports.filter((r) => r.status === currentFilter);

  reportList.innerHTML = "";

  if (filtered.length === 0) {
    emptyNote.hidden = false;
    return;
  }
  emptyNote.hidden = true;

  filtered.forEach((report) => {
    reportList.appendChild(buildReportCard(report));
  });
}

function buildReportCard(report) {
  const card = document.createElement("article");
  card.className = "report-card";

  const isAnonima = report.tipo === "anonima";
  const dataFormatada = new Date(report.created_at).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });

  const quem = isAnonima
    ? "Denúncia anônima"
    : `${escapeHtml(report.nome || "—")} · ${escapeHtml(report.email || "—")}`;

  card.innerHTML = `
    <div class="report-card-top">
      <div class="report-meta">
        <span class="report-protocol">${escapeHtml(report.protocolo)}</span>
        <span class="report-badge ${isAnonima ? "tipo-anonima" : "tipo-identificada"}">
          ${isAnonima ? "Anônima" : "Identificada"}
        </span>
        <span class="status-badge status-${report.status}">${STATUS_LABELS[report.status] || report.status}</span>
        <span class="report-date">${dataFormatada}</span>
      </div>
    </div>
    <p class="report-who">${quem}</p>
    <p class="report-occurrence">${escapeHtml(report.tipo_ocorrencia || "—")}</p>
    <p class="report-desc"></p>
    <div class="report-card-bottom">
      <button type="button" class="delete-btn">Excluir</button>
      <span class="status-saved-note">Status salvo</span>
      <select class="status-select">
        ${Object.entries(STATUS_LABELS)
          .map(
            ([value, label]) =>
              `<option value="${value}" ${report.status === value ? "selected" : ""}>${label}</option>`
          )
          .join("")}
      </select>
    </div>
  `;

  // Descrição via textContent para evitar qualquer injeção de HTML
  card.querySelector(".report-desc").textContent = report.descricao;

  const select = card.querySelector(".status-select");
  const savedNote = card.querySelector(".status-saved-note");
  const badge = card.querySelector(".status-badge");
  const deleteBtn = card.querySelector(".delete-btn");

  deleteBtn.addEventListener("click", async () => {
    const confirmado = confirm(
      `Excluir a denúncia ${report.protocolo} permanentemente? Essa ação não pode ser desfeita.`
    );
    if (!confirmado) return;

    deleteBtn.disabled = true;
    deleteBtn.textContent = "Excluindo...";

    const { error } = await supabaseClient.from("denuncias").delete().eq("id", report.id);

    if (error) {
      console.error(error);
      deleteBtn.disabled = false;
      deleteBtn.textContent = "Excluir";
      alert("Não foi possível excluir agora. Tente novamente.");
      return;
    }

    allReports = allReports.filter((r) => r.id !== report.id);
    card.remove();
    if (reportList.children.length === 0) {
      emptyNote.hidden = false;
    }
  });

  select.addEventListener("change", async () => {
    const novoStatus = select.value;
    select.disabled = true;

    const { error } = await supabaseClient
      .from("denuncias")
      .update({ status: novoStatus })
      .eq("id", report.id);

    select.disabled = false;

    if (error) {
      console.error(error);
      select.value = report.status;
      return;
    }

    report.status = novoStatus;
    badge.className = `status-badge status-${novoStatus}`;
    badge.textContent = STATUS_LABELS[novoStatus] || novoStatus;
    savedNote.classList.add("is-visible");
    setTimeout(() => savedNote.classList.remove("is-visible"), 1500);
  });

  return card;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// ---------- Início ----------

checkSession();