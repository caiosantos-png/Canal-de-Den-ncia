/* ===================================================================
   script.js
   Lógica do formulário do Canal de Denúncia.
   Depende de config.js (credenciais) e da lib supabase-js carregada
   antes deste arquivo no index.html.
=================================================================== */

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const form = document.getElementById("report-form");
const tipoInputs = document.querySelectorAll('input[name="tipo"]');
const identifiedFields = document.getElementById("identified-fields");
const nomeInput = document.getElementById("nome");
const emailInput = document.getElementById("email");
const tipoOcorrenciaInput = document.getElementById("tipo-ocorrencia");
const descricaoInput = document.getElementById("descricao");
const submitBtn = document.getElementById("submit-btn");
const btnLabel = submitBtn.querySelector(".btn-label");
const errorMessage = document.getElementById("error-message");
const privacyNote = document.getElementById("privacy-note");

const tipoOcorrenciaCounter = document.getElementById("tipo-ocorrencia-counter");
const descricaoCounter = document.getElementById("descricao-counter");

const successPanel = document.getElementById("success-panel");
const protocolCodeEl = document.getElementById("protocol-code");
const newReportBtn = document.getElementById("new-report-btn");

// ---------- Alterna campos de identificação conforme o tipo escolhido ----------

function updateModeUI() {
  const tipo = document.querySelector('input[name="tipo"]:checked').value;
  const isIdentificada = tipo === "identificada";

  identifiedFields.hidden = !isIdentificada;
  nomeInput.required = isIdentificada;
  emailInput.required = isIdentificada;

  privacyNote.textContent = isIdentificada
    ? "🔒 Seus dados ficam visíveis apenas para os responsáveis autorizados pela apuração."
    : "🔒 Na denúncia anônima, nenhum dado de identificação é registrado ou armazenado.";
}

tipoInputs.forEach((input) => input.addEventListener("change", updateModeUI));
updateModeUI();

// ---------- Contadores de caracteres ----------

function setupCounter(input, counterEl, limit) {
  function update() {
    const len = input.value.length;
    counterEl.textContent = `${len}/${limit}`;
    counterEl.classList.toggle("is-near-limit", len >= limit * 0.9);
  }
  input.addEventListener("input", update);
  update();
}

setupCounter(tipoOcorrenciaInput, tipoOcorrenciaCounter, 50);
setupCounter(descricaoInput, descricaoCounter, 4000);

// ---------- Utilitários ----------

function showError(message) {
  errorMessage.textContent = message;
  errorMessage.hidden = false;
}

function clearError() {
  errorMessage.hidden = true;
  errorMessage.textContent = "";
}

function setLoading(isLoading) {
  submitBtn.disabled = isLoading;
  btnLabel.textContent = isLoading ? "Enviando..." : "Enviar denúncia";
}

// Gera um código de protocolo curto e legível, ex: DN-7F3K9A2Q
function gerarProtocolo() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem O/0/I/1 para evitar confusão
  let codigo = "";
  for (let i = 0; i < 8; i++) {
    codigo += chars[Math.floor(Math.random() * chars.length)];
  }
  return `DN-${codigo}`;
}

// ---------- Envio ----------

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearError();

  const tipo = document.querySelector('input[name="tipo"]:checked').value;
  const tipoOcorrencia = tipoOcorrenciaInput.value.trim();
  const descricao = descricaoInput.value.trim();
  const nome = nomeInput.value.trim();
  const email = emailInput.value.trim();

  if (!tipoOcorrencia) {
    showError("Informe o tipo da ocorrência.");
    return;
  }

  if (descricao.length < 20) {
    showError("Descreva a denúncia com um pouco mais de detalhes (mínimo de 20 caracteres).");
    return;
  }

  if (tipo === "identificada" && (!nome || !email)) {
    showError("Para denúncia identificada, preencha seu nome e o e-mail.");
    return;
  }

  if (tipo === "identificada" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showError("Informe um e-mail válido.");
    return;
  }

  const protocolo = gerarProtocolo();

  const payload = {
    protocolo,
    tipo,
    tipo_ocorrencia: tipoOcorrencia,
    descricao,
    nome: tipo === "identificada" ? nome : null,
    email: tipo === "identificada" ? email : null,
  };

  setLoading(true);

  const { error } = await supabaseClient.from("denuncias").insert([payload]);

  setLoading(false);

  if (error) {
    console.error(error);
    showError("Não foi possível enviar a denúncia agora. Tente novamente em instantes.");
    return;
  }

  protocolCodeEl.textContent = protocolo;
  form.hidden = true;
  successPanel.hidden = false;
});

// ---------- Nova denúncia ----------

newReportBtn.addEventListener("click", () => {
  form.reset();
  updateModeUI();
  clearError();
  setupCounter(tipoOcorrenciaInput, tipoOcorrenciaCounter, 50);
  setupCounter(descricaoInput, descricaoCounter, 4000);
  form.hidden = false;
  successPanel.hidden = true;
});