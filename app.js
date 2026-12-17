import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  addDoc,
  collection,
  query,
  where,
  onSnapshot,
  getDocs,
  updateDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

const APP_VERSION = "v14.4.0-20261217";
const APP_CACHE_PREFIX = "visitas-acs-";
console.info(`Sistema Controle ACS carregado: ${APP_VERSION}`);

// 1) COLE AQUI A CONFIGURAÇÃO DO SEU FIREBASE
// Firebase Console > Configurações do projeto > Seus apps > SDK setup and configuration > Config
const firebaseConfig = {
  apiKey: "AIzaSyCgOCnS3d-LjH_GwLUVCeXAwhs3vuwyqh4",
  authDomain: "gestaoacs-f4bdd.firebaseapp.com",
  projectId: "gestaoacs-f4bdd",
  storageBucket: "gestaoacs-f4bdd.firebasestorage.app",
  messagingSenderId: "382740288045",
  appId: "1:382740288045:web:3c0579e6bccc5fcb165ea4",
  measurementId: "G-S9J1TSZKL2"
};

// 2) COLOQUE AQUI O E-MAIL QUE SERÁ ADMIN DO SISTEMA
// Use o mesmo e-mail no arquivo firebase-rules.txt
const ADMIN_EMAILS = ["carmoeliel99@gmail.com"];

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const meses = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

let currentUser = null;
let currentProfile = null;
let acsCache = [];
let selectedAcs = null;
let unsubscribeAcs = null;
let unsubscribeVisitReminders = null;
let reminderVisits = [];
let reminderAcsLoaded = false;
let reminderVisitsLoaded = false;
let reminderError = "";
let adminReportData = [];
let reportsRawData = [];
let reportsRenderedRows = [];
let reportSelection = []; // pares únicos de ACS + competência (ano/mês)
let reportsDataReady = false;
let activeScreen = "enfermeira";
let activeLaunchMonth = new Date().getMonth()+1;
let showAllLaunchMonths = false;

const $ = (id) => document.getElementById(id);

const els = {
  loading: $("loading"),
  authArea: $("auth-area"),
  appArea: $("app-area"),
  loginBox: $("login-box"),
  registerBox: $("register-box"),
  authMessage: $("auth-message"),
  userInfo: $("user-info"),
  postoName: $("posto-name"),
  totalAcs: $("total-acs"),
  totalCurrentMonth: $("total-current-month"),
  avgCurrentCoverage: $("avg-current-coverage"),
  acsList: $("acs-list"),
  searchAcs: $("search-acs"),
  visitasCard: $("visitas-card"),
  selectedAcsTitle: $("selected-acs-title"),
  selectedAcsSubtitle: $("selected-acs-subtitle"),
  yearSelect: $("year-select"),
  monthsGrid: $("months-grid"),
  visitsMessage: $("visits-message"),
  acsMessage: $("acs-message"),
  adminName: $("admin-name"),
  adminEmail: $("admin-email"),
  adminPosto: $("admin-posto"),
  adminMessage: $("admin-message"),
  adminList: $("admin-list"),
  tabEnfermeira: $("tab-enfermeira"),
  tabAcs: $("tab-acs"),
  tabLancamentos: $("tab-lancamentos"),
  tabGestao: $("tab-gestao"),
  acsPanel: $("acs-panel"),
  lancamentosPanel: $("lancamentos-panel"),
  gestaoPanel: $("gestao-panel"),
  launchAcsSelect: $("launch-acs-select"),
  tabAdmin: $("tab-admin"),
  tabRelatorios: $("tab-relatorios"),
  enfermeiraPanel: $("enfermeira-panel"),
  relatoriosPanel: $("relatorios-panel"),
  adminPanel: $("admin-panel"),
  adminYearSelect: $("admin-year-select"),
  adminMonthSelect: $("admin-month-select"),
  adminSearch: $("admin-search"),
  adminReportBody: $("admin-report-body"),
  adminTotalPostos: $("admin-total-postos"),
  adminTotalEnfermeiras: $("admin-total-enfermeiras"),
  adminTotalAcs: $("admin-total-acs"),
  adminTotalVisitas: $("admin-total-visitas"),
  reportType: $("report-type"),
  reportYearSelect: $("report-year-select"),
  reportStartMonth: $("report-start-month"),
  reportEndMonth: $("report-end-month"),
  reportAcsSelect: $("report-acs-select"),
  reportSearch: $("report-search"),
  reportMessage: $("report-message"),
  reportHelp: $("report-help"),
  reportPreview: $("report-preview"),
  reportStartLabel: $("report-start-label"),
  reportAcsHint: $("report-acs-hint"),
  reportTitle: $("report-title"),
  reportSubtitle: $("report-subtitle"),
  reportTableBody: $("report-table-body"),
  reportTotalVisits: $("report-total-visits"),
  reportTotalCitizens: $("report-total-citizens"),
  reportCoverage: $("report-coverage"),
  reportTotalAcs: $("report-total-acs"),
  reportSummaryText: $("report-summary-text"),
  reportHighlights: $("report-highlights"),
  reportRankingList: $("report-ranking-list"),
  installButton: $("btn-install-app"),
  updateButton: $("btn-update-app"),
  appVersion: $("app-version"),
  emptyLaunchHint: $("empty-launch-hint")
};


let deferredInstallPrompt = null;

function isRunningAsInstalledApp() {
  return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

function updateInstallButton() {
  if (!els.installButton) return;
  els.installButton.classList.toggle("hidden", isRunningAsInstalledApp());
}

async function installApp() {
  if (isRunningAsInstalledApp()) {
    alert("O sistema já está aberto como aplicativo instalado.");
    updateInstallButton();
    return;
  }

  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    updateInstallButton();
    return;
  }

  alert("Para instalar: no celular, abra este sistema pelo Chrome/Edge, toque no menu de três pontos e escolha 'Instalar app' ou 'Adicionar à tela inicial'. No iPhone, use o botão Compartilhar e depois 'Adicionar à Tela de Início'.");
}

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  updateInstallButton();
});

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  updateInstallButton();
});

async function clearOldAppCaches() {
  if (!("caches" in window)) return;

  const keys = await caches.keys();
  await Promise.all(
    keys
      .filter((key) => key.startsWith(APP_CACHE_PREFIX))
      .map((key) => caches.delete(key))
  );
}

async function registerAutoUpdateServiceWorker() {
  if (!("serviceWorker" in navigator)) return;

  try {
    const registration = await navigator.serviceWorker.register(`./service-worker.js?v=${encodeURIComponent(APP_VERSION)}`, {
      updateViaCache: "none"
    });

    registration.update();

    registration.addEventListener("updatefound", () => {
      const newWorker = registration.installing;
      if (!newWorker) return;

      newWorker.addEventListener("statechange", () => {
        if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
          newWorker.postMessage({ type: "SKIP_WAITING" });
        }
      });
    });
  } catch (error) {
    console.warn("Service worker não registrado:", error);
  }
}

let reloadingForUpdate = false;
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloadingForUpdate) return;
    reloadingForUpdate = true;
    window.location.reload();
  });

  window.addEventListener("load", async () => {
    const storedVersion = localStorage.getItem("ACS_APP_VERSION");
    if (storedVersion !== APP_VERSION) {
      await clearOldAppCaches();
      localStorage.setItem("ACS_APP_VERSION", APP_VERSION);
    }

    await registerAutoUpdateServiceWorker();
  });
}

async function forceAppUpdate() {
  try {
    showMessage(els.authMessage || els.visitsMessage, "Atualizando o sistema...");
  } catch (_) {}

  if ("serviceWorker" in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((registration) => registration.unregister()));
  }

  await clearOldAppCaches();
  localStorage.setItem("ACS_APP_VERSION", APP_VERSION);

  const url = new URL(window.location.href);
  url.searchParams.set("v", APP_VERSION);
  window.location.replace(url.toString());
}

function showMessage(el, text, isError = false) {
  el.textContent = text;
  el.classList.toggle("error", isError);
}

function normalizeText(text) {
  return String(text || "").trim();
}

function currentYear() {
  return new Date().getFullYear();
}

function currentMonthNumber() {
  return new Date().getMonth() + 1;
}

function fillYearSelects() {
  const year = currentYear();
  const years = [year - 2, year - 1, year, year + 1];

  [els.yearSelect, els.adminYearSelect, els.reportYearSelect].filter(Boolean).forEach((select) => {
    select.innerHTML = "";
    years.forEach((ano) => {
      const option = document.createElement("option");
      option.value = ano;
      option.textContent = ano;
      if (ano === year) option.selected = true;
      select.appendChild(option);
    });
  });

  if (els.adminMonthSelect) els.adminMonthSelect.value = String(currentMonthNumber());
  if (els.reportStartMonth) els.reportStartMonth.value = String(currentMonthNumber());
  if (els.reportEndMonth) els.reportEndMonth.value = String(currentMonthNumber());
}

function showAuth() {
  els.loading.classList.add("hidden");
  els.appArea.classList.add("hidden");
  els.authArea.classList.remove("hidden");
}

function showApp() {
  els.loading.classList.add("hidden");
  els.authArea.classList.add("hidden");
  els.appArea.classList.remove("hidden");
}


const SCREEN_META = {
  enfermeira: ["VISÃO GERAL","Início","Uma visão rápida dos indicadores e atalhos da equipe."],
  acs: ["CADASTRO E EQUIPE","Agentes ACS","Encontre ou cadastre agentes comunitários de saúde."],
  lancamentos: ["PRODUÇÃO MENSAL","Lançamentos","Registre e corrija as informações mensais."],
  relatorios: ["CONSULTA E EXPORTAÇÃO","Relatórios","Monte, confira e emita relatórios do seu jeito."],
  gestao: ["GESTÃO MUNICIPAL","Visão da rede","Acompanhe a produção geral das unidades de saúde."],
  admin: ["CONTROLE DE ACESSO","Administradores","Autorize e acompanhe os acessos administrativos."]
};

function populateLaunchAcsOptions() {
  const select=els.launchAcsSelect;
  if (!select) return;
  const oldValue=selectedAcs?.id || select.value;
  select.innerHTML='<option value="">Selecione um ACS para começar</option>';
  acsCache.forEach(acs => {
    const option=document.createElement("option");
    option.value=acs.id;
    option.textContent=`${acs.nome} • ${acs.microarea ? "Microárea "+acs.microarea+" • " : ""}${acs.posto || "Sem posto"}`;
    select.appendChild(option);
  });
  select.value=acsCache.some(acs=>acs.id===oldValue)?oldValue:"";
}

function showReportBuilder() {
  $("report-builder-view")?.classList.remove("hidden");
  $("report-result-view")?.classList.add("hidden");
}

function showReportResult() {
  if (!reportsDataReady) {
    showMessage(els.reportMessage,"Aguarde os dados do relatório carregarem e tente novamente.",true);
    return;
  }
  if (els.reportType.value === "custom" && !reportSelection.length) {
    showMessage(els.reportMessage,"Adicione ao menos um ACS e mês para gerar o relatório personalizado.",true);
    return;
  }
  renderReports();
  $("report-builder-view")?.classList.add("hidden");
  $("report-result-view")?.classList.remove("hidden");
  window.scrollTo({top:0,behavior:"smooth"});
}

function openTab(tab) {
  if (!SCREEN_META[tab]) tab="enfermeira";
  if ((tab==="admin" || tab==="gestao") && currentProfile?.tipo!=="admin") tab="enfermeira";
  activeScreen=tab;
  const panels = {
    enfermeira: els.enfermeiraPanel,
    acs: els.acsPanel,
    lancamentos: els.lancamentosPanel,
    relatorios: els.relatoriosPanel,
    gestao: els.gestaoPanel,
    admin: els.adminPanel
  };
  Object.entries(panels).forEach(([key,panel])=>panel?.classList.toggle("hidden",key!==tab));
  document.querySelectorAll("[data-nav]").forEach(btn=>{
    const active=btn.dataset.nav===tab;
    btn.classList.toggle("active",active);
    btn.setAttribute("aria-current",active?"page":"false");
  });
  const [context,title,description]=SCREEN_META[tab];
  $("topbar-context").textContent=context;
  $("topbar-title").textContent=title;
  $("topbar-description").textContent=description;
  if (tab==="lancamentos") populateLaunchAcsOptions();
  if (tab==="relatorios") {
    showReportBuilder();
    loadReportsData();
  }
  if (tab==="gestao" || tab==="admin") loadAdminDashboard();
  if (tab==="enfermeira") loadCurrentMonthTotal();
  window.scrollTo({top:0,behavior:"instant"});
}


function emailKey(email) {
  return String(email || "").trim().toLowerCase();
}

function isOwnerAdminEmail(email) {
  return ADMIN_EMAILS.map((item) => item.toLowerCase()).includes(emailKey(email));
}

async function isAuthorizedAdminEmail(email) {
  const key = emailKey(email);
  if (!key) return false;
  if (isOwnerAdminEmail(key)) return true;

  try {
    const snap = await getDoc(doc(db, "adminEmails", key));
    return snap.exists() && snap.data().ativo === true;
  } catch (error) {
    return false;
  }
}

async function loadUserProfile(user) {
  const ref = doc(db, "usuarios", user.uid);
  const snap = await getDoc(ref);

  if (!snap.exists()) {
    throw new Error("Seu login existe, mas o perfil não foi encontrado no Firestore. Crie a conta pelo botão de cadastro do sistema ou cadastre o perfil manualmente.");
  }

  return { id: snap.id, ...snap.data() };
}

async function registerUser() {
  const nome = normalizeText($("register-name").value);
  const posto = normalizeText($("register-posto").value);
  const email = normalizeText($("register-email").value).toLowerCase();
  const senha = $("register-password").value;
  const confirmar = $("register-password-confirm").value;

  if (!nome || !posto || !email || !senha || !confirmar) {
    showMessage(els.authMessage, "Preencha todos os campos.", true);
    return;
  }

  if (senha !== confirmar) {
    showMessage(els.authMessage, "As senhas não conferem.", true);
    return;
  }

  if (senha.length < 6) {
    showMessage(els.authMessage, "A senha precisa ter pelo menos 6 caracteres.", true);
    return;
  }

  try {
    showMessage(els.authMessage, "Criando conta...");
    const credential = await createUserWithEmailAndPassword(auth, email, senha);
    const tipo = await isAuthorizedAdminEmail(email) ? "admin" : "enfermeira";

    await setDoc(doc(db, "usuarios", credential.user.uid), {
      nome,
      email,
      posto,
      tipo,
      ativo: true,
      criadoEm: serverTimestamp()
    });

    showMessage(els.authMessage, "Cadastro criado com sucesso!");
  } catch (error) {
    showMessage(els.authMessage, traduzErroFirebase(error), true);
  }
}

async function loginUser() {
  const email = normalizeText($("login-email").value).toLowerCase();
  const senha = $("login-password").value;

  if (!email || !senha) {
    showMessage(els.authMessage, "Digite e-mail e senha.", true);
    return;
  }

  try {
    showMessage(els.authMessage, "Entrando...");
    await signInWithEmailAndPassword(auth, email, senha);
  } catch (error) {
    showMessage(els.authMessage, traduzErroFirebase(error), true);
  }
}

async function resetPassword() {
  const email = normalizeText($("login-email").value).toLowerCase();

  if (!email) {
    showMessage(els.authMessage, "Digite seu e-mail no campo de login para recuperar a senha.", true);
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);
    showMessage(els.authMessage, "E-mail de recuperação enviado. Verifique a caixa de entrada e o spam.");
  } catch (error) {
    showMessage(els.authMessage, traduzErroFirebase(error), true);
  }
}

function traduzErroFirebase(error) {
  const code = error?.code || "";

  const mensagens = {
    "auth/email-already-in-use": "Este e-mail já está cadastrado.",
    "auth/invalid-email": "E-mail inválido.",
    "auth/weak-password": "Senha fraca. Use pelo menos 6 caracteres.",
    "auth/invalid-credential": "E-mail ou senha incorretos.",
    "auth/user-not-found": "Usuário não encontrado.",
    "auth/wrong-password": "Senha incorreta.",
    "permission-denied": "Sem permissão no Firestore. Confira as regras de segurança."
  };

  return mensagens[code] || error?.message || "Ocorreu um erro inesperado.";
}

async function addAcs() {
  const nome = normalizeText($("acs-name").value);
  const microarea = normalizeText($("acs-microarea").value);

  if (!nome) {
    showMessage(els.acsMessage, "Digite o nome do ACS.", true);
    return;
  }

  try {
    const docRef = await addDoc(collection(db, "acs"), {
      nome,
      microarea,
      posto: currentProfile.posto,
      enfermeiraId: currentUser.uid,
      enfermeiraNome: currentProfile.nome,
      ativo: true,
      criadoEm: serverTimestamp()
    });

    const novoAcs = {
      id: docRef.id,
      nome,
      microarea,
      posto: currentProfile.posto,
      enfermeiraId: currentUser.uid,
      enfermeiraNome: currentProfile.nome,
      ativo: true
    };

    $("acs-name").value = "";
    $("acs-microarea").value = "";
    showMessage(els.acsMessage, "ACS cadastrado! Abrindo a tela de lançamento de visitas.");
    await selectAcs(novoAcs);
  } catch (error) {
    showMessage(els.acsMessage, traduzErroFirebase(error), true);
  }
}

// Notificações de lançamento são calculadas apenas com dados da própria enfermeira.
// Meses futuros e o mês em andamento não são cobrados.
// Um mês com visitas registradas ou afastamento (férias/atestado) informado não gera alerta.
function calcularPendenciasAcs(agentes, lancamentos, referencia = new Date()) {
  const ano = referencia.getFullYear();
  const ultimoMesEncerrado = referencia.getMonth(); // dezembro => 11; janeiro => 0.
  if (ultimoMesEncerrado < 1) return [];
  const porAcsMes = new Map();
  for (const lancamento of lancamentos) {
    if (Number(lancamento.ano) !== ano) continue;
    const mes = Number(lancamento.mes);
    if (!Number.isInteger(mes) || mes < 1 || mes > ultimoMesEncerrado || !lancamento.acsId) continue;
    porAcsMes.set(`${lancamento.acsId}|${mes}`, lancamento);
  }
  return agentes.map(acs => {
    const pendencias = [];
    for (let mes = 1; mes <= ultimoMesEncerrado; mes++) {
      const registro = porAcsMes.get(`${acs.id}|${mes}`);
      const quantidade = Number(registro?.quantidade || 0);
      const pessoas = Number(registro?.pessoasCadastradas || 0);
      const teveAfastamento = registro?.teveFerias === true || registro?.teveAtestado === true;
      // Sem visitas, sem afastamento justificando o mês: precisa ser revisado.
      if (quantidade > 0 && pessoas > 0 || teveAfastamento) continue;
      pendencias.push({ mes, motivo: registro && pessoas > 0 ? "Sem visitas" : "Sem lançamento" });
    }
    return { acs, pendencias };
  }).filter(item => item.pendencias.length > 0);
}

function limparAvisosDeVisitas() {
  if (unsubscribeVisitReminders) {
    unsubscribeVisitReminders();
    unsubscribeVisitReminders = null;
  }
  reminderVisits = [];
  reminderAcsLoaded = false;
  reminderVisitsLoaded = false;
  reminderError = "";
  const alert = $("acs-pending-alert");
  if (alert) alert.classList.remove("has-alerts", "is-complete", "has-error");
  $("sidebar-pending-count")?.classList.add("hidden");
  $("mobile-pending-dot")?.classList.add("hidden");
}

function renderAvisosPendentes() {
  const alerta = $("acs-pending-alert");
  const lista = $("acs-pending-list");
  const titulo = $("acs-pending-title");
  const descricao = $("acs-pending-subtitle");
  const contador = $("acs-pending-counter");
  if (!alerta || !lista || !titulo || !descricao || !contador) return;
  if (currentProfile?.tipo !== "enfermeira") {
    alerta.classList.add("hidden");
    $("sidebar-pending-count")?.classList.add("hidden");
    $("mobile-pending-dot")?.classList.add("hidden");
    return;
  }
  alerta.classList.remove("hidden", "has-alerts", "is-complete", "has-error");
  const sidebarCount = $("sidebar-pending-count");
  const mobileDot = $("mobile-pending-dot");
  if (reminderError) {
    alerta.classList.add("has-error");
    titulo.textContent = "Não foi possível conferir os lançamentos";
    descricao.textContent = "Confira sua conexão e as permissões do Firebase.";
    lista.innerHTML = `<p class="pending-alert-loading">${escapeHtml(reminderError)}</p>`;
    contador.classList.add("hidden");
    sidebarCount?.classList.add("hidden");
    mobileDot?.classList.add("hidden");
    return;
  }
  if (!reminderAcsLoaded || !reminderVisitsLoaded) {
    titulo.textContent = "Verificando lançamentos...";
    descricao.textContent = "Aguarde enquanto verificamos os meses já encerrados.";
    lista.innerHTML = '<p class="pending-alert-loading">Conferindo os dados da equipe...</p>';
    contador.classList.add("hidden");
    return;
  }
  const pendentes = calcularPendenciasAcs(acsCache, reminderVisits);
  const total = pendentes.reduce((s, item) => s + item.pendencias.length, 0);
  if (sidebarCount) {
    sidebarCount.textContent = pendentes.length > 9 ? "9+" : String(pendentes.length);
    sidebarCount.classList.toggle("hidden", total === 0);
  }
  mobileDot?.classList.toggle("hidden", total === 0);
  if (!total) {
    alerta.classList.add("is-complete");
    titulo.textContent = "Lançamentos anteriores em dia";
    descricao.textContent = "Nenhuma pendência de visitas nos meses já encerrados deste ano.";
    lista.innerHTML = '<div class="pending-alert-empty"><span aria-hidden="true">✓</span> Tudo certo! O mês em andamento não é cobrado.</div>';
    contador.classList.add("hidden");
    return;
  }
  alerta.classList.add("has-alerts");
  titulo.textContent = "Atenção: visitas pendentes";
  descricao.textContent = `${pendentes.length} ACS com ${total} mês(es) anteriores sem visitas lançadas.`;
  contador.classList.remove("hidden");
  contador.textContent = `${total} mês(es) pendente(s)`;
  lista.innerHTML = pendentes.map(({acs, pendencias}) => `
    <div class="pending-acs-entry">
      <div class="pending-acs-identity">
        <div>
          <strong>${escapeHtml(acs.nome || "ACS sem nome")}</strong>
          <small>Microárea: ${escapeHtml(acs.microarea || "não informada")}</small>
        </div>
        <span class="pending-acs-count">${pendencias.length} ${pendencias.length===1?"mês":"meses"}</span>
      </div>
      <div class="pending-month-buttons">
        ${pendencias.map(({mes, motivo}) => `
          <button type="button" data-pending-acs="${escapeHtml(acs.id)}" data-pending-month="${mes}" title="${escapeHtml(motivo)} em ${monthName(mes)}">
            ${monthName(mes).slice(0,3)} <span aria-hidden="true">↗</span>
          </button>`).join("")}
      </div>
    </div>`).join("");
}

function iniciarAvisosDeVisitas() {
  if (unsubscribeVisitReminders) unsubscribeVisitReminders();
  reminderVisits = [];
  reminderVisitsLoaded = false;
  reminderError = "";
  if (currentProfile?.tipo !== "enfermeira" || !currentUser) {
    renderAvisosPendentes();
    return;
  }
  const ownerId = currentUser.uid;
  // Um único listener da enfermeira, filtrando o ano no cliente; evita índices extras.
  const consulta = query(collection(db, "visitas"), where("enfermeiraId", "==", ownerId));
  unsubscribeVisitReminders = onSnapshot(consulta, snapshot => {
    if (currentUser?.uid !== ownerId) return;
    reminderVisits = snapshot.docs.map(documento => documento.data());
    reminderVisitsLoaded = true;
    reminderError = "";
    renderAvisosPendentes();
  }, error => {
    if (currentUser?.uid !== ownerId) return;
    reminderVisitsLoaded = false;
    reminderError = traduzErroFirebase(error);
    renderAvisosPendentes();
  });
}

async function abrirMesPendente(acsId, mes) {
  if (currentProfile?.tipo !== "enfermeira" || !Number.isInteger(mes) || mes < 1 || mes >= currentMonthNumber()) return;
  const acs = acsCache.find(item => item.id === acsId);
  if (!acs) return;
  ensureYearOption(els.yearSelect, currentYear());
  els.yearSelect.value = String(currentYear());
  await selectAcs(acs);
  activeLaunchMonth = mes;
  showAllLaunchMonths = false;
  applyLaunchMonthVisibility();
  els.visitasCard?.scrollIntoView({behavior:"smooth",block:"start"});
}

function listenAcs() {
  if (unsubscribeAcs) unsubscribeAcs();

  let q;
  if (currentProfile.tipo === "admin") {
    q = query(collection(db, "acs"), where("ativo", "==", true));
  } else {
    q = query(
      collection(db, "acs"),
      where("enfermeiraId", "==", currentUser.uid),
      where("ativo", "==", true)
    );
  }

  unsubscribeAcs = onSnapshot(q, (snapshot) => {
    acsCache = snapshot.docs
      .map((item) => ({ id: item.id, ...item.data() }))
      .sort((a, b) => String(a.nome).localeCompare(String(b.nome)));

    renderAcsList();
    populateReportAcsOptions();
    populateLaunchAcsOptions();
    els.totalAcs.textContent = acsCache.length;
    reminderAcsLoaded = true;
    renderAvisosPendentes();
    loadCurrentMonthTotal();
  }, (error) => {
    els.acsList.innerHTML = `<div class="empty-box">Erro ao carregar ACS: ${traduzErroFirebase(error)}</div>`;
    reminderError = traduzErroFirebase(error);
    renderAvisosPendentes();
  });
}

function getInitials(name) {
  const words = String(name || "ACS").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "ACS";
  const first = words[0]?.[0] || "A";
  const last = words.length > 1 ? words[words.length - 1]?.[0] : words[0]?.[1];
  return `${first}${last || ""}`.toUpperCase();
}

function renderAcsList() {
  const filtro = normalizeText(els.searchAcs.value).toLowerCase();
  const lista = acsCache.filter((acs) =>
    String(acs.nome || "").toLowerCase().includes(filtro) ||
    String(acs.microarea || "").toLowerCase().includes(filtro)
  );

  if (!lista.length) {
    els.acsList.innerHTML = `<div class="empty-box">Nenhum ACS encontrado.</div>`;
    return;
  }

  els.acsList.innerHTML = "";

  lista.forEach((acs) => {
    const item = document.createElement("div");
    item.className = `acs-item clickable ${selectedAcs?.id === acs.id ? "selected" : ""}`;
    item.dataset.initials = getInitials(acs.nome);
    item.innerHTML = `
      <div>
        <strong>${escapeHtml(acs.nome)}</strong>
        <span class="muted">Microárea: ${escapeHtml(acs.microarea || "Não informada")}</span>
        <small class="acs-hint">População informada mês a mês</small>
      </div>
      <button class="secondary-btn acs-launch-btn">Abrir lançamento</button>
    `;

    item.addEventListener("click", () => selectAcs(acs));
    item.querySelector("button").addEventListener("click", (event) => {
      event.stopPropagation();
      selectAcs(acs);
    });
    els.acsList.appendChild(item);
  });
}

async function selectAcs(acs) {
  activeLaunchMonth = currentMonthNumber();
  showAllLaunchMonths = false;
  selectedAcs = acs;
  openTab("lancamentos");
  populateLaunchAcsOptions();
  els.visitasCard.classList.remove("hidden");
  if (els.emptyLaunchHint) els.emptyLaunchHint.classList.add("hidden");
  showMessage(els.visitsMessage, "");
  els.selectedAcsTitle.textContent = `Lançamento de visitas mensais`;
  els.selectedAcsSubtitle.textContent = `ACS selecionado: ${acs.nome} • Posto: ${acs.posto} • Microárea: ${acs.microarea || "não informada"} • Para corrigir, altere os campos e salve novamente.`;
  renderAcsList();

  // Abre os 12 meses imediatamente, antes mesmo de consultar o Firestore.
  // Assim a enfermeira sempre verá os campos: cidadãos do mês + visitas do mês.
  montarCamposMensais({});

  await renderMonthsForSelectedAcs();
  if (activeScreen === "lancamentos") els.visitasCard.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function renderMonthsForSelectedAcs() {
  if (!selectedAcs) return;

  const ano = Number(els.yearSelect.value);
  const visitasPorMes = {};

  // Primeiro monta os campos vazios, assim a enfermeira sempre vê onde lançar.
  // Depois, se já existir lançamento salvo, os valores são carregados por cima.
  montarCamposMensais(visitasPorMes);

  try {
    const filtros = [
      where("acsId", "==", selectedAcs.id),
      where("ano", "==", ano)
    ];

    // Importante para as regras do Firestore: a enfermeira só pode consultar os documentos dela.
    // Sem este filtro, a consulta podia ser bloqueada e os campos de visitas ficavam invisíveis.
    if (currentProfile?.tipo !== "admin") {
      filtros.push(where("enfermeiraId", "==", currentUser.uid));
    }

    const q = query(collection(db, "visitas"), ...filtros);
    const snap = await getDocs(q);

    snap.forEach((docSnap) => {
      const data = docSnap.data();
      visitasPorMes[data.mes] = {
        quantidade: Number(data.quantidade || 0),
        pessoasCadastradas: Number(data.pessoasCadastradas ?? 0),
        teveFerias: data.teveFerias === true,
        diasFerias: data.teveFerias === true ? Number(data.diasFerias || 0) : 0,
        informouFerias: typeof data.teveFerias === "boolean",
        teveAtestado: data.teveAtestado === true,
        diasAtestado: data.teveAtestado === true ? Number(data.diasAtestado || 0) : 0,
        informouAtestado: typeof data.teveAtestado === "boolean",
        registrado: true
      };
    });

    els.monthsGrid.innerHTML = "";
    montarCamposMensais(visitasPorMes);
  } catch (error) {
    console.error("Erro ao carregar lançamentos mensais:", error);
    showMessage(els.visitsMessage, "Os campos foram abertos. Se valores antigos não aparecerem, confira as regras do Firestore e salve novamente.", true);
  }
}

function coberturaClasse(percentual) {
  const valor = Number(percentual);
  if (!Number.isFinite(valor) || valor <= 0) return "coverage-zero";
  if (valor < 50) return "coverage-low";
  if (valor < 80) return "coverage-medium";
  return "coverage-good";
}

// O estado visual do mês depende dos dados efetivos, não apenas da existência de um documento no Firebase.
function estadoLancamentoMes(dados = {}) {
  const visitas = Number(dados.quantidade || 0);
  const cidadaos = Number(dados.pessoasCadastradas || 0);
  if (visitas > 0 && cidadaos > 0) return "com-visitas";
  if (cidadaos > 0 || dados.teveFerias === true || dados.teveAtestado === true) return "sem-visitas";
  return "vazio";
}

function montarCamposMensais(visitasPorMes) {
  if (!els.monthsGrid) return;
  els.monthsGrid.innerHTML = "";

  meses.forEach((mesNome, index) => {
    const mesNumero = index + 1;
    const dadosMes = visitasPorMes[mesNumero] || { quantidade: 0, pessoasCadastradas: 0 };
    const quantidadeAtual = Number(dadosMes.quantidade || 0);
    const pessoasAtual = Number(dadosMes.pessoasCadastradas || 0);
    const percentualAtual = calcularPercentual(quantidadeAtual, pessoasAtual);
    const teveFeriasAtual = dadosMes.teveFerias === true;
    const diasFeriasAtual = teveFeriasAtual ? Number(dadosMes.diasFerias || 0) : 0;
    const teveAtestadoAtual = dadosMes.teveAtestado === true;
    const diasAtestadoAtual = teveAtestadoAtual ? Number(dadosMes.diasAtestado || 0) : 0;
    const maxDiasMes = new Date(Number(els.yearSelect.value), mesNumero, 0).getDate();
    const box = document.createElement("div");
    box.className = "month-box";
    box.dataset.monthBox = String(mesNumero);
    box.dataset.dirty = "0";
    box.dataset.status = estadoLancamentoMes(dadosMes);
    box.innerHTML = `
      <label>${mesNome}</label>
      <div class="month-fields">
        <div>
          <span>Cidadãos cadastrados</span>
          <input
            type="number"
            min="0"
            step="1"
            data-month="${mesNumero}"
            data-field="pessoas"
            value="${pessoasAtual}"
            placeholder="Ex.: 500"
          />
        </div>
        <div>
          <span>Visitas realizadas</span>
          <input
            type="number"
            min="0"
            step="1"
            data-month="${mesNumero}"
            data-field="visitas"
            value="${quantidadeAtual}"
            placeholder="Ex.: 400"
          />
        </div>
      </div>
      <div class="vacation-control">
        <label class="vacation-checkbox" for="ferias-${mesNumero}">
          <input id="ferias-${mesNumero}" type="checkbox" data-field="ferias" ${teveFeriasAtual ? "checked" : ""} />
          <span><strong>Teve férias neste mês?</strong><small>Marque caso o ACS tenha tirado férias em ${mesNome.toLowerCase()}.</small></span>
        </label>
        <div data-vacation-days class="vacation-days ${teveFeriasAtual ? "" : "hidden"}">
          <label for="dias-ferias-${mesNumero}">Quantos dias de férias?</label>
          <input id="dias-ferias-${mesNumero}" data-field="dias-ferias" type="number" min="1" max="${maxDiasMes}" step="1" placeholder="Ex.: 15" value="${diasFeriasAtual || ""}" ${teveFeriasAtual ? "" : "disabled"} />
          <small>De 1 a ${maxDiasMes} dias neste mês.</small>
        </div>
      </div>
      <div class="medical-leave-control">
        <label class="medical-leave-checkbox" for="atestado-${mesNumero}">
          <input id="atestado-${mesNumero}" type="checkbox" data-field="atestado" ${teveAtestadoAtual ? "checked" : ""} />
          <span>
            <strong>Teve atestado médico neste mês?</strong>
            <small>Marque se o ACS apresentou atestado em ${mesNome.toLowerCase()}.</small>
          </span>
        </label>
        <div data-medical-leave-days class="medical-leave-days ${teveAtestadoAtual ? "" : "hidden"}">
          <label for="dias-atestado-${mesNumero}">Quantos dias de atestado?</label>
          <input id="dias-atestado-${mesNumero}" data-field="dias-atestado" type="number" min="1" max="${maxDiasMes}" step="1" placeholder="Ex.: 3" value="${diasAtestadoAtual || ""}" ${teveAtestadoAtual ? "" : "disabled"} />
          <small>Informe de 1 a ${maxDiasMes} dias para este mês.</small>
        </div>
      </div>
      <small class="coverage-info ${coberturaClasse(percentualAtual)}">Cobertura: <strong>${percentualAtual}%</strong></small>
    `;

    const atualizarCobertura = () => {
      const pessoas = Number(box.querySelector('input[data-field="pessoas"]').value || 0);
      const visitas = Number(box.querySelector('input[data-field="visitas"]').value || 0);
      const percentual = calcularPercentual(visitas, pessoas);
      const badge = box.querySelector(".coverage-info");
      badge.classList.remove("coverage-zero", "coverage-low", "coverage-medium", "coverage-good");
      badge.classList.add(coberturaClasse(percentual));
      badge.querySelector("strong").textContent = `${percentual}%`;
    };

    const changed = () => {
      box.dataset.dirty = "1";
      atualizarCobertura();
      renderLaunchMonthNav();
    };
    box.querySelectorAll('input[data-field="pessoas"],input[data-field="visitas"]').forEach(input=>input.addEventListener("input",changed));
    const checkbox=box.querySelector('input[data-field="ferias"]');
    const diasInput=box.querySelector('input[data-field="dias-ferias"]');
    const diasPanel=box.querySelector("[data-vacation-days]");
    checkbox.addEventListener("change",()=>{
      const ferias=checkbox.checked;
      diasPanel.classList.toggle("hidden",!ferias);
      diasInput.disabled=!ferias;
      if(!ferias) diasInput.value="";
      changed();
      if(ferias) diasInput.focus();
    });
    diasInput.addEventListener("input",changed);

    const atestadoCheckbox = box.querySelector('input[data-field="atestado"]');
    const atestadoDiasInput = box.querySelector('input[data-field="dias-atestado"]');
    const atestadoDiasPanel = box.querySelector("[data-medical-leave-days]");
    atestadoCheckbox.addEventListener("change", () => {
      const ativo = atestadoCheckbox.checked;
      atestadoDiasPanel.classList.toggle("hidden", !ativo);
      atestadoDiasInput.disabled = !ativo;
      if (!ativo) atestadoDiasInput.value = "";
      changed();
      if (ativo) atestadoDiasInput.focus();
    });
    atestadoDiasInput.addEventListener("input", changed);

    els.monthsGrid.appendChild(box);
  });

  renderLaunchMonthNav();

  if (!els.monthsGrid.children.length) {
    els.monthsGrid.innerHTML = `<div class="empty-box">Não foi possível montar os campos. Atualize o sistema e tente novamente.</div>`;
  }
}

function calcularPercentual(visitas, pessoas) {
  const totalPessoas = Number(pessoas || 0);
  const totalVisitas = Number(visitas || 0);

  if (!totalPessoas || totalPessoas <= 0) return 0;
  return Math.round((totalVisitas / totalPessoas) * 100);
}


function renderLaunchMonthNav() {
  const bar = $("launch-month-navigation");
  if (!bar || !els.monthsGrid) return;

  const boxes = [...els.monthsGrid.querySelectorAll(".month-box")];
  const estados = {
    "com-visitas": { simbolo: "✓", texto: "visitas registradas" },
    "sem-visitas": { simbolo: "•", texto: "informações salvas, sem visitas" },
    "vazio": { simbolo: "–", texto: "sem lançamento de visitas" },
    "pendente": { simbolo: "●", texto: "alterações ainda não salvas" }
  };

  bar.innerHTML = meses.map((nome, index) => {
    const numero = index + 1;
    const box = boxes.find(node => Number(node.dataset.monthBox) === numero);
    const status = box?.dataset.dirty === "1" ? "pendente" : (box?.dataset.status || "vazio");
    const detalhe = estados[status] || estados.vazio;
    const descricao = `${nome}: ${detalhe.texto}`;
    return `<button type="button" class="launch-month-btn status-${status} ${activeLaunchMonth === numero ? "active" : ""}" data-launch-month="${numero}" aria-pressed="${activeLaunchMonth === numero}" aria-label="${descricao}" title="${descricao}">
      <strong>${nome.slice(0, 3)}</strong><span aria-hidden="true">${detalhe.simbolo}</span>
    </button>`;
  }).join("");

  bar.querySelectorAll("[data-launch-month]").forEach(btn => btn.addEventListener("click", () => {
    activeLaunchMonth = Number(btn.dataset.launchMonth);
    showAllLaunchMonths = false;
    applyLaunchMonthVisibility();
  }));
  applyLaunchMonthVisibility();
}

function applyLaunchMonthVisibility() {
  const boxes=els.monthsGrid?.querySelectorAll(".month-box")||[];
  boxes.forEach(box=>{
    box.classList.toggle("hidden-month",!showAllLaunchMonths && Number(box.dataset.monthBox)!==activeLaunchMonth);
  });
  $("launch-month-navigation")?.querySelectorAll("[data-launch-month]").forEach(btn=>{
    const active=Number(btn.dataset.launchMonth)===activeLaunchMonth;
    btn.classList.toggle("active",active);
    btn.setAttribute("aria-pressed",active?"true":"false");
  });
  const toggle=$("btn-toggle-launch-year");
  if(toggle)toggle.textContent=showAllLaunchMonths?"Ver um mês por vez":"Ver ano inteiro";
}

async function saveVisits() {
  if (!selectedAcs) return;
  const ano=Number(els.yearSelect.value);
  const boxes=[...els.monthsGrid.querySelectorAll('.month-box')];
  if (!boxes.length) {
    showMessage(els.visitsMessage,"Os campos ainda não carregaram. Selecione novamente o ACS.",true);
    return;
  }
  const changed=boxes.filter(box=>box.dataset.dirty==="1");
  if(!changed.length){
    showMessage(els.visitsMessage,"Nenhuma alteração pendente. Preencha ou corrija os dados de um mês antes de salvar.");
    return;
  }
  const rows=[];
  for(const box of changed){
    const pessoa=box.querySelector('input[data-field="pessoas"]');
    const visita=box.querySelector('input[data-field="visitas"]');
    const mes=Number(box.dataset.monthBox);
    if (pessoa.value.trim()==="" || visita.value.trim()===""){
      showMessage(els.visitsMessage,`Informe cidadãos e visitas de ${monthName(mes)}, mesmo quando o valor for zero.`,true);
      return;
    }
    const pessoasCadastradas=Number(pessoa.value),quantidade=Number(visita.value);
    if(!Number.isInteger(pessoasCadastradas)||!Number.isInteger(quantidade)||pessoasCadastradas<0||quantidade<0){
      showMessage(els.visitsMessage,`Use apenas números inteiros não negativos em ${monthName(mes)}.`,true);
      return;
    }
    if(quantidade>0 && pessoasCadastradas===0){
      showMessage(els.visitsMessage,`Informe os cidadãos cadastrados em ${monthName(mes)}.`,true);
      return;
    }
    const teveFerias=box.querySelector('input[data-field="ferias"]').checked;
    const diasInput=box.querySelector('input[data-field="dias-ferias"]');
    const diasFerias=teveFerias ? Number(diasInput.value) : 0;
    const limiteDias=new Date(ano,mes,0).getDate();
    if(teveFerias && (!diasInput.value.trim() || !Number.isInteger(diasFerias) || diasFerias < 1 || diasFerias > limiteDias)){
      showMessage(els.visitsMessage,`Informe os dias de férias em ${monthName(mes)} (1 a ${limiteDias}).`,true);
      activeLaunchMonth=mes;
      showAllLaunchMonths=false;
      applyLaunchMonthVisibility();
      diasInput.focus();
      return;
    }
    const teveAtestado = box.querySelector('input[data-field="atestado"]').checked;
    const atestadoDiasInput = box.querySelector('input[data-field="dias-atestado"]');
    const diasAtestado = teveAtestado ? Number(atestadoDiasInput.value) : 0;
    if (teveAtestado && (!atestadoDiasInput.value.trim() || !Number.isInteger(diasAtestado) || diasAtestado < 1 || diasAtestado > limiteDias)) {
      showMessage(els.visitsMessage, `Informe os dias de atestado em ${monthName(mes)} (1 a ${limiteDias}).`, true);
      activeLaunchMonth = mes;
      showAllLaunchMonths = false;
      applyLaunchMonthVisibility();
      atestadoDiasInput.focus();
      return;
    }
    rows.push({box,mes,pessoasCadastradas,quantidade,teveFerias,diasFerias,teveAtestado,diasAtestado});
  }
  const btn=$("btn-save-visits");
  btn.disabled=true;
  try {
    showMessage(els.visitsMessage,`Salvando ${rows.length} mês(es)...`);
    for(const row of rows){
      await setDoc(doc(db,"visitas",`${selectedAcs.id}_${ano}_${row.mes}`),{
        acsId:selectedAcs.id,
        nomeAcs:selectedAcs.nome,
        enfermeiraId:selectedAcs.enfermeiraId,
        nomeEnfermeira:selectedAcs.enfermeiraNome,
        posto:selectedAcs.posto,
        pessoasCadastradas:row.pessoasCadastradas,
        coberturaPercentual:calcularPercentual(row.quantidade,row.pessoasCadastradas),
        ano,mes:row.mes,quantidade:row.quantidade,
        teveFerias:row.teveFerias,diasFerias:row.diasFerias,
        teveAtestado:row.teveAtestado,diasAtestado:row.diasAtestado,
        atualizadoEm:serverTimestamp(),
        atualizadoPor:currentUser.uid,
        atualizadoPorEmail:currentUser.email||"",
        atualizadoPorNome:currentProfile.nome||currentUser.email||""
      },{merge:true});
      row.box.dataset.dirty="0";
      row.box.dataset.status=estadoLancamentoMes({
        quantidade: row.quantidade,
        pessoasCadastradas: row.pessoasCadastradas,
        teveFerias: row.teveFerias,
        teveAtestado: row.teveAtestado
      });
    }
    renderLaunchMonthNav();
    showMessage(els.visitsMessage,`${rows.length} mês(es) salvo(s) com sucesso! Os demais meses não foram alterados.`);
    loadCurrentMonthTotal();
  } catch(error){
    renderLaunchMonthNav();
    showMessage(els.visitsMessage,`Falha ao salvar: ${traduzErroFirebase(error)}. Confira os meses marcados antes de tentar novamente.`,true);
  } finally {
    btn.disabled=false;
  }
}

async function loadCurrentMonthTotal() {
  if (!currentUser || !currentProfile) return;

  try {
    const filters = [
      where("ano", "==", currentYear()),
      where("mes", "==", currentMonthNumber())
    ];
    if (currentProfile.tipo !== "admin") filters.push(where("enfermeiraId", "==", currentUser.uid));
    const q = query(collection(db,"visitas"),...filters);

    const snap = await getDocs(q);
    let total = 0;
    let totalCidadaos = 0;

    snap.forEach((item) => {
      const data = item.data();
      total += Number(data.quantidade || 0);
      totalCidadaos += Number(data.pessoasCadastradas || 0);
    });

    els.totalCurrentMonth.textContent = total;
    if (els.avgCurrentCoverage) {
      els.avgCurrentCoverage.textContent = `${calcularPercentual(total,totalCidadaos)}%`;
    }
  } catch (error) {
    els.totalCurrentMonth.textContent = "-";
    if (els.avgCurrentCoverage) els.avgCurrentCoverage.textContent = "-";
  }
}


function monthName(mes) {
  return meses[(Number(mes) || 1) - 1] || "-";
}

function periodoLabel(inicio, fim, ano) {
  if (inicio === 1 && fim === 12) return `Ano completo de ${ano}`;
  if (inicio === fim) return `${monthName(inicio)} de ${ano}`;
  return `${monthName(inicio)} a ${monthName(fim)} de ${ano}`;
}

function populateReportAcsOptions() {
  if (!els.reportAcsSelect) return;

  const currentValue = els.reportAcsSelect.value;
  els.reportAcsSelect.innerHTML = `<option value="">Todos os ACS</option>`;

  acsCache
    .slice()
    .sort((a, b) => String(a.nome).localeCompare(String(b.nome)))
    .forEach((acs) => {
      const option = document.createElement("option");
      option.value = acs.id;
      option.textContent = `${acs.nome}${acs.microarea ? ` — Microárea ${acs.microarea}` : ""}${currentProfile?.tipo === "admin" ? ` — ${acs.posto}` : ""}`;
      els.reportAcsSelect.appendChild(option);
    });

  if ([...els.reportAcsSelect.options].some((option) => option.value === currentValue)) {
    els.reportAcsSelect.value = currentValue;
  }
}


function applyReportPeriodPreset(preset) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  if (preset === "clear") {
    els.reportYearSelect.value = String(year);
    els.reportStartMonth.value = String(month);
    els.reportEndMonth.value = String(month);
    els.reportAcsSelect.value = "";
    els.reportSearch.value = "";
    showMessage(els.reportMessage, "Filtros redefinidos. A seleção acumulada, se houver, foi mantida.");
    return;
  }
  if (preset === "current") {
    els.reportYearSelect.value = String(year);
    els.reportStartMonth.value = String(month);
    els.reportEndMonth.value = String(month);
  } else if (preset === "last3") {
    els.reportYearSelect.value = String(year);
    els.reportStartMonth.value = String(Math.max(1, month - 2));
    els.reportEndMonth.value = String(month);
    if (month < 3) showMessage(els.reportMessage, "Este atalho mostra os meses disponíveis no ano atual. Para adicionar meses do ano anterior, use a seleção personalizada.");
  } else if (preset === "fullYear") {
    els.reportStartMonth.value = "1";
    els.reportEndMonth.value = "12";
  }
}

function getReportTypeMeta(type) {
  const meta = {
    period_all: {
      label: "Relatório da equipe",
      help: "Escolha o ano e um ou vários meses. Mostra todos os ACS disponíveis para seu perfil.",
      startLabel: "Mês inicial",
      showEnd: true,
      acsRequired: false,
      acsOptional: false
    },
    custom: {
      label: "Seleção personalizada",
      help: "Selecione um ACS, escolha o ano e os meses e clique em Adicionar. Repita quantas vezes precisar: a seleção será acumulada.",
      startLabel: "Mês inicial",
      showEnd: true,
      acsRequired: true,
      acsOptional: false
    },
    ranking_coverage: {
      label: "Ranking de cobertura",
      help: "Compara a proporção de visitas por ACS no período escolhido.",
      startLabel: "Mês inicial",
      showEnd: true,
      acsRequired: false,
      acsOptional: false
    },
    consolidated: {
      label: "Consolidado por unidade",
      help: "Soma os lançamentos por posto e enfermeira no período.",
      startLabel: "Mês inicial",
      showEnd: true,
      acsRequired: false,
      acsOptional: false
    }
  };
  return meta[type] || meta.period_all;
}


function updateReportTemplateCards(type) {
  document.querySelectorAll("[data-report-template]").forEach((button) => {
    const active = button.dataset.reportTemplate === type;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", active ? "true" : "false");
  });
}

function toggleReportField(field, visible) {
  if (!field) return;
  field.classList.toggle("field-hidden", !visible);
  const control = field.querySelector("input, select");
  if (control) control.disabled = !visible;
}


function reportSelectionLabel(item) {
  const acs = acsCache.find(a => a.id === item.acsId);
  const fromData = reportsRawData.find(row => row.acsId === item.acsId);
  const nome = acs?.nome || fromData?.nomeAcs || "ACS";
  return `${nome} — ${monthName(item.mes)}/${item.ano}`;
}

function reportPeriodText(config) {
  if (config.type !== "custom") return periodoLabel(config.inicio, config.fim, config.ano);
  if (!reportSelection.length) return "Seleção ainda vazia";
  const dates = [...new Set(reportSelection.map(item => `${item.ano}-${String(item.mes).padStart(2, "0")}`))].sort();
  const first = dates[0].split("-");
  const last = dates[dates.length - 1].split("-");
  if (dates.length === 1) return `${monthName(Number(first[1]))} de ${first[0]}`;
  return `${monthName(Number(first[1]))}/${first[0]} a ${monthName(Number(last[1]))}/${last[0]} • ${dates.length} competência(s)`;
}

function renderReportSelection() {
  const holder = $("report-selection-items");
  const count = $("report-selection-count");
  if (!holder) return;
  if (count) count.textContent = `${reportSelection.length} lançamento(s) selecionado(s)`;
  if (!reportSelection.length) {
    holder.innerHTML = '<p class="muted selection-empty">Sua seleção está vazia. Escolha um ACS e um mês ou intervalo acima, depois clique em Adicionar.</p>';
    return;
  }
  const ordered = [...reportSelection].sort((a,b) =>
    String(acsCache.find(x=>x.id===a.acsId)?.nome||"").localeCompare(String(acsCache.find(x=>x.id===b.acsId)?.nome||"")) ||
    a.ano-b.ano || a.mes-b.mes
  );
  holder.innerHTML = ordered.map(item => `
    <span class="selection-chip">
      <span>${escapeHtml(reportSelectionLabel(item))}</span>
      <button type="button" data-remove-report-row="1" data-acs="${escapeHtml(item.acsId)}" data-ano="${item.ano}" data-mes="${item.mes}" aria-label="Remover ${escapeHtml(reportSelectionLabel(item))}" title="Remover da seleção">×</button>
    </span>
  `).join("");
}

function addToReportSelection() {
  if (els.reportType.value !== "custom") return;
  const acsId = els.reportAcsSelect.value;
  const ano = Number(els.reportYearSelect.value);
  const first = Number(els.reportStartMonth.value);
  const last = Number(els.reportEndMonth.value);
  if (!acsId || !acsCache.some(item => item.id === acsId)) {
    showMessage(els.reportMessage, "Selecione um ACS válido antes de adicionar.", true);
    return;
  }
  if (!Number.isInteger(ano) || !Number.isInteger(first) || !Number.isInteger(last) || first<1 || last>12) {
    showMessage(els.reportMessage, "Informe um ano e meses válidos.", true);
    return;
  }
  const inicio = Math.min(first,last), fim = Math.max(first,last);
  let added=0;
  for (let mes=inicio; mes<=fim; mes++) {
    if (!reportSelection.some(item => item.acsId===acsId && item.ano===ano && item.mes===mes)) {
      reportSelection.push({acsId,ano,mes});
      added++;
    }
  }
  renderReportSelection();
  showMessage(els.reportMessage, added ? `${added} competência(s) adicionada(s) ao relatório.` : "Esses meses desse ACS já estão na seleção.");
  updateReportPreview();
}

function updateReportPreview() {
  if (!els.reportPreview || !els.reportType) return;
  const config=getReportConfig(), meta=getReportTypeMeta(config.type);
  const name = config.type==="custom" ? `${reportSelection.length} lançamento(s) escolhidos` : "Todos os ACS disponíveis";
  els.reportPreview.innerHTML = `
    <strong>O que será apresentado</strong>
    <div class="preview-tags">
      <span><b>Modelo:</b> ${escapeHtml(meta.label)}</span>
      <span><b>Período:</b> ${escapeHtml(reportPeriodText(config))}</span>
      <span><b>Seleção:</b> ${escapeHtml(name)}</span>
    </div>
  `;
}

function updateReportHelp() {
  if (!els.reportHelp || !els.reportType) return;
  const type=els.reportType.value;
  const meta=getReportTypeMeta(type);
  const custom=type==="custom";
  els.reportHelp.textContent=meta.help;
  updateReportTemplateCards(type);
  if (els.reportStartLabel) els.reportStartLabel.textContent=meta.startLabel;
  toggleReportField(els.reportAcsSelect?.closest(".field-group"), custom);
  const selectionPanel=$("report-selection-card");
  if (selectionPanel) selectionPanel.classList.toggle("hidden",!custom);
  const searchField=els.reportSearch?.closest(".field-group");
  toggleReportField(searchField,!custom);
  if (custom && els.reportSearch) els.reportSearch.value="";
  if (els.reportAcsHint) els.reportAcsHint.textContent="Escolha o ACS que deseja acrescentar ao relatório.";
  renderReportSelection();
  updateReportPreview();
}


async function loadReportsData() {
  if (!currentUser || !currentProfile || !els.reportTableBody) return;
  reportsDataReady = false;

  populateReportAcsOptions();
  updateReportHelp();
  showMessage(els.reportMessage, "Carregando dados do relatório...");

  try {
    let snap;
    if (currentProfile.tipo === "admin") {
      snap = await getDocs(collection(db, "visitas"));
    } else {
      snap = await getDocs(query(collection(db, "visitas"), where("enfermeiraId", "==", currentUser.uid)));
    }

    reportsRawData = [];
    snap.forEach((item) => reportsRawData.push({ id: item.id, ...item.data() }));

    reportsDataReady = true;
    showMessage(els.reportMessage, "");
    updateReportPreview();
  } catch (error) {
    showMessage(els.reportMessage, `Erro ao carregar relatórios: ${traduzErroFirebase(error)}`, true);
  }
}


function getReportConfig() {
  const type = els.reportType.value;
  const ano = Number(els.reportYearSelect.value);
  let inicio = Number(els.reportStartMonth.value);
  let fim = Number(els.reportEndMonth.value);
  const acsId = ""; // seleção de ACS individual é exclusiva do construtor personalizado
  const search = type === "custom" ? "" : normalizeText(els.reportSearch.value).toLowerCase();
  if (inicio > fim) [inicio, fim] = [fim, inicio];
  return {type,ano,inicio,fim,acsId,search};
}

function getFilteredReportVisits(config) {
  if (config.type === "custom") {
    if (!reportSelection.length) return [];
    const allowed = new Set(reportSelection.map(item => `${item.acsId}|${item.ano}|${item.mes}`));
    return reportsRawData.filter(item =>
      allowed.has(`${item.acsId}|${Number(item.ano)}|${Number(item.mes)}`) &&
      (Number(item.quantidade||0)>0 || Number(item.pessoasCadastradas||0)>0)
    );
  }
  return reportsRawData
    .filter(item => Number(item.ano)===config.ano)
    .filter(item => Number(item.mes)>=config.inicio && Number(item.mes)<=config.fim)
    .filter(item => !config.acsId || item.acsId === config.acsId)
    .filter(item => Number(item.quantidade||0)>0 || Number(item.pessoasCadastradas||0)>0)
    .filter(item => {
      if (!config.search) return true;
      const haystack=`${item.posto||""} ${item.nomeEnfermeira||""} ${item.nomeAcs||""} ${getAcsMicroarea(item.acsId)}`.toLowerCase();
      return haystack.includes(config.search);
    });
}


function getAcsMicroarea(acsId) {
  const acs = acsCache.find((item) => item.id === acsId);
  return acs?.microarea || "";
}

function aggregateRowsBy(visits, keyFn, labelFn) {
  const map = new Map();

  visits.forEach((item) => {
    const key = keyFn(item);
    if (!map.has(key)) {
      map.set(key, {
        periodo: "",
        posto: item.posto || "-",
        nomeEnfermeira: item.nomeEnfermeira || "-",
        nomeAcs: item.nomeAcs || "-",
        microarea: getAcsMicroarea(item.acsId),
        pessoasCadastradas: 0,
        quantidade: 0,
        teveFerias: false,
        diasFerias: 0,
        informouFerias: true,
        teveAtestado: false,
        diasAtestado: 0,
        informouAtestado: true,
        meses: new Set(),
        coberturaPercentual: 0,
        sortName: "",
        acsId: item.acsId || "",
        editavel: false
      });
    }

    const row = map.get(key);
    row.pessoasCadastradas += Number(item.pessoasCadastradas || 0);
    row.quantidade += Number(item.quantidade || 0);
    if(item.teveFerias===true) {
      row.teveFerias=true;
      row.diasFerias+=Number(item.diasFerias || 0);
    }
    if(typeof item.teveFerias!=="boolean") row.informouFerias=false;
    if (item.teveAtestado === true) {
      row.teveAtestado = true;
      row.diasAtestado += Number(item.diasAtestado || 0);
    }
    if (typeof item.teveAtestado !== "boolean") row.informouAtestado = false;
    row.meses.add(Number(item.mes));
    labelFn(row, item);
  });

  return [...map.values()].map((row) => {
    row.coberturaPercentual = calcularPercentual(row.quantidade, row.pessoasCadastradas);
    row.periodo = row.periodo || `${row.meses.size} mês(es)`;
    return row;
  });
}

function buildReportRows(visits, config) {
  if (config.type === "ranking_coverage") {
    return aggregateRowsBy(
      visits,
      (item) => item.acsId,
      (row, item) => {
        row.periodo = reportPeriodText(config);
        row.posto = item.posto || "-";
        row.nomeEnfermeira = item.nomeEnfermeira || "-";
        row.nomeAcs = item.nomeAcs || "-";
        row.microarea = getAcsMicroarea(item.acsId);
        row.sortName = item.nomeAcs || "";
      }
    ).sort((a, b) => Number(b.coberturaPercentual) - Number(a.coberturaPercentual) || String(a.nomeAcs).localeCompare(String(b.nomeAcs)));
  }

  if (config.type === "consolidated") {
    return aggregateRowsBy(
      visits,
      (item) => `${item.posto || ""}|${item.nomeEnfermeira || ""}`,
      (row, item) => {
        row.periodo = periodoLabel(config.inicio, config.fim, config.ano);
        row.posto = item.posto || "-";
        row.nomeEnfermeira = item.nomeEnfermeira || "-";
        row.nomeAcs = "Todos os ACS";
        row.microarea = "-";
        row.sortName = `${item.posto || ""} ${item.nomeEnfermeira || ""}`;
      }
    ).sort((a, b) => String(a.posto).localeCompare(String(b.posto)) || String(a.nomeEnfermeira).localeCompare(String(b.nomeEnfermeira)));
  }

  return visits
    .map((item) => ({
      periodo: `${monthName(item.mes)} de ${item.ano}`,
      acsId: item.acsId || "",
      ano: Number(item.ano || config.ano),
      visitId: item.id || "",
      editavel: true,
      posto: item.posto || "-",
      nomeEnfermeira: item.nomeEnfermeira || "-",
      nomeAcs: item.nomeAcs || "-",
      microarea: getAcsMicroarea(item.acsId) || "-",
      pessoasCadastradas: Number(item.pessoasCadastradas || 0),
      quantidade: Number(item.quantidade || 0),
      teveFerias: item.teveFerias === true,
      informouFerias: typeof item.teveFerias === "boolean",
      diasFerias: item.teveFerias === true ? Number(item.diasFerias || 0) : 0,
      teveAtestado: item.teveAtestado === true,
      informouAtestado: typeof item.teveAtestado === "boolean",
      diasAtestado: item.teveAtestado === true ? Number(item.diasAtestado || 0) : 0,
      coberturaPercentual: Number(item.coberturaPercentual ?? calcularPercentual(item.quantidade, item.pessoasCadastradas)),
      mes: Number(item.mes || 0),
      sortName: item.nomeAcs || ""
    }))
    .sort((a, b) => String(a.posto).localeCompare(String(b.posto)) || String(a.nomeAcs).localeCompare(String(b.nomeAcs)) || Number(a.mes) - Number(b.mes));
}


function reportTypeTitle(type) {
  return ({
    period_all:"Relatório da equipe",
    custom:"Relatório personalizado de ACS",
    ranking_coverage:"Ranking de cobertura",
    consolidated:"Consolidado por posto e enfermeira"
  })[type] || "Relatório de visitas ACS";
}


function renderReports() {
  if (!els.reportTableBody) return;

  updateReportHelp();
  const config = getReportConfig();
  const visits = getFilteredReportVisits(config);
  reportsRenderedRows = buildReportRows(visits, config);

  const totalVisitas = reportsRenderedRows.reduce((sum, item) => sum + Number(item.quantidade || 0), 0);
  const totalCidadaos = reportsRenderedRows.reduce((sum, item) => sum + Number(item.pessoasCadastradas || 0), 0);
  const coberturaGeral = calcularPercentual(totalVisitas, totalCidadaos);
  const acsUnicos = new Set(visits.map((item) => item.acsId).filter(Boolean));

  els.reportTotalVisits.textContent = totalVisitas;
  els.reportTotalCitizens.textContent = totalCidadaos;
  els.reportCoverage.textContent = `${coberturaGeral}%`;
  els.reportTotalAcs.textContent = acsUnicos.size;
  els.reportTitle.textContent = reportTypeTitle(config.type);
  els.reportSubtitle.textContent = `${reportPeriodText(config)} • ${currentProfile.tipo === "admin" ? "Postos conforme seleção" : `Posto ${currentProfile.posto}`}`;

  renderReportTable(reportsRenderedRows);
  renderReportInsights(reportsRenderedRows, visits, config, totalVisitas, totalCidadaos, coberturaGeral);
}

function textoFerias(item) {
  if(item.teveFerias === true) {
    const n=Number(item.diasFerias || 0);
    return n===1 ? "Sim · 1 dia" : `Sim · ${n} dias`;
  }
  return item.informouFerias === false ? "Não informado" : "Não";
}

function textoAtestado(item) {
  if (item.teveAtestado === true) {
    const dias = Number(item.diasAtestado || 0);
    return dias === 1 ? "Sim · 1 dia" : `Sim · ${dias} dias`;
  }
  return item.informouAtestado === false ? "Não informado" : "Não";
}

function renderReportTable(rows) {
  if (!rows.length) {
    els.reportTableBody.innerHTML = `<tr><td colspan="11">Nenhum dado encontrado para esse filtro.</td></tr>`;
    return;
  }

  els.reportTableBody.innerHTML = rows.map((item) => {
    const percent = Number(item.coberturaPercentual || 0);
    return `
      <tr>
        <td>${escapeHtml(item.periodo)}</td>
        <td>${escapeHtml(item.posto)}</td>
        <td>${escapeHtml(item.nomeEnfermeira)}</td>
        <td><strong>${escapeHtml(item.nomeAcs)}</strong></td>
        <td>${escapeHtml(item.microarea || "-")}</td>
        <td>${Number(item.pessoasCadastradas || 0)}</td>
        <td><strong>${Number(item.quantidade || 0)}</strong></td>
        <td>${escapeHtml(textoFerias(item))}</td>
        <td>${escapeHtml(textoAtestado(item))}</td>
        <td><span class="coverage-chip ${coberturaClasse(percent)}">${percent}%</span></td>
        <td>${item.editavel && item.acsId && item.ano && item.mes ? `<button type="button" class="table-edit-btn" data-edit-launch="1" data-acs-id="${escapeHtml(item.acsId)}" data-ano="${Number(item.ano)}" data-mes="${Number(item.mes)}">Editar</button>` : `<span class="muted">-</span>`}</td>
      </tr>
    `;
  }).join("");
  bindEditLaunchButtons(els.reportTableBody, reportsRenderedRows);
}

function renderReportInsights(rows, visits, config, totalVisitas, totalCidadaos, coberturaGeral) {
  if (!rows.length) {
    els.reportSummaryText.textContent = "Nenhum lançamento encontrado para o filtro escolhido.";
    els.reportHighlights.innerHTML = `<div class="empty-box">Tente mudar o período, escolher outro ACS ou limpar a pesquisa.</div>`;
    els.reportRankingList.innerHTML = `<div class="empty-box">Sem dados para ranking.</div>`;
    return;
  }

  const maior = [...rows].sort((a, b) => Number(b.coberturaPercentual || 0) - Number(a.coberturaPercentual || 0))[0];
  const menor = [...rows].sort((a, b) => Number(a.coberturaPercentual || 0) - Number(b.coberturaPercentual || 0))[0];
  const totalRegistros = visits.length;

  els.reportSummaryText.textContent = `${reportTypeTitle(config.type)} — ${reportPeriodText(config)}.`;
  els.reportHighlights.innerHTML = `
    <div class="highlight-line"><span>Registros considerados</span><strong>${totalRegistros}</strong></div>
    <div class="highlight-line"><span>Visitas no filtro</span><strong>${totalVisitas}</strong></div>
    <div class="highlight-line"><span>Cidadãos somados por mês</span><strong>${totalCidadaos}</strong></div>
    <div class="highlight-line"><span>Cobertura geral</span><strong>${coberturaGeral}%</strong></div>
    <div class="highlight-line"><span>Maior cobertura</span><strong>${escapeHtml(maior.nomeAcs)} • ${Number(maior.coberturaPercentual || 0)}%</strong></div>
    <div class="highlight-line"><span>Menor cobertura</span><strong>${escapeHtml(menor.nomeAcs)} • ${Number(menor.coberturaPercentual || 0)}%</strong></div>
  `;

  const ranking = aggregateRowsBy(
    visits,
    (item) => item.acsId,
    (row, item) => {
      row.periodo = periodoLabel(config.inicio, config.fim, config.ano);
      row.posto = item.posto || "-";
      row.nomeEnfermeira = item.nomeEnfermeira || "-";
      row.nomeAcs = item.nomeAcs || "-";
      row.microarea = getAcsMicroarea(item.acsId);
    }
  ).sort((a, b) => Number(b.coberturaPercentual || 0) - Number(a.coberturaPercentual || 0)).slice(0, 5);

  els.reportRankingList.innerHTML = ranking.map((item, index) => `
    <div class="ranking-item">
      <span class="rank-number">${index + 1}</span>
      <div>
        <strong>${escapeHtml(item.nomeAcs)}</strong>
        <small>${escapeHtml(item.posto)} • ${Number(item.quantidade || 0)} visitas</small>
      </div>
      <span class="coverage-chip ${coberturaClasse(item.coberturaPercentual)}">${Number(item.coberturaPercentual || 0)}%</span>
    </div>
  `).join("");
}

function ensureYearOption(select, ano) {
  if (!select || !ano) return;
  const exists = [...select.options].some((option) => Number(option.value) === Number(ano));
  if (!exists) {
    const option = document.createElement("option");
    option.value = String(ano);
    option.textContent = String(ano);
    select.appendChild(option);
  }
}

function findVisitSourceRow(acsId, ano, mes) {
  const id = String(acsId || "");
  const year = Number(ano);
  const month = Number(mes);
  return reportsRawData.find((item) => item.acsId === id && Number(item.ano) === year && Number(item.mes) === month)
    || adminReportData.find((item) => item.acsId === id && Number(item.ano) === year && Number(item.mes) === month)
    || {};
}

function buildAcsFallback(acsId, sourceRow = {}) {
  return {
    id: acsId,
    nome: sourceRow.nomeAcs || "ACS selecionado",
    microarea: getAcsMicroarea(acsId) || sourceRow.microarea || "",
    posto: sourceRow.posto || currentProfile?.posto || "-",
    enfermeiraId: sourceRow.enfermeiraId || currentUser?.uid || "",
    enfermeiraNome: sourceRow.nomeEnfermeira || currentProfile?.nome || ""
  };
}

function highlightMonthForEditing(mes) {
  const monthBox = els.monthsGrid?.querySelector(`[data-month-box="${Number(mes)}"]`);
  if (!monthBox) return;

  els.monthsGrid.querySelectorAll(".editing-month").forEach((box) => box.classList.remove("editing-month"));
  monthBox.classList.add("editing-month");
  activeLaunchMonth=Number(mes);
  showAllLaunchMonths=false;
  applyLaunchMonthVisibility();
  monthBox.scrollIntoView({ behavior: "smooth", block: "center" });

  const visitasInput = monthBox.querySelector('input[data-field="visitas"]');
  const pessoasInput = monthBox.querySelector('input[data-field="pessoas"]');
  setTimeout(() => {
    (visitasInput || pessoasInput)?.focus();
    (visitasInput || pessoasInput)?.select?.();
  }, 350);
}

async function openEditLaunch(acsId, ano, mes) {
  if (!acsId || !ano || !mes) {
    alert("Não foi possível identificar o lançamento para edição.");
    return;
  }

  const sourceRow = findVisitSourceRow(acsId, ano, mes);
  const acs = acsCache.find((item) => item.id === acsId) || buildAcsFallback(acsId, sourceRow);

  ensureYearOption(els.yearSelect, ano);
  els.yearSelect.value = String(ano);
  openTab("lancamentos");
  await selectAcs(acs);
  highlightMonthForEditing(mes);
  showMessage(els.visitsMessage, `Editando ${monthName(mes)} de ${ano}. Corrija cidadãos, visitas, férias ou atestados e clique em Salvar alterações.`);
}

function bindEditLaunchButtons(container) {
  if (!container) return;

  container.querySelectorAll("[data-edit-launch]").forEach((button) => {
    button.addEventListener("click", async () => {
      await openEditLaunch(button.dataset.acsId, Number(button.dataset.ano), Number(button.dataset.mes));
    });
  });
}


function exportReportCsv() {
  if (!reportsRenderedRows.length) {
    alert("Nenhum dado para exportar no relatório atual.");
    return;
  }

  const header = ["Periodo", "Posto", "Enfermeira", "ACS", "Microarea", "Cidadaos", "Visitas", "Ferias", "Dias de ferias", "Atestado", "Dias de atestado", "Cobertura percentual"];
  const rows = reportsRenderedRows.map((item) => [
    item.periodo,
    item.posto,
    item.nomeEnfermeira,
    item.nomeAcs,
    item.microarea,
    Number(item.pessoasCadastradas || 0),
    Number(item.quantidade || 0),
    item.informouFerias === false ? "Não informado" : item.teveFerias ? "Sim" : "Não",
    item.teveFerias ? Number(item.diasFerias || 0) : 0,
    item.informouAtestado === false ? "Não informado" : item.teveAtestado ? "Sim" : "Não",
    item.teveAtestado ? Number(item.diasAtestado || 0) : 0,
    `${Number(item.coberturaPercentual || 0)}%`
  ]);

  const csv = [header, ...rows]
    .map((row) => row.map((cell) => `"${String(cell ?? "").replaceAll('"', '""')}"`).join(";"))
    .join("\n");

  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `relatorio-acs-${Date.now()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function printableRowsHtml(rows) {
  return rows.map((item, index) => {
    const percent = Number(item.coberturaPercentual || 0);
    return `
      <tr>
        <td>${index + 1}</td>
        <td>${escapeHtml(item.periodo)}</td>
        <td>${escapeHtml(item.posto)}</td>
        <td>${escapeHtml(item.nomeEnfermeira)}</td>
        <td>${escapeHtml(item.nomeAcs)}</td>
        <td>${escapeHtml(item.microarea || "-")}</td>
        <td>${Number(item.pessoasCadastradas || 0)}</td>
        <td>${Number(item.quantidade || 0)}</td>
        <td>${escapeHtml(textoFerias(item))}</td>
        <td>${escapeHtml(textoAtestado(item))}</td>
        <td>${percent}%</td>
      </tr>
    `;
  }).join("");
}

function buildPrintReportHtml() {
  const config = getReportConfig();
  const totalVisitas = reportsRenderedRows.reduce((sum, item) => sum + Number(item.quantidade || 0), 0);
  const totalCidadaos = reportsRenderedRows.reduce((sum, item) => sum + Number(item.pessoasCadastradas || 0), 0);
  const coberturaGeral = calcularPercentual(totalVisitas, totalCidadaos);
  const acsUnicos = new Set(reportsRenderedRows.map((item) => item.acsId || item.nomeAcs).filter(Boolean));
  const unidade = currentProfile?.tipo === "admin" ? "Todos os postos conforme filtros" : `Posto ${currentProfile?.posto || "-"}`;
  const geradoEm = new Date().toLocaleString("pt-BR");
  const subtitulo = `${reportPeriodText(config)} • ${unidade}`;
  const selecaoImpressa = config.type === "custom" ? reportSelection.map(reportSelectionLabel).join("; ") : "";

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(reportTypeTitle(config.type))}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; color: #111827; margin: 0; background: #fff; }
    .page { padding: 28px; }
    .top { border-bottom: 3px solid #0f766e; padding-bottom: 16px; margin-bottom: 18px; display: flex; justify-content: space-between; gap: 20px; align-items: flex-start; }
    .brand small { display: block; color: #0f766e; font-weight: 700; margin-bottom: 6px; }
    h1 { margin: 0; color: #0f172a; font-size: 24px; }
    .subtitle { color: #475569; margin: 6px 0 0; font-size: 13px; }
    .meta { text-align: right; color: #475569; font-size: 12px; line-height: 1.45; }
    .notice { background: #ecfdf5; color: #065f46; border: 1px solid #bbf7d0; border-radius: 12px; padding: 10px 12px; font-weight: 700; margin: 14px 0 18px; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; }
    .kpi { border: 1px solid #dbe4ea; border-radius: 12px; padding: 12px; }
    .kpi span { display: block; color: #64748b; font-size: 11px; text-transform: uppercase; font-weight: 700; letter-spacing: .03em; }
    .kpi strong { display: block; margin-top: 4px; color: #0f766e; font-size: 22px; }
    .filter-box { border: 1px solid #dbe4ea; border-radius: 12px; padding: 12px; margin-bottom: 18px; font-size: 12px; color: #334155; }
    .filter-box b { color: #0f172a; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th { background: #0f766e; color: #fff; text-align: left; padding: 8px; border: 1px solid #0f766e; }
    td { padding: 8px; border: 1px solid #dbe4ea; vertical-align: top; }
    tbody tr:nth-child(even) { background: #f8fafc; }
    .footer { margin-top: 18px; color: #64748b; font-size: 11px; display: flex; justify-content: space-between; border-top: 1px solid #dbe4ea; padding-top: 12px; }
    @page { margin: 12mm; }
    @media print {
      .page { padding: 0; }
      .top { break-inside: avoid; }
      .kpis, .filter-box { break-inside: avoid; }
      tr { break-inside: avoid; }
    }
  </style>
</head>
<body>
  <main class="page">
    <section class="top">
      <div class="brand">
        <small>Secretaria Municipal de Saúde</small>
        <h1>${escapeHtml(reportTypeTitle(config.type))}</h1>
        <p class="subtitle">${escapeHtml(subtitulo)}</p>
      </div>
      <div class="meta">
        <strong>Gerado em:</strong> ${escapeHtml(geradoEm)}<br />
        <strong>Usuário:</strong> ${escapeHtml(currentProfile?.nome || currentUser?.email || "-")}<br />
        <strong>Perfil:</strong> ${escapeHtml(currentProfile?.tipo || "-")}
      </div>
    </section>

    <div class="notice">Sistema desenvolvido e emprestado por Eliel do Carmo</div>

    <section class="kpis">
      <div class="kpi"><span>Total de visitas</span><strong>${totalVisitas}</strong></div>
      <div class="kpi"><span>Cidadãos considerados</span><strong>${totalCidadaos}</strong></div>
      <div class="kpi"><span>Cobertura geral</span><strong>${coberturaGeral}%</strong></div>
      <div class="kpi"><span>ACS no relatório</span><strong>${acsUnicos.size}</strong></div>
    </section>

    <section class="filter-box">
      <b>Filtros aplicados:</b>
      Tipo: ${escapeHtml(reportTypeTitle(config.type))} •
      Período: ${escapeHtml(reportPeriodText(config))} •
      Unidade: ${escapeHtml(unidade)} •
      Pesquisa: ${config.search ? escapeHtml(config.search) : "sem pesquisa"}
      ${selecaoImpressa ? `<p><b>ACS e meses incluídos:</b> ${escapeHtml(selecaoImpressa)}</p>` : ""}
      <p><em>Observação: cidadãos são somados por mês/competência; não representam pessoas únicas ao acumular vários meses.</em></p>
    </section>

    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Período</th>
          <th>Posto</th>
          <th>Enfermeira</th>
          <th>ACS</th>
          <th>Microárea</th>
          <th>Cidadãos</th>
          <th>Visitas</th>
          <th>Férias</th>
          <th>Atestado</th>
          <th>Cobertura</th>
        </tr>
      </thead>
      <tbody>${printableRowsHtml(reportsRenderedRows)}</tbody>
    </table>

    <section class="footer">
      <span>Relatório gerado automaticamente pelo Controle de Visitas ACS.</span>
      <span>${escapeHtml(APP_VERSION)}</span>
    </section>
  </main>
</body>
</html>`;
}

function printCurrentReport() {
  if (!reportsRenderedRows.length) {
    alert("Gere um relatório antes de imprimir.");
    return;
  }

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.setAttribute("aria-hidden", "true");
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(buildPrintReportHtml());
  doc.close();

  iframe.onload = () => {
    const cleanup = () => setTimeout(() => iframe.remove(), 500);
    iframe.contentWindow.addEventListener("afterprint", cleanup, { once: true });
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
    setTimeout(() => {
      if (document.body.contains(iframe)) iframe.remove();
    }, 15000);
  };
}


async function addAdminManual() {
  const nome = normalizeText(els.adminName.value);
  const email = emailKey(els.adminEmail.value);
  const posto = normalizeText(els.adminPosto.value) || "Secretaria de Saúde";

  if (!nome || !email) {
    showMessage(els.adminMessage, "Preencha pelo menos nome e e-mail do novo administrador.", true);
    return;
  }

  if (!email.includes("@") || !email.includes(".")) {
    showMessage(els.adminMessage, "Digite um e-mail válido.", true);
    return;
  }

  try {
    showMessage(els.adminMessage, "Salvando administrador...");

    await setDoc(doc(db, "adminEmails", email), {
      nome,
      email,
      posto,
      ativo: true,
      criadoPor: currentUser.uid,
      criadoPorEmail: currentUser.email,
      criadoEm: serverTimestamp()
    }, { merge: true });

    const usuariosSnap = await getDocs(query(collection(db, "usuarios"), where("email", "==", email)));
    for (const userDoc of usuariosSnap.docs) {
      await updateDoc(doc(db, "usuarios", userDoc.id), {
        tipo: "admin",
        posto,
        atualizadoEm: serverTimestamp()
      });
    }

    els.adminName.value = "";
    els.adminEmail.value = "";
    els.adminPosto.value = "";

    if (usuariosSnap.empty) {
      showMessage(els.adminMessage, "Administrador liberado. Agora ele precisa criar cadastro usando esse mesmo e-mail.");
    } else {
      showMessage(els.adminMessage, "Administrador liberado e perfil existente atualizado para admin.");
    }

    await loadAdminDashboard();
  } catch (error) {
    showMessage(els.adminMessage, traduzErroFirebase(error), true);
  }
}

async function renderAdminList() {
  if (!els.adminList) return;

  const admins = [];
  ADMIN_EMAILS.forEach((email) => {
    admins.push({
      email,
      nome: "Administrador principal",
      posto: "Secretaria de Saúde",
      ativo: true,
      principal: true
    });
  });

  try {
    const snap = await getDocs(collection(db, "adminEmails"));
    snap.forEach((item) => admins.push({ id: item.id, ...item.data() }));
  } catch (error) {
    els.adminList.innerHTML = `<div class="empty-box">Erro ao carregar administradores: ${traduzErroFirebase(error)}</div>`;
    return;
  }

  if (!admins.length) {
    els.adminList.innerHTML = `<div class="empty-box">Nenhum administrador adicional cadastrado.</div>`;
    return;
  }

  els.adminList.innerHTML = admins.map((admin) => `
    <div class="admin-item">
      <div>
        <strong>${escapeHtml(admin.nome || admin.email)}</strong>
        <span class="muted">${escapeHtml(admin.email)} | ${escapeHtml(admin.posto || "Secretaria de Saúde")}</span>
      </div>
      <span class="badge ${admin.ativo === false ? "danger-badge" : "success-badge"}">${admin.principal ? "Principal" : admin.ativo === false ? "Inativo" : "Ativo"}</span>
    </div>
  `).join("");
}

async function loadAdminDashboard() {
  if (!currentProfile || currentProfile.tipo !== "admin") return;

  const ano = Number(els.adminYearSelect.value);
  const mes = Number(els.adminMonthSelect.value);

  const usuariosSnap = await getDocs(collection(db, "usuarios"));
  const acsSnap = await getDocs(query(collection(db, "acs"), where("ativo", "==", true)));

  let visitasQuery = query(collection(db, "visitas"), where("ano", "==", ano));
  if (mes > 0) {
    visitasQuery = query(collection(db, "visitas"), where("ano", "==", ano), where("mes", "==", mes));
  }

  const visitasSnap = await getDocs(visitasQuery);

  const enfermeiras = [];
  const postos = new Set();
  usuariosSnap.forEach((item) => {
    const data = item.data();
    if (data.tipo === "enfermeira") enfermeiras.push(data);
    if (data.posto) postos.add(data.posto);
  });

  adminReportData = [];
  visitasSnap.forEach((item) => adminReportData.push({ id: item.id, ...item.data() }));

  els.adminTotalPostos.textContent = postos.size;
  els.adminTotalEnfermeiras.textContent = enfermeiras.length;
  els.adminTotalAcs.textContent = acsSnap.size;

  renderAdminReport();
  await renderAdminList();
}

function renderAdminReport() {
  const filtro = normalizeText(els.adminSearch.value).toLowerCase();
  const filtrado = adminReportData
    .filter((item) => {
      const text = `${item.posto} ${item.nomeEnfermeira} ${item.nomeAcs}`.toLowerCase();
      return text.includes(filtro);
    })
    .sort((a, b) => {
      const postoCompare = String(a.posto).localeCompare(String(b.posto));
      if (postoCompare !== 0) return postoCompare;
      return String(a.nomeAcs).localeCompare(String(b.nomeAcs));
    });

  let total = 0;
  filtrado.forEach((item) => total += Number(item.quantidade || 0));
  els.adminTotalVisitas.textContent = total;

  if (!filtrado.length) {
    els.adminReportBody.innerHTML = `<tr><td colspan="11">Nenhum dado encontrado.</td></tr>`;
    return;
  }

  els.adminReportBody.innerHTML = filtrado.map((item) => `
    <tr>
      <td>${escapeHtml(item.posto)}</td>
      <td>${escapeHtml(item.nomeEnfermeira)}</td>
      <td>${escapeHtml(item.nomeAcs)}</td>
      <td>${Number(item.pessoasCadastradas || 0)}</td>
      <td>${item.ano}</td>
      <td>${meses[(item.mes || 1) - 1]}</td>
      <td><strong>${Number(item.quantidade || 0)}</strong></td>
      <td>${escapeHtml(textoFerias({...item,informouFerias:typeof item.teveFerias==="boolean"}))}</td>
      <td>${escapeHtml(textoAtestado({...item,informouAtestado:typeof item.teveAtestado==="boolean"}))}</td>
      <td><strong>${Number(item.coberturaPercentual ?? calcularPercentual(item.quantidade, item.pessoasCadastradas))}%</strong></td>
      <td><button type="button" class="table-edit-btn" data-edit-launch="1" data-acs-id="${escapeHtml(item.acsId || "")}" data-ano="${Number(item.ano)}" data-mes="${Number(item.mes)}">Editar</button></td>
    </tr>
  `).join("");
  bindEditLaunchButtons(els.adminReportBody, adminReportData);
}

function exportCsv() {
  if (!adminReportData.length) {
    alert("Nenhum dado para exportar.");
    return;
  }

  const filtro = normalizeText(els.adminSearch.value).toLowerCase();
  const dados = adminReportData.filter((item) => {
    const text = `${item.posto} ${item.nomeEnfermeira} ${item.nomeAcs}`.toLowerCase();
    return text.includes(filtro);
  });

  const header = ["Posto", "Enfermeira", "ACS", "Cidadãos cadastrados no mês", "Ano", "Mes", "Visitas", "Ferias", "Dias de ferias", "Atestado", "Dias de atestado", "Cobertura percentual"];
  const rows = dados.map((item) => [
    item.posto,
    item.nomeEnfermeira,
    item.nomeAcs,
    Number(item.pessoasCadastradas || 0),
    item.ano,
    meses[(item.mes || 1) - 1],
    item.quantidade,
    typeof item.teveFerias !== "boolean" ? "Não informado" : item.teveFerias ? "Sim" : "Não",
    item.teveFerias === true ? Number(item.diasFerias || 0) : 0,
    typeof item.teveAtestado !== "boolean" ? "Não informado" : item.teveAtestado ? "Sim" : "Não",
    item.teveAtestado === true ? Number(item.diasAtestado || 0) : 0,
    `${Number(item.coberturaPercentual ?? calcularPercentual(item.quantidade, item.pessoasCadastradas))}%`
  ]);

  const csv = [header, ...rows]
    .map((row) => row.map((cell) => `"${String(cell ?? "").replaceAll('"', '""')}"`).join(";"))
    .join("\n");

  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `relatorio-visitas-acs-${Date.now()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text ?? "";
  return div.innerHTML;
}

function bindEvents() {
  $("btn-show-register").addEventListener("click", () => {
    els.loginBox.classList.add("hidden");
    els.registerBox.classList.remove("hidden");
    showMessage(els.authMessage, "");
  });

  $("btn-show-login").addEventListener("click", () => {
    els.registerBox.classList.add("hidden");
    els.loginBox.classList.remove("hidden");
    showMessage(els.authMessage, "");
  });

  $("btn-register").addEventListener("click", registerUser);
  $("btn-login").addEventListener("click", loginUser);
  $("btn-reset-password").addEventListener("click", resetPassword);
  $("btn-logout").addEventListener("click", () => signOut(auth));
  $("btn-add-acs").addEventListener("click", addAcs);
  $("btn-save-visits").addEventListener("click", saveVisits);
  $("btn-toggle-launch-year").addEventListener("click",()=>{
    showAllLaunchMonths=!showAllLaunchMonths;
    applyLaunchMonthVisibility();
  });
  $("btn-add-admin").addEventListener("click", addAdminManual);
  $("btn-export-csv").addEventListener("click", exportCsv);
  $("btn-run-report").addEventListener("click", showReportResult);
  $("btn-report-back").addEventListener("click", () => {showReportBuilder(); window.scrollTo({top:0,behavior:"smooth"});});
  $("btn-export-report-csv").addEventListener("click", exportReportCsv);
  $("btn-print-report").addEventListener("click", printCurrentReport);
  $("btn-add-report-selection").addEventListener("click", addToReportSelection);
  $("btn-clear-report-selection").addEventListener("click", () => {
    reportSelection=[];
    renderReportSelection();
    showMessage(els.reportMessage,"Seleção limpa.");
    updateReportPreview();
  });
  $("report-selection-items").addEventListener("click", event => {
    const btn=event.target.closest("[data-remove-report-row]");
    if (!btn) return;
    reportSelection=reportSelection.filter(item => !(item.acsId===btn.dataset.acs && item.ano===Number(btn.dataset.ano) && item.mes===Number(btn.dataset.mes)));
    renderReportSelection();
    updateReportPreview();
  });

  document.querySelectorAll("[data-report-template]").forEach((button) => {
    button.addEventListener("click", () => {
      els.reportType.value = button.dataset.reportTemplate;
      const type = els.reportType.value;
      showMessage(els.reportMessage, "");
      updateReportHelp();
    });
  });

  document.querySelectorAll("[data-period-preset]").forEach((button) => {
    button.addEventListener("click", () => {
      applyReportPeriodPreset(button.dataset.periodPreset);
      updateReportHelp();
    });
  });
  if (els.installButton) els.installButton.addEventListener("click", installApp);
  if (els.updateButton) els.updateButton.addEventListener("click", forceAppUpdate);
  if (els.appVersion) els.appVersion.textContent = APP_VERSION;
  updateInstallButton();

  els.searchAcs.addEventListener("input", renderAcsList);
  els.yearSelect.addEventListener("change", renderMonthsForSelectedAcs);
  els.adminYearSelect.addEventListener("change", loadAdminDashboard);
  els.adminMonthSelect.addEventListener("change", loadAdminDashboard);
  els.adminSearch.addEventListener("input", renderAdminReport);

  [els.reportYearSelect, els.reportStartMonth, els.reportEndMonth, els.reportAcsSelect].forEach((el) => {
    if (el) el.addEventListener("change", updateReportPreview);
  });
  if (els.reportSearch) els.reportSearch.addEventListener("input", updateReportPreview);


  document.querySelectorAll("[data-nav], [data-go]").forEach(btn=>{
    btn.addEventListener("click",()=>openTab(btn.dataset.nav || btn.dataset.go));
  });
  $("acs-pending-list")?.addEventListener("click", event => {
    const btn = event.target.closest("[data-pending-acs][data-pending-month]");
    if (!btn) return;
    abrirMesPendente(btn.dataset.pendingAcs, Number(btn.dataset.pendingMonth));
  });
  els.launchAcsSelect.addEventListener("change",event=>{
    const acs=acsCache.find(item=>item.id===event.target.value);
    if (acs) selectAcs(acs);
    else {
      selectedAcs=null;
      els.visitasCard.classList.add("hidden");
      els.emptyLaunchHint?.classList.remove("hidden");
    }
  });

  document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = $(btn.dataset.togglePassword);
      input.type = input.type === "password" ? "text" : "password";
      btn.textContent = input.type === "password" ? "Ver" : "Ocultar";
    });
  });
}

onAuthStateChanged(auth, async (user) => {
  try {
    currentUser = user;

    if (!user) {
      limparAvisosDeVisitas();
      currentProfile = null;
      selectedAcs = null;
      acsCache = [];
      reportSelection = [];
      reportsDataReady = false;
      if (els.emptyLaunchHint) els.emptyLaunchHint.classList.remove("hidden");
      if (unsubscribeAcs) unsubscribeAcs();
      showAuth();
      return;
    }

    limparAvisosDeVisitas();
    currentProfile = await loadUserProfile(user);
    reportSelection = [];
    reportsDataReady = false;
    showApp();

    els.userInfo.textContent = `${currentProfile.posto} • ${currentProfile.tipo}`;
    const sidebarName = document.getElementById("sidebar-user-name");
    if (sidebarName) sidebarName.textContent = currentProfile.nome || currentUser.email;
    els.postoName.textContent = currentProfile.posto || "-";
    document.querySelectorAll("[data-admin-nav]").forEach(node=>node.classList.toggle("hidden",currentProfile.tipo!=="admin"));
    $("topbar-unit").textContent=currentProfile.posto || "Secretaria de Saúde";

    if (currentProfile.tipo === "admin") {
      openTab("gestao");
    } else {
      openTab("enfermeira");
    }

    listenAcs();
    iniciarAvisosDeVisitas();
  } catch (error) {
    limparAvisosDeVisitas();
    showAuth();
    showMessage(els.authMessage, error.message, true);
  }
});

fillYearSelects();
bindEvents();
