/* ===================================================================
   status.js
   Consulta pública de uma denúncia pelo código de protocolo.
   Usa a função consultar_denuncia (RPC) criada no Supabase, que só
   retorna dados quando o protocolo bate exatamente — assim ninguém
   consegue listar ou "adivinhar" denúncias de outras pessoas.
=================================================================== */

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const consultaForm = document.getElementById("consulta-form");
const protocoloInput = document.getElementById("protocolo");
const consultaBtn = document.getElementById("consulta-btn");
const consultaError = document.getElementById("consulta-error");

const resultadoPanel = document.getElementById("resultado-panel");
const resultadoStatus = document.getElementById("resultado-status");
const resultadoData = document.getElementById("resultado-data");
const resultadoProtocolo = document.getElementById("resultado-protocolo");
const resultadoTipo = document.getElementById("resultado-tipo");
const resultadoDescricao = document.getElementById("resultado-descricao");
const novaConsultaBtn = document.getElementById("nova-consulta-btn");

const STATUS_LABELS = {
  recebida: "Recebida",
  em_analise: "Em análise",
  em_investigacao: "Em investigação",
  concluida: "Concluída",
};

consultaForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  consultaError.hidden = true;

  const protocolo = protocoloInput.value.trim().toUpperCase();
  if (!protocolo) return;

  consultaBtn.disabled = true;
  consultaBtn.querySelector(".btn-label").textContent = "Consultando...";

  const { data, error } = await supabaseClient.rpc("consultar_denuncia", {
    protocolo_busca: protocolo,
  });

  consultaBtn.disabled = false;
  consultaBtn.querySelector(".btn-label").textContent = "Consultar";

  if (error) {
    console.error(error);
    consultaError.textContent = "Não foi possível consultar agora. Tente novamente em instantes.";
    consultaError.hidden = false;
    return;
  }

  const denuncia = Array.isArray(data) ? data[0] : data;

  if (!denuncia) {
    consultaError.textContent = "Protocolo não encontrado. Confira o código e tente novamente.";
    consultaError.hidden = false;
    return;
  }

  renderResultado(denuncia);
});

function renderResultado(denuncia) {
  const statusKey = denuncia.status || "recebida";
  resultadoStatus.textContent = STATUS_LABELS[statusKey] || statusKey;
  resultadoStatus.className = `status-badge status-${statusKey}`;

  resultadoData.textContent = new Date(denuncia.created_at).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });

  resultadoProtocolo.textContent = denuncia.protocolo;
  resultadoTipo.textContent = denuncia.tipo_ocorrencia || "—";
  resultadoDescricao.textContent = denuncia.descricao;

  consultaForm.hidden = true;
  resultadoPanel.hidden = false;
}

novaConsultaBtn.addEventListener("click", () => {
  consultaForm.reset();
  consultaForm.hidden = false;
  resultadoPanel.hidden = true;
});